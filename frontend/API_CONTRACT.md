# ContextGuard FastAPI contract

## Integration status

The local analyzer uses the FastAPI endpoints below. Set the public base to `http://127.0.0.1:8000`. The optional connection check calls `GET /health`.

| Input | Single submission | Payload |
|---|---|---|
| Text or headline | `POST /api/analyze/text` | JSON `claim` |
| URL | `POST /api/analyze/url` | JSON `url` |
| Screenshot | `POST /api/analyze/image` | Multipart file named `image` |

Each accepts optional `source_passage` and `source_url`. HTTP 200 contains the final verdict. The results page reads it from the current React session. It preserves missing scores and confidence, labels demo output, and uses local display keys for passages. FastAPI returns offsets in Unicode code points. The adapter converts them to UTF-16 for browser highlighting.

URL results include `extracted_claim` and `analyzed_claim`. Long articles can use the publisher’s headline when no claim extractor is configured. Submission of an article alone does not supply independent evidence. For handled URL or adapter failures, FastAPI returns a short public `detail` string with `error.code` set to `analysis_failure`. The analyzer displays that reason and retains the draft.

The sections below describe the earlier proposal. Polling, server-side cancellation, result lookup and administrative routes remain outside the local analyzer integration. [Backend integration handoff](BACKEND_INTEGRATION_HANDOFF.md)

## Proposed endpoints

| Method | Proposed path | Capability |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Minimal service status. Keep operational details private. |
| `GET` | `/api/v1/capabilities` | Optional discovery of supported input modes and limits, analysis protocol, progress, cancellation, and history. Use confirmed configuration where discovery is unavailable. Capabilities describe availability. Authorization comes from FastAPI. |
| `POST` | `/api/v1/analyses` | Submit one analysis. Confirm a synchronous result or an asynchronous job acknowledgement. |
| `GET` | `/api/v1/analyses/{id}` | Read authorized status or result when supported. Required for proposed polling and recoverable ID-based navigation. |
| `POST` | `/api/v1/analyses/{id}/cancel` | Request cancellation of an authorized queued or processing job when supported. |
| `GET` | `/api/v1/analyses` | Owner-scoped history with pagination and agreed search/filter parameters. |
| `DELETE` | `/api/v1/analyses/{id}` | Delete an authorized analysis under the agreed retention policy. |

Admin route names are pending. The team should identify session/login/logout, trusted sources, datasets, model registry and versions, fine-tuning and index job status/actions, evaluation, and restricted submission logs in OpenAPI.

### Frontend configuration

- `VITE_API_BASE_URL=/api/v1` and `API_PROXY_TARGET=http://127.0.0.1:8000` are provisional examples. The browser sends path suffixes such as `/analyses` under the configured base. A confirmed status/result/cancellation path uses `{id}` for a URL-encoded opaque identifier.
- In development, Vite can proxy a relative base to the optional server-side `API_PROXY_TARGET`. It preserves the request path. Production needs a same-origin reverse proxy or a public HTTPS FastAPI base. Configure API routing before the SPA fallback. For a cross-origin API, confirm allowed frontend origin, methods, headers, preflight, credentials, and any exposed headers such as `Retry-After`.
- In Phase 5B, add only reviewed routes to `confirmedAnalysisContract.endpoints` in `src/services/apiContract.js`. The service supports an optional `result` read route, per-mode `encodings` (`json` or `multipart`), input `limits` (`text`, `headline`, `imageBytes`), `requestTimeoutMs`, `polling`, and `adaptResponse(payload, operation)` to translate a confirmed response into the normalized decoder's input. Configure `credentials` and `getHeaders(signal)` only according to the reviewed authentication flow. Keep authentication material out of Vite variables. Record each route's OpenAPI reference, environment, and verification date here, then enable `VITE_API_INTEGRATION_ENABLED=true` for that environment.

## Analysis request

| Field | Proposed type and rules |
| --- | --- |
| `input_type` | Required string enum `text`, `headline`, `url`, or `image`. |
| `content` | Required non-blank string for text, headline, and URL modes. Use an absolute HTTP(S) URL for `url`. Omit for image mode. |
| `file` | Exactly one binary image for `image`. Omit for other modes. Confirm allowed MIME types, formats, dimensions if limited, and maximum bytes. |
| `source_url` | Optional absolute HTTP(S) URL to a proposed original source. Omit when blank to request automatic discovery. In URL mode `content` is the page being analyzed. |

Proposed encoding is JSON for text, headline, and URL, and multipart form data for image. The serializer also supports multipart for non-image modes. It sends a binary `File` for image input and lets Fetch write the multipart boundary. It retains only the active input and optional original source URL. Provisional UI limits are 5,000 text and 300 headline UTF-16 code units, and PNG, JPEG, or WebP files up to 10,485,760 bytes. Confirm text and URL limits, accepted media types and dimensions, supported languages, OCR behavior, and server validation before live integration.

## Transport and processing

- A synchronous success may return a result directly or an envelope with `status: completed`. Use an in-memory display unless secure result retrieval by ID is available.
- An asynchronous acceptance may return HTTP `202` with `analysis_id` and a job status. Poll the confirmed status route with one read outstanding at a time. Use the agreed interval, expiry and retry policy, and stop polling on terminal state, navigation, or a superseding request. Respect `Retry-After` when present and supported. If an already acknowledged job loses connectivity, offer status recovery using its authorized ID.
- Proposed envelope fields are `analysis_id` (opaque string, required for async), `status` (`queued`, `processing`, `completed`, `failed`, `cancelled`), `stage` (optional stable code), `error` (optional structured failure), and `result`. A completed envelope contains the result unless the confirmed mapping supplies a separate result route. The frontend uses `idle`, `submitting`, `loading`, `interrupted`, and integration-unavailable states during its own lifecycle.
- Proposed stage codes are `input_processing`, `claim_extraction`, `query_expansion`, `live_search`, `source_credibility`, `evidence_retrieval`, `semantic_analysis`, `distortion_classification`, and `verdict_generation`. The frontend displays a stage label only for recognized codes the backend reports. Loading stays indeterminate unless a progress contract is agreed.
- Preparation defaults are a 15-second HTTP timeout, 1.5 seconds between status reads, a two-minute polling window, and up to two consecutive transient read retries. A longer `Retry-After` takes precedence within the wait budget. Confirm or override these values in Phase 5B. Manually resuming a known job makes only reads. An unacknowledged POST may have reached the server, so there are no automatic POST retries. Stopping a browser wait aborts local HTTP and polling. A server cancellation state requires a confirmed endpoint and a reported `cancelled` response.
- The proposed on-demand check distinguishes an unconfigured integration, a pending check, a responsive service, an unavailable service, a responsive service with analysis unavailable, and an unsupported response. The default adapters accept health `{status: "ok"}` and optional boolean capability fields `analysis`, `cancellation`, `history`, `ocr`, `search`, `progress`, and an `input_types` array. A health response reports reachability. Use confirmed capability data to describe availability of individual modules.

## Analysis result

The following fields express the frontend's data needs. All proposed wire keys and data types require confirmation. Use lists where multiple items can be returned. A decoder validates identity, status, core structures, numeric ranges, and optional fields before rendering. A malformed required envelope maps to an invalid-response state. Missing or invalid optional display values appear unavailable or are omitted without replacing them with numeric defaults.

| Object | Proposed fields and semantics |
| --- | --- |
| `result` | `input_type` enum, optional `submitted_content` string, `normalized_text` string, `ocr_text` string when applicable, `retrieval_mode` enum pending, `model_version` string, and `claims` array. Phase 3 also proposes optional `source_url` for the original URL provided by the user and `analyzed_at` for the completed analysis timestamp as an ISO 8601 date-time with an offset or `Z`. Confirm field names, any analysis-level no-claim outcome, and whether normalized text for an image represents OCR text. Keep submitted content distinct from normalized text and extracted claims. |
| `claim` | `claim_id` opaque string, `claim_text` string, `verdict` object, and optional `entities`, `numbers`, `claim_strength`, `distortion_features`, `distortions[]`, `evidence[]`, `limitations[]`. Confirm the types of technical fields. Each claim owns its evidence and comparison selection. |
| `verdict` | `status` enum, optional `category`, `collapse_score`, `confidence`, `explanation` plain text, and `evidence_ids[]` referencing the claim's evidence. Classified verdicts require a recognized `category`. For uncertain verdicts the UI displays explanation and available evidence and suppresses category, score, and confidence. |
| `distortion` | `type` code or display label, optional `distortion_id`, `description`, `claim_fragment`, `source_fragment`, `evidence_ids[]`, `spans[]`, and `numerical_change`. Multiple distortions can refer to the same evidence. Verdict and distortion evidence references are claim-scoped. |
| `evidence` | `evidence_id` is a stable passage or record ID within the claim. Optional fields include `source_id`, `title`, `publisher`, HTTP(S) `url`, `publication_date` (ISO calendar date or offset-bearing ISO 8601 timestamp), `source_type`, `source_role`, `passage`, `stance`, `relevance_score`, `credibility_score`, `credibility_assessment`, `credibility_reasons[]`, `source_authority`, `publisher_reputation`, `limitations[]`, `semantic_similarity`, `nli`, and `distortion_ids[]`. Confirm whether passage URLs and canonical source URLs are separate fields. |

### Enums and ranges

| Field | Proposed values |
| --- | --- |
| `verdict.status` | `classified`, `insufficient_evidence`, `conflicting_evidence` |
| `verdict.category` | `preserved` → Context Preserved, `omitted` → Context Omitted, `exaggerated` → Context Exaggerated, `contradicted` → Context Contradicted, `numerical_distortion` → Numerical Distortion |
| `evidence.stance` | `supports`, `opposes`, `mixed`, `inconclusive`, all relative to the extracted claim. Unknown is unavailable and appears only in All evidence. |
| `evidence.source_role` | Proposed `confirmed_original`, `user_provided_original`, `related_retrieved`. The API supplies the label. Evidence order and URL matches alone establish no provenance. |
| `collapse_score` | Finite number in `[0, 100]`, where 0 denotes full fidelity and 100 denotes maximum collapse. |
| `confidence`, `relevance_score`, `credibility_score`, and NLI probabilities | Individual finite numbers in `[0, 1]`, with semantics confirmed for each field. `confidence` measures model confidence in classification. |
| `semantic_similarity` | Finite number in `[-1, 1]` if the backend returns cosine similarity. Confirm meaning and range if another measure is used. |

Unknown verdict states or unfamiliar classification identifiers cannot produce a definitive UI verdict. Evidence with a missing URL can still render as text. Relevance and credibility sorts use validated values only. Date sorting requires a parseable agreed date format. Keep NLI, similarity, evidence stance, relevance, credibility, classifier confidence, and collapse score separately labeled.

Phase 3 expects distinct, stable claim IDs within a completed analysis. Confirm how ID-based responses echo the requested analysis ID, and how a completed job with no extracted claims is represented. The current disconnected viewer treats an unknown or malformed completed response as incomplete. An unavailable lookup is separate from a server-confirmed missing result. The source URL in submission details describes the user-provided reference and carries no evidence provenance.

### Evidence and technical fields

- Use the same `source_id` for passages from one source. Unique source counts use source IDs first, with validated URLs minus fragments for sources without IDs. URL identity is used only for display counts. Evidence stance always describes the selected claim. Unrecognized stance and provenance remain unavailable. The All evidence view includes metadata-only records. Stance and passage counts include entries with nonempty passage text. Ambiguous duplicate `evidence_id` records are omitted so neither record gets an incorrect association.
- Stable `distortion_id` values allow an evidence record's `distortion_ids[]` to link back to findings. The dashboard also resolves forward links from `evidence_ids[]`. Both must refer to the same claim. Missing or ambiguous target IDs appear as unavailable references. Source links use HTTP(S) URLs without embedded credentials. Publication dates are displayed as the reported calendar date.
- Proposed technical shapes include entity strings or `{text, type?}`, finite numerical values or `{value, unit?, label?}` where `value` can also be a display string, and distortion features as a list of display strings or an object with string, number, or boolean values. `claim_strength` and `model_version` are optional strings. `numerical_change` can carry `claim` and `source` as numerical value objects and an optional plain-text `explanation`. The UI formats these values and units without inferring a numerical difference.
- `nli` supports an optional label and individually validated `entailment`, `neutrality`, and `contradiction` values. Missing probability values stay unavailable. Source credibility reasons and limitations are plain-text arrays, while credibility assessment, authority, and publisher reputation are optional plain-text fields. Confirm the final names, data types, and ranges with the backend team.

### Evidence highlighting

The Phase 4 adapter proposes `spans[]` objects with `field` (`claim_text` or `passage`), zero-based UTF-16 `start` and exclusive `end`, and an exact quoted `fragment`. A `passage` span must include `evidence_id`. A claim span can also carry `evidence_id` to scope it to a comparison. Offsets apply to the untouched returned text. The frontend verifies bounds, grapheme boundaries, and exact fragment equality, and merges overlapping valid ranges.

When no structured spans are supplied for a side, the frontend can locate an exact, unique backend fragment on complete word and grapheme boundaries. Source fragment fallback also requires a single explicit evidence reference. Repeated text, invalid or unmatched ranges, and fragments with unclear provenance stay unhighlighted. The description and references are still available. Confirm offset units, text normalization, and fragment-only semantics before live integration.

## Errors and recovery

Propose a stable JSON `error` with `code`, optional `field`, optional safe `message`, and optional opaque `request_id`. Confirm FastAPI validation details and the backend's error envelope. The Phase 5A client uses status codes and an allowlist of proposed codes `ocr_failed`, `url_extraction_failed`, `search_provider_failed`, and `model_unavailable`. It renders frontend-owned messages and omits private exceptions, raw server bodies, and stack traces.

| Condition | Frontend behavior |
| --- | --- |
| Missing input, invalid URL, image type or size, HTTP `413`, `415`, or `422` | Associate the error with the active field when known. Preserve the in-memory draft for correction. |
| No OCR text, failed OCR, URL extraction failure, blocked/paywalled page | Explain the input-specific failure and offer an edit or another input type. Confirm the server-side codes. |
| Search provider unavailable, model unavailable, network failure, timeout, invalid response | Show specific service, connection, or validation feedback. Offer retry or resume status according to the job and idempotency contract. |
| No relevant evidence or conflicting evidence | Render the corresponding completed verdict status when the API reports it, with available evidence and a path to edit the claim or add a source. |
| Job cancelled | Display the terminal status and offer a fresh submission. |
| HTTP `401`, `403`, `404` | Respect session expiry, forbidden access, or unavailable results using the agreed API behavior. Keep private result details out of errors. |
| HTTP `400`, `500`, `502`, `503`, `504` | Distinguish invalid input, service errors, dependent service errors, temporary unavailability, and gateway timeout. |
| HTTP `429`, `5xx` | Show an appropriate message. Honor an agreed retry window and keep submission retries under user control when safe. |

## History and administration

For history, confirm ownership, paging, filters, least-privilege previews, expiry, deletion semantics and result deep links. Use a result ID only with server-enforced access to that resource, including for anonymous sessions if supported. Avoid persistent storage of claims, URLs, and images in the browser.

### Proposed administrative contract

Administrative paths, methods, payloads, and credentials remain unconfirmed. Every normal `/admin/*` route presents an access-unavailable state. [adminService.js](src/services/adminService.js) has a disabled mapping for a future session check and authorized reads through the central Fetch client. The development preview imports local illustrative data and has no connection to that service.

Confirm login, session and logout flows, credential policy, roles or scopes, expiry semantics, and CSRF protections for cookie-based authentication. The provisional session adapter expects explicit `admin_authorized: true` and accepts an optional ISO 8601 `expires_at` or a reported expired state. FastAPI must enforce authorization per resource and operation. Authorizing analysis, reporting a feature as available, or returning an HTTP health response grants no administrative access. Report each dependent service separately.

| Proposed read | Data needed |
| --- | --- |
| Dashboard overview | Total/completed/failed/pending analyses, source and dataset counts, active model, index state, last system update, and per-service states. Provide the five classifier counts in `distribution` and the two uncertain outcome counts in `uncertain`. |
| Trusted source corpus | Stable ID, title, publisher, safe HTTP(S) URL, dates, type, provenance, verification, optional backend-provided credibility assessment, corpus inclusion and indexing state. Keep independent verification distinct from user-added provenance. |
| Datasets and model registry | Dataset ID, name, description, version, file format, validation, upload date, record and split counts, and reported class counts. Model ID, name, architecture, version, description, training dataset version, creation date, training/evaluation/deployment states and active status. |
| Evaluation and retrieval | Run ID, display label, model or baseline version, dataset and dataset version, timestamp, sample count, methodology, limitations, comparison key and applicable metrics. Report the FAISS index ID, type, dimension, version, counts, embedding model/version, corpus version, timestamps, status and sanitized `public_error`. |
| Operational logs | Stable event ID, timestamp, event type, severity, component, optional analysis ID, operation status and a sanitized `public_message`. Redact sensitive material at the server. Exclude credentials, private claims, screenshots and stack traces. |
| System capabilities | API version, enabled inputs, upload byte limit and media types, index status, per-service availability and operation capabilities. Use a user-safe response without secrets. |

The current adapter accepts catalog `items` and evaluation `runs` arrays. Preview paging, filters and sorting are client-side. Confirm server cursor or page semantics and filtering for real data. Use nonnegative integer counts and timezone-qualified ISO 8601 timestamps. Supply absent values as omitted or null. A supplied zero is valid. Confirm the source and dataset formats, byte limits, multipart structure, and job lifecycle before enabling any writes. Source and dataset changes, model training and activation, and index rebuilds require confirmed scopes, server validation and completion responses, and agreed idempotency where appropriate.

For classification, provide `metrics` as finite ratios from 0 to 1 for accuracy, precision, recall, F1, macro and micro precision/recall/F1, and weighted F1 when available. `per_class` is keyed by the five classifier IDs, with precision, recall, F1 and integer `support`. For direct comparisons, include a common `comparison_key` for runs using the same dataset, dataset version, evaluation methodology and sample count. Confirm that the comparison key also identifies evaluation conditions such as the sample set, relevance criteria, and retrieval settings.

The confusion matrix must supply `row_axis` and `column_axis` as distinct values from `actual` and `predicted`, plus `row_labels`, `column_labels`, and `cells`. Each axis lists these five IDs once in the supplied order: `preserved`, `omitted`, `exaggerated`, `contradicted`, `numerical_distortion`. Supply five rows of five nonnegative integer counts. The UI preserves both orders and the axis meaning. Unknown labels or invalid dimensions make the matrix unavailable.

For retrieval, use `recall_at` keyed by positive integer K such as `"5"` and `"10"`, `precision` and `mrr` as finite ratios from 0 to 1, and nonnegative `latency_ms` in milliseconds. Specify latency aggregation and timing conditions in the methodology. Similarity-only and NLI-only baselines can appear when the reported protocol permits a direct comparison.

## Backend handoff checklist

- [ ] Share OpenAPI and the HTTPS deployment origin or local development address. Confirm routes, HTTP methods, CORS headers, and proxy path prefix.
- [ ] Confirm JSON and multipart encoding for all four inputs, source URL semantics, upload restrictions, server validation, and limits.
- [ ] Supply sanitized examples for synchronous results or asynchronous job responses, including stages, errors, terminal states, no claims, multiple claims, both uncertain outcomes, and cancellation if available.
- [ ] Confirm evidence IDs, provenance, stance, metric ranges, technical fields, span units, and fragment rules. Include samples with missing fields and duplicate or repeated wording.
- [ ] Confirm result ownership and permissions for status, cancellation, history, and admin. Specify the session or token flow, credential mode, expiry, and CSRF requirements.
- [ ] Supply sanitized administrative examples for unauthorized and expired sessions, capabilities, paged catalogs, logs and index errors, partial metrics, matrix axes and label order, and comparable evaluation runs.
- [ ] Agree on request budgets, polling cadence, job expiry, idempotency, `Retry-After`, rate limiting, upload and URL-fetch protections, and privacy-aware logging before enabling live traffic.

## Questions for the backend team

1. Which environment and OpenAPI document should the frontend use? Confirm origins, prefixes, credential mode, CORS, and safe error codes. Please include sanitized payloads for all four input modes, multiple claims, insufficient and conflicting evidence, and server failures.
2. What input formats, length units and limits, upload caps, and languages are supported? Can a supplied source fail separately from the analyzed URL, and does automatic discovery run after such a failure?
3. Does submission return a result synchronously or create a job? Confirm request budgets, polling cadence, progress and stage codes, idempotency, cancellation, result ownership, and expiry.
4. Which verdict values, comparison span units, source roles, date formats, and score ranges are stable? Which optional technical fields and evidence reference structures will be returned?
5. Are history or admin APIs planned for the initial release? Confirm session and role requirements, owner-scoped reads and deletes, allowed admin writes, background job APIs, dataset and model metadata, and redacted log formats.
6. What are the backend controls for rate limits, upload validation, SSRF-safe URL fetching (including redirects), data retention and deletion, privacy-aware logging, and restricted sharing with external search providers? Provide user-facing retention and search-sharing terms before shipping upload and search flows.
