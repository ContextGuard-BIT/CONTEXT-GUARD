from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker

from backend.analysis import load_adapter
from backend.database import db as database
from backend.main import app


@pytest.fixture
def isolated_db(monkeypatch):
    engines = []

    def configure(url):
        engine = database.build_engine(url)
        engines.append(engine)
        monkeypatch.setattr(database, "engine", engine)
        monkeypatch.setattr(database, "SessionLocal", sessionmaker(bind=engine))
        return engine

    for setting in (
        "CONTEXTGUARD_ANALYZER", "CONTEXTGUARD_MULTI_ANALYZER", "CONTEXTGUARD_CLAIM_EXTRACTOR",
        "CONTEXTGUARD_RETRIEVER", "CONTEXTGUARD_API_TOKENS",
    ):
        monkeypatch.delenv(setting, raising=False)

    try:
        yield configure
    finally:
        for engine in engines:
            engine.dispose()
        load_adapter.cache_clear()


@pytest.fixture
def client(tmp_path, isolated_db):
    isolated_db(URL.create("sqlite", database=str(tmp_path / "history.sqlite3")))
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def screenshot():
    with BytesIO() as data:
        Image.new("RGB", (24, 12), "white").save(data, "PNG")
        return {"image": ("example.png", data.getvalue(), "image/png")}
