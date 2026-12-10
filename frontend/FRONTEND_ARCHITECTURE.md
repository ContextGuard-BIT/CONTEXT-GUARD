# ContextGuard frontend architecture

ContextGuard helps readers see how a claim changes when it loses the qualifications, scope, figures, or surrounding evidence of its source. The independent frontend is built with React, React Router, Vite, JavaScript, plain CSS, Lucide icons, and the browser Fetch API. The analysis and administrative contracts remain pending. [API contract](API_CONTRACT.md) · [Backend integration handoff](BACKEND_INTEGRATION_HANDOFF.md)

## Project structure

| Path | Responsibility |
| --- | --- |
| `index.html`, `src/main.jsx`, `src/App.jsx` | Document shell, React entry point, providers, routes and lazy route loading |
| `src/pages/`, `src/components/` | Route views and reusable layout, analyzer, results, evidence and admin components |
| `src/contexts/`, `src/hooks/` | In-memory analysis session and connection to request lifecycle |
| `src/services/` | API configuration, Fetch, serialization, wire adapters, polling and local cancellation |
| `src/schemas/` | Input validation and decoding of analysis, evidence and administrative data |
| `src/constants/`, `src/utils/`, `src/styles/` | Category and route data, presentation helpers, design tokens and responsive styles |
| `public/`, `tests/` | Static public assets, Node and browser tests, and isolated preview pages and fixtures |

## Routes and shared layout

| Route | Current behavior |
| --- | --- |
| `/`, `/analyze` | Interactive landing page and four-format local draft form |
| `/results`, `/results/:analysisId` | In-memory result display or the appropriate empty and unavailable states |
| `/categories`, `/how-it-works`, `/about` | Educational examples, pipeline and glossary, and project context |
| `/history` | Saved-history availability notice |
| `/admin/*` | Access-unavailable views for recognized sections, including `/admin/login`. Unknown sections have an explicit empty state. |
| `/dev/results`, `/dev/admin/*` | Illustrative routes in the corresponding development-server mode |
| Other paths | Application not-found view |

`SiteLayout` provides the header, footer, skip link, route titles, theme control, and navigation focus. Results, education, history and admin route modules load on demand. Loading and route error states retain the shared shell. An inline bootstrap in `index.html` applies the saved or system theme before React mounts, then the layout maintains it through shared CSS tokens. Browser storage holds the light or dark preference. Claim drafts and completed analysis results reside in React memory.

## Analyzer and service boundary

```mermaid
flowchart LR
  A["Analyzer draft"] --> B["Validate active input and optional source"]
  B --> C["Prepare request"]
  C --> D{"Confirmed mapping and integration flag?"}
  D -- "Current release" --> E["Show connection required"]
  D -- "After Phase 5B approval" --> F["Serialize and send through Fetch client"]
  F -.-> G["Teammate-hosted FastAPI"]
  G -.-> H["Adapt and validate response"]
  H -.-> I["Update job state or present result"]
```

- `AnalyzerForm` maintains draft state across plain text, headline, URL and screenshot tabs. The source input supports an optional original URL. Request validation checks the active format, provisional limits, and credential-free HTTP(S) URLs. Image selection checks metadata, supported signatures and whether an image can be decoded. Preview object URLs are released as the image or tab changes.
- `analysisSerialization.js` constructs JSON or multipart requests for a confirmed route. `api.js` resolves requests against the configured base, handles timeouts and aborts, lets Fetch create multipart boundaries, and maps errors to user-safe states. Credential methods, routes and response mappings require teammate confirmation.
- `analysisService.js` selects the operation and applies the optional wire adapter before decoding. `configuredAnalysis.js` uses the environment and reviewed mapping together. The current mapping is unset.
- `useAnalysis` owns workflow lifecycle and cleanup. `analysisWorkflow.js` prepares synchronous completion and asynchronous jobs. A confirmed acceptance with a stable ID can lead to one status read at a time under a shared deadline. Terminal states stop polling, stale responses are ignored, and an ambiguous POST belongs to manual recovery. **Stop waiting** aborts the browser wait. Server cancellation requires an authorized endpoint and a server-confirmed outcome.

## Results, evidence and administration

```mermaid
flowchart LR
  A["Reported response or isolated fixture"] --> B["Response decoder"]
  B --> C["Claim-specific verdict and metrics"]
  B --> D["Claim-specific evidence and source metadata"]
  D --> E["Filter, sort and compare passages"]
  B --> F["Reported distortion fragments and offsets"]
  F --> G["Validate exact text, scope and grapheme boundaries"]
  G --> E
```

The decoder validates envelopes, claim identity, verdict state, metric ranges and source metadata. Missing or invalid optional metrics remain unavailable while valid zero values are preserved. The results page keeps the selected claim's explanation, findings, evidence and limitations together. Insufficient and conflicting evidence have distinct states. Score, confidence, relevance and source credibility retain the meanings assigned by the data contract. Uncertain verdicts suppress definitive classification and scoring.

Evidence cards render original passage text, role, metadata and reported stance. Comparisons highlight only validated exact fragments or aligned UTF-16 spans that match the source wording and evidence scope. Ambiguous references and spans remain unresolved. The presentation layer uses reported findings and handles wrapping at Unicode grapheme boundaries.

Admin sections share tables, dialogs, metric cards, chart alternatives and read-only availability states. The preparation layer in `adminService.js` requires a confirmed administrator session and mapped endpoint before reading data. FastAPI remains responsible for authorizing every protected operation. Production admin routes open the access-unavailable interface. The independent admin preview demonstrates illustrative lists, evaluation metrics, matrix axes, retrieval and index information, sanitized log presentation, and disabled changes.

## Preview isolation, testing and security

- Vite's serve command and the appropriate `results-preview` or `admin-preview` mode must both be active for `App.jsx` to load a preview. The preview components and datasets live under `tests/`. Production builds exclude their modules, fixture data and mock HTTP behavior. Public educational examples serve as editable learning material.
- The Node test suite covers schemas, component rendering, highlighting, injected HTTP responses, lifecycle behavior and production bundle exclusion. The Chromium suite checks local production and development previews. [Frontend test report](FRONTEND_TEST_REPORT.md)
- React renders API strings as text. Source links require HTTP(S) without embedded credentials and use `noopener noreferrer` on new tabs. Error states show controlled messages. Logs use sanitized public fields. `VITE_*` settings are public, and `API_PROXY_TARGET` stays in the local Vite server configuration.
- FastAPI must enforce authentication, authorization, ownership, upload validation, URL-fetch and SSRF protections, rate limits, privacy rules and write permissions. These responsibilities and live end-to-end behavior remain part of the backend handoff.
