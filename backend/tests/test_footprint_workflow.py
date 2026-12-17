import os
os.environ["ENVIRONMENT"] = "test"

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from app.main import app
from app.db import Base, engine
from app.security import encrypt_secret, decrypt_secret, sign_oauth_state, verify_oauth_state, validate_safe_url
from app.engine.email_classifier import classify_email

Base.metadata.create_all(bind=engine)


def test_token_encryption_and_oauth_state():
    secret = "ya29.a0AfH6SMC_sample_oauth_token"
    enc = encrypt_secret(secret)
    assert enc != secret
    assert decrypt_secret(enc) == secret

    state = sign_oauth_state(42)
    assert verify_oauth_state(state) == 42


def test_ssrf_guard_blocks_internal_urls():
    for bad_url in [
        "http://127.0.0.1:8000/secret",
        "http://localhost/admin",
        "http://169.254.169.254/latest/meta-data/",
        "http://10.0.0.1/internal",
        "file:///etc/passwd",
    ]:
        with pytest.raises(HTTPException):
            validate_safe_url(bad_url)


def test_email_classifier_prevents_false_marketing_registrations():
    reg = classify_email("welcome@acme.com", "Welcome to Acme Portal", "Thank you for registering.")
    assert reg["category"] == "registration"
    assert reg["discovery_status"] == "CONFIRMED"

    mkt = classify_email("deals@promo-blast.com", "50% off special offer!", "Click to unsubscribe from marketing.")
    assert mkt["is_marketing"] is True
    assert mkt["discovery_status"] is None


def test_full_footprint_workflow_api():
    c = TestClient(app)
    res = c.post("/api/auth/register", json={
        "full_name": "Footprint User",
        "email": "footprint_test@example.com",
        "password": "Password123!"
    })
    if res.status_code == 400:
        c.post("/api/auth/login", json={"email": "footprint_test@example.com", "password": "Password123!"})

    # 1. Email accounts status
    acc = c.get("/api/emails/accounts")
    assert acc.status_code == 200
    assert "oauth_configured" in acc.json()

    # 2. Ingest registration email -> discovers CONFIRMED website
    ing_reg = c.post("/api/emails/activity/ingest", json={
        "sender": "Account Team <noreply@horizon-edu.org>",
        "subject": "Verify your email for Horizon Scholarship",
        "snippet": "Please verify your email address to complete registration."
    })
    assert ing_reg.status_code == 201
    assert ing_reg.json()["registration_status"] == "CONFIRMED"
    site_id = ing_reg.json()["discovered_website_id"]
    assert site_id is not None

    # 3. Ingest marketing email -> does NOT create a false registration
    ing_mkt = c.post("/api/emails/activity/ingest", json={
        "sender": "Promo <offers@random-ads.net>",
        "subject": "50% off limited time sale",
        "snippet": "Unsubscribe anytime."
    })
    assert ing_mkt.status_code == 201
    assert ing_mkt.json()["discovered_website_id"] is None

    # 4. Analyze pasted policy v1 and v2 on website
    p1 = c.post(f"/api/websites/{site_id}/analyze-policy", json={
        "policy_text": "We collect your email address and academic records to process your scholarship application."
    })
    assert p1.status_code == 200
    v1_id = p1.json()["version_id"]

    p2 = c.post(f"/api/websites/{site_id}/analyze-policy", json={
        "policy_text": (
            "We collect your email address and academic records to process your scholarship application. "
            "We may also share your email address with advertising partners for promotional campaigns."
        )
    })
    assert p2.status_code == 200
    v2_id = p2.json()["version_id"]
    assert "THIRD_PARTY_SHARING" in p2.json()["diff_from_previous"]["new_signals"]

    # 5. Compare policy versions
    cmp_res = c.post(f"/api/websites/{site_id}/compare-policies", json={
        "version_id_1": v1_id,
        "version_id_2": v2_id
    })
    assert cmp_res.status_code == 200
    assert cmp_res.json()["diff"]["added_count"] >= 1

    # 6. Run mismatch analysis
    an = c.post(f"/api/websites/{site_id}/analyze")
    assert an.status_code == 200
    assert an.json()["analysis"]["risk"] == "HIGH"

    # 7. Blocked senders
    blk = c.post("/api/blocked-senders", json={
        "sender_email_or_domain": "offers@random-ads.net",
        "reason": "Unsolicited marketing"
    })
    assert blk.status_code == 201
    blk_id = blk.json()["id"]

    blk_list = c.get("/api/blocked-senders")
    assert blk_list.status_code == 200
    assert any(s["id"] == blk_id for s in blk_list.json()["senders"])

    del_blk = c.delete(f"/api/blocked-senders/{blk_id}")
    assert del_blk.status_code == 200

    # 8. Extended analytics & data-sharing graph
    stats = c.get("/api/analytics")
    assert stats.status_code == 200
    assert stats.json()["summary"]["websites_identified"] >= 1
    assert stats.json()["summary"]["policies_analyzed"] >= 2

    graph = c.get("/api/analytics/data-sharing")
    assert graph.status_code == 200
    gjson = graph.json()
    assert any(n["type"] == "website" for n in gjson["nodes"])
    assert any(e["relationship_type"] == "policy_disclosed" for e in gjson["edges"])

    # 9. Automatic .eml import without entering website name manually
    eml_bytes = (
        b"From: Welcome Team <welcome@scholarhub.org>\r\n"
        b"Subject: Welcome to ScholarHub - Account Created\r\n"
        b"Content-Type: text/plain; charset=utf-8\r\n\r\n"
        b"Thank you for registering on ScholarHub. We may share your email with advertising partners.\r\n"
    )
    imp = c.post(
        "/api/emails/import-eml",
        files={"files": ("welcome.eml", eml_bytes, "message/rfc822")}
    )
    assert imp.status_code == 201
    ij = imp.json()
    assert ij["emails_processed"] == 1
    assert any(w["domain"] == "scholarhub.org" and w["registration_status"] == "CONFIRMED" for w in ij["websites_discovered"])

    # 10. Verify external-purpose verdict and persisted alert creation
    scholar_site = next(w for w in ij["websites_discovered"] if w["domain"] == "scholarhub.org")
    assert scholar_site["usage_verdict"] in ("EXTERNAL_USE_DISCLOSED", "POTENTIAL_EXTERNAL_USE")
    alerts_res = c.get("/api/alerts")
    assert alerts_res.status_code == 200
    assert any(
        "scholarhub.org" in (
            (a.get("service_name") or "") + " " + (a.get("organisation") or "") + " " + (a.get("notes") or "")
        ).lower()
        for a in alerts_res.json()
    )
