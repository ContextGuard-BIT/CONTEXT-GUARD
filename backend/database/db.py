"""Database schema, startup upgrades, and request sessions."""

from datetime import datetime, timezone
from os import getenv
from pathlib import Path
from uuid import uuid4

from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import JSON, Column, Float, Integer, String, Text, create_engine, inspect, text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from sqlalchemy.pool import QueuePool

DATABASE_PATH = Path(__file__).with_name("contextguard.sqlite3").resolve()
DATABASE_URL = getenv("DATABASE_URL") or URL.create("sqlite", database=str(DATABASE_PATH))


def build_engine(value: str | URL):
    url = make_url(value)
    if url.get_backend_name() == "sqlite" and url.database in {None, "", ":memory:"}:
        # Starlette can use different threads for startup and normal requests.
        url = url.set(
            database=f"file:contextguard-{uuid4().hex}",
            query={"mode": "memory", "cache": "shared", "uri": "true"},
        )
        return create_engine(url, poolclass=QueuePool, connect_args={"check_same_thread": False})
    return create_engine(url, pool_pre_ping=True)


engine = build_engine(DATABASE_URL)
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
    owner_id: Mapped[str | None] = mapped_column(String(128))
    source_url: Mapped[str | None] = mapped_column(Text)
    submitted_url: Mapped[str | None] = mapped_column(Text)
    structured_claim: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    evidence_passages: Mapped[list[dict] | None] = mapped_column(JSON(none_as_null=True))
    evidence_index: Mapped[int | None] = mapped_column(Integer)
    claim_span: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    source_span: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))


def upgrade_history(connection) -> None:
    """Upgrade the starter or previous release without discarding saved rows."""
    inspector = inspect(connection)
    if not inspector.has_table("analysis_records"):
        return

    columns = {column["name"]: column for column in inspector.get_columns("analysis_records")}
    additions = (
        Column("mode", String(16), nullable=False, server_default="legacy"),
        Column("status", String(32), nullable=False, server_default="legacy"),
        Column("evidence", Text),
        Column("owner_id", String(128)),
        Column("source_url", Text),
        Column("submitted_url", Text),
        Column("structured_claim", JSON),
        Column("evidence_passages", JSON),
        Column("evidence_index", Integer),
        Column("claim_span", JSON),
        Column("source_span", JSON),
    )
    missing = [column for column in additions if column.name not in columns]
    required = [
        name for name in ("score", "category", "confidence")
        if name in columns and not columns[name]["nullable"]
    ]
    if not missing and not required:
        return
    operations = Operations(MigrationContext.configure(connection))
    with operations.batch_alter_table("analysis_records") as batch:
        for column in missing:
            batch.add_column(column)
        for name in required:
            batch.alter_column(name, existing_type=columns[name]["type"], nullable=True)


def create_tables() -> None:
    with engine.begin() as connection:
        if connection.dialect.name == "sqlite":
            connection.exec_driver_sql("BEGIN IMMEDIATE")
        elif connection.dialect.name == "postgresql":
            connection.execute(text("SELECT pg_advisory_xact_lock(64663267)"))
        upgrade_history(connection)
        Base.metadata.create_all(bind=connection)


def get_db():
    """Open a session for one request and close it afterwards."""
    with SessionLocal() as db:
        yield db
