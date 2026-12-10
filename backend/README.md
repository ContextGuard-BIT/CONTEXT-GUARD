# ContextGuard backend

The FastAPI service validates text and screenshot submissions, obtains a verdict, and records analysis history. It runs independently with a clearly labeled sample verdict. The frontend, ML, and retrieval teams connect through the interfaces below.

## Run on Windows

Run these commands in PowerShell from the repository root.

```powershell
$contextguardEnv = Join-Path $env:LOCALAPPDATA 'ContextGuard-venv'
py -3 -m venv $contextguardEnv
$contextguardPython = Join-Path $contextguardEnv 'Scripts\python.exe'
& $contextguardPython -m pip install -r backend\requirements.txt
& $contextguardPython -m uvicorn backend.main:app --reload
```

Visit [Swagger](http://127.0.0.1:8000/docs). Pick `POST /api/analyze/text`, select **Try it out**, and submit the prefilled example. Then open `GET /api/history` and set `limit` to `1` to see the saved record. When reopening PowerShell, set the two variables again and repeat the Uvicorn command.

For screenshots on Windows, [install Tesseract with English data](https://tesseract-ocr.github.io/tessdoc/Installation). If it is outside PATH, set its executable before starting Uvicorn.

```powershell
$env:TESSERACT_CMD = 'C:\Program Files\Tesseract-OCR\tesseract.exe'
```

## HTTP contract for the frontend

| Endpoint | Input | Result |
|---|---|---|
| `GET /health` | None | `{"status":"ok"}` |
| `POST /api/analyze/text` | JSON with `claim` and optional `source_passage` | Verdict |
| `POST /api/analyze/image` | Multipart form with `image` and optional `source_passage` | Verdict plus `extracted_claim` |
| `GET /api/history` | Optional `limit` from 1 to 100, default 20 | Newest results first |

Text limits are 4,000 characters for a claim and 30,000 for a source passage. Screenshot formats are PNG, JPEG, and WebP, up to 5 MiB and 12 megapixels. The screenshots are read into memory for OCR and the image files are discarded. History stores the submitted or OCR-extracted claim, any source passage, the verdict, and its timestamp. A history record with no source stores an empty string.

The verdict includes `mode`, `status`, `label`, `evidence`, `explanation`, `score`, and `confidence`. The sample is marked `mode: "demo"`. A valid but inconclusive analysis is HTTP 200 and has a null label. Invalid input returns 422. A bad image or oversized image returns 415 or 413. A missing OCR executable returns 503. An OCR timeout returns 504. An adapter failure returns 502. Failed requests do not create history rows.

The default CORS settings allow React on localhost port 5173. Set `CONTEXTGUARD_CORS_ORIGINS` to a comma-separated list if the frontend uses a different origin.

## Connect the team's Python code

Set these environment variables to the agreed Python module and function names before starting the server. Leave them unset for the sample workflow.

| Setting | Callable contract |
|---|---|
| `CONTEXTGUARD_ANALYZER` | `module:function` that takes `(claim, source_passage)` and returns a verdict dictionary |
| `CONTEXTGUARD_RETRIEVER` | `module:function` that takes `(claim)` and returns a passage string or `None` |

The model dictionary needs `status` and `explanation`. For `classified` it also needs one of the five labels in `backend/analysis.py` and an exact `evidence` substring from the source. Optional `score` runs from 0 to 100 and `confidence` from 0 to 1. Inconclusive statuses are `insufficient_evidence` and `conflicting_evidence`. The API labels successful model calls `mode: "model"`. A supplied source passage goes directly to the analyzer. When omitted, the backend asks the retriever. With no evidence available, it returns `insufficient_evidence`.

## Storage and Docker

Local runs use `backend/database/contextguard.sqlite3`, which Git ignores. `DATABASE_URL` can select a different database. `docker compose up --build` uses PostgreSQL with a named volume and includes Tesseract. It serves the API at `127.0.0.1:8000` on the host. Use sample data when sharing an unauthenticated development instance.

## Run the tests

From the repository root, use the same virtual environment.

```powershell
& $contextguardPython -m pip install 'pytest>=8' 'httpx>=0.27'
& $contextguardPython -m pytest backend/tests -v
```

The tests exercise the API, validation, screenshot flow, paired adapter interfaces, and isolated SQLite history. The screenshot route tests replace the Tesseract subprocess with a controlled response.
