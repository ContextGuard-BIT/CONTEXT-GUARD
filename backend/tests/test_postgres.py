from os import getenv
from uuid import uuid4

from fastapi.testclient import TestClient
import pytest
from sqlalchemy.engine import make_url
from sqlalchemy.schema import CreateSchema, DropSchema

from backend.analysis import DEMO_CLAIM, DEMO_PASSAGE
from backend.database import db
from backend.main import app


@pytest.mark.parametrize("schema_version", ["fresh", "starter", "audit-release"])
def test_postgresql_persistence_and_upgrade(isolated_db, schema_version):
    value = getenv("CONTEXTGUARD_TEST_POSTGRES_URL")
    if not value:
        pytest.skip("Set CONTEXTGUARD_TEST_POSTGRES_URL to an integration test database.")
    url = make_url(value)
    assert url.get_backend_name() == "postgresql"
    schema = f"contextguard_test_{uuid4().hex}"
    admin = db.build_engine(url)
    with admin.begin() as connection:
        connection.execute(CreateSchema(schema))

    engine = isolated_db(url.update_query_dict({"options": f"-csearch_path={schema}"}))
    try:
        if schema_version != "fresh":
            with engine.begin() as connection:
                connection.exec_driver_sql(
                    "CREATE TABLE analysis_records (id SERIAL PRIMARY KEY, created_at TIMESTAMP, "
                    "claim TEXT NOT NULL, source TEXT NOT NULL, score INTEGER NOT NULL, "
                    "category VARCHAR(64) NOT NULL, confidence FLOAT NOT NULL, nli_label VARCHAR(32), "
                    "similarity FLOAT, explanation TEXT)"
                )
                connection.exec_driver_sql(
                    "INSERT INTO analysis_records "
                    "(created_at, claim, source, score, category, confidence) "
                    "VALUES (TIMESTAMP '2026-12-01 10:00:00', 'old claim', 'sample source', 10, 'context_preserved', 0.7)"
                )
            if schema_version == "audit-release":
                with engine.begin() as connection:
                    for name, kind in [
                        ("mode", "VARCHAR(16) NOT NULL DEFAULT 'demo'"),
                        ("status", "VARCHAR(32) NOT NULL DEFAULT 'classified'"),
                        ("evidence", "TEXT"),
                        ("owner_id", "VARCHAR(128)"),
                        ("source_url", "TEXT"),
                    ]:
                        connection.exec_driver_sql(f"ALTER TABLE analysis_records ADD COLUMN {name} {kind}")
                    for name in ("score", "category", "confidence"):
                        connection.exec_driver_sql(f"ALTER TABLE analysis_records ALTER COLUMN {name} DROP NOT NULL")
                    connection.exec_driver_sql(
                        "UPDATE analysis_records SET source_url = 'https://example.org/previous', evidence = 'sample source'"
                    )

        with TestClient(app) as client:
            assert client.get("/ready").json() == {"status": "ready"}
            existing = client.get("/api/history").json()
            if schema_version != "fresh":
                assert existing[0]["claim"] == "old claim"
                assert existing[0]["mode"] == ("legacy" if schema_version == "starter" else "demo")
                if schema_version == "audit-release":
                    assert existing[0]["source_url"] == "https://example.org/previous"
            claim = {"claim": DEMO_CLAIM, "source_passage": DEMO_PASSAGE,
                     "source_url": "https://example.org/trial"}
            response = client.post("/api/analyze/text", json=claim)
            assert response.status_code == 200, response.text
            assert response.json()["label"] == "context_omitted"
            assert client.post("/api/analyze/text", json={"claim": "No evidence"}).status_code == 200
        with TestClient(app) as client:
            rows = client.get("/api/history").json()
            assert rows[0]["claim"] == "No evidence"
            assert rows[1]["source_url"] == claim["source_url"]
            assert rows[1]["evidence_passages"][0]["passage"] == DEMO_PASSAGE
    finally:
        engine.dispose()
        with admin.begin() as connection:
            connection.execute(DropSchema(schema, cascade=True))
        admin.dispose()
