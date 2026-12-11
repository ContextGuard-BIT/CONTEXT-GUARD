"""FastAPI entry point and request flow for ContextGuard."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Annotated

from fastapi import Depends, FastAPI, Form, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import (
    BaseModel, ConfigDict, Field, TypeAdapter, ValidationError, field_validator,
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
    StructuredClaim,
    TextSpan,
    analyze_sources,
    extract_claim,
    retrieve_sources,
)
from backend.authentication.access import configured_tokens, get_request_owner
from backend.config import CORS_ORIGINS, MAX_CLAIM_CHARS, MAX_IMAGE_BYTES, MAX_SOURCE_CHARS
from backend.database.db import AnalysisRecord, create_tables, get_db
from backend.modules.ocr import OcrError, extract_text
from backend.modules.url_input import UrlInputError, fetch_page
from backend.request_limits import RequestLimitMiddleware

Database = Annotated[Session, Depends(get_db)]
RequestOwner = Annotated[str | None, Depends(get_request_owner)]
CLAIM = TypeAdapter(ClaimText)
SUBMITTED_TEXT = TypeAdapter(SourceText)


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


@app.exception_handler(UrlInputError)
@app.exception_handler(IntegrationError)
async def public_analysis_error(request: Request, error):
    # These errors contain only application-authored reasons, never upstream bodies.
    return JSONResponse(status_code=error.status_code, content={
        "detail": str(error), "error": {"code": "analysis_failure"},
    })


class SourceInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source_passage: SourceText | None = None
    source_url: SourceUrl | None = None

    @field_validator("source_passage", "source_url", mode="before")
    @classmethod
    def blank_source_is_missing(cls, value):
        return None if isinstance(value, str) and not value.strip() else value


class AnalyzeRequest(SourceInput):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"claim": DEMO_CLAIM, "source_passage": DEMO_PASSAGE}]
        },
    )

    claim: ClaimText


class AnalyzeUrlRequest(SourceInput):
    url: SourceUrl


class UrlAnalyzeResponse(AnalyzeResponse):
    extracted_claim: str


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
    submitted_url: str | None
    structured_claim: StructuredClaim | None
    evidence_passages: list[SourceEvidence] | None
    evidence_index: int | None
    source_span: TextSpan | None
    claim_span: TextSpan | None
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


def analyze_and_save(
    request: SourceInput, text: str, db: Session, owner: str | None,
    submitted_url: SourceUrl | None = None, headline: str | None = None,
) -> AnalyzeResponse:
    """Resolve evidence, get a verdict, and commit one history row."""
    if submitted_url is not None and len(text) > MAX_SOURCE_CHARS:
        if headline is None:
            raise UrlInputError(422, "The page exceeds the article text limit and has no usable headline. Paste the main claim.")
        text = headline
    try:
        raw_text = SUBMITTED_TEXT.validate_python(text)
    except ValidationError as error:
        raise HTTPException(status_code=422, detail="Submit one readable claim or a shorter excerpt.") from error

    extracted = extract_claim(raw_text)
    if extracted is None and submitted_url is not None and len(raw_text) > MAX_CLAIM_CHARS:
        if headline is None:
            raise UrlInputError(
                422, "The page is too long to use as one claim and has no usable article headline. Paste the main claim.",
            )
        raw_text = headline
    try:
        claim = extracted.claim if extracted is not None else CLAIM.validate_python(raw_text)
    except ValidationError as error:
        raise HTTPException(
            status_code=422, detail="Paste the main claim from this content or configure claim extraction.",
        ) from error
    if request.source_passage is not None:
        sources = [SourceEvidence(passage=request.source_passage, source_url=request.source_url)]
    elif request.source_url is not None:
        page = fetch_page(request.source_url)
        sources = [SourceEvidence(passage=page.evidence_text(), source_url=page.url)]
    else:
        sources = retrieve_sources(claim)
    if sources:
        result = analyze_sources(claim, sources)
    else:
        result = AnalyzeResponse(
            status="insufficient_evidence",
            explanation="No source passage is available. Provide one or connect the retrieval adapter.",
        )

    result.submitted_url = submitted_url
    result.structured_claim = extracted
    result.analyzed_claim = claim
    primary = result.evidence_passages[result.evidence_index or 0] if result.evidence_passages else None
    db.add(
        AnalysisRecord(
            claim=claim,
            structured_claim=extracted.model_dump(mode="json") if extracted is not None else None,
            source=primary.passage if primary is not None else "",
            evidence_passages=[item.model_dump(mode="json") for item in result.evidence_passages],
            evidence_index=result.evidence_index,
            claim_span=result.claim_span.model_dump() if result.claim_span is not None else None,
            source_span=result.source_span.model_dump() if result.source_span is not None else None,
            source_url=str(result.source_url) if result.source_url is not None else None,
            submitted_url=str(submitted_url) if submitted_url is not None else None,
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
    return analyze_and_save(request, request.claim, db, owner)


async def validate_image_source(
    request: Request,
    source_passage: Annotated[str | None, Form()] = None,
    source_url: Annotated[str | None, Form()] = None,
) -> SourceInput:
    # FastAPI has already parsed the multipart body. Scalar parameters alone
    # would silently discard extra fields and all but one repeated value.
    form = await request.form()
    for name in form:
        if name not in {"image", "source_passage", "source_url"}:
            problem = {"type": "extra_forbidden", "msg": "Unexpected form field."}
        elif len(form.getlist(name)) > 1:
            problem = {"type": "value_error", "msg": "Send this field only once."}
        else:
            continue
        raise RequestValidationError([{**problem, "loc": ("body", name)}])

    try:
        return SourceInput(source_passage=source_passage, source_url=source_url)
    except ValidationError as error:
        errors = [
            {"type": item["type"], "loc": ("body", *item["loc"]), "msg": item["msg"]}
            for item in error.errors()
        ]
        raise RequestValidationError(errors) from error


@app.post("/api/analyze/image")
def analyze_image(
    image: UploadFile,
    db: Database,
    owner: RequestOwner,
    source: Annotated[SourceInput, Depends(validate_image_source)],
) -> ImageAnalyzeResponse:
    try:
        claim = extract_text(image.file.read(MAX_IMAGE_BYTES + 1))
    except OcrError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error)) from error
    finally:
        image.file.close()

    if len(claim) > MAX_SOURCE_CHARS:
        raise HTTPException(status_code=422, detail="Crop the screenshot to one short claim.")
    result = analyze_and_save(source, claim, db, owner)
    extracted = result.structured_claim.claim if result.structured_claim is not None else claim
    return ImageAnalyzeResponse(extracted_claim=extracted, **result.model_dump())


@app.post("/api/analyze/url")
def analyze_url(request: AnalyzeUrlRequest, db: Database, owner: RequestOwner) -> UrlAnalyzeResponse:
    page = fetch_page(request.url)
    result = analyze_and_save(request, page.text, db, owner, submitted_url=page.url, headline=page.headline)
    return UrlAnalyzeResponse(extracted_claim=result.analyzed_claim, **result.model_dump())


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
