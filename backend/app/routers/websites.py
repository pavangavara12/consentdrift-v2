import hashlib
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import (
    User, MonitoredWebsite, PrivacyPolicyVersion, EmailActivity,
    ConsentRecord, Analysis, Alert, AlertEvent, Notification
)
from app.auth import get_current_user
from app.engine.policy_fetcher import fetch_public_policy, extract_policy_summary, diff_policy_versions
from app.engine.pipeline import analyze, MockObject
from app.engine.usage_verdict import evaluate_website_usage, try_auto_fetch_policy

router = APIRouter(prefix="/api/websites", tags=["websites"])


class WebsiteCreate(BaseModel):
    website_name: str = Field(..., min_length=1, max_length=255)
    domain: str = Field(..., min_length=2, max_length=255)
    associated_email: Optional[str] = Field(None, max_length=255)
    discovery_source: str = Field("manual", pattern="^(manual|extension|gmail_sync)$")
    registration_status: str = Field("USER_ADDED", pattern="^(CONFIRMED|POSSIBLE|USER_ADDED)$")
    registration_evidence: Optional[str] = Field(None, max_length=2000)
    privacy_policy_url: Optional[str] = Field(None, max_length=500)


class WebsiteUpdate(BaseModel):
    website_name: Optional[str] = Field(None, min_length=1, max_length=255)
    registration_status: Optional[str] = Field(None, pattern="^(CONFIRMED|POSSIBLE|USER_ADDED)$")
    monitoring_status: Optional[str] = Field(None, pattern="^(active|paused)$")
    privacy_policy_url: Optional[str] = Field(None, max_length=500)


class PolicyAnalyzeTextRequest(BaseModel):
    policy_url: Optional[str] = Field(None, max_length=500)
    policy_text: str = Field(..., min_length=20, max_length=200000)


class PolicyCompareRequest(BaseModel):
    version_id_1: int
    version_id_2: int


def _serialize_website(w: MonitoredWebsite) -> Dict[str, Any]:
    return {
        "id": w.id,
        "consent_id": w.consent_id,
        "website_name": w.website_name,
        "domain": w.domain,
        "associated_email": w.associated_email,
        "discovery_source": w.discovery_source,
        "registration_status": w.registration_status,
        "confidence": w.confidence,
        "registration_evidence": w.registration_evidence,
        "privacy_policy_url": w.privacy_policy_url,
        "policy_status": w.policy_status,
        "monitoring_status": w.monitoring_status,
        "latest_risk": w.latest_risk,
        "usage_verdict": w.usage_verdict,
        "usage_summary": w.usage_summary,
        "first_observed_at": w.first_observed_at.isoformat(),
        "last_observed_at": w.last_observed_at.isoformat(),
        "last_analyzed_at": w.last_analyzed_at.isoformat() if w.last_analyzed_at else None,
        "created_at": w.created_at.isoformat(),
    }


@router.get("")
def list_websites(
    q: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None, alias="status"),
    risk: Optional[str] = Query(None),
    sort_by: Optional[str] = Query("last_observed_at"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    sites = db.query(MonitoredWebsite).filter(
        MonitoredWebsite.user_id == current_user.id
    ).all()

    term = q.lower().strip() if q else None
    filtered = []
    for s in sites:
        if term and not (
            term in s.website_name.lower()
            or term in s.domain.lower()
            or (s.associated_email and term in s.associated_email.lower())
        ):
            continue
        if status_filter and status_filter != "all" and s.registration_status != status_filter:
            continue
        if risk and risk != "all" and (s.latest_risk or "NONE") != risk:
            continue
        filtered.append(s)

    if sort_by == "name":
        filtered.sort(key=lambda x: x.website_name.lower())
    else:
        filtered.sort(key=lambda x: x.last_observed_at, reverse=True)

    summary = {
        "total_websites": len(sites),
        "confirmed_registrations": sum(1 for s in sites if s.registration_status == "CONFIRMED"),
        "possible_associations": sum(1 for s in sites if s.registration_status == "POSSIBLE"),
        "policies_analyzed": sum(1 for s in sites if s.policy_status == "analyzed"),
        "policies_needing_review": sum(1 for s in sites if s.policy_status in ("not_fetched", "needs_review", "unreachable")),
    }

    return {
        "summary": summary,
        "websites": [_serialize_website(s) for s in filtered],
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def add_website(
    req: WebsiteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    clean_domain = req.domain.lower().strip().replace("https://", "").replace("http://", "").split("/")[0]
    existing = db.query(MonitoredWebsite).filter(
        MonitoredWebsite.user_id == current_user.id,
        MonitoredWebsite.domain == clean_domain,
    ).first()
    if existing:
        existing.last_observed_at = datetime.now(timezone.utc)
        if req.privacy_policy_url:
            existing.privacy_policy_url = req.privacy_policy_url.strip()
        if req.registration_status == "CONFIRMED":
            existing.registration_status = "CONFIRMED"
        db.commit()
        db.refresh(existing)
        return _serialize_website(existing)

    site = MonitoredWebsite(
        user_id=current_user.id,
        website_name=req.website_name.strip(),
        domain=clean_domain,
        associated_email=(req.associated_email or current_user.email).strip().lower(),
        discovery_source=req.discovery_source,
        registration_status=req.registration_status,
        confidence=1.0 if req.registration_status in ("CONFIRMED", "USER_ADDED") else 0.7,
        registration_evidence=req.registration_evidence,
        privacy_policy_url=req.privacy_policy_url.strip() if req.privacy_policy_url else f"https://{clean_domain}/privacy",
        policy_status="not_fetched",
        monitoring_status="active",
    )
    db.add(site)
    db.commit()
    db.refresh(site)

    if req.discovery_source == "extension":
        try_auto_fetch_policy(site, db)
        evaluate_website_usage(site, db, create_alert=True)
        db.refresh(site)

    return _serialize_website(site)


@router.get("/{id}")
def get_website_detail(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    site = db.query(MonitoredWebsite).filter(
        MonitoredWebsite.id == id,
        MonitoredWebsite.user_id == current_user.id,
    ).first()
    if not site:
        raise HTTPException(status_code=404, detail="Monitored website not found.")

    policies = [
        {
            "id": p.id,
            "policy_url": p.policy_url,
            "content_hash": p.content_hash,
            "extracted_summary": p.extracted_summary,
            "diff_from_previous": p.diff_from_previous,
            "fetched_at": p.fetched_at.isoformat(),
            "raw_text": p.raw_text,
        }
        for p in site.policy_versions
    ]
    emails = [
        {
            "id": e.id,
            "sender": e.sender,
            "sender_domain": e.sender_domain,
            "subject": e.subject,
            "category": e.category,
            "is_marketing": e.is_marketing,
            "third_party_indicators": e.third_party_indicators,
            "received_at": e.received_at.isoformat(),
        }
        for e in site.email_activities[:25]
    ]

    return {
        "website": _serialize_website(site),
        "policy_versions": policies,
        "email_activities": emails,
    }


@router.patch("/{id}")
def update_website(
    id: int,
    req: WebsiteUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    site = db.query(MonitoredWebsite).filter(
        MonitoredWebsite.id == id,
        MonitoredWebsite.user_id == current_user.id,
    ).first()
    if not site:
        raise HTTPException(status_code=404, detail="Monitored website not found.")

    if req.website_name is not None:
        site.website_name = req.website_name.strip()
    if req.registration_status is not None:
        site.registration_status = req.registration_status
    if req.monitoring_status is not None:
        site.monitoring_status = req.monitoring_status
    if req.privacy_policy_url is not None:
        site.privacy_policy_url = req.privacy_policy_url.strip()

    db.commit()
    db.refresh(site)
    return _serialize_website(site)


@router.delete("/{id}")
def delete_website(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    site = db.query(MonitoredWebsite).filter(
        MonitoredWebsite.id == id,
        MonitoredWebsite.user_id == current_user.id,
    ).first()
    if not site:
        raise HTTPException(status_code=404, detail="Monitored website not found.")
    db.delete(site)
    db.commit()
    return {"message": "Website association removed."}


def _store_policy_version(
    db: Session,
    user_id: int,
    site: MonitoredWebsite,
    policy_url: str,
    raw_text: str,
) -> PrivacyPolicyVersion:
    content_hash = hashlib.sha256(raw_text.encode("utf-8")).hexdigest()
    prev = site.policy_versions[0] if site.policy_versions else None
    summary = extract_policy_summary(raw_text)
    diff = diff_policy_versions(prev.raw_text, raw_text) if prev else {}

    version = PrivacyPolicyVersion(
        user_id=user_id,
        website_id=site.id,
        policy_url=policy_url,
        content_hash=content_hash,
        raw_text=raw_text[:200000],
        extracted_summary=summary,
        diff_from_previous=diff,
    )
    db.add(version)

    now = datetime.now(timezone.utc)
    site.privacy_policy_url = policy_url
    site.policy_status = "analyzed"
    site.last_analyzed_at = now
    db.commit()
    db.refresh(version)
    db.refresh(site)

    evaluate_website_usage(site, db, create_alert=True)

    if prev and diff.get("new_signals"):
        db.add(Notification(
            user_id=user_id,
            message=f"Privacy policy updated for {site.website_name}: new disclosures ({', '.join(diff['new_signals'])}).",
            link=f"/websites/{site.id}",
            is_read=False,
        ))
        db.commit()

    return version


@router.post("/{id}/fetch-policy")
def fetch_and_analyze_policy(
    id: int,
    policy_url: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    site = db.query(MonitoredWebsite).filter(
        MonitoredWebsite.id == id,
        MonitoredWebsite.user_id == current_user.id,
    ).first()
    if not site:
        raise HTTPException(status_code=404, detail="Monitored website not found.")

    target_url = (policy_url or site.privacy_policy_url or f"https://{site.domain}/privacy").strip()
    try:
        raw_text = fetch_public_policy(target_url)
    except HTTPException:
        site.policy_status = "unreachable"
        db.commit()
        raise
    except Exception as e:
        site.policy_status = "unreachable"
        db.commit()
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve privacy policy from {target_url} ({type(e).__name__})."
        )

    if len(raw_text.split()) < 10:
        site.policy_status = "unreachable"
        db.commit()
        raise HTTPException(status_code=422, detail="Retrieved page contained insufficient readable policy text.")

    version = _store_policy_version(db, current_user.id, site, target_url, raw_text)
    return {
        "version_id": version.id,
        "policy_url": version.policy_url,
        "content_hash": version.content_hash,
        "extracted_summary": version.extracted_summary,
        "diff_from_previous": version.diff_from_previous,
        "fetched_at": version.fetched_at.isoformat(),
    }


@router.post("/{id}/analyze-policy")
def analyze_pasted_policy(
    id: int,
    req: PolicyAnalyzeTextRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    site = db.query(MonitoredWebsite).filter(
        MonitoredWebsite.id == id,
        MonitoredWebsite.user_id == current_user.id,
    ).first()
    if not site:
        raise HTTPException(status_code=404, detail="Monitored website not found.")

    target_url = (req.policy_url or site.privacy_policy_url or f"https://{site.domain}/privacy").strip()
    version = _store_policy_version(db, current_user.id, site, target_url, req.policy_text.strip())
    return {
        "version_id": version.id,
        "policy_url": version.policy_url,
        "content_hash": version.content_hash,
        "extracted_summary": version.extracted_summary,
        "diff_from_previous": version.diff_from_previous,
        "fetched_at": version.fetched_at.isoformat(),
    }


@router.post("/{id}/compare-policies")
def compare_website_policy_versions(
    id: int,
    req: PolicyCompareRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    v1 = db.query(PrivacyPolicyVersion).filter(
        PrivacyPolicyVersion.id == req.version_id_1,
        PrivacyPolicyVersion.website_id == id,
        PrivacyPolicyVersion.user_id == current_user.id,
    ).first()
    v2 = db.query(PrivacyPolicyVersion).filter(
        PrivacyPolicyVersion.id == req.version_id_2,
        PrivacyPolicyVersion.website_id == id,
        PrivacyPolicyVersion.user_id == current_user.id,
    ).first()
    if not v1 or not v2:
        raise HTTPException(status_code=404, detail="One or both policy versions not found.")

    return {
        "version_1": {"id": v1.id, "fetched_at": v1.fetched_at.isoformat()},
        "version_2": {"id": v2.id, "fetched_at": v2.fetched_at.isoformat()},
        "diff": diff_policy_versions(v1.raw_text, v2.raw_text),
    }


@router.post("/{id}/analyze")
def run_website_privacy_analysis(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Compare privacy policy commitments + observed email activity + original consent (if linked)
    using the 5-stage deterministic AI pipeline.
    """
    site = db.query(MonitoredWebsite).filter(
        MonitoredWebsite.id == id,
        MonitoredWebsite.user_id == current_user.id,
    ).first()
    if not site:
        raise HTTPException(status_code=404, detail="Monitored website not found.")

    latest_policy = site.policy_versions[0] if site.policy_versions else None
    activities = site.email_activities[:10]

    # Ensure a linked ConsentRecord exists for tracking & alerts
    consent = None
    if site.consent_id:
        consent = db.query(ConsentRecord).filter(
            ConsentRecord.id == site.consent_id,
            ConsentRecord.user_id == current_user.id,
        ).first()
    if not consent:
        consent = ConsentRecord(
            user_id=current_user.id,
            organisation=site.website_name,
            service_name=site.domain,
            original_purpose=site.registration_evidence or f"Account registration and core service use on {site.domain}.",
            data_categories=["email"],
            source_type="user_summary",
        )
        db.add(consent)
        db.commit()
        db.refresh(consent)
        site.consent_id = consent.id
        db.commit()

    # Combine policy text + observed email summaries as evidence
    evidence_parts = []
    if latest_policy:
        evidence_parts.append(latest_policy.raw_text[:8000])
    if activities:
        email_lines = [
            f"Observed {a.category} email from {a.sender} with subject '{a.subject}': {a.snippet or ''}"
            for a in activities
        ]
        evidence_parts.append("\n".join(email_lines))

    combined_text = "\n\n".join(evidence_parts).strip()
    if not combined_text:
        combined_text = site.registration_evidence or f"Website {site.domain} monitored with no policy or email text yet."

    eval_res = evaluate_website_usage(site, db, create_alert=True)
    return {
        "website_id": site.id,
        "consent_id": site.consent_id,
        "usage_verdict": eval_res["usage_verdict"],
        "usage_summary": eval_res["usage_summary"],
        "analysis": eval_res.get("analysis"),
    }
