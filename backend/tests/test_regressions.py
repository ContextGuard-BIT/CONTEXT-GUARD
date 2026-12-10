from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from os import getenv
from pathlib import Path
from shutil import which
from subprocess import CalledProcessError, CompletedProcess
from sys import modules
from time import sleep
from types import ModuleType

import anyio
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont
import pytest
from sqlalchemy.engine import URL
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from backend import analysis
from backend.analysis import DEMO_CLAIM, DEMO_PASSAGE
from backend.config import MAX_IMAGE_BYTES, MAX_IMAGE_PIXELS, MAX_TEXT_REQUEST_BYTES
from backend.main import app
from backend.modules import ocr

TEXT = "/api/analyze/text"
IMAGE = "/api/analyze/image"
HISTORY = "/api/history"
PAYLOAD = {"claim": DEMO_CLAIM, "source_passage": DEMO_PASSAGE}
URL_OF_SOURCE = "https://example.org/reports/trial?section=results"
MODEL_VERDICT = {
    "status": "classified", "label": "context_omitted",
    "evidence": "only on weekdays", "explanation": "A restriction was omitted.",
}


def adapter(monkeypatch, setting, implementation):
    provider = ModuleType(f"fixture_{setting.lower()}")
    provider.call = implementation
    monkeypatch.setitem(modules, provider.__name__, provider)
    monkeypatch.setenv(f"CONTEXTGUARD_{setting}", f"{provider.__name__}:call")


def image_upload(image, kind="PNG", **options):
    out = BytesIO()
    image.save(out, kind, **options)
    content_type = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp"}[kind]
    return {"image": ("claim." + kind.lower(), out.getvalue(), content_type)}


def fake_ocr(monkeypatch, result=DEMO_CLAIM):
    monkeypatch.setattr(
        ocr, "run", lambda args, **kwargs: CompletedProcess(args, 0, stdout=result.encode())
    )


@pytest.mark.parametrize(("field", "length", "status"), [
    ("claim", 3_999, 200), ("claim", 4_000, 200), ("claim", 4_001, 422),
    ("source_passage", 29_999, 200), ("source_passage", 30_000, 200), ("source_passage", 30_001, 422),
])
def test_text_length_boundaries(client, field, length, status):
    response = client.post(TEXT, json={**PAYLOAD, field: "a" * length})
    assert response.status_code == status


@pytest.mark.parametrize(("source", "status"), [
    (None, 200), ("", 200), ("   ", 200), (" " + "x" * 30_000 + " ", 200), ("x" * 30_001, 422),
])
def test_source_validation_matches_between_routes(client, screenshot, monkeypatch, source, status):
    fake_ocr(monkeypatch)
    body = {"claim": DEMO_CLAIM, "source_passage": source}
    form = {} if source is None else {"source_passage": source}
    text = client.post(TEXT, json=body)
    image = client.post(IMAGE, files=screenshot, data=form)
    assert text.status_code == image.status_code == status
    if status == 200:
        assert text.json()["status"] == image.json()["status"]
        assert len(client.get(HISTORY).json()) == 2
    else:
        assert client.get(HISTORY).json() == []


@pytest.mark.parametrize("payload", [
    {"claim": "\u200b\u200d"}, {"claim": "A\x00B"},
    {"claim": DEMO_CLAIM, "source_pasage": DEMO_PASSAGE},
    {"claim": DEMO_CLAIM, "source_passage": DEMO_PASSAGE, "source_url": "file:///sample"},
    {"claim": None}, {"claim": ["a"]},
])
def test_invalid_text_requests_are_rejected_without_a_row(client, payload):
    assert client.post(TEXT, json=payload).status_code == 422
    assert client.get(HISTORY).json() == []


@pytest.mark.parametrize(("fields", "bad_field"), [
    ([("source_url", "invalid URL")], "source_url"),
    ([("source_passage", "x" * 30_001)], "source_passage"),
    ([("sourcePassage", DEMO_PASSAGE)], "sourcePassage"),
    ([("source_url", URL_OF_SOURCE), ("source_url", URL_OF_SOURCE)], "source_url"),
    ([("image", None)], "image"),
])
def test_image_reports_field_errors_before_ocr(client, screenshot, monkeypatch, fields, bad_field):
    calls = []

    def unavailable(*args, **kwargs):
        calls.append(True)
        raise FileNotFoundError

    monkeypatch.setattr(ocr, "run", unavailable)
    parts = [("image", screenshot["image"])]
    for name, value in fields:
        parts.append((name, screenshot["image"] if name == "image" else (None, value)))
    response = client.post(IMAGE, files=parts, headers={"Origin": "http://localhost:5173"})

    assert response.status_code == 422
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert ["body", bad_field] in [error["loc"] for error in response.json()["detail"]]
    assert calls == []
    assert client.get(HISTORY).json() == []


def test_invalid_content_and_missing_upload(client):
    assert client.post(TEXT, content="{", headers={"Content-Type": "application/json"}).status_code == 422
    assert client.post(TEXT, content="claim", headers={"Content-Type": "text/plain"}).status_code == 422
    assert client.post(IMAGE).status_code == 422
    assert client.get(HISTORY).json() == []


def test_unicode_and_pasted_source_preserve_provenance_and_skip_retrieval(client, monkeypatch):
    def unexpected_retrieval(claim):
        pytest.fail("Pasted evidence should bypass retrieval.")

    adapter(monkeypatch, "RETRIEVER", unexpected_retrieval)
    response = client.post(TEXT, json={"claim": "ಕರ್ನಾಟಕ — Bengaluru", "source_passage": DEMO_PASSAGE,
                                      "source_url": URL_OF_SOURCE})
    assert response.status_code == 200
    assert response.json()["source_url"] == URL_OF_SOURCE
    stored = client.get(HISTORY, params={"limit": 1}).json()[0]
    assert (stored["claim"], stored["source_url"]) == ("ಕರ್ನಾಟಕ — Bengaluru", URL_OF_SOURCE)


@pytest.mark.parametrize("use_chunks", [False, True])
def test_total_body_limit_is_applied_before_processing(client, use_chunks):
    part = b" " * (MAX_TEXT_REQUEST_BYTES // 2 + 1)
    content = iter([part, part]) if use_chunks else part * 2
    response = client.post(TEXT, content=content, headers={"Content-Type": "application/json"})
    assert response.status_code == 413
    assert client.get(HISTORY).json() == []


@pytest.mark.parametrize("kind", ["PNG", "JPEG", "WEBP"])
def test_supported_image_formats(client, monkeypatch, kind):
    fake_ocr(monkeypatch)
    upload = image_upload(Image.new("RGB", (32, 16), "white"), kind)
    response = client.post(IMAGE, files=upload, data={"source_passage": DEMO_PASSAGE, "source_url": URL_OF_SOURCE})
    assert response.status_code == 200
    assert response.json()["source_url"] == URL_OF_SOURCE


def test_ocr_preserves_rotation_metadata_and_flattens_transparency(monkeypatch):
    def check_pixels(args, **kwargs):
        with Image.open(BytesIO(kwargs["input"])) as normalized:
            observed.append((normalized.size, normalized.getpixel((0, 0))))
        return CompletedProcess(args, 0, stdout=b"Text")

    observed = []
    monkeypatch.setattr(ocr, "run", check_pixels)
    original = Image.new("RGB", (10, 24), "white")
    orientation = original.getexif()
    orientation[274] = 6
    jpeg = image_upload(original, "JPEG", exif=orientation)["image"][1]
    assert ocr.extract_text(jpeg) == "Text"
    rgba = image_upload(Image.new("RGBA", (17, 9), (0, 0, 0, 0)))["image"][1]
    assert ocr.extract_text(rgba) == "Text"
    assert observed == [((24, 10), (255, 255, 255)), ((17, 9), (255, 255, 255))]


@pytest.mark.parametrize("transparent", [False, True])
def test_real_tesseract_reads_opaque_and_transparent_claims(client, transparent):
    binary = getenv("TESSERACT_CMD") or which("tesseract")
    if not binary or not (Path(binary).is_file() or which(binary)):
        pytest.skip("Install Tesseract with English data or set TESSERACT_CMD.")
    mode, background = ("RGBA", (0, 0, 0, 0)) if transparent else ("RGB", "white")
    image = Image.new(mode, (1150, 150), background)
    fonts = [Path("C:/Windows/Fonts/arial.ttf"),
             Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")]
    font_path = next((path for path in fonts if path.exists()), None)
    font = ImageFont.truetype(str(font_path), 46) if font_path else ImageFont.load_default(size=46)
    ImageDraw.Draw(image).text((45, 40), DEMO_CLAIM, font=font, fill="black")
    response = client.post(IMAGE, files=image_upload(image), data={"source_passage": DEMO_PASSAGE})
    assert response.status_code == 200, response.text
    assert response.json()["extracted_claim"] == DEMO_CLAIM
    assert response.json()["label"] == "context_omitted"


def test_ocr_boundary_and_image_decode_errors(client, monkeypatch):
    fake_ocr(monkeypatch)
    upload = image_upload(Image.new("RGB", (32, 16), "white"))
    image_data = upload["image"][1]
    for length, expected in [(MAX_IMAGE_BYTES, 200), (MAX_IMAGE_BYTES + 1, 413)]:
        data = image_data.ljust(length, b"\x00")
        response = client.post(IMAGE, files={"image": ("claim.png", data, "image/png")})
        assert response.status_code == expected
    assert client.post(IMAGE, files={"image": ("claim.png", image_data[:28], "image/png")}).status_code == 415
    width = MAX_IMAGE_PIXELS // 3000
    for size, expected in [((width, 3000), 200), ((width + 1, 3000), 413)]:
        assert client.post(IMAGE, files=image_upload(Image.new("RGB", size))).status_code == expected

    animated = image_upload(Image.new("RGB", (24, 16), "white"), save_all=True,
                            append_images=[Image.new("RGB", (24, 16), "black")])
    assert client.post(IMAGE, files=animated).status_code == 415


def test_blank_overlong_and_failed_ocr_write_no_history(client, screenshot, monkeypatch):
    for value in (" \n", "x" * 4001):
        fake_ocr(monkeypatch, value)
        assert client.post(IMAGE, files=screenshot).status_code == 422

    def unsuccessful(args, **kwargs):
        raise CalledProcessError(1, args)

    monkeypatch.setattr(ocr, "run", unsuccessful)
    assert client.post(IMAGE, files=screenshot).status_code == 503
    assert client.get(HISTORY).json() == []


@pytest.mark.parametrize(("value", "expected"), [
    (None, 200), ("  ", 200), ([], 200), ([{"passage": 23}], 502), ("x" * 30001, 502),
    ({"passage": DEMO_PASSAGE, "source_url": "file:///sample"}, 502),
])
def test_retriever_output_is_validated(client, monkeypatch, value, expected):
    adapter(monkeypatch, "RETRIEVER", lambda claim: value)
    response = client.post(TEXT, json={"claim": DEMO_CLAIM})
    assert response.status_code == expected
    if expected == 200:
        assert response.json()["status"] == "insufficient_evidence"
    else:
        assert client.get(HISTORY).json() == []


def test_async_adapters_and_provenance(client, monkeypatch):
    async def retrieve(claim):
        assert claim == DEMO_CLAIM
        return {"passage": DEMO_PASSAGE, "source_url": URL_OF_SOURCE}

    async def classify(claim, passage):
        assert (claim, passage) == (DEMO_CLAIM, DEMO_PASSAGE)
        return MODEL_VERDICT

    adapter(monkeypatch, "RETRIEVER", retrieve)
    adapter(monkeypatch, "ANALYZER", classify)
    response = client.post(TEXT, json={"claim": DEMO_CLAIM})
    assert response.status_code == 200
    assert response.json()["mode"] == "model"
    assert response.json()["source_url"] == URL_OF_SOURCE
    assert client.get(HISTORY).json()[0]["source_url"] == URL_OF_SOURCE


@pytest.mark.parametrize(("setting", "asynchronous"), [
    ("RETRIEVER", False), ("ANALYZER", True),
])
def test_provider_timeouts_return_504_without_writes(client, monkeypatch, setting, asynchronous):
    def sync_wait(*args):
        sleep(0.25)

    async def async_wait(*args):
        await anyio.sleep(0.25)

    monkeypatch.setattr(analysis, "ADAPTER_TIMEOUT_SECONDS", 0.06)
    adapter(monkeypatch, setting, async_wait if asynchronous else sync_wait)
    payload = PAYLOAD if setting == "ANALYZER" else {"claim": DEMO_CLAIM}
    assert client.post(TEXT, json=payload).status_code == 504
    assert client.get(HISTORY).json() == []


def test_provider_errors_are_sanitized(client, monkeypatch):
    def unavailable(claim):
        raise RuntimeError("internal provider detail")

    adapter(monkeypatch, "RETRIEVER", unavailable)
    response = client.post(TEXT, json={"claim": DEMO_CLAIM})
    assert response.status_code == 502
    assert response.json()["detail"] == "The retrieval adapter failed."
    assert client.get(HISTORY).json() == []


@pytest.mark.parametrize("label", [
    "context_preserved", "context_omitted", "context_exaggerated", "context_contradicted",
    "numerical_distortion",
])
def test_all_supported_labels_and_score_boundaries(client, monkeypatch, label):
    for score, confidence in [(0, 0), (100, 1)]:
        adapter(monkeypatch, "ANALYZER", lambda c, s, a=score, b=confidence: {
            **MODEL_VERDICT, "label": label, "score": a, "confidence": b,
        })
        analysis.load_adapter.cache_clear()
        verdict = client.post(TEXT, json=PAYLOAD).json()
        assert (verdict["label"], verdict["score"], verdict["confidence"]) == (label, score, confidence)


@pytest.mark.parametrize("status", ["insufficient_evidence", "conflicting_evidence"])
def test_inconclusive_model_results(client, monkeypatch, status):
    adapter(monkeypatch, "ANALYZER", lambda c, s: {"status": status, "explanation": "Further evidence is needed."})
    response = client.post(TEXT, json=PAYLOAD)
    assert response.status_code == 200
    assert response.json()["status"] == status
    assert response.json()["label"] is None


@pytest.mark.parametrize("invalid", [
    {"label": None}, {"label": "unknown"}, {"evidence": None},
    {"evidence": "not in this passage"}, {"evidence": " "}, {"explanation": "  "},
    {"score": True}, {"score": "40"}, {"score": -1}, {"score": 101},
    {"confidence": True}, {"confidence": "0.8"}, {"confidence": -0.1},
    {"confidence": 1.1}, {"confidence": float("nan")}, {"confidence": float("inf")},
    {"status": "conflicting_evidence"}, {"unexpected": "field"},
])
def test_invalid_model_verdict_never_enters_history(client, monkeypatch, invalid):
    adapter(monkeypatch, "ANALYZER", lambda c, s: {**MODEL_VERDICT, **invalid})
    assert client.post(TEXT, json=PAYLOAD).status_code == 502
    assert client.get(HISTORY).json() == []


def test_history_is_partitioned_by_bearer_token(client, monkeypatch):
    assert client.post(TEXT, json=PAYLOAD).status_code == 200
    monkeypatch.setenv("CONTEXTGUARD_API_TOKENS", json.dumps({"alice": "sample-token-a", "bob": "sample-token-b"}))
    alice = {"Authorization": "Bearer sample-token-a"}
    bob = {"Authorization": "Bearer sample-token-b"}
    assert client.get(HISTORY).status_code == 401
    assert client.post(TEXT, json=PAYLOAD, headers={"Authorization": "Bearer wrong"}).status_code == 401
    for headers, name in [(alice, "alice"), (bob, "bob")]:
        assert client.post(TEXT, json={"claim": f"{name}'s request"}, headers=headers).status_code == 200
        assert {row["claim"] for row in client.get(HISTORY, headers=headers).json()} == {f"{name}'s request"}


def test_cors_allows_configured_frontend_and_authorization(client):
    headers = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type,authorization"}
    for origin, expected in [("http://localhost:5173", 200), ("http://localhost:3000", 400)]:
        response = client.options(TEXT, headers={**headers, "Origin": origin})
        assert response.status_code == expected
        assert response.headers.get("access-control-allow-origin") == (origin if expected == 200 else None)


def test_history_limit_defaults_and_retries(client):
    for _ in range(23):
        assert client.post(TEXT, json=PAYLOAD).status_code == 200
    assert len(client.get(HISTORY).json()) == 20
    assert len(client.get(HISTORY, params={"limit": 100}).json()) == 23
    assert len(client.get(HISTORY, params={"limit": 1}).json()) == 1
    for bad in (0, 101, "1.5", "words"):
        assert client.get(HISTORY, params={"limit": bad}).status_code == 422


def test_default_sqlite_handles_concurrent_requests(client):
    with ThreadPoolExecutor(max_workers=4) as executor:
        results = list(executor.map(lambda i: client.post(TEXT, json={"claim": f"Claim {i}"}), range(12)))
    assert all(response.status_code == 200 for response in results)
    assert len(client.get(HISTORY).json()) == 12


def test_failed_writes_are_reported_without_a_saved_row(client, monkeypatch):
    def unavailable(self):
        raise OperationalError("commit", {}, RuntimeError("database offline"))

    monkeypatch.setattr(Session, "commit", unavailable)
    assert client.post(TEXT, json=PAYLOAD).status_code == 503
    assert client.get(HISTORY).json() == []


@pytest.mark.parametrize("old_shape", ["starter", "previous", "memory"])
def test_existing_databases_upgrade_and_memory_database_is_usable(tmp_path, isolated_db, old_shape):
    url = "sqlite:///:memory:" if old_shape == "memory" else URL.create(
        "sqlite", database=str(tmp_path / "existing.db")
    )
    engine = isolated_db(url)
    if old_shape != "memory":
        new_columns = "" if old_shape == "starter" else ", mode VARCHAR NOT NULL, status VARCHAR NOT NULL, evidence TEXT"
        required = " NOT NULL" if old_shape == "starter" else ""
        with engine.begin() as connection:
            connection.exec_driver_sql(
                "CREATE TABLE analysis_records (id INTEGER PRIMARY KEY, created_at DATETIME, claim TEXT NOT NULL, "
                f"source TEXT NOT NULL, score INTEGER{required}, category VARCHAR{required}, "
                f"confidence FLOAT{required}, nli_label VARCHAR, similarity FLOAT, explanation TEXT{new_columns})"
            )
            fields = "id, created_at, claim, source, score, category, confidence"
            values = "7, '2026-09-01 10:11:12', 'old claim', 'stored source', 15, 'context_preserved', 0.7"
            if old_shape == "previous":
                fields += ", mode, status, evidence"
                values += ", 'demo', 'classified', 'stored source'"
            connection.exec_driver_sql(f"INSERT INTO analysis_records ({fields}) VALUES ({values})")

    with TestClient(app) as client:
        assert client.get("/ready").json() == {"status": "ready"}
        if old_shape != "memory":
            previous = client.get(HISTORY).json()[0]
            assert previous["id"] == 7 and previous["claim"] == "old claim"
            assert previous["mode"] == ("legacy" if old_shape == "starter" else "demo")
        assert client.post(TEXT, json={"claim": "No source available"}).status_code == 200
    with TestClient(app) as client:
        assert client.get(HISTORY).json()[0]["claim"] == "No source available"
        with engine.begin() as connection:
            connection.exec_driver_sql("DROP TABLE analysis_records")
        assert client.get("/health").status_code == 200
        assert client.get("/ready").status_code == 503
