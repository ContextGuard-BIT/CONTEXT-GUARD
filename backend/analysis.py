"""Compare a claim with supplied or retrieved evidence."""

from collections.abc import Callable
from functools import lru_cache, partial
from importlib import import_module
from inspect import isawaitable, iscoroutinefunction
import logging
from os import getenv
from typing import Annotated, Literal
from unicodedata import category

from anyio import fail_after, run, to_thread
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, HttpUrl, StringConstraints, model_validator

from backend.config import ADAPTER_TIMEOUT_SECONDS, MAX_CLAIM_CHARS, MAX_SOURCE_CHARS

logger = logging.getLogger(__name__)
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


def visible_text(value: str) -> str:
    if "\x00" in value or not any(
        not char.isspace() and category(char) not in {"Cc", "Cf"} for char in value
    ):
        raise ValueError("Text must include visible characters and cannot contain null bytes.")
    return value


ClaimText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_CLAIM_CHARS),
    AfterValidator(visible_text),
]
SourceText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_SOURCE_CHARS),
    AfterValidator(visible_text),
]
EvidenceText = Annotated[str, StringConstraints(min_length=1, max_length=MAX_SOURCE_CHARS),
                         AfterValidator(visible_text)]
SourceUrl = HttpUrl


class SourceEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid")
    passage: SourceText
    source_url: SourceUrl | None = None


class Verdict(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: VerdictStatus
    label: DistortionLabel | None = None
    evidence: EvidenceText | None = None
    explanation: ClaimText
    score: Annotated[int, Field(strict=True, ge=0, le=100)] | None = None
    confidence: Annotated[float, Field(strict=True, ge=0, le=1, allow_inf_nan=False)] | None = None

    @model_validator(mode="after")
    def validate_verdict(self):
        if self.status == "classified":
            if self.label is None or self.evidence is None:
                raise ValueError("A classified result requires a label and evidence.")
        elif self.label is not None or self.score is not None or self.confidence is not None:
            raise ValueError("Inconclusive results cannot have a label, score, or confidence.")
        return self


class AnalyzeResponse(Verdict):
    mode: Literal["demo", "model"] = "demo"
    source_url: SourceUrl | None = None


class IntegrationError(RuntimeError):
    """A configured teammate adapter failed its contract."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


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


async def invoke_adapter(reference: str, args: tuple):
    """Support sync and async callables within the same request deadline."""
    with fail_after(ADAPTER_TIMEOUT_SECONDS):
        adapter = await to_thread.run_sync(load_adapter, reference, abandon_on_cancel=True)
        if iscoroutinefunction(adapter):
            return await adapter(*args)
        result = await to_thread.run_sync(partial(adapter, *args), abandon_on_cancel=True)
        return await result if isawaitable(result) else result


def adapter_failure(stage: str, error: Exception) -> IntegrationError:
    # Keep raw claims, passages, and model payloads out of server logs.
    logger.warning("%s adapter failed (%s)", stage, type(error).__name__)
    if isinstance(error, TimeoutError):
        return IntegrationError(f"The {stage} adapter timed out.", 504)
    return IntegrationError(f"The {stage} adapter failed.")


def retrieve_source(claim: str) -> SourceEvidence | None:
    """Accept the original passage-string contract and optional provenance."""
    reference = getenv("CONTEXTGUARD_RETRIEVER")
    if not reference:
        return None
    try:
        result = run(invoke_adapter, reference, (claim,))
        if result is None:
            return None
        if isinstance(result, str):
            return SourceEvidence(passage=result) if result.strip() else None
        return SourceEvidence.model_validate(result)
    except Exception as error:
        raise adapter_failure("retrieval", error) from error


def analyze_claim(claim: str, source_passage: str) -> AnalyzeResponse:
    """Compare validated text using the model adapter or the labeled demo."""
    reference = getenv("CONTEXTGUARD_ANALYZER")
    if reference:
        try:
            verdict = Verdict.model_validate(run(invoke_adapter, reference, (claim, source_passage)))
            if verdict.evidence is not None and verdict.evidence not in source_passage:
                raise ValueError("The evidence must be an exact excerpt from the source.")
            return AnalyzeResponse(mode="model", **verdict.model_dump())
        except Exception as error:
            raise adapter_failure("analysis", error) from error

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
