"""SQLite storage and per-request database sessions."""

from datetime import datetime, timezone
from os import getenv
from pathlib import Path

from sqlalchemy import Float, Integer, String, Text, create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

DATABASE_PATH = Path(__file__).with_name("contextguard.sqlite3").resolve()
DATABASE_URL = getenv("DATABASE_URL") or URL.create("sqlite", database=str(DATABASE_PATH))
engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    pass


class AnalysisRecord(Base):
    """One completed analysis of a valid request."""

    __tablename__ = "analysis_records"

    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[str] = mapped_column(
        String(32), default=lambda: datetime.now(timezone.utc).isoformat()
    )
    claim: Mapped[str] = mapped_column(Text)
    source: Mapped[str] = mapped_column(Text)
    mode: Mapped[str] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(32))
    category: Mapped[str | None] = mapped_column(String(64))
    evidence: Mapped[str | None] = mapped_column(Text)
    explanation: Mapped[str] = mapped_column(Text)
    score: Mapped[int | None] = mapped_column(Integer)
    confidence: Mapped[float | None] = mapped_column(Float)
    nli_label: Mapped[str | None] = mapped_column(String(32))
    similarity: Mapped[float | None] = mapped_column(Float)


def create_tables() -> None:
    Base.metadata.create_all(bind=engine)


def get_db():
    """Open a session for one request and close it afterwards."""
    with SessionLocal() as db:
        yield db
