import hashlib
from datetime import datetime, timezone
from typing import Dict, Any
from sqlalchemy.orm import Session
from app.models import (
    MonitoredWebsite, ConsentRecord, Evidence, Analysis, Alert, AlertEvent, Notification,
    PrivacyPolicyVersion
)
from app.engine.pipeline import analyze, MockObject
from app.engine.policy_fetcher import fetch_public_policy, extract_policy_summary


def try_auto_fetch_policy(site: MonitoredWebsite, db: Session) -> bool:
    """
    Attempt SSRF-safe retrieval of a newly discovered website's public privacy policy.
    Fails gracefully if the domain is unreachable or blocks automated requests.
    """
    if site.policy_versions:
        return True
    candidates = []
    if site.privacy_policy_url:
        candidates.append(site.privacy_policy_url)
    for path in ("/privacy", "/privacy-policy"):
        url = f"https://{site.domain}{path}"
        if url not in candidates:
            candidates.append(url)

    for url in candidates[:2]:
        try:
            raw_text = fetch_public_policy(url)
            if raw_text and len(raw_text.split()) >= 20:
                content_hash = hashlib.sha256(raw_text.encode("utf-8")).hexdigest()
                summary = extract_policy_summary(raw_text)
                version = PrivacyPolicyVersion(
                    user_id=site.user_id,
                    website_id=site.id,
                    policy_url=url,
                    content_hash=content_hash,
                    raw_text=raw_text[:200000],
                    extracted_summary=summary,
                    diff_from_previous={},
                )
                db.add(version)
                site.privacy_policy_url = url
                site.policy_status = "analyzed"
                site.last_analyzed_at = datetime.now(timezone.utc)
                db.commit()
                db.refresh(site)
                return True
        except Exception:
            continue

    return False


def evaluate_website_usage(site: MonitoredWebsite, db: Session, create_alert: bool = True) -> Dict[str, Any]:
    """
    Determine whether a monitored website is using the user's email solely
    for the purpose stated in its privacy policy or for external/third-party use.
    Persists Analysis + Alert + Notification when external use is detected.
    """
    latest_policy = site.policy_versions[0] if site.policy_versions else None
    activities = site.email_activities or []

    marketing_emails = [a for a in activities if a.is_marketing]
    external_indicators = []
    for a in activities:
        external_indicators.extend(a.third_party_indicators or [])
    external_indicators = list(dict.fromkeys(external_indicators))

    if not latest_policy and not activities:
        site.usage_verdict = "UNVERIFIED"
        site.usage_summary = "Privacy policy has not been retrieved yet and no email activity is recorded."
        db.commit()
        return {"usage_verdict": site.usage_verdict, "usage_summary": site.usage_summary, "risk": site.latest_risk}

    # Ensure a linked ConsentRecord exists for tracking
    consent = None
    if site.consent_id:
        consent = db.query(ConsentRecord).filter(
            ConsentRecord.id == site.consent_id,
            ConsentRecord.user_id == site.user_id,
        ).first()
    if not consent:
        consent = ConsentRecord(
            user_id=site.user_id,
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

    evidence_parts = []
    if latest_policy:
        evidence_parts.append(latest_policy.raw_text[:8000])
    if activities:
        evidence_parts.append(
            "\n".join(
                f"Observed {a.category} email from {a.sender} with subject '{a.subject}': {a.snippet or ''}"
                for a in activities[:10]
            )
        )

    combined_text = "\n\n".join(evidence_parts).strip()
    mock_ev = MockObject(content=combined_text, evidence_type="policy" if latest_policy else "email")
    result = analyze(consent, mock_ev, force_rules_only=False)
    risk = result["risk"]
    site.latest_risk = risk
    site.last_analyzed_at = datetime.now(timezone.utc)

    dims = (latest_policy.extracted_summary or {}).get("dimensions", {}) if latest_policy else {}
    has_external_policy_disclosure = bool(
        dims.get("advertising")
        or dims.get("data_brokers")
        or (dims.get("data_sharing") and risk == "HIGH")
    )

    if has_external_policy_disclosure or risk == "HIGH":
        site.usage_verdict = "EXTERNAL_USE_DISCLOSED"
        site.usage_summary = (
            f"Privacy disclosures or observed signals for {site.website_name} indicate potential external use "
            "(such as advertising partners, marketing, or third-party sharing) beyond core registration."
        )
    elif marketing_emails or external_indicators or risk == "MEDIUM":
        site.usage_verdict = "POTENTIAL_EXTERNAL_USE"
        site.usage_summary = (
            f"Observed marketing or third-party sender indicators for {site.website_name}. "
            "Review its privacy policy to confirm whether this aligns with your expectations."
        )
    elif latest_policy and risk == "LOW":
        site.usage_verdict = "POLICY_CONSISTENT"
        site.usage_summary = (
            f"Observed activity for {site.website_name} aligns with the core purpose stated in its privacy policy."
        )
    else:
        site.usage_verdict = "UNVERIFIED"
        site.usage_summary = (
            "Limited evidence available; fetch or paste the website's privacy policy to verify usage."
        )

    db.commit()

    if create_alert and site.usage_verdict in ("EXTERNAL_USE_DISCLOSED", "POTENTIAL_EXTERNAL_USE"):
        alert_risk = "HIGH" if site.usage_verdict == "EXTERNAL_USE_DISCLOSED" else "MEDIUM"
        existing_open_alert = db.query(Alert).filter(
            Alert.user_id == site.user_id,
            Alert.consent_id == consent.id,
            Alert.risk == alert_risk,
            Alert.status.in_(["new", "acknowledged", "clarification_sent"]),
        ).first()

        if not existing_open_alert:
            c_hash = hashlib.sha256(combined_text.encode("utf-8")).hexdigest()
            ev_rec = db.query(Evidence).filter(
                Evidence.user_id == site.user_id,
                Evidence.consent_id == consent.id,
                Evidence.content_hash == c_hash,
            ).first()
            if not ev_rec:
                ev_rec = Evidence(
                    user_id=site.user_id,
                    consent_id=consent.id,
                    title=f"{site.website_name} Policy & Email Activity",
                    evidence_type="policy" if latest_policy else "email",
                    content=combined_text[:50000],
                    source=site.privacy_policy_url or site.domain,
                    content_hash=c_hash,
                )
                db.add(ev_rec)
                db.commit()
                db.refresh(ev_rec)

            an_rec = Analysis(
                user_id=site.user_id,
                evidence_id=ev_rec.id,
                consent_id=consent.id,
                mode=result["mode"],
                risk=alert_risk,
                score=result.get("score", 60),
                score_breakdown=result.get("score_breakdown", {}),
                highlight_spans=result.get("highlight_spans", []),
                original_purposes=result.get("original_purposes", []),
                new_purposes=result.get("new_purposes", []),
                data_categories_affected=result.get("data_categories_affected", []),
                third_party_sharing=result.get("third_party_sharing", "unclear"),
                evidence_quotes=result.get("evidence_quotes", []),
                rule_signals=result.get("rule_signals", []),
                explanation=result.get("explanation", site.usage_summary),
                recommended_action=result.get("recommended_action", "Review privacy policy and send clarification request."),
                statement_labels=result.get("statement_labels", {}),
                warnings=result.get("warnings", []),
            )
            db.add(an_rec)
            db.commit()
            db.refresh(an_rec)

            al_rec = Alert(
                user_id=site.user_id,
                analysis_id=an_rec.id,
                consent_id=consent.id,
                risk=alert_risk,
                status="new",
                notes=site.usage_summary,
            )
            db.add(al_rec)
            db.commit()
            db.refresh(al_rec)

            db.add(AlertEvent(
                alert_id=al_rec.id,
                event=f"External email usage flagged automatically ({site.usage_verdict}).",
            ))
            db.add(Notification(
                user_id=site.user_id,
                message=f"External use alert for {site.website_name}: {site.usage_verdict.replace('_', ' ').title()}.",
                link="/alerts",
                is_read=False,
            ))
            db.commit()

    return {
        "usage_verdict": site.usage_verdict,
        "usage_summary": site.usage_summary,
        "risk": site.latest_risk,
        "analysis": result,
    }
