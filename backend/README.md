# ContextGuard backend

The FastAPI service analyzes text and screenshots, attaches source information, and saves history. It runs independently with a labeled demo verdict. Frontend, ML, and retrieval can connect through the contracts below.

## Run on Windows

Run these commands from the repository root.

```powershell
$contextguardEnv = Join-Path $env:LOCALAPPDATA 'ContextGuard-venv'
py -3 -m venv $contextguardEnv
$contextguardPython = Join-Path $contextguardEnv 'Scripts\python.exe'
& $contextguardPython -m pip install -r backend\requirements.txt
& $contextguardPython -m uvicorn backend.main:app --reload
```

Open [Swagger](http://127.0.0.1:8000/docs), submit the prefilled text example, then run `GET /api/history?limit=1`. When reopening PowerShell, set the two variables again and repeat the Uvicorn command.

For screenshots, [install Tesseract with English data](https://tesseract-ocr.github.io/tessdoc/Installation). If it is outside PATH, set `$env:TESSERACT_CMD` to its executable. If needed, set `$env:TESSDATA_PREFIX` to the directory containing `eng.traineddata`. On Windows these paths are commonly `C:\Program Files\Tesseract-OCR\tesseract.exe` and `C:\Program Files\Tesseract-OCR\tessdata`.

## HTTP contract for the frontend

| Endpoint | Input | Result |
|---|---|---|
| `GET /health` | None | Process status |
| `GET /ready` | None | Database readiness |
| `POST /api/analyze/text` | JSON with `claim`, optional `source_passage` and `source_url` | Verdict |
| `POST /api/analyze/image` | Multipart form with `image` and optional `source_passage` and `source_url` | Same verdict plus `extracted_claim` |
| `GET /api/history` | Optional `limit` from 1 to 100, default 20 | Recent entries for the caller |

Both submission routes trim source text before applying its 30,000-character limit. An omitted, null, or blank passage asks retrieval for evidence. Supply the passage alongside an optional HTTP(S) `source_url`. The URL is returned and saved as provenance. The backend does not fetch that URL. Claims are limited to 4,000 characters. The text route rejects unknown JSON fields.

Screenshots accept still PNG, JPEG, and WebP up to 5 MiB and 12 megapixels. The backend applies EXIF orientation, composites transparent images on white, and discards image files after OCR. The complete request limits leave room for JSON escapes and form data.

A verdict contains `mode`, `status`, `label`, `evidence`, `explanation`, `score`, `confidence`, and `source_url`. Inconclusive results use HTTP 200 and a null label and score. Errors include `401` (bearer token), `413` (request or image size), `415` (unusable image), `422` (validation or empty OCR), `502` (adapter failure), `503` (OCR or database unavailable), and `504` (OCR or provider deadline). Failed requests create no history entry. Intentionally repeating a valid submission creates a new entry.

The default CORS origins are `http://localhost:5173` and `http://127.0.0.1:5173`. Set `CONTEXTGUARD_CORS_ORIGINS` to a comma-separated list for other frontend origins.

## Connect the team's Python code

Set these environment variables before starting the server. The module and function names here refer to your teammates' code.

| Setting | Callable contract |
|---|---|
| `CONTEXTGUARD_ANALYZER` | `module:function` accepting `(claim, source_passage)` and returning a verdict dictionary |
| `CONTEXTGUARD_RETRIEVER` | `module:function` accepting `(claim)` and returning `None`, a passage string, or `{"passage": "...", "source_url": "https://..."}` |
| `CONTEXTGUARD_ADAPTER_TIMEOUT_SECONDS` | Deadline for each provider call, default 30 seconds |

Both synchronous functions and `async def` are supported. A synchronous adapter should also set upstream I/O timeouts because a timed-out Python thread may still finish its work in the background. A pasted passage goes directly to the analyzer. A retriever that finds no passage produces `insufficient_evidence`.

A model result needs a supported `status` and a visible `explanation`. A classified result also needs one of the five labels from `backend/analysis.py` and an exact, nonblank `evidence` substring from the passage. `score` is optional and must be an integer from 0 to 100. `confidence` is optional and must be a finite number from 0 to 1. Boolean and numeric string values are rejected. The API labels results from the configured analyzer `mode: "model"`.

## History, storage, and Docker

Local runs use `backend/database/contextguard.sqlite3`, which Git ignores. `DATABASE_URL` selects another database. Startup upgrades databases created by the previous backend or by the starter schema while preserving their saved IDs, passages, and results. Records from the starter schema use `mode: "legacy"` and `status: "legacy"` because the starter format had no such fields.

For a shared instance, set `CONTEXTGUARD_API_TOKENS` in the server environment as a JSON object mapping stable user IDs to unique bearer tokens. Keep the tokens outside tracked files. Callers then send `Authorization: Bearer <token>`. Each caller sees only their own history. Previously anonymous entries are visible in local anonymous mode only. Keep anonymous mode on localhost.

`docker compose up --build` runs the API, Tesseract, and a persistent PostgreSQL volume. Compose forwards the adapter and frontend settings from your shell or local `.env`. Adapter source from `ml_nlp/` and `data_retrieval/` is copied into the image. Each teammate can declare the packages their adapter needs in their own `requirements.txt` in that directory. The API listens on host loopback at port 8000. Its health check uses `/ready`.

## Run tests

```powershell
& $contextguardPython -m pip install 'pytest>=8' 'httpx>=0.27'
& $contextguardPython -m pytest backend/tests -v
```

The tests use temporary databases. Real OCR tests require Tesseract with English data; other OCR tests exercise the image pipeline and simulate subprocess failures.
