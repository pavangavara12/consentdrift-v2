import asyncio
import os
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"

from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from fastapi import FastAPI, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from app.db import Base, engine, get_db, SessionLocal, ensure_sqlite_columns
from app import models
from app.config import LLM_API_KEY, LLM_MODEL, CORS_ORIGINS, ENVIRONMENT
from app.schemas import HealthResponse
from app.seed import seed_database
from app.auth import get_current_user

# Create database tables & apply safe column migrations
Base.metadata.create_all(bind=engine)
ensure_sqlite_columns()


async def _background_email_sync_loop():
    """Periodically sync connected Gmail accounts that have auto_sync_enabled=True."""
    from app.routers.emails import run_gmail_sync_for_account
    while True:
        try:
            await asyncio.sleep(120)
            db = SessionLocal()
            try:
                now = datetime.now(timezone.utc)
                accounts = db.query(models.ConnectedEmailAccount).filter(
                    models.ConnectedEmailAccount.status == "connected",
                    models.ConnectedEmailAccount.auto_sync_enabled == True,
                ).all()
                for acc in accounts:
                    if acc.last_synced_at:
                        due = acc.last_synced_at.replace(tzinfo=timezone.utc) + timedelta(minutes=acc.sync_interval_minutes or 60)
                        if now < due:
                            continue
                    try:
                        run_gmail_sync_for_account(acc, db, max_results=20)
                    except Exception:
                        pass
            finally:
                db.close()
        except asyncio.CancelledError:
            break
        except Exception:
            await asyncio.sleep(60)


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = None
    if ENVIRONMENT not in ("test", "testing"):
        task = asyncio.create_task(_background_email_sync_loop())
    try:
        yield
    finally:
        if task:
            task.cancel()


app = FastAPI(
    title="ConsentDrift API",
    description="Privacy Purpose Drift Detection Platform",
    version="2.0.0",
    lifespan=lifespan,
)

# CORS configuration for frontend and extensions
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=r"^chrome-extension://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred."}
    )

@app.get("/api/health", response_model=HealthResponse)
def health_check():
    mode = "hybrid" if bool(LLM_API_KEY) else "rules-only"
    return HealthResponse(
        status="ok",
        mode=mode,
        llm_available=bool(LLM_API_KEY),
        llm_model=LLM_MODEL if bool(LLM_API_KEY) else None
    )

@app.post("/api/seed")
def seed_endpoint(request: Request, db: Session = Depends(get_db)):
    target_user = None
    try:
        target_user = get_current_user(request=request, db=db)
    except Exception:
        target_user = None

    result = seed_database(db=db, target_user=target_user)
    return result

from app.routers import (
    auth, playground, consents, evidence, analyses,
    alerts, drafts, notifications, analytics, account, eval_api,
    emails, websites, blocked_senders
)

app.include_router(auth.router)
app.include_router(playground.router)
app.include_router(consents.router)
app.include_router(evidence.router)
app.include_router(analyses.router)
app.include_router(alerts.router)
app.include_router(drafts.router)
app.include_router(notifications.router)
app.include_router(analytics.router)
app.include_router(account.router)
app.include_router(eval_api.router)
app.include_router(emails.router)
app.include_router(websites.router)
app.include_router(blocked_senders.router)
