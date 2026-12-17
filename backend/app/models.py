from datetime import datetime, timezone
from sqlalchemy import (
    Column, Integer, String, Text, DateTime, Date, ForeignKey, JSON, Boolean, Float
)
from sqlalchemy.orm import relationship
from app.db import Base

def utc_now():
    return datetime.now(timezone.utc)

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    phone = Column(String(50), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    consents = relationship("ConsentRecord", back_populates="user", cascade="all, delete-orphan")
    evidence = relationship("Evidence", back_populates="user", cascade="all, delete-orphan")
    analyses = relationship("Analysis", back_populates="user", cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="user", cascade="all, delete-orphan")
    drafts = relationship("ComplaintDraft", back_populates="user", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")
    reset_tokens = relationship("PasswordResetToken", back_populates="user", cascade="all, delete-orphan")
    refresh_tokens = relationship("RefreshToken", back_populates="user", cascade="all, delete-orphan")
    email_accounts = relationship("ConnectedEmailAccount", back_populates="user", cascade="all, delete-orphan")
    websites = relationship("MonitoredWebsite", back_populates="user", cascade="all, delete-orphan")
    email_activities = relationship("EmailActivity", back_populates="user", cascade="all, delete-orphan")
    blocked_senders = relationship("BlockedSender", back_populates="user", cascade="all, delete-orphan")

class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(64), nullable=False, unique=True, index=True)
    jti = Column(String(64), nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="refresh_tokens")

class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    token_hash = Column(String(64), nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="reset_tokens")

class ConsentRecord(Base):
    __tablename__ = "consent_records"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    organisation = Column(String(255), nullable=False)
    service_name = Column(String(255), nullable=False)
    original_purpose = Column(Text, nullable=False)
    original_consent_text = Column(Text, nullable=True)
    data_categories = Column(JSON, default=list, nullable=False)
    source_type = Column(String(50), nullable=False, default="official_text")
    consent_date = Column(Date, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="consents")
    evidence = relationship("Evidence", back_populates="consent", cascade="all, delete-orphan", order_by="Evidence.submitted_at.desc()")
    analyses = relationship("Analysis", back_populates="consent", cascade="all, delete-orphan", order_by="Analysis.created_at.desc()")
    alerts = relationship("Alert", back_populates="consent", cascade="all, delete-orphan")
    drafts = relationship("ComplaintDraft", back_populates="consent", cascade="all, delete-orphan")

class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    consent_id = Column(Integer, ForeignKey("consent_records.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    evidence_type = Column(String(50), nullable=False)  # email | policy | notification | sms | other
    content = Column(Text, nullable=False)
    source = Column(String(500), nullable=True)
    file_name = Column(String(255), nullable=True)
    content_hash = Column(String(64), nullable=False, index=True)  # SHA-256 hex
    submitted_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="evidence")
    consent = relationship("ConsentRecord", back_populates="evidence")
    analyses = relationship("Analysis", back_populates="evidence", cascade="all, delete-orphan", order_by="Analysis.created_at.desc()")

class Analysis(Base):
    __tablename__ = "analyses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    evidence_id = Column(Integer, ForeignKey("evidence.id", ondelete="CASCADE"), nullable=False, index=True)
    consent_id = Column(Integer, ForeignKey("consent_records.id", ondelete="CASCADE"), nullable=False, index=True)
    mode = Column(String(50), nullable=False)  # rules-only | hybrid
    risk = Column(String(50), nullable=False)  # LOW | MEDIUM | HIGH | INSUFFICIENT_EVIDENCE
    score = Column(Integer, nullable=False, default=0)  # 0 to 100
    score_breakdown = Column(JSON, default=dict, nullable=False)  # signals, weights, formula
    highlight_spans = Column(JSON, default=list, nullable=False)  # list of [start, end]
    original_purposes = Column(JSON, default=list, nullable=False)
    new_purposes = Column(JSON, default=list, nullable=False)
    data_categories_affected = Column(JSON, default=list, nullable=False)
    third_party_sharing = Column(String(20), nullable=False, default="unclear")
    evidence_quotes = Column(JSON, default=list, nullable=False)
    rule_signals = Column(JSON, default=list, nullable=False)
    explanation = Column(Text, nullable=False)
    recommended_action = Column(Text, nullable=False)
    statement_labels = Column(JSON, default=dict, nullable=False)
    warnings = Column(JSON, default=list, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="analyses")
    consent = relationship("ConsentRecord", back_populates="analyses")
    evidence = relationship("Evidence", back_populates="analyses")
    alerts = relationship("Alert", back_populates="analysis", cascade="all, delete-orphan")
    drafts = relationship("ComplaintDraft", back_populates="analysis", cascade="all, delete-orphan")

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    analysis_id = Column(Integer, ForeignKey("analyses.id", ondelete="CASCADE"), nullable=False, index=True)
    consent_id = Column(Integer, ForeignKey("consent_records.id", ondelete="CASCADE"), nullable=False, index=True)
    risk = Column(String(50), nullable=False)  # MEDIUM | HIGH
    status = Column(String(50), nullable=False, default="new")  # new | acknowledged | clarification_sent | resolved | dismissed
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    user = relationship("User", back_populates="alerts")
    analysis = relationship("Analysis", back_populates="alerts")
    consent = relationship("ConsentRecord", back_populates="alerts")
    events = relationship("AlertEvent", back_populates="alert", cascade="all, delete-orphan", order_by="AlertEvent.created_at.asc()")

class AlertEvent(Base):
    __tablename__ = "alert_events"

    id = Column(Integer, primary_key=True, index=True)
    alert_id = Column(Integer, ForeignKey("alerts.id", ondelete="CASCADE"), nullable=False, index=True)
    event = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    alert = relationship("Alert", back_populates="events")

class ComplaintDraft(Base):
    __tablename__ = "complaint_drafts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    consent_id = Column(Integer, ForeignKey("consent_records.id", ondelete="CASCADE"), nullable=False, index=True)
    analysis_id = Column(Integer, ForeignKey("analyses.id", ondelete="CASCADE"), nullable=True, index=True)
    template = Column(String(50), nullable=False, default="general")  # general | dpdp | gdpr | ccpa
    subject = Column(String(500), nullable=False)
    body = Column(Text, nullable=False)
    status = Column(String(50), nullable=False, default="draft")  # draft | sent | responded
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    user = relationship("User", back_populates="drafts")
    consent = relationship("ConsentRecord", back_populates="drafts")
    analysis = relationship("Analysis", back_populates="drafts")

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    message = Column(Text, nullable=False)
    link = Column(String(500), nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="notifications")

# ----------------- PRIVACY MONITORING & FOOTPRINT MODELS -----------------

class ConnectedEmailAccount(Base):
    __tablename__ = "connected_email_accounts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(50), nullable=False, default="gmail")
    email_address = Column(String(255), nullable=False, index=True)
    status = Column(String(50), nullable=False, default="connected")  # connected | disconnected | revoked | error
    scopes = Column(String(500), nullable=False, default="https://www.googleapis.com/auth/gmail.readonly")
    access_token_enc = Column(Text, nullable=True)
    refresh_token_enc = Column(Text, nullable=True)
    token_expires_at = Column(DateTime(timezone=True), nullable=True)
    last_synced_at = Column(DateTime(timezone=True), nullable=True)
    auto_sync_enabled = Column(Boolean, default=True, nullable=False)
    sync_interval_minutes = Column(Integer, default=60, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    user = relationship("User", back_populates="email_accounts")
    sync_logs = relationship("SynchronizationLog", back_populates="account", cascade="all, delete-orphan", order_by="SynchronizationLog.started_at.desc()")
    activities = relationship("EmailActivity", back_populates="account", cascade="all, delete-orphan")

class SynchronizationLog(Base):
    __tablename__ = "synchronization_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    account_id = Column(Integer, ForeignKey("connected_email_accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(50), nullable=False, default="completed")  # running | completed | failed
    messages_scanned = Column(Integer, nullable=False, default=0)
    websites_discovered = Column(Integer, nullable=False, default=0)
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    account = relationship("ConnectedEmailAccount", back_populates="sync_logs")

class MonitoredWebsite(Base):
    __tablename__ = "monitored_websites"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    consent_id = Column(Integer, ForeignKey("consent_records.id", ondelete="SET NULL"), nullable=True, index=True)
    website_name = Column(String(255), nullable=False)
    domain = Column(String(255), nullable=False, index=True)
    associated_email = Column(String(255), nullable=True)
    discovery_source = Column(String(50), nullable=False, default="manual")  # gmail_sync | extension | manual
    registration_status = Column(String(50), nullable=False, default="USER_ADDED")  # CONFIRMED | POSSIBLE | USER_ADDED
    confidence = Column(Float, nullable=False, default=1.0)
    registration_evidence = Column(Text, nullable=True)
    privacy_policy_url = Column(String(500), nullable=True)
    policy_status = Column(String(50), nullable=False, default="not_fetched")  # not_fetched | analyzed | needs_review | unreachable
    monitoring_status = Column(String(50), nullable=False, default="active")  # active | paused
    latest_risk = Column(String(50), nullable=True)  # LOW | MEDIUM | HIGH | INSUFFICIENT_EVIDENCE
    usage_verdict = Column(String(60), nullable=False, default="UNVERIFIED")  # POLICY_CONSISTENT | EXTERNAL_USE_DISCLOSED | POTENTIAL_EXTERNAL_USE | UNVERIFIED
    usage_summary = Column(Text, nullable=True)
    first_observed_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    last_observed_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    last_analyzed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="websites")
    policy_versions = relationship("PrivacyPolicyVersion", back_populates="website", cascade="all, delete-orphan", order_by="PrivacyPolicyVersion.fetched_at.desc()")
    email_activities = relationship("EmailActivity", back_populates="website")

class PrivacyPolicyVersion(Base):
    __tablename__ = "privacy_policy_versions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    website_id = Column(Integer, ForeignKey("monitored_websites.id", ondelete="CASCADE"), nullable=False, index=True)
    policy_url = Column(String(500), nullable=False)
    content_hash = Column(String(64), nullable=False, index=True)
    raw_text = Column(Text, nullable=False)
    extracted_summary = Column(JSON, default=dict, nullable=False)
    diff_from_previous = Column(JSON, default=dict, nullable=False)
    fetched_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    website = relationship("MonitoredWebsite", back_populates="policy_versions")

class EmailActivity(Base):
    __tablename__ = "email_activities"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    account_id = Column(Integer, ForeignKey("connected_email_accounts.id", ondelete="CASCADE"), nullable=True, index=True)
    website_id = Column(Integer, ForeignKey("monitored_websites.id", ondelete="SET NULL"), nullable=True, index=True)
    gmail_message_id = Column(String(255), nullable=True, index=True)
    sender = Column(String(500), nullable=False)
    sender_domain = Column(String(255), nullable=False, index=True)
    subject = Column(String(500), nullable=False)
    received_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    category = Column(String(50), nullable=False, default="unknown")  # registration | verification | transactional | marketing | promotional | newsletter | security | unknown
    is_marketing = Column(Boolean, default=False, nullable=False)
    third_party_indicators = Column(JSON, default=list, nullable=False)
    snippet = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    user = relationship("User", back_populates="email_activities")
    account = relationship("ConnectedEmailAccount", back_populates="activities")
    website = relationship("MonitoredWebsite", back_populates="email_activities")

class BlockedSender(Base):
    __tablename__ = "blocked_senders"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    website_id = Column(Integer, ForeignKey("monitored_websites.id", ondelete="SET NULL"), nullable=True, index=True)
    sender_email_or_domain = Column(String(255), nullable=False, index=True)
    reason = Column(Text, nullable=True)
    gmail_filter_id = Column(String(255), nullable=True)
    status = Column(String(50), nullable=False, default="active")  # active | removed
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    removed_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", back_populates="blocked_senders")
