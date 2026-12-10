# ContextGuard backend integration handoff

Phase 10A completes the independent frontend. Phase 5B needs the running backend and ML/retrieval handoff below, plus explicit approval to begin. The proposed fields, endpoints, category IDs and error semantics are maintained in the [API contract](API_CONTRACT.md). Reconcile that document with verified OpenAPI and representative responses before enabling any endpoint.

## Frontend readiness

| Area | Prepared now | Confirmation needed |
| --- | --- | --- |
| HTTP transport | `api.js` handles Fetch, timeouts, aborts, JSON, multipart, and user-safe errors. `apiConfig.js` applies the public base, enable flag and optional local proxy. | Public HTTPS origin or same-origin prefix, approved credential mode, CORS, timeouts and error format. |
| Analysis requests | `analysisSerialization.js` serializes the active format and optional original source. `analysisService.js` maps operations and can translate wire responses through a reviewed adapter. | Implemented operations, per-format encoding and limits, wire keys and API capabilities. |
| Results | Analysis, evidence and admin schemas decode data before it reaches the views. The React session can display a validated result in memory. | Representative data, stable IDs and authorized result lookup if results must survive refresh. |
| Lifecycle | `useAnalysis`, `analysisWorkflow.js` and `analysisPolling.js` handle local cleanup, synchronous completion and asynchronous wait/recovery. | Job statuses, reported stage codes, expiry and polling or retry policy. **Stop waiting** is local. A separate authorized cancellation operation and reported terminal state are required to confirm server cancellation. |
| Access | The normal history and admin routes show availability states. `adminService.js` is ready to accept a reviewed session and authorized reads. Admin preview write actions are disabled. | Authentication flow, per-object ownership, server-side permissions, history policy and operation scopes. |

`confirmedAnalysisContract` in [apiContract.js](src/services/apiContract.js) and `confirmedAdminContract` in [adminService.js](src/services/adminService.js) are unset. The checked-in [.env.example](.env.example) keeps `VITE_API_INTEGRATION_ENABLED=false`. During an approved integration, configure the reviewed adapter and mapping first, then provide the intended public `VITE_API_BASE_URL` and enable flag for that environment. `API_PROXY_TARGET` is optional for local Vite only and takes the backend origin without its API path. Credentials and secrets stay out of `VITE_*`. [Environment and deployment guide](README.md#environment-configuration)

## Materials from the backend teammate

- [ ] Backend repository and revision with reproducible Windows or container setup, or a reachable development instance with its version and owner. Include install/start instructions, dependency versions or lockfiles, services needed, and a sanitized backend `.env.example`.
- [ ] OpenAPI document for that build. Mark which health, capability, analysis, status, result, cancel, history and admin operations work. Include exact base prefix, methods, versioning, URL/content and optional source semantics, JSON or multipart names and encodings, supported input modes and media types, and upload, character, byte and size limits.
- [ ] Sanitized **actual** response bodies and HTTP statuses for each supported input, including direct completion or accepted jobs, multi-claim and uncertain verdicts, partial data, missing/expired jobs, errors, and terminal failures. Include stable machine-readable errors, safe messages, and any `Retry-After` headers.
- [ ] Job acceptance, ID, expiry, stages, retrievable progress, polling cadence, request budgets, idempotency and retry policy, and authorized cancellation behavior. Specify whether completion embeds the result or points to a separate read.
- [ ] Test authentication procedure and approved credential handling, including token or cookie policy, expiry, CSRF where applicable, and CORS origins, methods, headers, preflights and exposed headers. Share real test credentials only through the team's approved channel.
- [ ] Result ownership for reads and cancellation, history pagination and retention, deletion and privacy rules, and test cases for anonymous, expired and unauthorized access. Provide admin session/role and per-operation scopes, read schemas, mutation capabilities, job status, and sanitized log fields.
- [ ] Server-side upload and URL-fetch validation, SSRF and redirect controls, rate limits, data retention and redaction, plus the intended handling of claims sent to external providers. The frontend's local checks support usability and do not enforce these server policies.

## Materials from the ML and retrieval teammates

- [ ] A working inference interface exposed through the backend and labeled representative actual predictions. Map the five classification labels to the project category IDs, specify model/version metadata, describe Context Collapse Score definition and range, give confidence scale and meaning, and show explainable outputs, verdict rationale, distortion findings and limitations.
- [ ] Representative insufficient-evidence and conflicting-evidence responses and the conditions for reporting either. Include cases with no claim, multiple claims, partial evidence and uncertain or absent measurements.
- [ ] Evidence and source identifiers, passages, publication metadata, stance and provenance formats, credibility and relevance units if supported, and how evidence links to individual claims and findings. Include samples of source-specific fragments and numeric changes.
- [ ] Exact highlight field names and character-offset convention, including start/end semantics, normalization rules and Unicode examples. The proposed frontend shape uses exact fragments and UTF-16 offsets with exclusive end indices.
- [ ] Actual model evaluation metadata and measurements, including model and dataset/split versions, comparable run conditions, averages, per-class support, and confusion matrix label order and axis meaning. Provide retrieval metrics and index/embedding version metadata where available.

## Phase 5B implementation plan

1. **Inspect the backend.** On approval, reproduce the setup, establish the intended environment, inspect actual OpenAPI and samples, and inventory supported and missing capabilities.
2. **Reconcile the contract.** Confirm endpoint and request differences, result envelopes, label mapping, score and confidence ranges, evidence, offsets and error semantics. Record reviewed operations and build injectable fixtures from sanitized real examples.
3. **Configure the environment.** Set the reviewed origin and prefix, confirm the Vite proxy if needed and separately verify deployment CORS or same-origin routing. Enable only the reviewed mapping in the intended environment.
4. **Connect the analyzer.** Wire the supported subset of plain text, headlines, URLs and images, plus optional original sources when supported. Check limits, multipart handling and safe errors for each enabled mode.
5. **Connect results.** Adapt actual responses into the presentation schema, including claim selection, verdicts, score and confidence, explanations, findings, evidence and technical details, and distinct uncertainty states.
6. **Connect the lifecycle.** Verify synchronous and asynchronous paths as provided, status reads and terminal cleanup, server-reported progress where available, cancellation if supported, and no duplicate POST on ambiguous failure.
7. **Connect authenticated results and history.** Use the actual authentication design and verify unauthorized, expired and owner-scoped cases with the backend teammate. Expose history only where a reviewed operation supports it.
8. **Connect authorized administration.** Start with confirmed session and read capabilities for corpus, datasets, models, evaluation, retrieval, index and sanitized logs. Introduce write actions only where the backend supports the operation and enforces the required scope and confirmations.
9. **Prepare integrated verification.** Record the outcomes and unsupported operations, hand reproducible server issues to their owners, and prepare the authorized Phase 9B scenarios. Phase 10B follows real end-to-end verification.

For the current checkout, use the local website and isolated previews described in the [README](README.md). The [resume checkpoint](DEVELOPMENT_PROGRESS.md#resume-here-for-phase-5b) records when to open Phase 5B.
