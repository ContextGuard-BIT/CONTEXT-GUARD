# ContextGuard frontend test report

## Phase 10A final frontend verification

**December 10, 2026** · Windows · Node 26.14.0 · npm 11.21.3 · Vite 8.4.2

| Check | Fresh Phase 10A result |
| --- | --- |
| `npm.cmd test` | 77 passed, 0 failed. Bundle assertions checked normal production and builds using both preview modes. |
| `npm.cmd run lint` | Passed. |
| `npm.cmd run build` | Passed. The written `dist/` passed a separate scan for preview routes, fixture identifiers and mock HTTP markers. |
| Initial uncompressed assets | JavaScript 329,759 bytes and CSS 21,698 bytes. Both match Phase 9A. Results, education, history and admin route chunks remain deferred. |
| Targeted Chromium smoke | Chrome 158 and Edge 158 passed against the built site and both local development previews. |

The smoke checks covered the built homepage at 1440 px, navigation to the methodology and analyzer, empty draft and credential-bearing URL validation, the disconnected valid submission, empty and unavailable result states, history availability, and direct refresh of a nested normal admin route. Both preview paths displayed the not-found view in production. At 390 px the results preview displayed classified and insufficient-evidence fixtures, and the admin preview displayed its evaluation matrix and a working source detail dialog. The checked flows showed zero unconfirmed analysis or admin requests, zero page console errors, and no page-level overflow on the sampled views. Edge emitted a browser-internal renderer diagnostic on stderr. Browser page checks passed.

Phase 10A reused the approved Phase 9A nine-width matrix for broader responsive and accessibility coverage. The zero known vulnerabilities result is the Phase 9A npm registry audit baseline. The dependency set and lockfile were preserved. Live authentication, authorization, upload and URL-fetch protections, and end-to-end behavior still require the backend. Full accessibility conformance remains pending.

### Reproduce the Phase 10A smoke checks

Run the test, lint and build commands above from `frontend/`. Start the built-site preview and two explicit development modes on separate local ports, one command per terminal.

```powershell
npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort
npm.cmd run dev -- --mode results-preview --host 127.0.0.1 --port 5175 --strictPort
npm.cmd run dev -- --mode admin-preview --host 127.0.0.1 --port 5174 --strictPort --bypass-lock
```

Open the built site and follow the checks above. Use `/dev/results` on port 5175 and `/dev/admin` on port 5174 to check the isolated fixtures. Review the browser Network and Console panels during the walkthrough. Stop these local servers in their own terminals afterward. The [comprehensive suite below](#reproduce-verification) uses the same ports.

## Phase 9A comprehensive testing baseline

**December 10, 2026** · Windows · Node 26.14.0 · npm 11.21.3 · Vite 8.4.2

## Baseline and final results

| Check | Fresh baseline | Phase 9A |
| --- | --- | --- |
| Automated frontend tests | 70 passed, 0 failed | 77 passed, 0 failed |
| ESLint | Passed | Passed |
| Production build | Passed | Passed |
| Initial uncompressed JavaScript | 329,706 bytes | 329,759 bytes, an increase of 53 bytes |
| Initial uncompressed CSS | 21,698 bytes | 21,698 bytes |

The normal production build and builds using either preview mode excluded test modules, fixtures, mock HTTP behavior, illustrative evidence, metrics, and preview routes. Results, education, history, and admin route chunks remain deferred. No dependency or lockfile changes were needed. The npm registry audit completed with **0 known vulnerabilities reported**. npm displayed an informational notice about a newer major release. `npm.cmd ls --depth=0` reported no missing or invalid direct dependencies. Git was unavailable.

## Defects reproduced and fixed

| Impact | Reproduction and fix |
| --- | --- |
| Medium · Credential-bearing URLs could enter a future analysis request | A local example containing embedded user information passed validation in both URL fields. The shared URL validator now rejects embedded credentials in the analyzer, serializer, and rendered source URL path while retaining public HTTP(S) URLs with Unicode and percent-encoded characters. |
| Low · Shortened evidence and claim previews split Unicode graphemes | A preview cut an emoji before its variation selector and could split combined accents or joined emoji. Truncation now stops at grapheme boundaries. The full claim and evidence text use the original wording. |
| Low · Admin table labels could split within words | The desktop trusted-sources table split “View,” “Verification,” and status labels when sizing its columns. Short controls and headings keep their words intact. Long data remains wrappable, and narrow tables scroll within their panel. The browser suite checks the labels at 320 and 1440 pixels. |

The URL and Unicode defects were reproduced with failing focused tests. The table issue was reproduced in a rendered screenshot. Seven new Node tests cover the first two fixes and related behavior, including Unicode and multiline input limits, credential-free serialization, repeated local cancellation, literal rendering of harmless HTML-like and script-like text, and missing admin records. The existing build test now checks emitted module IDs for test modules.

## Frontend and mocked HTTP coverage

- Input checks cover the four analyzer formats, limits and whitespace, optional original source, file metadata and signatures, and unsupported schemes. The Fetch tests use injected responses to check JSON, multipart boundaries, status codes, safe errors, malformed responses, aborts, and deadlines.
- Lifecycle tests cover synchronous and queued responses, processing and terminal states, transient read failures, deadline and navigation cleanup, older responses, and duplicate or repeated actions. Read-only recovery uses a known job ID. Stopping the browser wait leaves server cancellation to an authorized backend.
- Response, rendering, and evidence tests cover all five categories, both uncertainty outcomes, zero and missing metrics, claim-scoped evidence and highlights, sorting and provenance, matrix axes and dimensions, compatible evaluation runs, retrieval metrics, and disabled admin writes.
- The security review checked React text rendering, external link validation and attributes, visible errors, runtime configuration, browser storage, and preview isolation. Harmless markup rendered as text and raw server details stayed out of the rendered log view. The normal admin routes retain the availability boundary.

## Browser and accessibility verification

- Headless **Chrome 158.0.8127.108** and **Edge 158.0.4370.61** passed the repeatable suite. Each checked 18 public and preview views in both themes at 320, 360, 390, 480, 768, 1024, 1280, 1440, and 1920 pixels. Checks found no page-level horizontal overflow, page console errors, or application Fetch/XHR requests. Both browsers passed direct routes, history back and forward, refresh, active links, titles, theme persistence, and admin and preview route checks.
- Additional Chrome interaction runs covered all analyzer formats, paste, typed and prefilled drafts, safe URL handling, PNG/JPEG/WebP upload and replacement, file rejection and object URL release, results and evidence workflows, educational content, and all admin sections. They also covered mobile menus, focus for invalid submission, dialogs and focus return, keyboard table scrolling, disabled actions, and reduced motion. The built homepage loaded one entry script. A separate check that deliberately blocked a lazy results chunk verified recovery by reloading after unblocking it.
- A visual review of Chrome screenshots covered the analyzer image preview, mobile evidence comparison, trusted-sources table, and dark mobile evaluation. Sampled input borders measured **3.56:1** in light mode and **3.79:1** in dark mode. Sampled active tabs, highlights, admin banner text, and matrix cell text met the **4.5:1** text contrast check in both themes.

## Reproduce verification

Run these from `frontend/` with the declared dependencies installed.

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd audit --json
```

For the browser suite, start these three servers in separate PowerShell terminals from `frontend/`. The ordinary dev server is optional for this script. Start it on port `5173` to inspect the development-only analyzer and normal public routes.

```powershell
npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort
npm.cmd run dev -- --host 127.0.0.1 --port 5174 --strictPort --mode admin-preview --bypass-lock
npm.cmd run dev -- --host 127.0.0.1 --port 5175 --strictPort --mode results-preview --bypass-lock
```

In a fourth terminal, run the browser suite with either installed browser executable.

```powershell
node tests/browser/workspace.mjs 'C:/Program Files/Google/Chrome/Application/chrome.exe'
node tests/browser/workspace.mjs 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
```

For interaction checks, run through each analyzer tab with Tab and the arrow keys, select and replace a supported image, and reset the form. In the results preview, switch among the five claims, the uncertain verdicts, and partial evidence. In the admin preview, exercise filters, sorting, paging, and the proposal dialogs. Press Escape inside a dialog and check that focus returns to its trigger.

## Remaining verification

- **Live integration.** Phase 5B requires completed FastAPI and ML modules, a confirmed OpenAPI contract, and representative responses. Phase 9B depends on authorized live analysis, history, and admin flows, server cancellation, server-side upload validation and URL-fetch protections, and integration behavior against the deployed environment.
- **Accessibility coverage.** These checks target selected WCAG 2.2 AA behavior. Full conformance, dedicated screen-reader testing, and physical mobile-device testing remain open.

The [Phase 5B resume checkpoint](DEVELOPMENT_PROGRESS.md#resume-here-for-phase-5b) records the next integration gate.
