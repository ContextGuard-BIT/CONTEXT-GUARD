from sys import modules
from types import ModuleType

import pytest

from backend.analysis import DEMO_CLAIM, DEMO_PASSAGE
from backend.config import MAX_RETRIEVED_PASSAGES

TEXT = "/api/analyze/text"
HISTORY = "/api/history"
CLAIM = "🧪 The trial found an 8% reduction."
QUOTE = "only on weekdays"
PASSAGES = [
    {"passage": "The separate survey reported 4%.", "source_url": "https://example.org/survey"},
    {"passage": DEMO_PASSAGE, "source_url": "https://example.org/trial",
     "title": "Trial results", "section": "Limitations"},
]


def wire(monkeypatch, setting, function):
    module = ModuleType("multi_test_" + setting.lower())
    module.run = function
    monkeypatch.setitem(modules, module.__name__, module)
    monkeypatch.setenv("CONTEXTGUARD_" + setting, module.__name__ + ":run")


def model_verdict(**kwargs):
    return {
        "status": "classified", "label": "context_omitted", "evidence": QUOTE,
        "explanation": "The weekday restriction was omitted.", **kwargs,
    }


def test_multi_source_analysis_preserves_provenance_and_highlight_positions(client, monkeypatch):
    wire(monkeypatch, "RETRIEVER", lambda claim: PASSAGES)

    async def compare(claim, passages):
        assert claim == CLAIM
        assert [item["passage"] for item in passages] == [item["passage"] for item in PASSAGES]
        assert passages[1]["section"] == "Limitations"
        start = claim.index("8%")
        return model_verdict(evidence_index=1, claim_span={"start": start, "end": start + 2})

    wire(monkeypatch, "MULTI_ANALYZER", compare)
    response = client.post(TEXT, json={"claim": CLAIM})
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["analyzed_claim"] == CLAIM
    assert result["source_url"] == PASSAGES[1]["source_url"]
    assert result["evidence_passages"][1]["title"] == "Trial results"
    claim = result["claim_span"]
    source = result["source_span"]
    assert result["analyzed_claim"][claim["start"]:claim["end"]] == "8%"
    passage = result["evidence_passages"][result["evidence_index"]]["passage"]
    assert passage[source["start"]:source["end"]] == QUOTE
    row = client.get(HISTORY).json()[0]
    assert row["source_passage"] == DEMO_PASSAGE
    assert row["evidence_passages"] == result["evidence_passages"]
    assert row["source_span"] == source and row["claim_span"] == claim


def test_existing_analyzer_receives_one_passage_when_retriever_returns_many(client, monkeypatch):
    wire(monkeypatch, "RETRIEVER", lambda claim: list(reversed(PASSAGES)))

    def compare(claim, passage):
        assert (claim, passage) == (DEMO_CLAIM, DEMO_PASSAGE)
        return model_verdict()

    wire(monkeypatch, "ANALYZER", compare)
    answer = client.post(TEXT, json={"claim": DEMO_CLAIM})
    assert answer.status_code == 200, answer.text
    assert len(answer.json()["evidence_passages"]) == 1
    assert answer.json()["source_url"] == PASSAGES[1]["source_url"]


def test_multi_source_conflict_keeps_links_without_forcing_a_label(client, monkeypatch):
    wire(monkeypatch, "RETRIEVER", lambda claim: PASSAGES)
    wire(monkeypatch, "MULTI_ANALYZER", lambda claim, passages: {
        "status": "conflicting_evidence", "explanation": "The provided sources do not support one verdict.",
    })
    answer = client.post(TEXT, json={"claim": DEMO_CLAIM})
    assert answer.status_code == 200
    result = answer.json()
    assert result["status"] == "conflicting_evidence" and result["label"] is None
    assert result["source_url"] is None
    assert len(result["evidence_passages"]) == 2


@pytest.mark.parametrize("changes", [
    {"evidence_index": 0}, {"evidence_index": 2},
    {"evidence_index": 1, "source_span": {"start": 0, "end": 5}},
    {"claim_span": {"start": 0, "end": 999}},
])
def test_invalid_quote_or_span_cannot_create_history(client, monkeypatch, changes):
    wire(monkeypatch, "RETRIEVER", lambda claim: PASSAGES)
    wire(monkeypatch, "MULTI_ANALYZER", lambda claim, passages: model_verdict(**changes))
    assert client.post(TEXT, json={"claim": CLAIM}).status_code == 502
    assert client.get(HISTORY).json() == []


def test_duplicate_quote_requires_a_source_index(client, monkeypatch):
    wire(monkeypatch, "RETRIEVER", lambda claim: [PASSAGES[1], PASSAGES[1]])
    wire(monkeypatch, "MULTI_ANALYZER", lambda claim, passages: model_verdict())
    assert client.post(TEXT, json={"claim": CLAIM}).status_code == 502
    assert client.get(HISTORY).json() == []


def test_repeated_quote_in_one_passage_keeps_highlight_ambiguous(client, monkeypatch):
    repeated = f"{DEMO_PASSAGE} The limitation was repeated: {QUOTE}."
    wire(monkeypatch, "ANALYZER", lambda claim, source: model_verdict())
    response = client.post(TEXT, json={"claim": CLAIM, "source_passage": repeated})
    assert response.status_code == 200
    assert response.json()["evidence_index"] == 0
    assert response.json()["source_span"] is None


@pytest.mark.parametrize("payload", [
    [PASSAGES[1]] * (MAX_RETRIEVED_PASSAGES + 1),
    [{"passage": "a" * 30_000}, {"passage": "b" * 30_000}, {"passage": "c"}],
])
def test_retrieval_bounds_are_enforced_before_analysis(client, monkeypatch, payload):
    wire(monkeypatch, "RETRIEVER", lambda claim: payload)
    assert client.post(TEXT, json={"claim": CLAIM}).status_code == 502
    assert client.get(HISTORY).json() == []


def test_model_can_select_the_second_occurrence_of_a_repeated_quote(client, monkeypatch):
    repeated = f"{DEMO_PASSAGE} The limitation was repeated: {QUOTE}."
    start = repeated.rindex(QUOTE)
    span = {"start": start, "end": start + len(QUOTE)}
    wire(monkeypatch, "ANALYZER", lambda claim, source: model_verdict(source_span=span))
    response = client.post(TEXT, json={"claim": CLAIM, "source_passage": repeated})
    assert response.status_code == 200
    assert response.json()["source_span"] == span
