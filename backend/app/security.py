import base64
import hashlib
import hmac
import ipaddress
import secrets
import socket
import time
from urllib.parse import urlparse
from fastapi import HTTPException, status
from app.config import TOKEN_ENCRYPTION_KEY, JWT_SECRET


def _derive_keys(purpose: bytes) -> tuple[bytes, bytes]:
    master = hashlib.sha256(TOKEN_ENCRYPTION_KEY.encode("utf-8")).digest()
    enc_key = hashlib.sha256(master + b":enc:" + purpose).digest()
    mac_key = hashlib.sha256(master + b":mac:" + purpose).digest()
    return enc_key, mac_key


def _keystream(enc_key: bytes, nonce: bytes, length: int) -> bytes:
    blocks = []
    counter = 0
    total = 0
    while total < length:
        block = hashlib.sha256(enc_key + nonce + counter.to_bytes(4, "big")).digest()
        blocks.append(block)
        total += len(block)
        counter += 1
    return b"".join(blocks)[:length]


def encrypt_secret(plaintext: str) -> str:
    """Authenticated symmetric encryption for stored OAuth tokens."""
    if not plaintext:
        return ""
    enc_key, mac_key = _derive_keys(b"oauth_token")
    nonce = secrets.token_bytes(16)
    pt_bytes = plaintext.encode("utf-8")
    stream = _keystream(enc_key, nonce, len(pt_bytes))
    ct = bytes(a ^ b for a, b in zip(pt_bytes, stream))
    tag = hmac.new(mac_key, nonce + ct, hashlib.sha256).digest()
    return base64.urlsafe_b64encode(nonce + tag + ct).decode("ascii")


def decrypt_secret(token_enc: str) -> str:
    """Decrypt and verify integrity of stored OAuth tokens."""
    if not token_enc:
        return ""
    try:
        raw = base64.urlsafe_b64decode(token_enc.encode("ascii"))
        nonce, tag, ct = raw[:16], raw[16:48], raw[48:]
        enc_key, mac_key = _derive_keys(b"oauth_token")
        expected_tag = hmac.new(mac_key, nonce + ct, hashlib.sha256).digest()
        if not hmac.compare_digest(tag, expected_tag):
            raise ValueError("MAC mismatch")
        stream = _keystream(enc_key, nonce, len(ct))
        pt = bytes(a ^ b for a, b in zip(ct, stream))
        return pt.decode("utf-8")
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to decrypt stored credential."
        )


def sign_oauth_state(user_id: int) -> str:
    """Generate an HMAC-signed OAuth state token bound to user_id."""
    ts = str(int(time.time()))
    nonce = secrets.token_hex(8)
    payload = f"{user_id}:{ts}:{nonce}"
    sig = hmac.new(JWT_SECRET.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()
    raw = f"{payload}:{sig}"
    return base64.urlsafe_b64encode(raw.encode("utf-8")).decode("ascii")


def verify_oauth_state(state: str, max_age_seconds: int = 600) -> int:
    """Verify OAuth state signature and expiry; returns user_id."""
    try:
        decoded = base64.urlsafe_b64decode(state.encode("ascii")).decode("utf-8")
        user_id_str, ts_str, nonce, sig = decoded.split(":", 3)
        payload = f"{user_id_str}:{ts_str}:{nonce}"
        expected = hmac.new(JWT_SECRET.encode("utf-8"), payload.encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            raise ValueError("Invalid state signature")
        if int(time.time()) - int(ts_str) > max_age_seconds:
            raise ValueError("State expired")
        return int(user_id_str)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired OAuth state.")


def validate_safe_url(url: str) -> str:
    """
    SSRF guard for public privacy policy retrieval.
    Allows only http/https and blocks localhost, private, loopback, and link-local IPs.
    """
    parsed = urlparse(url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise HTTPException(status_code=400, detail="Only valid http(s) URLs are supported.")

    hostname = parsed.hostname
    if not hostname:
        raise HTTPException(status_code=400, detail="Invalid URL hostname.")

    lower_host = hostname.lower()
    if lower_host in ("localhost", "127.0.0.1", "::1") or lower_host.endswith(".local"):
        raise HTTPException(status_code=400, detail="Access to local or internal network addresses is blocked.")

    try:
        infos = socket.getaddrinfo(hostname, None)
        for info in infos:
            ip_str = info[4][0]
            ip_obj = ipaddress.ip_address(ip_str)
            if (
                ip_obj.is_private
                or ip_obj.is_loopback
                or ip_obj.is_link_local
                or ip_obj.is_multicast
                or ip_obj.is_reserved
                or ip_obj.is_unspecified
            ):
                raise HTTPException(status_code=400, detail="Target host resolves to a restricted network address.")
    except HTTPException:
        raise
    except socket.gaierror:
        raise HTTPException(status_code=400, detail=f"Could not resolve hostname: {hostname}")

    return url.strip()
