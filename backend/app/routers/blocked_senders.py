from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import User, BlockedSender, MonitoredWebsite, ConnectedEmailAccount
from app.auth import get_current_user

router = APIRouter(prefix="/api/blocked-senders", tags=["blocked_senders"])


class BlockSenderRequest(BaseModel):
    sender_email_or_domain: str = Field(..., min_length=3, max_length=255)
    website_id: Optional[int] = None
    reason: Optional[str] = Field(None, max_length=500)


@router.get("")
def list_blocked_senders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    items = db.query(BlockedSender).filter(
        BlockedSender.user_id == current_user.id
    ).order_by(BlockedSender.created_at.desc()).all()

    has_gmail = db.query(ConnectedEmailAccount).filter(
        ConnectedEmailAccount.user_id == current_user.id,
        ConnectedEmailAccount.status == "connected",
    ).first() is not None

    results = []
    for b in items:
        site = db.query(MonitoredWebsite).filter(MonitoredWebsite.id == b.website_id).first() if b.website_id else None
        results.append({
            "id": b.id,
            "sender_email_or_domain": b.sender_email_or_domain,
            "website_id": b.website_id,
            "website_name": site.website_name if site else None,
            "reason": b.reason,
            "gmail_filter_id": b.gmail_filter_id,
            "status": b.status,
            "created_at": b.created_at.isoformat(),
            "removed_at": b.removed_at.isoformat() if b.removed_at else None,
        })

    return {
        "gmail_connected": has_gmail,
        "gmail_blocking_note": (
            "ConsentDrift uses read-only Gmail permissions (gmail.readonly) and does not modify your mailbox directly. "
            "Add senders here to track them and use Gmail's 'Block' or 'Filter messages like these' action in your inbox."
        ),
        "senders": results,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def block_sender(
    req: BlockSenderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    clean = req.sender_email_or_domain.strip().lower()
    existing = db.query(BlockedSender).filter(
        BlockedSender.user_id == current_user.id,
        BlockedSender.sender_email_or_domain == clean,
        BlockedSender.status == "active",
    ).first()
    if existing:
        return {
            "id": existing.id,
            "sender_email_or_domain": existing.sender_email_or_domain,
            "status": existing.status,
            "message": "Sender is already on your block list.",
        }

    entry = BlockedSender(
        user_id=current_user.id,
        website_id=req.website_id,
        sender_email_or_domain=clean,
        reason=req.reason.strip() if req.reason else None,
        status="active",
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return {
        "id": entry.id,
        "sender_email_or_domain": entry.sender_email_or_domain,
        "status": entry.status,
        "created_at": entry.created_at.isoformat(),
    }


@router.delete("/{id}")
def remove_blocked_sender(
    id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    entry = db.query(BlockedSender).filter(
        BlockedSender.id == id,
        BlockedSender.user_id == current_user.id,
    ).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Blocked sender entry not found.")

    entry.status = "removed"
    entry.removed_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Sender removed from active block list."}
