from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker
from app.config import DATABASE_URL

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def ensure_sqlite_columns():
    """Safely add new columns to existing SQLite tables without losing data."""
    if not DATABASE_URL.startswith("sqlite"):
        return
    migrations = [
        ("connected_email_accounts", "auto_sync_enabled", "BOOLEAN NOT NULL DEFAULT 1"),
        ("connected_email_accounts", "sync_interval_minutes", "INTEGER NOT NULL DEFAULT 60"),
        ("monitored_websites", "usage_verdict", "VARCHAR(60) NOT NULL DEFAULT 'UNVERIFIED'"),
        ("monitored_websites", "usage_summary", "TEXT"),
    ]
    with engine.begin() as conn:
        for table, col, ddl in migrations:
            info = conn.execute(text(f"PRAGMA table_info({table})")).fetchall()
            if not info:
                continue
            existing_cols = {row[1] for row in info}
            if col not in existing_cols:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}"))

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
