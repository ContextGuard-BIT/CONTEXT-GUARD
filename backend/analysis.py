"""Compare a claim with supplied or retrieved evidence."""

from functools import lru_cache
from importlib import import_module
from os import getenv
from typing import Annotated, Callable, Literal

from pydantic import BaseModel, Field, model_validator

from backend.config import MAX_SOURCE_CHARS

DEMO_CLAIM = "The trial found an 8% reduction."
DEMO_PASSAGE = "The 8% reduction was observed only on weekdays during the trial."

DistortionLabel = Literal[
    "context_preserved",
    "context_omitted",
    "context_exaggerated",
    "context_contradicted",
    "numerical_distortion",
]
VerdictStatus = Literal["classified", "insufficient_evidence", "conflicting_evidence"]


class Verdict(BaseModel):
    status: VerdictStatus
    label: DistortionLabel | None = None
    evidence: str | None = None
    explanation: Annotated[str, Field(min_length=1)]
    score: Annotated[int, Field(ge=0, le=100)] | None = None
    confidence: Annotated[float, Field(ge=0, le=1)] | None = None

    @model_validator(mode="after")
    def validate_verdict(self):
        if self.status == "classified":
            if self.label is None or not self.evidence or not self.evidence.strip():
                raise ValueError("A classified result requires a label and evidence.")
        elif self.label is not None or self.score is not None or self.confidence is not None:
            raise ValueError("Inconclusive results cannot have a label, score, or confidence.")
        return self


class AnalyzeResponse(Verdict):
    mode: Literal["demo", "model"] = "demo"


class IntegrationError(RuntimeError):
    """A configured teammate adapter failed its contract."""


@lru_cache(maxsize=8)
def load_adapter(reference: str) -> Callable:
    """Import a configured module:function on the first request that needs it."""
    module, separator, name = reference.partition(":")
    if not separator or not module or not name:
        raise ValueError("Expected a module:function adapter reference.")
    adapter = getattr(import_module(module), name)
    if not callable(adapter):
        raise TypeError("The configured adapter must be callable.")
    return adapter


def retrieve_source(claim: str) -> str | None:
    """Request a passage from the team's retrieval adapter if one is configured."""
    reference = getenv("CONTEXTGUARD_RETRIEVER")
    if not reference:
        return None
    try:
        passage = load_adapter(reference)(claim)
        if passage is None:
            return None
        if not isinstance(passage, str) or len(passage.strip()) > MAX_SOURCE_CHARS:
            raise ValueError("The retrieval adapter returned an invalid passage.")
        return passage.strip() or None
    except Exception as error:
        raise IntegrationError("The retrieval adapter failed.") from error


def analyze_claim(claim: str, source_passage: str) -> AnalyzeResponse:
    """Compare validated text using the model adapter or the labeled demo."""
    reference = getenv("CONTEXTGUARD_ANALYZER")
    if reference:
        try:
            verdict = Verdict.model_validate(load_adapter(reference)(claim, source_passage))
            if verdict.evidence is not None and verdict.evidence not in source_passage:
                raise ValueError("The evidence must be an exact excerpt from the source.")
            return AnalyzeResponse(mode="model", **verdict.model_dump())
        except Exception as error:
            raise IntegrationError("The analysis adapter failed.") from error

    if claim == DEMO_CLAIM and source_passage == DEMO_PASSAGE:
        return AnalyzeResponse(
            status="classified",
            label="context_omitted",
            evidence=source_passage,
            explanation="The claim keeps the 8% figure but drops the weekday restriction.",
        )

    return AnalyzeResponse(
        status="insufficient_evidence",
        explanation="This demo only recognizes the sample claim and passage. No model was run.",
    )
