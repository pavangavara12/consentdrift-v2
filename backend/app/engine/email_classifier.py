import re
from typing import Dict, Any, List, Optional


def extract_domain(sender: str) -> str:
    """Extract lowercase domain from an email sender string like 'Name <user@domain.com>'."""
    if not sender:
        return "unknown"
    match = re.search(r"@([A-Za-z0-9.-]+\.[A-Za-z]{2,})", sender)
    if match:
        return match.group(1).lower().strip(".")
    return "unknown"


def domain_to_name(domain: str) -> str:
    """Convert a domain like 'mail.example.com' to a clean display name."""
    parts = [p for p in domain.split(".") if p and p not in ("mail", "email", "noreply", "notify", "notifications", "www")]
    if not parts:
        return domain
    return parts[0].capitalize()


REGISTRATION_PATTERNS = [
    r"\bwelcome\s+to\b",
    r"\baccount\s+(?:created|registered|activated|setup)\b",
    r"\bthank\s+you\s+for\s+(?:registering|signing\s+up|joining)\b",
    r"\bsubscription\s+confirmed\b",
]
VERIFICATION_PATTERNS = [
    r"\bverify\s+your\s+(?:email|account)\b",
    r"\bemail\s+verification\b",
    r"\bconfirm\s+your\s+(?:email|registration|account)\b",
    r"\bone[- ]time\s+passcode\b",
    r"\bverification\s+code\b",
]
SECURITY_PATTERNS = [
    r"\bpassword\s+reset\b",
    r"\breset\s+your\s+password\b",
    r"\bsecurity\s+alert\b",
    r"\bnew\s+sign[- ]in\b",
    r"\btwo[- ]factor\b",
]
TRANSACTIONAL_PATTERNS = [
    r"\breceipt\b",
    r"\binvoice\b",
    r"\border\s+(?:confirmed|confirmation|shipped)\b",
    r"\bpayment\s+(?:received|processed)\b",
    r"\bstatement\s+ready\b",
]
PROMOTIONAL_PATTERNS = [
    r"\b\d+%\s+off\b",
    r"\bspecial\s+offer\b",
    r"\blimited\s+time\b",
    r"\bsale\b",
    r"\bdiscount\b",
    r"\bpromo(?:tion|tional)?\b",
]
NEWSLETTER_PATTERNS = [
    r"\bnewsletter\b",
    r"\bweekly\s+digest\b",
    r"\bmonthly\s+roundup\b",
]
MARKETING_PATTERNS = [
    r"\bunsubscribe\b",
    r"\bmarketing\b",
    r"\bpartner\s+offers\b",
    r"\bsponsored\b",
]

THIRD_PARTY_MARKERS = [
    "sendgrid", "mailchimp", "hubspot", "klaviyo", "marketo",
    "salesforce", "mailgun", "constantcontact", "partner", "affiliate", "sponsored"
]


def classify_email(sender: str, subject: str, snippet: str = "") -> Dict[str, Any]:
    """
    Classify authorized email metadata into category, marketing flag,
    third-party indicators, and whether it supports website discovery.
    Never treats unrelated marketing emails as confirmed registrations.
    """
    combined = f"{subject} {snippet}".lower()
    sender_lower = (sender or "").lower()
    domain = extract_domain(sender)

    category = "unknown"
    is_marketing = False
    discovery_status: Optional[str] = None
    confidence = 0.0

    if any(re.search(p, combined) for p in VERIFICATION_PATTERNS):
        category = "verification"
        discovery_status = "CONFIRMED"
        confidence = 0.95
    elif any(re.search(p, combined) for p in REGISTRATION_PATTERNS):
        category = "registration"
        discovery_status = "CONFIRMED"
        confidence = 0.92
    elif any(re.search(p, combined) for p in SECURITY_PATTERNS):
        category = "security"
        discovery_status = "CONFIRMED"
        confidence = 0.90
    elif any(re.search(p, combined) for p in TRANSACTIONAL_PATTERNS):
        category = "transactional"
        discovery_status = "POSSIBLE"
        confidence = 0.70
    elif any(re.search(p, combined) for p in NEWSLETTER_PATTERNS):
        category = "newsletter"
        is_marketing = True
    elif any(re.search(p, combined) for p in PROMOTIONAL_PATTERNS):
        category = "promotional"
        is_marketing = True
    elif any(re.search(p, combined) for p in MARKETING_PATTERNS):
        category = "marketing"
        is_marketing = True

    indicators: List[str] = [
        m for m in THIRD_PARTY_MARKERS
        if m in combined or m in sender_lower
    ]

    return {
        "sender_domain": domain,
        "website_name": domain_to_name(domain),
        "category": category,
        "is_marketing": is_marketing,
        "third_party_indicators": indicators,
        "discovery_status": discovery_status,
        "confidence": confidence,
    }
