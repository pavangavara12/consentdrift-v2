import email as py_email
from email import policy as email_policy
from datetime import datetime, timedelta, timezone
from typing import Optional, List, Dict, Any
from urllib.parse import urlencode
import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, status
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import get_db
from app.config import (
    GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI, FRONTEND_URL
)
from app.models import (
    User, ConnectedEmailAccount, SynchronizationLog, MonitoredWebsite, EmailActivity
)
from app.auth import get_current_user
from app.security import encrypt_secret, decrypt_secret, sign_oauth_state, verify_oauth_state
from app.engine.email_classifier import classify_email
from app.engine.usage_verdict import evaluate_website_usage, try_auto_fetch_policy

router = APIRouter(prefix="/api/emails", tags=["emails"])

GMAIL_SCOPES = "https://www.googleapis.com/auth/gmail.readonly"


class EmailIngestRequest(BaseModel):
    sender: str = Field(..., min_length=3, max_length=500)
    subject: str = Field(..., min_length=1, max_length=500)
    snippet: Optional[str] = Field("", max_length=2000)
    received_at: Optional[datetime] = None


class SyncPreferencesRequest(BaseModel):
    auto_sync_enabled: Optional[bool] = None
    sync_interval_minutes: Optional[int] = Field(None, ge=5, le=1440)


def _upsert_discovered_website(
    db: Session,
    user_id: int,
    associated_email: str,
    domain: str,
    website_name: str,
    discovery_status: Optional[str],
    confidence: float,
    evidence_note: str,
) -> Optional[MonitoredWebsite]:
    if not domain or domain == "unknown" or not discovery_status:
        return None

    existing = db.query(MonitoredWebsite).filter(
        MonitoredWebsite.user_id == user_id,
        MonitoredWebsite.domain == domain
    ).first()

    now = datetime.now(timezone.utc)
    if existing:
        existing.last_observed_at = now
        if discovery_status == "CONFIRMED" and existing.registration_status == "POSSIBLE":
            existing.registration_status = "CONFIRMED"
            existing.confidence = max(existing.confidence, confidence)
            existing.registration_evidence = evidence_note
        db.commit()
        db.refresh(existing)
        return existing

    site = MonitoredWebsite(
        user_id=user_id,
        website_name=website_name,
        domain=domain,
        associated_email=associated_email,
        discovery_source="gmail_sync",
        registration_status=discovery_status,
        confidence=confidence,
        registration_evidence=evidence_note,
        privacy_policy_url=f"https://{domain}/privacy",
        policy_status="not_fetched",
        monitoring_status="active",
        first_observed_at=now,
        last_observed_at=now,
    )
    db.add(site)
    db.commit()
    db.refresh(site)
    try_auto_fetch_policy(site, db)
    return site


@router.get("/accounts")
def list_email_accounts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    oauth_configured = bool(GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET)
    accounts = db.query(ConnectedEmailAccount).filter(
        ConnectedEmailAccount.user_id == current_user.id
    ).order_by(ConnectedEmailAccount.created_at.desc()).all()

    return {
        "oauth_configured": oauth_configured,
        "required_scope": GMAIL_SCOPES,
        "accounts": [
            {
                "id": acc.id,
                "provider": acc.provider,
                "email_address": acc.email_address,
                "status": acc.status,
                "scopes": acc.scopes,
                "auto_sync_enabled": acc.auto_sync_enabled,
                "sync_interval_minutes": acc.sync_interval_minutes,
                "last_synced_at": acc.last_synced_at.isoformat() if acc.last_synced_at else None,
                "created_at": acc.created_at.isoformat(),
                "sync_logs": [
                    {
                        "id": log.id,
                        "status": log.status,
                        "messages_scanned": log.messages_scanned,
                        "websites_discovered": log.websites_discovered,
                        "error_message": log.error_message,
                        "started_at": log.started_at.isoformat(),
                        "completed_at": log.completed_at.isoformat() if log.completed_at else None,
                    }
                    for log in acc.sync_logs[:5]
                ],
            }
            for acc in accounts
        ],
    }


@router.get("/gmail/auth-url")
def get_gmail_auth_url(current_user: User = Depends(get_current_user)):
    if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google OAuth is not configured on this server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET."
        )

    state = sign_oauth_state(current_user.id)
    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": GMAIL_SCOPES,
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
    }
    return {"auth_url": f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(params)}"}


@router.get("/gmail/callback")
def gmail_oauth_callback(
    code: Optional[str] = None,
    state: Optional[str] = None,
    error: Optional[str] = None,
    db: Session = Depends(get_db)
):
    if error:
        return RedirectResponse(url=f"{FRONTEND_URL}/emails?error={error}")
    if not code or not state:
        raise HTTPException(status_code=400, detail="Missing OAuth code or state.")

    user_id = verify_oauth_state(state)

    try:
        with httpx.Client(timeout=15.0) as client:
            token_resp = client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": GOOGLE_CLIENT_ID,
                    "client_secret": GOOGLE_CLIENT_SECRET,
                    "redirect_uri": GOOGLE_REDIRECT_URI,
                    "grant_type": "authorization_code",
                },
            )
            token_resp.raise_for_status()
            tokens = token_resp.json()

            access_token = tokens["access_token"]
            refresh_token = tokens.get("refresh_token", "")
            expires_in = int(tokens.get("expires_in", 3600))

            profile_resp = client.get(
                "https://gmail.googleapis.com/gmail/v1/users/me/profile",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            profile_resp.raise_for_status()
            email_address = profile_resp.json().get("emailAddress", "").lower().strip()
    except Exception:
        return RedirectResponse(url=f"{FRONTEND_URL}/emails?error=oauth_exchange_failed")

    account = db.query(ConnectedEmailAccount).filter(
        ConnectedEmailAccount.user_id == user_id,
        ConnectedEmailAccount.email_address == email_address,
    ).first()

    expires_at = datetime.now(timezone.utc) + timedelta(seconds=expires_in)
    if account:
        account.status = "connected"
        account.access_token_enc = encrypt_secret(access_token)
        if refresh_token:
            account.refresh_token_enc = encrypt_secret(refresh_token)
        account.token_expires_at = expires_at
    else:
        account = ConnectedEmailAccount(
            user_id=user_id,
            provider="gmail",
            email_address=email_address,
            status="connected",
            scopes=GMAIL_SCOPES,
            access_token_enc=encrypt_secret(access_token),
            refresh_token_enc=encrypt_secret(refresh_token) if refresh_token else None,
            token_expires_at=expires_at,
        )
        db.add(account)

    db.commit()
    return RedirectResponse(url=f"{FRONTEND_URL}/emails?connected=1")


def _refresh_gmail_token_if_needed(account: ConnectedEmailAccount, db: Session) -> str:
    now = datetime.now(timezone.utc)
    if account.token_expires_at and account.token_expires_at.replace(tzinfo=timezone.utc) > now + timedelta(minutes=2):
        return decrypt_secret(account.access_token_enc or "")

    if not account.refresh_token_enc or not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
        return decrypt_secret(account.access_token_enc or "")

    refresh_token = decrypt_secret(account.refresh_token_enc)
    with httpx.Client(timeout=15.0) as client:
        resp = client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "client_id": GOOGLE_CLIENT_ID,
                "client_secret": GOOGLE_CLIENT_SECRET,
                "refresh_token": refresh_token,
                "grant_type": "refresh_token",
            },
        )
        resp.raise_for_status()
        data = resp.json()
        new_access = data["access_token"]
        expires_in = int(data.get("expires_in", 3600))
        account.access_token_enc = encrypt_secret(new_access)
        account.token_expires_at = now + timedelta(seconds=expires_in)
        db.commit()
        return new_access


def run_gmail_sync_for_account(account: ConnectedEmailAccount, db: Session, max_results: int = 25) -> Dict[str, Any]:
    log = SynchronizationLog(
        user_id=account.user_id,
        account_id=account.id,
        status="running",
        messages_scanned=0,
        websites_discovered=0,
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    scanned = 0
    discovered = 0
    try:
        access_token = _refresh_gmail_token_if_needed(account, db)
        headers = {"Authorization": f"Bearer {access_token}"}

        with httpx.Client(timeout=20.0) as client:
            list_resp = client.get(
                "https://gmail.googleapis.com/gmail/v1/users/me/messages",
                headers=headers,
                params={"maxResults": max_results},
            )
            list_resp.raise_for_status()
            messages = list_resp.json().get("messages", [])

            for msg_ref in messages:
                msg_id = msg_ref["id"]
                exists = db.query(EmailActivity).filter(
                    EmailActivity.user_id == account.user_id,
                    EmailActivity.gmail_message_id == msg_id,
                ).first()
                if exists:
                    continue

                detail_resp = client.get(
                    f"https://gmail.googleapis.com/gmail/v1/users/me/messages/{msg_id}",
                    headers=headers,
                    params={"format": "metadata", "metadataHeaders": ["From", "Subject", "Date"]},
                )
                if detail_resp.status_code != 200:
                    continue
                detail = detail_resp.json()
                hdrs = {h["name"].lower(): h["value"] for h in detail.get("payload", {}).get("headers", [])}
                sender = hdrs.get("from", "Unknown")
                subject = hdrs.get("subject", "(No Subject)")
                snippet = detail.get("snippet", "")

                cls = classify_email(sender, subject, snippet)
                site = _upsert_discovered_website(
                    db=db,
                    user_id=account.user_id,
                    associated_email=account.email_address,
                    domain=cls["sender_domain"],
                    website_name=cls["website_name"],
                    discovery_status=cls["discovery_status"],
                    confidence=cls["confidence"],
                    evidence_note=f"Observed {cls['category']} email: {subject[:120]}",
                )
                if site and cls["discovery_status"]:
                    discovered += 1
                if not site and cls["sender_domain"] != "unknown":
                    site = db.query(MonitoredWebsite).filter(
                        MonitoredWebsite.user_id == account.user_id,
                        MonitoredWebsite.domain == cls["sender_domain"],
                    ).first()

                db.add(EmailActivity(
                    user_id=account.user_id,
                    account_id=account.id,
                    website_id=site.id if site else None,
                    gmail_message_id=msg_id,
                    sender=sender[:500],
                    sender_domain=cls["sender_domain"],
                    subject=subject[:500],
                    category=cls["category"],
                    is_marketing=cls["is_marketing"],
                    third_party_indicators=cls["third_party_indicators"],
                    snippet=snippet[:1000],
                ))
                db.commit()
                if site:
                    db.refresh(site)
                    evaluate_website_usage(site, db, create_alert=True)
                scanned += 1

        now = datetime.now(timezone.utc)
        account.last_synced_at = now
        log.status = "completed"
        log.messages_scanned = scanned
        log.websites_discovered = discovered
        log.completed_at = now
        db.commit()
    except Exception as e:
        log.status = "failed"
        log.error_message = f"Sync failed ({type(e).__name__})."
        log.completed_at = datetime.now(timezone.utc)
        db.commit()
        raise

    return {
        "status": "completed",
        "messages_scanned": scanned,
        "websites_discovered": discovered,
    }


@router.post("/accounts/{id}/sync")
def sync_email_account(
    id: int,
    max_results: int = Query(25, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    account = db.query(ConnectedEmailAccount).filter(
        ConnectedEmailAccount.id == id,
        ConnectedEmailAccount.user_id == current_user.id,
    ).first()
    if not account:
        raise HTTPException(status_code=404, detail="Connected email account not found.")
    if account.status != "connected" or not account.access_token_enc:
        raise HTTPException(status_code=400, detail="Email account is not actively connected.")

    try:
        return run_gmail_sync_for_account(account, db, max_results=max_results)
    except Exception:
        raise HTTPException(status_code=502, detail="Failed to synchronize with Gmail API.")


@router.post("/accounts/{id}/disconnect")
def disconnect_email_account(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    account = db.query(ConnectedEmailAccount).filter(
        ConnectedEmailAccount.id == id,
        ConnectedEmailAccount.user_id == current_user.id,
    ).first()
    if not account:
        raise HTTPException(status_code=404, detail="Connected email account not found.")

    if account.access_token_enc:
        try:
            token = decrypt_secret(account.access_token_enc)
            with httpx.Client(timeout=5.0) as client:
                client.post("https://oauth2.googleapis.com/revoke", params={"token": token})
        except Exception:
            pass

    account.status = "disconnected"
    account.access_token_enc = None
    account.refresh_token_enc = None
    db.commit()
    return {"message": "Email account disconnected and access tokens cleared."}


@router.patch("/accounts/{id}/preferences")
def update_sync_preferences(
    id: int,
    req: SyncPreferencesRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    account = db.query(ConnectedEmailAccount).filter(
        ConnectedEmailAccount.id == id,
        ConnectedEmailAccount.user_id == current_user.id,
    ).first()
    if not account:
        raise HTTPException(status_code=404, detail="Connected email account not found.")
    if req.auto_sync_enabled is not None:
        account.auto_sync_enabled = req.auto_sync_enabled
    if req.sync_interval_minutes is not None:
        account.sync_interval_minutes = req.sync_interval_minutes
    db.commit()
    return {
        "id": account.id,
        "auto_sync_enabled": account.auto_sync_enabled,
        "sync_interval_minutes": account.sync_interval_minutes,
    }


@router.post("/import-eml", status_code=status.HTTP_201_CREATED)
async def import_eml_files(
    files: List[UploadFile] = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Automatically discover registered websites and classify email activity
    from uploaded .eml files without the user entering any website name manually.
    """
    processed = 0
    discovered_sites = []

    for f in files[:25]:
        raw_bytes = await f.read()
        if not raw_bytes or len(raw_bytes) > 2 * 1024 * 1024:
            continue
        try:
            msg = py_email.message_from_bytes(raw_bytes, policy=email_policy.default)
            sender = str(msg.get("From") or "Unknown")
            subject = str(msg.get("Subject") or f.filename or "(No Subject)")
            body_parts = []
            if msg.is_multipart():
                for part in msg.walk():
                    if part.get_content_type() == "text/plain" and "attachment" not in str(part.get("Content-Disposition")):
                        payload = part.get_payload(decode=True)
                        if payload:
                            body_parts.append(payload.decode(errors="replace"))
            else:
                payload = msg.get_payload(decode=True)
                if payload:
                    body_parts.append(payload.decode(errors="replace"))
            snippet = " ".join("\n".join(body_parts).split())[:800]
        except Exception:
            continue

        cls = classify_email(sender, subject, snippet)
        site = _upsert_discovered_website(
            db=db,
            user_id=current_user.id,
            associated_email=current_user.email,
            domain=cls["sender_domain"],
            website_name=cls["website_name"],
            discovery_status=cls["discovery_status"],
            confidence=cls["confidence"],
            evidence_note=f"Auto-discovered from .eml ({cls['category']}): {subject[:120]}",
        )
        # Also link to existing monitored website by domain if already present
        if not site and cls["sender_domain"] != "unknown":
            site = db.query(MonitoredWebsite).filter(
                MonitoredWebsite.user_id == current_user.id,
                MonitoredWebsite.domain == cls["sender_domain"],
            ).first()

        db.add(EmailActivity(
            user_id=current_user.id,
            website_id=site.id if site else None,
            sender=sender[:500],
            sender_domain=cls["sender_domain"],
            subject=subject[:500],
            received_at=datetime.now(timezone.utc),
            category=cls["category"],
            is_marketing=cls["is_marketing"],
            third_party_indicators=cls["third_party_indicators"],
            snippet=snippet,
        ))
        db.commit()

        if site:
            db.refresh(site)
            evaluate_website_usage(site, db, create_alert=True)
            if site.domain not in [d["domain"] for d in discovered_sites]:
                discovered_sites.append({
                    "id": site.id,
                    "website_name": site.website_name,
                    "domain": site.domain,
                    "registration_status": site.registration_status,
                    "usage_verdict": site.usage_verdict,
                })
        processed += 1

    return {
        "emails_processed": processed,
        "websites_discovered": discovered_sites,
    }


@router.get("/activity")
def list_email_activity(
    category: Optional[str] = Query(None),
    website_id: Optional[int] = Query(None),
    marketing_only: bool = Query(False),
    q: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(EmailActivity).filter(EmailActivity.user_id == current_user.id)
    if category and category != "all":
        query = query.filter(EmailActivity.category == category)
    if website_id is not None:
        query = query.filter(EmailActivity.website_id == website_id)
    if marketing_only:
        query = query.filter(EmailActivity.is_marketing == True)

    items = query.order_by(EmailActivity.received_at.desc()).limit(200).all()
    term = q.lower().strip() if q else None
    results: List[Dict[str, Any]] = []
    for item in items:
        if term and not (
            term in item.sender.lower()
            or term in item.sender_domain.lower()
            or term in item.subject.lower()
        ):
            continue
        results.append({
            "id": item.id,
            "account_id": item.account_id,
            "website_id": item.website_id,
            "sender": item.sender,
            "sender_domain": item.sender_domain,
            "subject": item.subject,
            "received_at": item.received_at.isoformat(),
            "category": item.category,
            "is_marketing": item.is_marketing,
            "third_party_indicators": item.third_party_indicators or [],
            "snippet": item.snippet,
        })
    return results


@router.post("/activity/ingest", status_code=status.HTTP_201_CREATED)
def ingest_email_metadata(
    req: EmailIngestRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Ingest authorized email metadata for classification and website discovery."""
    cls = classify_email(req.sender, req.subject, req.snippet or "")
    site = _upsert_discovered_website(
        db=db,
        user_id=current_user.id,
        associated_email=current_user.email,
        domain=cls["sender_domain"],
        website_name=cls["website_name"],
        discovery_status=cls["discovery_status"],
        confidence=cls["confidence"],
        evidence_note=f"Ingested {cls['category']} email: {req.subject[:120]}",
    )

    if not site and cls["sender_domain"] != "unknown":
        site = db.query(MonitoredWebsite).filter(
            MonitoredWebsite.user_id == current_user.id,
            MonitoredWebsite.domain == cls["sender_domain"],
        ).first()

    activity = EmailActivity(
        user_id=current_user.id,
        website_id=site.id if site else None,
        sender=req.sender.strip(),
        sender_domain=cls["sender_domain"],
        subject=req.subject.strip(),
        received_at=req.received_at or datetime.now(timezone.utc),
        category=cls["category"],
        is_marketing=cls["is_marketing"],
        third_party_indicators=cls["third_party_indicators"],
        snippet=(req.snippet or "")[:1000],
    )
    db.add(activity)
    db.commit()
    db.refresh(activity)

    if site:
        db.refresh(site)
        evaluate_website_usage(site, db, create_alert=True)

    return {
        "activity_id": activity.id,
        "category": activity.category,
        "is_marketing": activity.is_marketing,
        "third_party_indicators": activity.third_party_indicators,
        "discovered_website_id": site.id if site else None,
        "registration_status": site.registration_status if site else None,
        "usage_verdict": site.usage_verdict if site else None,
    }
