import re
from difflib import SequenceMatcher
from html.parser import HTMLParser
from typing import Dict, Any, List
import httpx
from app.security import validate_safe_url
from app.engine.rules import detect_signals, detect_data_categories
from app.engine.validator import get_rule_quotes


class _TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self._skip_depth = 0
        self._chunks: List[str] = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() in ("script", "style", "noscript", "svg", "head"):
            self._skip_depth += 1

    def handle_endtag(self, tag):
        if tag.lower() in ("script", "style", "noscript", "svg", "head") and self._skip_depth > 0:
            self._skip_depth -= 1
        elif tag.lower() in ("p", "div", "li", "h1", "h2", "h3", "h4", "br", "tr"):
            self._chunks.append("\n")

    def handle_data(self, data):
        if self._skip_depth == 0 and data:
            self._chunks.append(data)

    def get_text(self) -> str:
        raw = "".join(self._chunks)
        lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in raw.splitlines()]
        return "\n".join(ln for ln in lines if ln)


def html_to_text(html: str) -> str:
    parser = _TextExtractor()
    parser.feed(html)
    return parser.get_text()


def fetch_public_policy(url: str) -> str:
    """
    Retrieve a publicly available privacy policy safely with SSRF protection
    on the initial URL and every redirect target.
    """
    safe_url = validate_safe_url(url)

    def _on_response(response: httpx.Response):
        if response.is_redirect and "location" in response.headers:
            next_url = str(response.next_request.url) if response.next_request else response.headers["location"]
            validate_safe_url(next_url)

    headers = {
        "User-Agent": "ConsentDriftPolicyReader/2.0 (+https://consentdrift.local)"
    }
    with httpx.Client(
        timeout=15.0,
        follow_redirects=True,
        max_redirects=5,
        event_hooks={"response": [_on_response]},
    ) as client:
        resp = client.get(safe_url, headers=headers)
        resp.raise_for_status()
        content = resp.text[:2_000_000]
        ctype = resp.headers.get("content-type", "").lower()
        if "html" in ctype or "<html" in content[:500].lower():
            return html_to_text(content)
        return content.strip()


DIMENSION_PATTERNS = {
    "email_collection": [r"\bemail(?:\s+address)?\b"],
    "contact_details": [r"\b(?:full\s+)?name\b", r"\bphone\s+number\b", r"\bpostal\s+address\b"],
    "location": [r"\blocation(?:\s+data)?\b", r"\bGPS\b", r"\bIP\s+address\b"],
    "cookies": [r"\bcookies?\b", r"\btracking\s+technologies\b", r"\bpixels?\b"],
    "advertising": [r"\badvertis(?:ing|ers|ements)\b", r"\btargeted\s+ads?\b"],
    "analytics": [r"\banalytics\b", r"\busage\s+statistics\b"],
    "marketing": [r"\bmarketing\b", r"\bpromotional\b", r"\bnewsletter\b"],
    "data_sharing": [r"\bshare\b", r"\bdisclose\b", r"\bthird[- ]part(?:y|ies)\b"],
    "third_party_processors": [r"\bservice\s+providers?\b", r"\bprocessors?\b", r"\bvendors?\b"],
    "data_brokers": [r"\bdata\s+brokers?\b", r"\bsell\b", r"\bmoneti[sz]e\b"],
    "retention": [r"\bretain\b", r"\bretention\b", r"\bstore\s+(?:your\s+)?data\b"],
    "data_deletion": [r"\bdelet(?:e|ion)\b", r"\berasure\b", r"\bremove\s+your\s+data\b"],
    "consent_withdrawal": [r"\bwithdraw\s+consent\b", r"\bopt[- ]out\b", r"\bunsubscribe\b"],
}


def extract_policy_summary(text: str) -> Dict[str, Any]:
    """Extract structured privacy disclosures and verbatim supporting quotes."""
    lower = text.lower()
    dimensions: Dict[str, bool] = {}
    for key, pats in DIMENSION_PATTERNS.items():
        dimensions[key] = any(re.search(p, lower) for p in pats)

    signals = detect_signals(text)
    categories = detect_data_categories(text)
    quotes, _ = get_rule_quotes(text, signals)

    return {
        "dimensions": dimensions,
        "data_categories": categories,
        "signals": [s["signal"] for s in signals if s["signal"] != "BENIGN_STATUS"],
        "supporting_quotes": quotes[:8],
        "word_count": len(text.split()),
    }


def diff_policy_versions(old_text: str, new_text: str) -> Dict[str, Any]:
    sents1 = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", old_text.strip()) if len(s.strip()) > 10]
    sents2 = [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", new_text.strip()) if len(s.strip()) > 10]

    set1, set2 = set(sents1), set(sents2)
    raw_added = [s for s in sents2 if s not in set1]
    raw_removed = [s for s in sents1 if s not in set2]

    modified = []
    matched_a, matched_r = set(), set()
    for ri, rem in enumerate(raw_removed[:60]):
        best_i, best_r = None, 0.0
        for ai, add in enumerate(raw_added[:60]):
            if ai in matched_a:
                continue
            ratio = SequenceMatcher(None, rem.lower(), add.lower()).ratio()
            if ratio >= 0.58 and ratio > best_r:
                best_r, best_i = ratio, ai
        if best_i is not None:
            matched_r.add(ri)
            matched_a.add(best_i)
            modified.append({"old": rem, "new": raw_added[best_i], "similarity": round(best_r, 2)})

    added = [s for i, s in enumerate(raw_added) if i not in matched_a]
    removed = [s for i, s in enumerate(raw_removed) if i not in matched_r]

    old_sigs = {s["signal"] for s in detect_signals(old_text) if s["signal"] != "BENIGN_STATUS"}
    new_sigs = {s["signal"] for s in detect_signals(new_text) if s["signal"] != "BENIGN_STATUS"}

    return {
        "added_count": len(added),
        "removed_count": len(removed),
        "modified_count": len(modified),
        "added_statements": added[:20],
        "removed_statements": removed[:20],
        "modified_statements": modified[:20],
        "new_signals": sorted(new_sigs - old_sigs),
    }
