import os
os.environ["ENVIRONMENT"] = "test"

from fastapi.testclient import TestClient
from app.main import app
from app.db import Base, engine

Base.metadata.create_all(bind=engine)
client = TestClient(app)


def _register_and_login(email: str, password: str = "TestPass123!"):
    reg = client.post("/api/auth/register", json={
        "full_name": "Test User",
        "email": email,
        "password": password,
    })
    assert reg.status_code in (201, 400)
    if reg.status_code == 400:
        login = client.post("/api/auth/login", json={"email": email, "password": password})
        assert login.status_code == 200
    return client


def test_refresh_token_rotation_and_reuse_detection():
    c = TestClient(app)
    res = c.post("/api/auth/register", json={
        "full_name": "Rotator",
        "email": "rotator_test@example.com",
        "password": "Password123!"
    })
    if res.status_code == 400:
        res = c.post("/api/auth/login", json={"email": "rotator_test@example.com", "password": "Password123!"})
    assert res.status_code == 200 or res.status_code == 201
    old_refresh = c.cookies.get("refresh_token")
    assert old_refresh

    # Rotate once
    r1 = c.post("/api/auth/refresh")
    assert r1.status_code == 200
    new_refresh = c.cookies.get("refresh_token")
    assert new_refresh and new_refresh != old_refresh

    # Reusing the old refresh token should be rejected
    c_old = TestClient(app)
    c_old.cookies.set("refresh_token", old_refresh)
    r_reuse = c_old.post("/api/auth/refresh")
    assert r_reuse.status_code == 401


def test_profile_update_and_consent_edit_search():
    c = TestClient(app)
    res = c.post("/api/auth/register", json={
        "full_name": "Editor User",
        "email": "editor_test@example.com",
        "password": "Password123!"
    })
    if res.status_code == 400:
        c.post("/api/auth/login", json={"email": "editor_test@example.com", "password": "Password123!"})

    # Update profile
    p = c.patch("/api/auth/me", json={"full_name": "Updated Name", "phone": "+1-555-0199"})
    assert p.status_code == 200
    assert p.json()["full_name"] == "Updated Name"
    assert p.json()["phone"] == "+1-555-0199"

    # Create consent
    cr = c.post("/api/consents", json={
        "organisation": "EduOrg",
        "service_name": "Scholarship Portal",
        "original_purpose": "Evaluate scholarship application.",
        "data_categories": ["email", "academic_records"],
        "source_type": "official_text"
    })
    assert cr.status_code == 201
    cid = cr.json()["id"]

    # Edit consent
    up = c.patch(f"/api/consents/{cid}", json={"service_name": "Scholarship Portal v2"})
    assert up.status_code == 200
    assert up.json()["service_name"] == "Scholarship Portal v2"

    # Search consent
    sr = c.get("/api/consents?q=Scholarship")
    assert sr.status_code == 200
    assert any(item["id"] == cid for item in sr.json())


def test_evidence_duplicate_detection_alert_dedup_and_policy_diff():
    c = TestClient(app)
    res = c.post("/api/auth/register", json={
        "full_name": "Policy Tester",
        "email": "policy_test@example.com",
        "password": "Password123!"
    })
    if res.status_code == 400:
        c.post("/api/auth/login", json={"email": "policy_test@example.com", "password": "Password123!"})

    cr = c.post("/api/consents", json={
        "organisation": "ShopCorp",
        "service_name": "ShopApp",
        "original_purpose": "Process product orders and delivery.",
        "data_categories": ["email", "address"],
        "source_type": "official_text"
    })
    cid = cr.json()["id"]

    ev_text = (
        "We process your order details for delivery. "
        "We may also share your email address with advertising partners for promotional campaigns."
    )
    e1 = c.post("/api/evidence", json={
        "consent_id": cid,
        "title": "Policy v1",
        "evidence_type": "policy",
        "content": ev_text
    })
    assert e1.status_code == 201
    assert e1.json()["is_duplicate"] is False
    ev1_id = e1.json()["evidence_id"]
    analysis_id = e1.json()["analysis"]["id"]

    # Verify integrity endpoint
    ver = c.get(f"/api/evidence/{ev1_id}/verify")
    assert ver.status_code == 200
    assert ver.json()["integrity_status"] == "unchanged"

    # Submit exact duplicate
    e2 = c.post("/api/evidence", json={
        "consent_id": cid,
        "title": "Policy v1 copy",
        "evidence_type": "policy",
        "content": ev_text
    })
    assert e2.status_code == 201
    assert e2.json()["is_duplicate"] is True

    # Ensure only 1 open alert was created for this consent & hash
    alerts = c.get("/api/alerts").json()
    matching_alerts = [a for a in alerts if a["consent_id"] == cid]
    assert len(matching_alerts) == 1

    # Submit modified policy v2 and test policy-diff
    ev2_text = (
        "We process your order details for express delivery. "
        "We may also share your email address with advertising partners for promotional campaigns. "
        "We retain your account data indefinitely for analytics."
    )
    e3 = c.post("/api/evidence", json={
        "consent_id": cid,
        "title": "Policy v2",
        "evidence_type": "policy",
        "content": ev2_text
    })
    assert e3.status_code == 201
    ev2_id = e3.json()["evidence_id"]

    diff = c.post(f"/api/consents/{cid}/policy-diff", json={
        "evidence_id_1": ev1_id,
        "evidence_id_2": ev2_id
    })
    assert diff.status_code == 200
    djson = diff.json()
    assert djson["textual_differences"]["added_count"] >= 1
    assert "RETENTION_CHANGE" in djson["inferred_implications"]["new_processing_purposes"]

    # Test new clarification template
    draft = c.post(f"/api/analyses/{analysis_id}/clarification", json={"template": "data_sharing"})
    assert draft.status_code == 201
    assert draft.json()["template"] == "data_sharing"
    assert "Third-Party Data Sharing" in draft.json()["subject"]
