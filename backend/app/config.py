import os

# Disable SQLAlchemy C extensions to ensure pure-Python execution under strict Windows Application Control
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"

from pathlib import Path
from dotenv import load_dotenv

env_path = Path(__file__).resolve().parent.parent / ".env"
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
IS_PRODUCTION = ENVIRONMENT in ("prod", "production")

LLM_BASE_URL = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
LLM_API_KEY = os.getenv("LLM_API_KEY", "").strip()
LLM_MODEL = os.getenv("LLM_MODEL", "gpt-4o-mini").strip()
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "openai").lower().strip()  # openai | ollama

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./consentdrift.db")

raw_jwt_secret = os.getenv("JWT_SECRET", "").strip()
if not raw_jwt_secret:
    if ENVIRONMENT not in ("dev", "development", "test", "testing"):
        raise RuntimeError("JWT_SECRET environment variable is missing outside development mode.")
    JWT_SECRET = "consentdrift-dev-secret-key-32-chars-long-do-not-use-in-prod"
else:
    JWT_SECRET = raw_jwt_secret

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 15
REFRESH_TOKEN_EXPIRE_DAYS = 7

COOKIE_SECURE = os.getenv("COOKIE_SECURE", "true" if IS_PRODUCTION else "false").lower() == "true"
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
CORS_ORIGINS = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if o.strip()
]

# Optional SMTP settings for real password reset email delivery
SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip()
SMTP_FROM = os.getenv("SMTP_FROM", "no-reply@consentdrift.local").strip()

# Google OAuth 2.0 (Gmail Read-Only) & Token Encryption
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "").strip()
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "").strip()
GOOGLE_REDIRECT_URI = os.getenv(
    "GOOGLE_REDIRECT_URI",
    "http://localhost:8000/api/emails/gmail/callback"
).strip()
TOKEN_ENCRYPTION_KEY = os.getenv("TOKEN_ENCRYPTION_KEY", "").strip() or JWT_SECRET
