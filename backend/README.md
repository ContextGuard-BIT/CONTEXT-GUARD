# ContextGuard backend

FastAPI accepts pasted text, screenshots, and public page URLs. It validates the request, obtains evidence and a verdict, and saves analysis history. The server works with a labeled demonstration example before the team’s external adapters are configured.

## Run on Windows

Run from the repository root in PowerShell.

```powershell
$envPath = Join-Path $env:LOCALAPPDATA 'ContextGuard-venv'
py -3 -m venv $envPath
$python = Join-Path $envPath 'Scripts\python.exe'
& $python -m pip install -r backend\requirements.txt
& $python -m uvicorn backend.main:app --reload
```

Open [Swagger](http://127.0.0.1:8000/docs). Submit the prefilled example in `POST /api/analyze/text`, then use `GET /api/history?limit=1`. For screenshots, [install Tesseract with English data](https://tesseract-ocr.github.io/tessdoc/Installation). Set `TESSERACT_CMD` or `TESSDATA_PREFIX` if the executable or English data is outside its default location.

## Inputs and endpoints

| Endpoint | Input | Result |
|---|---|---|
| `GET /health` | None | Process status |
| `GET /ready` | None | Database readiness |
| `POST /api/analyze/text` | JSON `claim`, optional `source_passage` and `source_url` | Verdict |
| `POST /api/analyze/image` | Multipart `image`, optional `source_passage` and `source_url` | Verdict and `extracted_claim` |
| `POST /api/analyze/url` | JSON `url` for the content being checked, optional `source_passage` and `source_url` for evidence | Verdict, `extracted_claim`, and `submitted_url` |
| `GET /api/history` | Optional `limit` from 1 to 100, default 20 | Recent results for the caller |

`url` on the URL endpoint identifies the page containing the claim. `source_url` identifies an evidence page. The backend fetches it if no evidence passage was pasted. Pasted evidence takes priority. If both evidence inputs are omitted, the configured retriever can look for evidence. Redirected URLs use the final page URL in the result and history.

The URL reader accepts public HTTP(S) HTML and plain-text pages on standard ports. It validates destinations and redirects, verifies TLS, and bounds the response size and time. For an article longer than 4,000 characters, the backend can use the publisher’s main heading, or its article sharing title if the heading is unavailable. A configured claim extractor gets the article text up to 30,000 characters. Above that limit only a usable headline is submitted for extraction. When neither route can identify a claim, the API returns an actionable reason. Pages that require an interactive browser can be submitted as pasted text or screenshots.

Pasted claims are limited to 4,000 characters and evidence passages to 30,000. Screenshots accept still PNG, JPEG, and WebP up to 5 MiB and 12 megapixels. OCR corrects orientation and flattens transparency before recognition. Blank source inputs are treated as missing. A valid inconclusive result is HTTP 200 with a null label and score.

## Connect the team's Python modules

Set the environment variables before starting the server. Use the actual module and callable names agreed with the team. Callable references use `module:function` and accept ordinary functions or `async def`.

| Setting | Callable contract |
|---|---|
| `CONTEXTGUARD_CLAIM_EXTRACTOR` | Receives submitted text and returns a faithful claim excerpt as a string or a dictionary with `claim` and optional `entities`, `dates`, `numeric_values`, `qualifiers`, and `claim_strength`. The excerpt must appear in the submitted text, apart from whitespace differences. |
| `CONTEXTGUARD_RETRIEVER` | Receives the analyzed claim. Returns `None`, a passage string, `{"passage":"...","source_url":"https://..."}`, or an ordered list of up to 10 passage objects. Optional passage fields are `title` and `section`. |
| `CONTEXTGUARD_ANALYZER` | Receives `(claim, source_passage)`. If a retriever returns several passages, this existing interface gets the first one. |
| `CONTEXTGUARD_MULTI_ANALYZER` | Receives `(claim, passages)`, with the examined passages in the same order as retrieval. Takes precedence over the single-passage analyzer when configured. |
| `CONTEXTGUARD_ADAPTER_TIMEOUT_SECONDS` | Per-call deadline, default 30 seconds. A synchronous provider should also set its own network timeouts. |

The analyzer returns the existing verdict dictionary with `status` and `explanation`. A classified result also needs a known `label` and an exact `evidence` excerpt. Optional scores are an integer from 0 to 100 and a confidence from 0 to 1.

The response adds `analyzed_claim`, `structured_claim` when an extractor ran, `evidence_passages`, `evidence_index`, `source_span`, and `claim_span`. `evidence_index` is zero-based and selects the passage containing the quote. The multi-source analyzer must specify the index if its quote appears in several passages. Each optional span uses `{"start": n, "end": m}` with a zero-based start and exclusive end in Unicode code points. For JavaScript highlighting, use `Array.from(text).slice(start, end).join("")`. Claim spans refer to `analyzed_claim` and source spans refer to the selected passage's text. If a quote occurs once in its selected passage, the backend supplies the source span automatically. Repeated quotes keep the span empty unless the model supplies a valid position.

A failed fetch, malformed provider response, or invalid highlight does not write history. No source found produces `insufficient_evidence`. Use the `mode` field to distinguish the demo verdict from a model result. The default CORS origins are `http://localhost:5173` and `http://127.0.0.1:5173`. Override `CONTEXTGUARD_CORS_ORIGINS` as needed.

## Storage, testing, and Docker

Local history lives in the Git-ignored `backend/database/contextguard.sqlite3` file. `DATABASE_URL` selects another database. With the `psycopg2-binary` PostgreSQL driver, use the `postgresql+psycopg2://` scheme for both `DATABASE_URL` and `CONTEXTGUARD_TEST_POSTGRES_URL`. Startup upgrades past schemas without discarding history. For shared use, set `CONTEXTGUARD_API_TOKENS` to a server-side JSON mapping of user IDs to unique bearer tokens. Each caller sees their own records. Use anonymous mode on localhost.

`docker compose up --build` starts an API with OCR and a persistent PostgreSQL volume. The container build includes the teammate directories. Their runtime packages can be declared in `ml_nlp/requirements.txt` and `data_retrieval/requirements.txt`. Compose forwards the integration and authentication settings.

```powershell
& $python -m pip install 'pytest>=8' 'httpx>=0.27'
& $python -m pytest backend/tests -v
```

The real OCR cases require Tesseract. To run the PostgreSQL cases, install `psycopg2-binary` and set `CONTEXTGUARD_TEST_POSTGRES_URL` to a test database where the test account can create schemas.
