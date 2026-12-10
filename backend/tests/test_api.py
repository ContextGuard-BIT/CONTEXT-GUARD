from io import BytesIO
from subprocess import CompletedProcess, TimeoutExpired
from sys import modules
from types import ModuleType

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker

from backend.analysis import DEMO_CLAIM, DEMO_PASSAGE, load_adapter
from backend.config import MAX_IMAGE_BYTES
from backend.database import db as database
from backend.main import app
from backend.modules import ocr


@pytest.fixture
def client(tmp_path, monkeypatch):
    url = URL.create("sqlite", database=str(tmp_path / "history.sqlite3"))
    engine = create_engine(url)
    monkeypatch.setattr(database, "engine", engine)
    monkeypatch.setattr(database, "SessionLocal", sessionmaker(bind=engine))
    monkeypatch.delenv("CONTEXTGUARD_ANALYZER", raising=False)
    monkeypatch.delenv("CONTEXTGUARD_RETRIEVER", raising=False)

    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        engine.dispose()
        load_adapter.cache_clear()


@pytest.fixture
def screenshot():
    with BytesIO() as data:
        Image.new("RGB", (24, 12), "white").save(data, "PNG")
        return {"image": ("example.png", data.getvalue(), "image/png")}


def test_health_returns_server_status(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_demo_text_returns_sample_verdict(client):
    response = client.post(
        "/api/analyze/text",
        json={"claim": f"  {DEMO_CLAIM}  ", "source_passage": DEMO_PASSAGE},
    )
    assert response.status_code == 200
    result = response.json()
    assert result["mode"] == "demo"
    assert result["status"] == "classified"
    assert result["label"] == "context_omitted"
    assert result["evidence"] == DEMO_PASSAGE
    assert result["confidence"] is None


@pytest.mark.parametrize("payload", [
    {"claim": "Another claim.", "source_passage": DEMO_PASSAGE},
    {"claim": DEMO_CLAIM},
])
def test_inconclusive_response_has_no_label(client, payload):
    result = client.post("/api/analyze/text", json=payload).json()
    assert result["status"] == "insufficient_evidence"
    assert result["label"] is None
    assert result["evidence"] is None


@pytest.mark.parametrize("payload", [
    {"claim": "   "},
    {"source_passage": DEMO_PASSAGE},
    {"claim": 8, "source_passage": DEMO_PASSAGE},
    {"claim": DEMO_CLAIM, "source_passage": " "},
])
def test_invalid_text_does_not_write_history(client, payload):
    assert client.post("/api/analyze/text", json=payload).status_code == 422
    assert client.get("/api/history").json() == []


def test_history_stores_results_and_applies_limit(client):
    assert client.get("/api/history").json() == []
    payload = {"claim": DEMO_CLAIM, "source_passage": DEMO_PASSAGE}
    client.post("/api/analyze/text", json=payload)
    client.post("/api/analyze/text", json={"claim": "A different claim."})

    newest, oldest = client.get("/api/history").json()
    assert newest["id"] > oldest["id"]
    assert newest["label"] is None
    assert oldest["label"] == "context_omitted"
    assert oldest["evidence"] == DEMO_PASSAGE
    assert oldest["source_passage"] == DEMO_PASSAGE
    assert oldest["created_at"].endswith("+00:00")
    assert client.get("/api/history?limit=1").json() == [newest]
    assert client.get("/api/history?limit=0").status_code == 422


def test_swagger_lists_both_submission_routes(client):
    paths = client.get("/openapi.json").json()["paths"]
    assert "application/json" in paths["/api/analyze/text"]["post"]["requestBody"]["content"]
    assert "multipart/form-data" in paths["/api/analyze/image"]["post"]["requestBody"]["content"]


def test_screenshot_runs_through_the_same_pipeline(client, screenshot, monkeypatch):
    def fake_tesseract(args, **kwargs):
        assert args[1:] == ["stdin", "stdout", "-l", "eng"]
        assert kwargs["input"].startswith(b"\x89PNG")
        return CompletedProcess(args, 0, stdout=DEMO_CLAIM.encode())

    monkeypatch.setattr(ocr, "run", fake_tesseract)
    response = client.post(
        "/api/analyze/image", files=screenshot, data={"source_passage": DEMO_PASSAGE}
    )
    assert response.status_code == 200
    assert response.json()["extracted_claim"] == DEMO_CLAIM
    assert response.json()["label"] == "context_omitted"
    assert len(client.get("/api/history").json()) == 1


@pytest.mark.parametrize(("problem", "status"), [
    (FileNotFoundError(), 503),
    (TimeoutExpired("tesseract", 15), 504),
])
def test_screenshot_reports_ocr_failures(client, screenshot, monkeypatch, problem, status):
    def unavailable(*args, **kwargs):
        raise problem

    monkeypatch.setattr(ocr, "run", unavailable)
    assert client.post("/api/analyze/image", files=screenshot).status_code == status
    assert client.get("/api/history").json() == []


def test_unreadable_and_oversize_uploads_are_rejected(client):
    for content, status in [(b"not a PNG", 415), (b"x" * (MAX_IMAGE_BYTES + 1), 413)]:
        files = {"image": ("upload.png", content, "image/png")}
        assert client.post("/api/analyze/image", files=files).status_code == status
    assert client.get("/api/history").json() == []


def test_configured_adapters_can_retrieve_and_classify(client, monkeypatch):
    adapters = ModuleType("test_team_adapters")
    adapters.retrieve = lambda claim: DEMO_PASSAGE

    def classify(claim, source_passage):
        assert (claim, source_passage) == (DEMO_CLAIM, DEMO_PASSAGE)
        return {
            "status": "classified",
            "label": "context_omitted",
            "evidence": "only on weekdays",
            "explanation": "A condition was dropped.",
            "score": 42,
            "confidence": 0.8,
        }

    adapters.classify = classify
    monkeypatch.setitem(modules, adapters.__name__, adapters)
    monkeypatch.setenv("CONTEXTGUARD_RETRIEVER", "test_team_adapters:retrieve")
    monkeypatch.setenv("CONTEXTGUARD_ANALYZER", "test_team_adapters:classify")
    response = client.post("/api/analyze/text", json={"claim": DEMO_CLAIM})

    assert response.status_code == 200
    assert response.json()["mode"] == "model"
    assert response.json()["evidence"] == "only on weekdays"
    assert client.get("/api/history").json()[0]["score"] == 42


def test_invalid_model_evidence_returns_502_and_does_not_save(client, monkeypatch):
    adapters = ModuleType("test_bad_adapter")
    adapters.classify = lambda claim, source: {
        "status": "classified",
        "label": "context_omitted",
        "evidence": "Made-up excerpt",
        "explanation": "A condition was dropped.",
    }
    monkeypatch.setitem(modules, adapters.__name__, adapters)
    monkeypatch.setenv("CONTEXTGUARD_ANALYZER", "test_bad_adapter:classify")
    response = client.post(
        "/api/analyze/text", json={"claim": DEMO_CLAIM, "source_passage": DEMO_PASSAGE}
    )
    assert response.status_code == 502
    assert client.get("/api/history").json() == []
