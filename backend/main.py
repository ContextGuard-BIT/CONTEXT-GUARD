"""FastAPI entry point and request flow for ContextGuard."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Annotated

from fastapi import Depends, FastAPI, Form, HTTPException, Query, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from pydantic import (
    BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator,
)
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from backend.analysis import (
    DEMO_CLAIM,
    DEMO_PASSAGE,
    AnalyzeResponse,
    ClaimText,
    IntegrationError,
    SourceEvidence,
    SourceText,
    SourceUrl,
    analyze_claim,
    retrieve_source,
)
from backend.authentication.access import configured_tokens, get_request_owner
from backend.config import CORS_ORIGINS, MAX_IMAGE_BYTES
from backend.database.db import AnalysisRecord, create_tables, get_db
from backend.modules.ocr import OcrError, extract_text
from backend.request_limits import RequestLimitMiddleware

Database = Annotated[Session, Depends(get_db)]
RequestOwner = Annotated[str | None, Depends(get_request_owner)]


@asynccontextmanager
async def lifespan(app: FastAPI):
    configured_tokens()
    create_tables()
    yield


app = FastAPI(title="ContextGuard API", lifespan=lifespan)
app.add_middleware(RequestLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)


class AnalyzeRequest(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [{"claim": DEMO_CLAIM, "source_passage": DEMO_PASSAGE}]
        },
    )

    claim: ClaimText
    source_passage: SourceText | None = None
    source_url: SourceUrl | None = None

    @field_validator("source_passage", "source_url", mode="before")
    @classmethod
    def blank_source_is_missing(cls, value):
        return None if isinstance(value, str) and not value.strip() else value

    @model_validator(mode="after")
    def require_passage_for_source_url(self):
        if self.source_url is not None and self.source_passage is None:
            raise ValueError("Provide a source passage with its URL.")
        return self


class ImageAnalyzeResponse(AnalyzeResponse):
    extracted_claim: str


class HistoryItem(BaseModel):
    """The public history shape also accepts records from older schemas."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: str | None
    claim: str
    source_passage: str = Field(validation_alias="source")
    source_url: str | None
    mode: str
    status: str
    label: str | None = Field(validation_alias="category")
    evidence: str | None
    explanation: str | None
    score: int | None
    confidence: float | None

    @field_validator("created_at", mode="before")
    @classmethod
    def serialize_legacy_timestamp(cls, value):
        if isinstance(value, datetime):
            return value.replace(tzinfo=value.tzinfo or timezone.utc).isoformat()
        return value


def analyze_and_save(request: AnalyzeRequest, db: Session, owner: str | None) -> AnalyzeResponse:
    """Resolve evidence, get a verdict, and commit one history row."""
    try:
        if request.source_passage is None:
            source = retrieve_source(request.claim)
        else:
            source = SourceEvidence(passage=request.source_passage, source_url=request.source_url)
        if source is None:
            result = AnalyzeResponse(
                status="insufficient_evidence",
                explanation="No source passage is available. Provide one or connect the retrieval adapter.",
            )
        else:
            result = analyze_claim(request.claim, source.passage)
            result.source_url = source.source_url
    except IntegrationError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error)) from error

    db.add(
        AnalysisRecord(
            claim=request.claim,
            source=source.passage if source is not None else "",
            source_url=str(result.source_url) if result.source_url is not None else None,
            owner_id=owner,
            mode=result.mode,
            status=result.status,
            category=result.label,
            evidence=result.evidence,
            explanation=result.explanation,
            score=result.score,
            confidence=result.confidence,
        )
    )
    try:
        db.commit()
    except SQLAlchemyError as error:
        db.rollback()
        raise HTTPException(status_code=503, detail="Analysis storage is unavailable.") from error
    return result


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/ready")
def ready(db: Database) -> dict[str, str]:
    try:
        db.execute(select(AnalysisRecord).limit(1)).first()
    except SQLAlchemyError as error:
        raise HTTPException(status_code=503, detail="Analysis storage is unavailable.") from error
    return {"status": "ready"}


@app.post("/api/analyze/text")
def analyze(request: AnalyzeRequest, db: Database, owner: RequestOwner) -> AnalyzeResponse:
    return analyze_and_save(request, db, owner)


@app.post("/api/analyze/image")
def analyze_image(
    image: UploadFile,
    db: Database,
    owner: RequestOwner,
    source_passage: Annotated[str | None, Form()] = None,
    source_url: Annotated[str | None, Form()] = None,
) -> ImageAnalyzeResponse:
    try:
        claim = extract_text(image.file.read(MAX_IMAGE_BYTES + 1))
    except OcrError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error)) from error
    finally:
        image.file.close()

    try:
        request = AnalyzeRequest(claim=claim, source_passage=source_passage, source_url=source_url)
    except ValidationError as error:
        errors = [
            {"type": item["type"], "loc": ("body", *item["loc"]), "msg": item["msg"]}
            for item in error.errors()
        ]
        raise RequestValidationError(errors) from error
    result = analyze_and_save(request, db, owner)
    return ImageAnalyzeResponse(extracted_claim=request.claim, **result.model_dump())


@app.get("/api/history")
def read_history(
    db: Database, owner: RequestOwner, limit: int = Query(default=20, ge=1, le=100),
) -> list[HistoryItem]:
    query = (
        select(AnalysisRecord)
        .where(AnalysisRecord.owner_id == owner)
        .order_by(AnalysisRecord.id.desc())
        .limit(limit)
    )
    try:
        return [HistoryItem.model_validate(record) for record in db.scalars(query)]
    except SQLAlchemyError as error:
        raise HTTPException(status_code=503, detail="Analysis storage is unavailable.") from error
