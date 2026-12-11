from sys import modules
from types import ModuleType

import pytest

from backend import main
from backend.analysis import DEMO_CLAIM, DEMO_PASSAGE
from backend.config import MAX_CLAIM_CHARS
from backend.modules import url_input

URL = "https://news.example.com/claim"
CLAIM = {
    "claim": DEMO_CLAIM,
    "entities": ["The trial"],
    "numeric_values": ["8%"],
    "qualifiers": ["trial"],
    "claim_strength": "reported",
}


def wire(monkeypatch, setting, function):
    plugin = ModuleType("claims_" + setting.lower())
    plugin.run = function
    monkeypatch.setitem(modules, plugin.__name__, plugin)
    monkeypatch.setenv("CONTEXTGUARD_" + setting, plugin.__name__ + ":run")


def test_long_url_runs_claim_extraction_before_retrieval(client, monkeypatch):
    long_page = f"{DEMO_CLAIM} " + "Unrelated background. " * 300
    assert len(long_page) > MAX_CLAIM_CHARS
    monkeypatch.setattr(main, "fetch_page", lambda url: url_input.FetchedPage(url, long_page, "Different publisher headline"))

    async def extractor(raw):
        assert raw == long_page.strip()
        return CLAIM

    def retriever(claim):
        assert claim == DEMO_CLAIM
        return DEMO_PASSAGE

    wire(monkeypatch, "CLAIM_EXTRACTOR", extractor)
    wire(monkeypatch, "RETRIEVER", retriever)
    response = client.post("/api/analyze/url", json={"url": URL})
    assert response.status_code == 200, response.text
    result = response.json()
    assert result["extracted_claim"] == DEMO_CLAIM
    assert result["structured_claim"]["numeric_values"] == ["8%"]
    assert result["structured_claim"]["dates"] == []
    assert result["label"] == "context_omitted"
    assert client.get("/api/history").json()[0]["structured_claim"] == result["structured_claim"]


def test_ocr_and_pasted_text_use_the_same_extractor(client, screenshot, monkeypatch):
    text = "Announcement. " + DEMO_CLAIM
    monkeypatch.setattr(main, "extract_text", lambda data: text)

    def extractor(raw):
        assert raw == text
        return DEMO_CLAIM

    wire(monkeypatch, "CLAIM_EXTRACTOR", extractor)
    upload = client.post("/api/analyze/image", files=screenshot, data={"source_passage": DEMO_PASSAGE})
    pasted = client.post(
        "/api/analyze/text", json={"claim": text, "source_passage": DEMO_PASSAGE}
    )
    assert upload.status_code == pasted.status_code == 200
    assert upload.json()["extracted_claim"] == DEMO_CLAIM
    assert upload.json()["structured_claim"] == pasted.json()["structured_claim"]


@pytest.mark.parametrize("bad_claim", [
    {"claim": "A different claim."},
    {"claim": DEMO_CLAIM, "numeric_values": False},
    {"claim": ""},
])
def test_unfaithful_or_invalid_extraction_cannot_create_history(client, monkeypatch, bad_claim):
    wire(monkeypatch, "CLAIM_EXTRACTOR", lambda text: bad_claim)
    response = client.post("/api/analyze/text", json={"claim": DEMO_CLAIM, "source_passage": DEMO_PASSAGE})
    assert response.status_code == 502
    assert client.get("/api/history").json() == []
