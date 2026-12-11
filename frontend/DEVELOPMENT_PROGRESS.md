# ContextGuard frontend development progress

## Long article URL retest

Chrome submitted the Hindu article URL through the React Analyze button. One click sent one POST to the URL endpoint, returned HTTP 200, and saved one history entry. The result showed the publisher’s headline and insufficient evidence. A second test with a nonstandard port displayed the specific backend reason and preserved the draft. All 93 frontend tests, lint, and the production build passed.

This test used the local backend with long-article headline extraction. The published backend revision `f5ad694` predates that change. Reproducing the same article result requires a backend with the headline fallback.

## Local analyzer integration

Connected the React analyzer to the synchronous FastAPI routes at backend revision `f5ad694`. Chrome verified one analysis POST and one new history row for text, headline, URL and screenshot input, plus duplicate-click and empty-form behavior. ML predictions and admin endpoints require separate integration. The earlier phase notes below describe the independent frontend baseline.

### Analyzer regression checks, December 11, 2026

The text and headline counters now use the trimmed Unicode code points sent to FastAPI. Invalid claim or passage text stays in the form, and a passage validation error focuses the passage field. The FastAPI response adapter checks each quotation against its selected passage and checks any supplied highlight against the quotation.

The frontend suite passed 91 tests. The backend suite passed 130 tests with PostgreSQL and Tesseract. Live Chrome tests covered text, headline, URL, screenshot, duplicate click, and retry after a simulated connection failure. A separate injected incorrect source span verified the unsupported-response state and preservation of the draft.

## Status at handoff

**December 10, 2026. Phases 0, 1, 2, 3, 4, 5A, 6, 7, 8 and 9A are completed and approved. Phase 10A is complete and ready for review.** Independent frontend work is complete, subject to integration adjustments and the limits below. Phase 5B is the exact next phase and requires explicit approval after the backend and ML/retrieval handoff. Git was unavailable and no repository metadata was present at the project or frontend root.

## Resume here for Phase 5B

**Where to start.** Open a session at the project root, then enter `frontend/`. Read [AGENTS.md](AGENTS.md), this checkpoint, the [backend handoff](BACKEND_INTEGRATION_HANDOFF.md) and the relevant parts of [API_CONTRACT.md](API_CONTRACT.md). Use the [architecture notes](FRONTEND_ARCHITECTURE.md), [README](README.md), [demo guide](PROJECT_DEMO_GUIDE.md) and [test report](FRONTEND_TEST_REPORT.md) when needed.

**Available now.** The frontend includes public education, navigation and themes, a validated four-format draft analyzer, prepared result and evidence views, history and admin availability states, and isolated results and admin previews. The Fetch boundary, serialization, decoding and lifecycle infrastructure are prepared. Both runtime mappings are unset. Live inference, OCR, retrieval, saved history, result access and admin actions require confirmed services and authorization.

**Verified release.** The fresh Phase 10A suite passed **77 tests**, lint and the production build. The initial uncompressed files are **329,759 bytes of JavaScript** and **21,698 bytes of CSS**, matching the Phase 9A baseline. Normal production and build checks using both preview modes excluded fixture modules and mock HTTP behavior. The test report separates current smoke verification from the earlier full device-width matrix. Full accessibility conformance and actual backend security and end-to-end behavior remain unverified.

**Pause checkpoint.** The three Phase 10A verification servers were stopped. Ports `4173`, `5174` and `5175` were verified closed, and the normal development port `5173` was also idle. Installed dependencies, the production build and project documents are available for the next authorized session.

**Startup.** From the project root use `Set-Location .\frontend`, then `npm.cmd run dev`. Run `npm.cmd ci` first only for a fresh setup or dependency restoration. Stop the current server with **Ctrl+C** before switching modes. Always use the printed address.

| View | Command from `frontend/` | Path |
| --- | --- | --- |
| Normal website | `npm.cmd run dev` | `/` |
| Results preview | `npm.cmd run dev -- --mode results-preview` | `/dev/results` |
| Admin preview | `npm.cmd run dev -- --mode admin-preview` | `/dev/admin` |
| Production check | `npm.cmd run build`, then `npm.cmd run preview` | `/` |

**Resume only after approval and handoff.** Collect the backend repository or reachable environment, reproducible setup, sanitized environment example, reviewed OpenAPI, confirmed routes and encodings, sanitized actual payloads, and instructions for authentication, CORS, limits, errors, jobs, cancellation, ownership and admin permissions. Collect working inference and evidence interfaces, label and metric semantics, actual predictions, explanations, evidence metadata and highlight conventions, uncertainty cases, and evaluation data when available. The detailed checklists are in the [backend handoff](BACKEND_INTEGRATION_HANDOFF.md#materials-from-the-backend-teammate).

**Deferred sequence**

1. Phase 5B — Inspect the actual services, reconcile the contract, and connect only verified and authorized capabilities with explicit approval.
2. Phase 9B — Run real end-to-end integration testing after Phase 5B.
3. Phase 10B — Verify the final integrated project after Phase 9B.

Phase 0 created `frontend/AGENTS.md`, `frontend/DEVELOPMENT_PROGRESS.md`, `frontend/API_CONTRACT.md`, and `frontend/README.md`. Phase 1 updated the progress and setup documents to record the implementation.

## Phase 10A implementation

- Finalized the independent frontend inventory, Windows startup and Vite lock troubleshooting, static deployment guidance, and team collaboration steps. Vercel and Netlify SPA fallback guidance points to their official documentation. Deployment remains a future approved action. [README](README.md)
- Added the [frontend architecture](FRONTEND_ARCHITECTURE.md), [backend integration handoff](BACKEND_INTEGRATION_HANDOFF.md) and [academic demo guide](PROJECT_DEMO_GUIDE.md). The proposed wire contract remains in [API_CONTRACT.md](API_CONTRACT.md).
- Reviewed the entry points, route and component boundaries, state and theme, API adapters, response validation, fixtures, scripts, lockfile, environment examples, and existing ignore rules. The review found no clearly redundant tracked source or project files. Preserved installed dependencies, existing npm cache, tests, previews and original documents.

## Phase 9A implementation

- `src/schemas/analysisRequest.js` and `src/schemas/responseValues.js` share validation that rejects embedded URL credentials in the analyzer and rendered source links. `src/utils/resultFormatting.js` shortens text at Unicode grapheme boundaries.
- `src/styles/admin.css` keeps short admin table labels intact while wide tables retain their own scroll regions.
- Added seven regression cases in `tests/analysisRequest.test.js`, `tests/analysisResponse.test.js`, `tests/apiClient.test.js`, `tests/analysisIntegration.test.js`, and `tests/adminRendering.test.js`. Production bundle tests also check emitted module IDs for test code.
- Added the repeatable Chromium suite at `tests/browser/workspace.mjs`. The [frontend test report](FRONTEND_TEST_REPORT.md) records the baseline, final checks, measurements, commands, and backend-dependent coverage.

## Phase 8 implementation

- The initial Chrome audit found no page-level overflow across the standard views. The narrow homepage hero took four lines, the expanded mobile nav was before its trigger in the tab sequence, invalid analyzer drafts left the submit action disabled, field borders were hard to distinguish, and dense admin tables offered no cue when columns extended off-screen.
- `src/components/layout/`, `index.html`, and the shared styles keep mobile navigation in keyboard order and in page flow, restore focus on Escape, and apply the saved or system theme before React starts. Shared control borders, placeholder contrast, focus styles, and touch target sizing support both themes. The narrow homepage hero takes less space, and the mobile methodology controls use two columns.
- `src/components/analyzer/` focuses the first invalid control on submit and returns focus to the plain-text tab on reset. Keyboard users can navigate the mobile tab grid, open the file picker, and review linked upload requirements. The original draft validation, cancellation, image preview cleanup, and API gate still apply.
- `src/pages/AnalysisResultsPage.jsx` and the evidence components add links that focus the relevant results section, including on direct lazy-route navigation. Evidence highlights include a text alternative using the same validated source ranges. The original scoring, confidence, uncertainty, highlighting and evidence selection behavior still applies.
- `src/components/admin/` and `src/pages/admin/` add Escape focus restoration, focus on invalid draft fields, and keyboard-scrollable table regions with hints when columns overflow. The wide evaluation and confusion-matrix tables retain their data and accessible headers. The illustrative preview records are still isolated and the normal admin access boundary is active.
- `src/App.jsx` defers the results, education, history, and admin route bundles. The site shell remains available while these pages load or if a route fails. The initial JavaScript fell from **381.96 kB to 329.71 kB** and initial CSS from **49.66 kB to 21.70 kB**, measured on the uncompressed production assets. The homepage and analyzer load eagerly. No dependencies or backend requirements changed.
- `tests/theme.test.js` and `tests/adminRendering.test.js` cover initial theme selection, analyzer tab relationships, results anchors and highlight alternatives, deferred routes, and production preview exclusion. Browser checks target specific keyboard, contrast, reflow, and reduced-motion behavior. Full WCAG conformance and assistive-technology coverage remain unverified. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Phase 7 implementation

- `src/pages/admin/`, `src/components/admin/`, and `src/styles/admin.css` implement the responsive admin shell, navigation and access states, dashboard cards and class distributions, searchable catalogs, dialogs, classification and retrieval evaluation tables, a validated confusion matrix, logs and capabilities. They reuse the shared site theme, category definitions and display formatters.
- Normal routes are `/admin`, `/admin/sources`, `/admin/datasets`, `/admin/models`, `/admin/evaluation`, `/admin/retrieval`, `/admin/logs`, and `/admin/settings`. The `/admin/login` alias shows the same availability boundary. The illustrative screens live at matching `/dev/admin` preview routes and are isolated from the read service.
- Source and dataset drafts check required fields, safe URLs, and provisional file metadata locally. Preview accepted formats are PDF and TXT for sources and CSV, JSON and JSONL for datasets, with a provisional 10 MB file limit. Saving, uploading or removing records, requesting training, activating a model, and rebuilding the index require authorized APIs. The model registry compares supplied metadata. Metric comparisons require matching reported evaluation conditions. The UI preserves reported counts and axis order and exposes sanitized public log fields only.
- `src/services/adminService.js` prepares authorization and section reads through the existing client contract. The administrator session, endpoint paths, server pagination, redaction, upload limits, capability definitions and write scopes still require backend confirmation. See [API_CONTRACT.md](API_CONTRACT.md#proposed-administrative-contract).
- `tests/admin.test.js` and `tests/adminRendering.test.js` add coverage for validation, access, reusable tables, metric and matrix rendering, disabled changes and exclusion of both previews in production. Phase 7 used the existing dependencies.

## Phase 6 implementation

- `CategoriesPage.jsx` at `/categories` uses shared category definitions, icons, and color tokens for the illustrative comparisons. Approved example IDs can prefill plain text in the analyzer. The draft stays editable and submission remains user-triggered.
- `HowItWorksPage.jsx` at `/how-it-works` details ten proposed stages using the same pipeline definitions as the homepage. It includes an architecture diagram, glossary, and responsible interpretation guidance.
- `AboutPage.jsx` at `/about` documents the project purpose, objectives, technology choices, applications, and design limitations. It labels proposed backend capabilities separately from completed frontend work. Team contact details are omitted.
- `HistoryPage.jsx` at `/history` is reachable from the footer and shows the secure-backend availability requirement. History API and ownership requirements remain as documented in `API_CONTRACT.md`. Shared `PageIntro.jsx`, `education.css`, and layout navigation cover both themes, route titles, and active links.
- `tests/education.test.js` verifies category content, prefill allowlisting, pipeline stages, and route titles. Phase 6 added no dependencies.

## Phase 5A implementation

- `src/services/api.js`, `apiConfig.js`, and `apiErrors.js` centralize Fetch, safe error normalization, JSON and multipart handling, HTTP timeouts and aborts, and future credential configuration. `.env.example` and `vite.config.js` document the provisional base and development proxy. A configured flag alone generates no traffic.
- `analysisService.js`, `analysisSerialization.js`, and `analysisResponse.js` reuse the analyzer and dashboard schemas. The service prepares on-demand health and capability checks, submission, status and result reads, and server cancellation for reviewed routes. It accepts synchronous results and asynchronous jobs, including an optional separate result route. `apiContract.js` stores the proposed mapping and leaves the runtime contract unset.
- `analysisPolling.js`, `analysisWorkflow.js`, and `useAnalysis.js` provide cancellable, non-overlapping polling, cleanup on navigation, duplicate-click prevention, stale-response protection, and read-only recovery for known jobs. The analyzer uses shared indeterminate progress and displays a stage only when reported. Validated completed results can transfer to the dashboard in React memory. The local stop action stops browser requests and leaves server cancellation to a confirmed endpoint.
- Added `tests/apiClient.test.js` and `tests/analysisIntegration.test.js` with injected transport tests. The existing isolated preview gained a reported-stage scenario. Phase 5A added no dependencies and the source documents match their original checksums.

## Phase 4 implementation

- `src/components/results/evidence/` adds the passage and source overview, expandable source cards, claim-relative stance filters, backend-order and metadata sorting, source comparisons, and technical details. `src/styles/evidence.css` provides responsive layouts for both themes. The main dashboard, claim selector, verdict, and metrics remain in place.
- `AnalysisResultsPage.jsx` and `ResultDetails.jsx` link backend evidence IDs to comparison and source cards, and link evidence cards back to findings. Filter and comparison state reset with each claim. Results can show partial evidence even when a verdict is uncertain. Missing references are shown as unavailable.
- `analysisResponse.js`, `evidenceResponse.js`, and `responseValues.js` validate and normalize evidence and technical fields. `evidencePresentation.js` counts passages and source identities and handles filters and stable sorting. `evidenceHighlights.js` checks backend fragments and UTF-16 ranges against the exact claim or passage text. Ambiguous IDs and invalid highlights are excluded while usable evidence and descriptions remain visible.
- `tests/evidence.test.js` and the existing opt-in preview fixtures cover the five categories, all stances, partial and uncertain evidence, duplicate IDs, safe links, and malformed spans. Source documents match their original checksums. Phase 4 added no dependencies.

## Phase 3 implementation

- `src/pages/AnalysisResultsPage.jsx`, `src/components/results/`, and `src/styles/results.css` provide claim selection, submission metadata and expandable text, the verdict card, accessible score and confidence meters, explanations, multiple distortions, limitations, and evidence IDs. Categories reuse the homepage definitions. Insufficient and conflicting evidence have distinct verdict presentations and links back to the analyzer.
- `src/schemas/analysisResponse.js` decodes synchronous results and proposed job envelopes. It validates IDs, categories, safe links, timestamps, and metric ranges. The dashboard handles missing, invalid, and uncertain values. `src/utils/resultFormatting.js` handles presentation of confidence and timestamps. The results routes currently show an empty state or unavailable lookup.
- `tests/analysisResponse.test.js`, `tests/fixtures/analysisResults.js`, and `tests/preview/` cover the supported states with isolated data. `src/App.jsx` enables the lazy preview route in the explicit development mode only, and `eslint.config.js` covers its JSX. See the [preview instructions](README.md#development-only-results-preview).
- The proposed contract adds optional submission source URL and analysis timestamp fields and records questions about stable claim IDs, result identity, and no-claim responses. FastAPI endpoints, authorization, polling, cancellation, and real result payloads still await confirmation.

## Phase 2 implementation

- `src/pages/AnalyzerPage.jsx`, `src/components/analyzer/`, and `src/styles/analyzer.css` provide keyboard-operable format tabs, text and headline counters, clipboard paste, clear and reset actions, educational examples, URL input, and original-source selection. The form preserves individual drafts across tabs and uses the shared light and dark themes.
- The image input supports browse, drag-and-drop, preview, replace, and remove. It checks size, media type or file extension, preview decoding, and image signature. Image preview URLs are released when replaced, removed, or unmounted. The interface has a display area for future backend-provided OCR text.
- `src/constants/analyzer.js` holds provisional limits of 5,000 text characters, 300 headline characters, and 10 MB per PNG, JPEG, or WebP image. Character counters use JavaScript string length. Confirm the counting unit, formats and limits with FastAPI before live integration.
- `src/schemas/analysisRequest.js` prepares the structured request for the active input. `src/hooks/useAnalysisSubmission.js` manages local submission state and guards against concurrent submissions. With the transport unavailable, the form preserves the draft and shows a service notice. The proposed API contract remains valid and no endpoint is confirmed.
- `tests/analysisRequest.test.js` covers all four request modes, field errors, source handling, image bounds and signatures. Phase 2 used the existing dependency set.

## Phase 1 implementation

- Initialized the React/Vite application with a package lockfile, React Router, Lucide React, ESLint, and a dependency-free Node test script. App routes and availability states are in `src/App.jsx` and `src/pages/AvailabilityPage.jsx`.
- Built the homepage in `src/pages/HomePage.jsx`. `src/components/home/` contains the claim comparison, selectable category examples, and verification pipeline. The examples are educational and contain no model output.
- Added brand, accessible menus, footer, and theme controls in `src/components/layout/SiteLayout.jsx`. `src/styles/` holds the color, typography, spacing, button, card and form styles with responsive breakpoints. The theme defaults to the browser preference and stores only the selected appearance.
- Navigation opens the analyzer placeholder, educational sections, and future-page availability states. History and administration require backend capabilities. FastAPI contracts remain proposed. The frontend has no live submission or results service.

## Source review and decisions

Reviewed all 11 synopsis pages, including its three embedded figures, and all 27 presentation slides, including their speaker notes where present and embedded diagrams. The updated presentation governs architecture. The pasted development brief adds frontend requirements such as interpretation of incomplete API responses, per-claim selection, evidence filters, and phase approvals.

| Topic and source | Frontend decision |
| --- | --- |
| Synopsis pp. 4–8 centers on trusted-corpus FAISS retrieval. Slide 14, the activity diagram on slide 18, and DFDs on slides 20–21 add live source discovery, credibility evaluation, and an optional trusted corpus. | Explain the live search and credibility steps in How It Works. The user may supply a source URL. The activity diagram sends that source to passage retrieval, while automatic discovery uses live search and credibility ranking first. Confirm fallbacks with the backend and display retrieval mode only when reported. |
| Synopsis p. 7 describes one primary claim. Slide 14 says claims, and the ER diagram on slide 22 links one submission to many claims and one verdict per claim. | Use a claim selector and claim-scoped verdict, comparison, evidence, and technical details. Confirm the API shape independently of the ER tables. |
| The synopsis presents a verdict panel with a score, category, confidence, and evidence. Slides 8–9 establish insufficient and conflicting evidence. | Use separate outcome states for insufficient and conflicting evidence. Display available explanation and evidence, and enable edit, add-source, and retry flows when the input remains available. Reserve the five trained category labels for classified verdicts. |
| The synopsis sample panel (p. 10, Fig. 3) uses a placeholder source, sample scores, the heading “Supporting Evidence,” and “Context Exaggeration.” The taxonomy (synopsis p. 6 and slide 15) uses “Context Exaggerated.” | Use the taxonomy labels, separate score from confidence, and name evidence stance with respect to the claim. Treat the panel as a layout reference and keep its sample metrics and URL out of runtime results. |
| Slide 17 shows admin login, trusted corpus management and index rebuild, labelled dataset upload, fine-tuning, evaluation and logs. Slide 14 adds a model registry. Slides 23–24 cover functional and quality requirements. | Plan a gated admin UI with real evaluation data and management actions delegated to FastAPI. Confirm a secure user history API separately from the results database shown in the DFD. |
| Slide 15 lists sequence modeling, but the supplied deck contains no standalone sequence diagram. The slide 21 figure shows eight processes while its notes describe six. On slide 22, the figure models retrieval, source, and evidence as separate entities while its notes describe a claim–passage join. | Use the visible 8-step DFD for product explanation. Use the activity and class diagrams (slides 18–19) to explain responsibilities and leave request sequencing and resource relationships to the confirmed OpenAPI and payloads. |

The project's five classes, evidence spans, source links, and plain-language verdict are stable design requirements. Slide 23 maps input acceptance and extraction (FR-1/2) to the analyzer, retrieval and model details (FR-3/4) to evidence and optional technical analysis, classification and explanation (FR-5/6) to results, and management (FR-7) to the admin console. Slide 24's accuracy, performance, and scalability claims depend on measured backend behavior. The frontend contributes readable explanations, responsive screens, request cleanup, accessible interactions, and privacy-conscious data handling. The slide 25 project timeline describes system milestones. The approved frontend phases below govern this workspace.

Sources reviewed include the [original synopsis](../docs/mini_project.pdf) and [updated presentation](../docs/mini_pro.pptx).

## Frontend architecture

| Route | Responsibilities and key components |
| --- | --- |
| `/` | `SiteHeader`, `SiteFooter`, `EducationalComparison`, `InputMethodCards`, and `PipelineOverview`. Lead with Analyze Claim. Use a labeled interactive example to explain context collapse, followed by four input types, the five classes, key features, pipeline, and audience use cases. |
| `/analyze` | `InputMethodSelector`, text and headline fields, `ImageUpload`, `OriginalSourceField`, `InlineError`, and `ProcessingPanel`. Include clear and paste actions, counters, shared validation, preview and removal, and separate labels for content and source URLs. Provide direct keyboard access to file selection and native paste. |
| `/results` and `/results/:analysisId` | `ClaimSelector`, `SubmittedContent`, `VerdictSummary`, `ScoreGauge`, `ConfidenceDisplay`, `ExplanationPanel`, `DistortionList`, `ClaimSourceComparison`, `EvidenceList`, `EvidenceCard`, and `TechnicalDetails`. Use the ID route when secure retrieval by ID is supported. Otherwise use in-memory result state with a recovery link on refresh. |
| `/categories` | `CategoryCard` and `EducationalComparison`, with definitions and labeled original-versus-claim examples for the five classes. |
| `/how-it-works` | `PipelineOverview` and expandable stage details. Explain input/OCR, extraction, query expansion, web search, credibility, FAISS, transformer similarity and NLI, distortion detection, feature fusion, classification, and explanation. Show the supplied-source and discovered-source paths using a diagram with a text equivalent. |
| `/about` | Problem, objectives, solution, stack, applications, and limitations such as limited or inaccessible evidence. Include public team and guide details with approval. |
| `/history` | Availability page. Saved records, paging, search, filtering, sorting, and authorized viewing or deletion depend on secure backend APIs. |
| `/admin/login`, `/admin/*` | Login and session states, dashboard, trusted sources, datasets, models and versions, fine-tuning jobs, index management, evaluation, and redacted submission logs. FastAPI authorizes each read or mutation. Unavailable actions have an explicit reason. |
| `*` | Accessible page-not-found state with a path back to the analyzer or home. |

Planned folders are listed below. Add them as their features enter scope.

```text
frontend/
  public/
  src/
    assets/
    components/{layout,common,analyzer,results,admin}/
    pages/
    services/                  api.js, analysisService.js, adminService.js
    hooks/                     useAnalysis.js and capability-gated session hooks
    schemas/                   request rules and response decoders
    constants/                 category labels, stage labels, and approved limits
    utils/                     URL, date, formatting, and display helpers
    styles/                    tokens, base styles, and responsive layouts
    App.jsx
    main.jsx
  tests/{fixtures,unit,components,e2e}/
  .env.example
  vite.config.js
  package.json
```

Pages compose features and own route transitions. Form and result selections stay local. `useAnalysis` owns submission state, abort signals, and polling cleanup. The central Fetch client handles HTTP and timeouts. Service modules map verified API formats to UI-facing data through decoders. Use browser memory for transient drafts and results, and revoke preview object URLs when replaced or unmounted. Use shared state only when two routes need the same in-memory draft or confirmed session state.

## Design and behavior

- Use a light-first navy, slate, teal, and neutral palette, with red and amber for clearly labeled states. Use a readable sans-serif such as Inter with a system fallback, a small spacing scale, and consistent cards and form controls. Keep an optional dark theme contingent on verifying contrast and component states in Phase 8.
- Place the claim selector and verdict near the top, followed by explanation and distortions. Show the Context Collapse Score on a labeled 0–100 gauge, with 0 for contextual fidelity and 100 for maximum collapse. Keep model confidence in a separate display and use plain language to describe what it measures. Use labels and icons alongside category colors. Stack claim and passage on narrow screens and preserve their headings and highlight context.
- Show actual source metadata, provenance, and stance only where supplied. Filters cover all, supporting, opposing, mixed, and inconclusive evidence. Offer relevance, credibility, and publication-date sorts when data exists. Preserve backend order by default and put missing sort values last. Surface useful empty states, show a comparison for the selected passage, and label why each supported fragment is highlighted. Keep entities, numbers, strength indicators, similarity, NLI, distortion features, and model version in an expandable technical section.
- Use real job states. The browser can show idle and submitting. Queued, processing, completed, failed, and cancelled come from the contract, with an indeterminate indicator when stage detail is absent. Distinguish a lost connection from a server-reported job failure. Announce meaningful state changes, retain a recoverable draft during the visit, and show server cancellation only when supported.
- On admin evaluation screens use accessible tables alongside any charts for accuracy, precision, recall, F1, macro and per-class F1, confusion matrix, Recall@5/10, and similarity-only and NLI-only baselines. Use backend-provided label order, versions, and evaluation metadata. Handle unauthorized, empty, and unavailable states before displaying actions.
- Require labeled and keyboard-operable forms and navigation, visible focus, clear validation, contrast at WCAG AA targets, live announcements, reduced-motion support, and layouts that wrap long claims and URLs. Verify at desktop, tablet, and mobile sizes. Defer expensive admin chart code and route code as needed.

## Risks and handoff

| Risk or gap | Plan |
| --- | --- |
| No implementation to audit for active functionality, hardcoded output, or architectural defects | Use the docs as the baseline. Keep fabricated example material visibly educational or isolated in tests. Review production bundles and failure branches for fixture leakage before delivery. |
| No OpenAPI, deployment target, or sample payloads | Build components against documented frontend-facing data. Confirm wire formats with the team and adapt them at the service boundary. Show service-unavailable states when live integration is unavailable. |
| Long-running work can outlive a browser request or appear stuck after a timeout | Use negotiated timeout and job recovery policies, prevent duplicate in-flight submissions, and require agreed idempotency before safely repeating an ambiguous request. Use real statuses and stages. |
| URL-only input can point to a blocked or unsafe target, and uploads or retrieved text may be untrusted | Validate input types and external links in the UI. Send input only to FastAPI. Backend owners must validate uploads and URL fetches. Render claims, passages, and errors as text. |
| Screenshots and claims can contain private information, and the retrieval pipeline may use a search provider | Minimize browser retention and logging. Ask the backend team for the retention and provider data policy before publishing privacy copy. Publish only approved public team details. |
| Unknown metrics, unsupported offsets, or ambiguous source identity can mislead readers | Validate ranges and highlight coordinates, require explicit source roles, omit unknown metrics, and fall back to unhighlighted passages when matching is unsafe. |

API gaps include input limits and formats, result fetch permissions and status delivery, cancellation, stage and outcome enums, evidence provenance and span coordinates, error mapping, history, and admin session, data, and action contracts. See [API_CONTRACT.md](API_CONTRACT.md).

## Phase plan and acceptance criteria

| Phase | Deliverable and verification |
| --- | --- |
| 0 · Analysis and planning | Review the project inputs and workspace, record the architecture, integration constraints, risks, and roadmap, and check all four planning files. Complete. |
| 1 · Foundation | React/Vite foundation, routing, design tokens, shared layout, interactive homepage, and future-feature availability states. Complete. |
| 2 · Claim analyzer | Four input methods, optional source URL, text counters and actions, image preview/removal and validation, and submission preparation with a disconnected service notice. Complete. |
| 3 · Results | Explainable results dashboard, claim switching, validated metrics, explicit uncertainty, dashboard states, and an opt-in development preview. Complete. |
| 4 · Evidence | Evidence library, provenance and stance displays, filtering and sorting, claim–source comparison, validated highlights, reference navigation, and technical analysis. Complete. |
| 5A · API integration preparation | Central transport, adapters, job lifecycle, progress, error handling, and injected HTTP tests. Complete. |
| 6 · Additional pages | Categories, How It Works, About, and the Analysis History availability page. Complete. |
| 7 · Admin frontend | Admin access states, management interfaces, overview, evaluation and retrieval, logs, system capabilities and opt-in preview. Implementation complete. Awaiting review. |
| 8 · Polish | Audited public and admin screens, improved mobile navigation, focus, validation, color and layout, and deferred secondary route bundles. Implementation complete. Awaiting review. |
| 9A · Frontend-only testing | Regression, boundary and production checks, Chrome and Edge verification, dependency audit and the frontend test report. Implementation complete. Awaiting review. |
| 10A · Frontend release | Local production and browser verification, deployment guidance, frontend inventory, demo guide and Phase 5B handoff. Implementation complete. Awaiting review. |

| Deferred phase | Prerequisite and scope |
| --- | --- |
| 5B · Actual backend integration | Completed FastAPI service, confirmed OpenAPI, approved authentication and origins, and representative payloads. Wire and verify actual endpoints. |
| 9B · Real end-to-end testing | Phase 5B and a running backend with working model and retrieval dependencies. Validate authorized live flows. |
| 10B · Final integrated verification | Phase 9B. Verify the integrated deployment, live analysis behavior, permissions, and final project documentation. |

## Verification and next step

Phase 0 checks covered the two source documents, workspace inventory, Node/npm availability, and all four Markdown deliverables and their local links. In Phase 1 the synopsis and presentation SHA-256 checksums matched their Phase 0 values.

Phase 1 installed the declared npm packages, ran ESLint, passed both category-data tests, and built the production bundle. The Vite development server responded at `http://localhost:5173`. See [README.md](README.md) for the exact local setup and verification commands.

Headless Chrome verified 1440×1000, 768×1024, 390×844, and 320×800 viewports with no horizontal overflow. The visual review led to a tighter desktop headline and narrower mobile button spacing. The final browser run passed keyboard reveal, section focus, all five category selections, all four pipeline steps, theme persistence, mobile menu and Escape handling, analyzer navigation, direct placeholder routes, and the 404 page. The checked flows produced no browser console errors. Full accessibility auditing and live integration remain scheduled for later phases.

Phase 2 passed `npm.cmd run lint`, `npm.cmd test` (9 tests), and `npm.cmd run build`. Headless Chrome checked 1440×1000, 768×1024, 390×844, and 320×800 without horizontal overflow. It verified valid and invalid inputs, keyboard tabs and draft retention, clipboard paste, separate content/source URLs, PNG/JPEG/WebP file selection and drag-and-drop, corrupt/mislabeled/oversized/multiple file rejection, image replacement and removal, preview URL cleanup, reset, themes, and navigation. The checked flows produced neither analyzer network traffic nor browser console errors. Both source documents matched their original checksums.

Phase 3 passed `npm.cmd run lint`, `npm.cmd test` (17 tests), and `npm.cmd run build`. Headless Chrome verified the dashboard at 1440×1050, 768×1024, 390×844, and 320×800 with no horizontal overflow. The browser run passed keyboard claim switching and disclosure, all five categories, scores 0 and 100, confidence, incomplete data, both uncertain outcomes, all lookup and job states, both themes, reduced motion, and navigation to the analyzer. The checked flows produced no console errors or analysis network calls. The production browser returned the normal 404 for `/dev/results` and the empty results view for `/results`. Standard and preview-mode production builds contained no preview or fixture output.

Phase 4 passed `npm.cmd run lint`, `npm.cmd test` (27 tests), and `npm.cmd run build`. Headless Chrome rendered the evidence view at 1440×1050, 768×1024, 390×844, and 320×800 with no horizontal overflow. It verified keyboard filters, all sorting options, source and finding navigation, passage and technical disclosure, claim switching, scoped highlights, both themes, uncertainty and missing-data states, safe link and text rendering, and reduced motion. It reported no browser console errors or evidence network requests. The production browser returned a 404 for the preview route. Searches of standard and preview-mode production bundles found no preview code or fixture data.

Phase 5A passed `npm.cmd run lint`, `npm.cmd test` (45 tests), and `npm.cmd run build`. Injected HTTP responses covered JSON and multipart for all modes, validated synchronous and asynchronous responses, connectivity states, timeouts, cancellation, bounded polling and cleanup, duplicate submission control, and late-response rejection. Chrome checked the analyzer with the enable flag set and no runtime contract, the evidence preview, both themes, and progress with reduced motion across desktop, tablet, and mobile sizes. The checks found zero analysis requests and no browser console errors. Standard and preview-mode production builds excluded mocks and preview fixtures.

Phase 6 passed `npm.cmd run lint`, `npm.cmd test` (49 tests), and `npm.cmd run build`. Headless Chrome verified the four routes at 1440, 768, 390, and 320 pixels, all five category examples, all ten stages, glossary disclosure, educational prefill and reset, navigation and titles, both themes, and reduced motion. The tested layouts showed no horizontal overflow. Analyzer and evidence preview regression checks found no analysis network requests or browser console errors. Standard and preview-mode production builds excluded mock responses and preview fixtures. The original project documents match their recorded checksums.

Phase 7 passed `npm.cmd run lint`, `npm.cmd test` (66 tests), and `npm.cmd run build`. Chrome verified the eight admin screens at 1440, 768, 390, and 320 pixels, with no page-level horizontal overflow. It covered the normal admin access boundary, keyboard navigation and dialogs, source filters and drafts, model comparisons, the confusion matrix and retrieval metrics, disabled writes, both themes and reduced motion. Public pages, the analyzer, and the results and evidence preview passed their browser regression checks. The checked flows generated no admin or analysis requests and no browser console errors. Normal and preview-mode production builds excluded both previews, illustrative data and mock HTTP code. The built app returned the ordinary page-not-found view for both preview paths.

Phase 8 passed `npm.cmd run lint`, `npm.cmd test` (70 tests), and `npm.cmd run build`. Headless Chrome and Edge rendered 18 views in both themes at 320, 360, 390, 480, 768, 1024, 1280, 1440, and 1920 pixels, with no page-level overflow or page console errors. Chrome passed regression and keyboard checks for the homepage, all four analyzer modes, public education, history, results and evidence, and all eight admin sections. The browser checks verified theme persistence, reduced motion, menu and dialog focus, no admin or analysis API requests, and direct-access rejection for both production preview routes. Production bundles built in normal and preview modes excluded fixture records, fictional evidence, evaluation metrics, and mock HTTP behavior.

Chrome measured input-border contrast of 3.56:1 in light mode and 3.79:1 in dark mode. Sampled active tabs, educational and evidence highlights, admin banner text, and matrix cell text met the 4.5:1 text contrast check in both themes. The production homepage requested one initial script. In a separate failure-recovery check, deliberately blocking the results chunk left the site shell available and reloading recovered the results page after the chunk was unblocked. Both original project documents matched their recorded hashes.

Phase 9A started from 70 passing tests, clean ESLint, and a successful build. The final Node suite passed 77 tests. ESLint and the production build also passed. Initial JavaScript increased by 53 bytes to 329,759 bytes. Initial CSS remained 21,698 bytes. The project PDF and PPT matched their recorded hashes. [Frontend test report](FRONTEND_TEST_REPORT.md)

Phase 10A passed `npm.cmd test` (77 tests), `npm.cmd run lint`, and `npm.cmd run build`. Chrome and Edge passed targeted production and development preview smoke checks with no unconfirmed API requests or page errors. Production excluded the preview routes, fixture data, and mock HTTP behavior. Initial assets match Phase 9A at 329,759 bytes of JavaScript and 21,698 bytes of CSS. Both original project documents matched their recorded hashes. [Frontend test report](FRONTEND_TEST_REPORT.md)

Independent frontend development is complete. Phase 5B awaits explicit approval and the teammate handoff. Phase 9B and Phase 10B remain deferred. [Resume checkpoint](#resume-here-for-phase-5b)
