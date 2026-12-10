"""FastAPI entry point and request flow for ContextGuard."""

from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.analysis import (
    DEMO_CLAIM,
    DEMO_PASSAGE,
    AnalyzeResponse,
    DistortionLabel,
    IntegrationError,
    analyze_claim,
    retrieve_source,
)
from backend.config import CORS_ORIGINS, MAX_CLAIM_CHARS, MAX_IMAGE_BYTES, MAX_SOURCE_CHARS
from backend.database.db import AnalysisRecord, create_tables, get_db
from backend.modules.ocr import OcrError, extract_text


@asynccontextmanager
async def lifespan(app: FastAPI):
    create_tables()
    yield


app = FastAPI(title="ContextGuard API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class AnalyzeRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"claim": DEMO_CLAIM, "source_passage": DEMO_PASSAGE}]
        }
    )

    claim: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_CLAIM_CHARS)]
    source_passage: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_SOURCE_CHARS)
    ] | None = None


class ImageAnalyzeResponse(AnalyzeResponse):
    extracted_claim: str


class HistoryItem(AnalyzeResponse):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: str
    claim: str
    source_passage: str | None = Field(validation_alias="source")
    label: DistortionLabel | None = Field(validation_alias="category")


def analyze_and_save(request: AnalyzeRequest, db: Session) -> AnalyzeResponse:
    """Resolve evidence, get a verdict, and commit one history row."""
    try:
        source = request.source_passage or retrieve_source(request.claim)
        if source is None:
            result = AnalyzeResponse(
                status="insufficient_evidence",
                explanation="No source passage is available. Provide one or connect the retrieval adapter.",
            )
        else:
            result = analyze_claim(request.claim, source)
    except IntegrationError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error

    db.add(
        AnalysisRecord(
            claim=request.claim,
            source=source or "",
            mode=result.mode,
            status=result.status,
            category=result.label,
            evidence=result.evidence,
            explanation=result.explanation,
            score=result.score,
            confidence=result.confidence,
        )
    )
    db.commit()
    return result


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/analyze/text")
def analyze(request: AnalyzeRequest, db: Session = Depends(get_db)) -> AnalyzeResponse:
    return analyze_and_save(request, db)


@app.post("/api/analyze/image")
def analyze_image(
    image: UploadFile,
    source_passage: Annotated[str | None, Form(max_length=MAX_SOURCE_CHARS)] = None,
    db: Session = Depends(get_db),
) -> ImageAnalyzeResponse:
    try:
        claim = extract_text(image.file.read(MAX_IMAGE_BYTES + 1))
    except OcrError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error)) from error
    finally:
        image.file.close()

    if len(claim) > MAX_CLAIM_CHARS:
        raise HTTPException(status_code=422, detail="Crop the screenshot to one short claim.")
    request = AnalyzeRequest(claim=claim, source_passage=(source_passage or "").strip() or None)
    result = analyze_and_save(request, db)
    return ImageAnalyzeResponse(extracted_claim=claim, **result.model_dump())


@app.get("/api/history")
def read_history(
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[HistoryItem]:
    query = select(AnalysisRecord).order_by(AnalysisRecord.id.desc()).limit(limit)
    return [HistoryItem.model_validate(record) for record in db.scalars(query)]
