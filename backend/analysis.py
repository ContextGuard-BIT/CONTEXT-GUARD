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

from backend.config import ADAPTER_TIMEOUT_SECONDS, MAX_CLAIM_CHARS, MAX_EVIDENCE_CHARS, MAX_RETRIEVED_PASSAGES, MAX_SOURCE_CHARS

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


ClaimDetail = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300),
    AfterValidator(visible_text),
]


class StructuredClaim(BaseModel):
    model_config = ConfigDict(extra="forbid")

    claim: ClaimText
    entities: list[ClaimDetail] = Field(default_factory=list, max_length=50)
    dates: list[ClaimDetail] = Field(default_factory=list, max_length=50)
    numeric_values: list[ClaimDetail] = Field(default_factory=list, max_length=50)
    qualifiers: list[ClaimDetail] = Field(default_factory=list, max_length=50)
    claim_strength: ClaimDetail | None = None


class SourceEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid")
    passage: SourceText
    source_url: SourceUrl | None = None
    title: ClaimDetail | None = None
    section: ClaimDetail | None = None


class TextSpan(BaseModel):
    """Half-open character positions in the exact response text."""

    model_config = ConfigDict(extra="forbid")

    start: Annotated[int, Field(strict=True, ge=0)]
    end: Annotated[int, Field(strict=True, gt=0)]

    @model_validator(mode="after")
    def require_nonempty_span(self):
        if self.start >= self.end:
            raise ValueError("A highlight must span at least one character.")
        return self


class Verdict(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: VerdictStatus
    label: DistortionLabel | None = None
    evidence: EvidenceText | None = None
    explanation: ClaimText
    score: Annotated[int, Field(strict=True, ge=0, le=100)] | None = None
    confidence: Annotated[float, Field(strict=True, ge=0, le=1, allow_inf_nan=False)] | None = None
    evidence_index: Annotated[int, Field(strict=True, ge=0)] | None = None
    source_span: TextSpan | None = None
    claim_span: TextSpan | None = None

    @model_validator(mode="after")
    def validate_verdict(self):
        if self.status == "classified":
            if self.label is None or self.evidence is None:
                raise ValueError("A classified result requires a label and evidence.")
        elif self.label is not None or self.score is not None or self.confidence is not None:
            raise ValueError("Inconclusive results cannot have a label, score, or confidence.")
        if self.evidence is None and (self.evidence_index is not None or self.source_span is not None):
            raise ValueError("A source highlight requires a quoted excerpt.")
        return self


class AnalyzeResponse(Verdict):
    mode: Literal["demo", "model"] = "demo"
    source_url: SourceUrl | None = None
    submitted_url: SourceUrl | None = None
    structured_claim: StructuredClaim | None = None
    analyzed_claim: ClaimText | None = None
    evidence_passages: list[SourceEvidence] = Field(default_factory=list)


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


def extract_claim(text: str) -> StructuredClaim | None:
    """Identify one claim from submitted text when a teammate extractor is configured."""
    reference = getenv("CONTEXTGUARD_CLAIM_EXTRACTOR")
    if not reference:
        return None
    try:
        result = run(invoke_adapter, reference, (text,))
        if isinstance(result, str):
            result = {"claim": result}
        extracted = StructuredClaim.model_validate(result)
        if " ".join(extracted.claim.split()) not in " ".join(text.split()):
            raise ValueError("The extracted claim must appear in the submitted content.")
        return extracted
    except Exception as error:
        raise adapter_failure("claim extraction", error) from error


def retrieve_sources(claim: str) -> list[SourceEvidence]:
    """Accept a passage, one source, or an ordered list from the team's retriever."""
    reference = getenv("CONTEXTGUARD_RETRIEVER")
    if not reference:
        return []
    try:
        result = run(invoke_adapter, reference, (claim,))
        if result is None:
            return []
        if isinstance(result, str):
            return [SourceEvidence(passage=result)] if result.strip() else []
        items = result if isinstance(result, list) else [result]
        if len(items) > MAX_RETRIEVED_PASSAGES:
            raise ValueError("Too many passages were returned.")
        sources = [SourceEvidence.model_validate(item) for item in items]
        if sum(len(source.passage) for source in sources) > MAX_EVIDENCE_CHARS:
            raise ValueError("The total evidence length exceeds the limit.")
        return sources
    except Exception as error:
        raise adapter_failure("retrieval", error) from error


def ground_verdict(verdict: Verdict, claim: str, sources: list[SourceEvidence]) -> None:
    """Resolve a quote to its source and check highlight positions."""
    span = verdict.claim_span
    if span is not None and (span.end > len(claim) or not claim[span.start:span.end].strip()):
        raise ValueError("The claim highlight must select part of the submitted claim.")

    quote = verdict.evidence
    if quote is None:
        return

    index = verdict.evidence_index
    if index is None:
        matches = [i for i, source in enumerate(sources) if quote in source.passage]
        if len(matches) != 1:
            raise ValueError("The evidence must match one source or specify its passage index.")
        index = matches[0]
    if index >= len(sources) or quote not in sources[index].passage:
        raise ValueError("The quote must appear in the specified source passage.")

    passage = sources[index].passage
    span = verdict.source_span
    if span is not None:
        if span.end > len(passage) or passage[span.start:span.end] != quote:
            raise ValueError("The source highlight must select the exact quoted evidence.")
    else:
        first = passage.find(quote)
        if first == passage.rfind(quote):
            verdict.source_span = TextSpan(start=first, end=first + len(quote))
    verdict.evidence_index = index


def analyze_sources(claim: str, sources: list[SourceEvidence]) -> AnalyzeResponse:
    """Use one source for existing analyzers and an ordered set for a multi-source analyzer."""
    multi = getenv("CONTEXTGUARD_MULTI_ANALYZER")
    reference = multi or getenv("CONTEXTGUARD_ANALYZER")
    selected = sources if multi else sources[:1]
    try:
        if reference:
            provided = [item.model_dump(mode="json") for item in selected] if multi else selected[0].passage
            raw = run(invoke_adapter, reference, (claim, provided))
            verdict = Verdict.model_validate(raw)
        elif claim == DEMO_CLAIM and selected[0].passage == DEMO_PASSAGE:
            verdict = Verdict(
                status="classified",
                label="context_omitted",
                evidence=DEMO_PASSAGE,
                explanation="The claim keeps the 8% figure but drops the weekday restriction.",
            )
        else:
            verdict = Verdict(
                status="insufficient_evidence",
                explanation="This demo only recognizes the sample claim and passage. No model was run.",
            )
        ground_verdict(verdict, claim, selected)
        source_url = None
        if verdict.evidence_index is not None:
            source_url = selected[verdict.evidence_index].source_url
        elif len(selected) == 1:
            source_url = selected[0].source_url
        return AnalyzeResponse(
            mode="model" if reference else "demo",
            source_url=source_url,
            evidence_passages=selected,
            **verdict.model_dump(include=set(Verdict.model_fields)),
        )
    except Exception as error:
        raise adapter_failure("analysis", error) from error


def analyze_claim(claim: str, source_passage: str) -> AnalyzeResponse:
    """Keep the original one-claim, one-passage backend entry point."""
    return analyze_sources(claim, [SourceEvidence(passage=source_passage)])
