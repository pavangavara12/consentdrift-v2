from collections import Counter, defaultdict
from datetime import datetime
from typing import Dict, Any, List
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db import get_db
from app.models import (
    ConsentRecord, Evidence, Analysis, Alert, ComplaintDraft, User,
    ConnectedEmailAccount, MonitoredWebsite, PrivacyPolicyVersion, EmailActivity, BlockedSender
)
from app.auth import get_current_user

router = APIRouter(prefix="/api/analytics", tags=["analytics"])

@router.get("")
def get_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    total_consents = db.query(ConsentRecord).filter(ConsentRecord.user_id == current_user.id).count()
    total_evidence = db.query(Evidence).filter(Evidence.user_id == current_user.id).count()
    total_alerts = db.query(Alert).filter(Alert.user_id == current_user.id).count()
    total_drafts = db.query(ComplaintDraft).filter(ComplaintDraft.user_id == current_user.id).count()

    analyses = db.query(Analysis).filter(Analysis.user_id == current_user.id).all()

    # Risk Distribution
    risk_counts = Counter()
    signal_counts = Counter()
    high_orgs_counter = Counter()

    for a in analyses:
        risk_counts[a.risk] += 1
        for s in (a.rule_signals or []):
            sig_name = s.get("signal")
            if sig_name and sig_name != "BENIGN_STATUS":
                signal_counts[sig_name] += 1
        if a.risk == "HIGH":
            consent = db.query(ConsentRecord).filter(ConsentRecord.id == a.consent_id).first()
            if consent:
                high_orgs_counter[consent.organisation] += 1

    # Consent Health
    low_count = risk_counts.get("LOW", 0)
    if total_consents == 0 or total_evidence == 0:
        health_percentage = None
        health_status = "No data yet"
    else:
        health_percentage = round((low_count / total_evidence) * 100, 1)
        if health_percentage >= 80:
            health_status = "Good"
        elif health_percentage >= 50:
            health_status = "Moderate"
        else:
            health_status = "At Risk"

    consent_health = {
        "percentage": health_percentage,
        "status": health_status,
        "low_count": low_count,
        "total_evidence": total_evidence,
        "formula": "Percentage of submitted evidence rated LOW risk. Formula: (LOW Evidence Count / Total Evidence Count) × 100%."
    }

    # Top Triggering Signals
    top_signals = [
        {"signal": k.replace("_", " ").title(), "raw_signal": k, "count": v}
        for k, v in signal_counts.most_common(8)
    ]

    # Organisations with most HIGH findings
    top_high_orgs = [
        {"organisation": org, "count": cnt}
        for org, cnt in high_orgs_counter.most_common(5)
    ]

    # Alerts Over Time
    alerts = db.query(Alert).filter(Alert.user_id == current_user.id).order_by(Alert.created_at.asc()).all()
    time_map = defaultdict(lambda: {"total": 0, "HIGH": 0, "MEDIUM": 0})
    for al in alerts:
        date_str = al.created_at.strftime("%Y-%m-%d")
        time_map[date_str]["total"] += 1
        if al.risk in ("HIGH", "MEDIUM"):
            time_map[date_str][al.risk] += 1

    alerts_over_time = [
        {"date": d, "total": data["total"], "high": data["HIGH"], "medium": data["MEDIUM"]}
        for d, data in sorted(time_map.items())
    ]

    unresolved_alerts = sum(
        1 for al in alerts if al.status in ("new", "acknowledged", "clarification_sent")
    )

    recent_activity = [
        {
            "id": a.id,
            "type": "analysis",
            "consent_id": a.consent_id,
            "risk": a.risk,
            "score": a.score,
            "mode": a.mode,
            "created_at": a.created_at.isoformat()
        }
        for a in sorted(analyses, key=lambda x: x.created_at, reverse=True)[:10]
    ]

    connected_emails = db.query(ConnectedEmailAccount).filter(
        ConnectedEmailAccount.user_id == current_user.id,
        ConnectedEmailAccount.status == "connected",
    ).count()
    websites = db.query(MonitoredWebsite).filter(MonitoredWebsite.user_id == current_user.id).all()
    policies_analyzed = db.query(PrivacyPolicyVersion).filter(PrivacyPolicyVersion.user_id == current_user.id).count()
    email_activities = db.query(EmailActivity).filter(EmailActivity.user_id == current_user.id).all()
    blocked_senders_count = db.query(BlockedSender).filter(
        BlockedSender.user_id == current_user.id,
        BlockedSender.status == "active",
    ).count()

    email_cat_counts = Counter(e.category for e in email_activities)

    return {
        "summary": {
            "total_applications": total_consents,
            "total_evidence": total_evidence,
            "total_analyses": len(analyses),
            "total_alerts": total_alerts,
            "unresolved_alerts": unresolved_alerts,
            "total_drafts": total_drafts,
            "connected_emails": connected_emails,
            "websites_identified": len(websites),
            "confirmed_registrations": sum(1 for w in websites if w.registration_status == "CONFIRMED"),
            "policies_analyzed": policies_analyzed,
            "blocked_senders": blocked_senders_count,
        },
        "email_categories": [
            {"category": k.replace("_", " ").title(), "count": v}
            for k, v in email_cat_counts.most_common()
        ],
        "recent_websites": [
            {
                "id": w.id,
                "website_name": w.website_name,
                "domain": w.domain,
                "registration_status": w.registration_status,
                "latest_risk": w.latest_risk,
                "last_observed_at": w.last_observed_at.isoformat(),
            }
            for w in sorted(websites, key=lambda x: x.last_observed_at, reverse=True)[:5]
        ],
        "consent_health": consent_health,
        "risk_distribution": {
            "LOW": risk_counts.get("LOW", 0),
            "MEDIUM": risk_counts.get("MEDIUM", 0),
            "HIGH": risk_counts.get("HIGH", 0),
            "INSUFFICIENT_EVIDENCE": risk_counts.get("INSUFFICIENT_EVIDENCE", 0)
        },
        "top_signals": top_signals,
        "top_high_orgs": top_high_orgs,
        "alerts_over_time": alerts_over_time,
        "recent_activity": recent_activity
    }


@router.get("/data-sharing")
def get_data_sharing_graph(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Build an evidence-backed relationship graph:
    User Email -> Monitored Websites -> Disclosed Third Parties & Observed Senders.
    Clearly distinguishes confirmed relationships, policy disclosures, observed email activity,
    and unverified hypotheses.
    """
    websites = db.query(MonitoredWebsite).filter(
        MonitoredWebsite.user_id == current_user.id
    ).order_by(MonitoredWebsite.last_observed_at.desc()).all()

    nodes: List[Dict[str, Any]] = [
        {
            "id": "user-email",
            "type": "user_email",
            "label": current_user.email,
            "status": "confirmed",
            "evidence": "Authenticated ConsentDrift account email",
        }
    ]
    edges: List[Dict[str, Any]] = []
    seen_third_parties = set()

    for site in websites[:15]:
        site_node_id = f"site-{site.id}"
        nodes.append({
            "id": site_node_id,
            "type": "website",
            "label": site.website_name,
            "domain": site.domain,
            "registration_status": site.registration_status,
            "latest_risk": site.latest_risk,
            "status": "confirmed" if site.registration_status == "CONFIRMED" else "possible",
            "evidence": site.registration_evidence or f"Discovered via {site.discovery_source}",
        })
        edges.append({
            "from": "user-email",
            "to": site_node_id,
            "relationship_type": "confirmed" if site.registration_status == "CONFIRMED" else "possible",
            "label": "Confirmed registration" if site.registration_status == "CONFIRMED" else "Possible association",
            "evidence": site.registration_evidence or f"Source: {site.discovery_source}",
        })

        # Disclosed third parties from latest policy version
        latest_policy = site.policy_versions[0] if site.policy_versions else None
        if latest_policy:
            dims = latest_policy.extracted_summary.get("dimensions", {})
            disclosed = []
            if dims.get("advertising"):
                disclosed.append(("Advertising Partners", "Policy mentions advertising / targeted ads"))
            if dims.get("analytics"):
                disclosed.append(("Analytics Providers", "Policy mentions analytics / usage statistics"))
            if dims.get("third_party_processors"):
                disclosed.append(("Service Processors", "Policy mentions third-party processors / vendors"))
            if dims.get("data_brokers"):
                disclosed.append(("Data Brokers", "Policy mentions data brokers or sale of data"))

            for tp_label, tp_ev in disclosed:
                tp_id = f"tp-{tp_label.lower().replace(' ', '-')}"
                if tp_id not in seen_third_parties:
                    seen_third_parties.add(tp_id)
                    nodes.append({
                        "id": tp_id,
                        "type": "third_party",
                        "label": tp_label,
                        "status": "policy_disclosed",
                        "evidence": tp_ev,
                    })
                edges.append({
                    "from": site_node_id,
                    "to": tp_id,
                    "relationship_type": "policy_disclosed",
                    "label": "Disclosed in policy",
                    "evidence": tp_ev,
                })

        # Observed email senders linked to this website
        for em in site.email_activities[:3]:
            sender_id = f"sender-{em.sender_domain}"
            if sender_id not in seen_third_parties:
                seen_third_parties.add(sender_id)
                nodes.append({
                    "id": sender_id,
                    "type": "observed_sender",
                    "label": em.sender_domain,
                    "status": "observed_activity",
                    "evidence": f"Observed {em.category} email: '{em.subject}'",
                })
            edges.append({
                "from": site_node_id,
                "to": sender_id,
                "relationship_type": "observed_activity",
                "label": f"Observed {em.category}",
                "evidence": f"Email from {em.sender} on {em.received_at.strftime('%Y-%m-%d')}",
            })

    return {
        "nodes": nodes,
        "edges": edges,
        "disclaimer": (
            "Policy disclosures and observed email senders are shown separately. "
            "An observed email does not prove that another website transferred your personal information."
        ),
    }
