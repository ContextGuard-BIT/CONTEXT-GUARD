# ContextGuard — Explainable Context Verification

ContextGuard is a computer science mini-project that helps people examine how a digital claim changes when its original qualifications, scope, numbers or evidence are lost. The site explains that problem and lets readers compare claims with source wording.

## Run the local analyzer

Start the team’s `member3-backend` FastAPI app on port 8000. From this frontend folder run:

```powershell
npm.cmd ci
Copy-Item .env.example .env.development.local
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open `http://127.0.0.1:5173/analyze`. To reproduce a known result, enter **The trial found an 8% reduction.** Choose **Provide a source URL or passage** and paste **The 8% reduction was observed only on weekdays during the trial.** Click **Analyze claim**. The backend demo returns **Context Omitted**. An arbitrary claim can return **Insufficient evidence**. The local setup uses anonymous access.

## Stack and prerequisites

The frontend uses React 19, React Router 7, Vite 8, JavaScript, plain CSS, Lucide icons and browser Fetch. ESLint and Node's test runner cover the code, response schemas, injected HTTP behavior and bundle checks. Chrome or Edge can run the optional browser suite.

The Windows setup was verified with Node `26.14.0`, npm `11.21.3` and Vite `8.4.2`. Use Node and npm versions compatible with the locked dependencies. Windows PowerShell commands use `npm.cmd` to avoid the PowerShell execution-policy restriction on `npm.ps1`.

## Local setup on Windows

From the project root in PowerShell:

```powershell
Set-Location .\frontend
npm.cmd ci
npm.cmd run dev
```

Open [http://localhost:5173](http://localhost:5173) or the exact address Vite prints. Run `npm.cmd ci` on a fresh checkout or when restoring dependencies. On subsequent visits, enter `frontend/` and run `npm.cmd run dev`.

### If Vite reports an existing process lock

1. Read the address and PID in the error. Check the original terminal to confirm it belongs to this frontend and see which mode it is serving.
2. Verify an orphaned listener before stopping it. In PowerShell, use `netstat -ano -p tcp | Select-String ':5173\s'` with the reported port. Then run `Get-CimInstance Win32_Process -Filter "ProcessId = 12345"` with the actual PID and check `CommandLine` for this workspace's `frontend` Vite executable and mode.
3. Stop that server with **Ctrl+C** in its own terminal when possible. If the terminal is unavailable and you have confirmed the PID, close only that process.
4. Start the intended mode and use the address it prints. For deliberate parallel browser verification only, use distinct ports and `--bypass-lock` as documented in the [frontend test report](FRONTEND_TEST_REPORT.md#reproduce-verification).

## Public routes

| Route | What it shows |
| --- | --- |
| `/` | Project introduction, educational comparison, example categories and verification pipeline |
| `/analyze` | Draft form for plain text, headline, HTTP(S) URL or screenshot, plus an optional original source URL |
| `/results`, `/results/:analysisId` | Results interface and current empty or service-unavailable states |
| `/categories` | The five distortion categories and editable educational examples |
| `/how-it-works` | Proposed processing stages, architecture and glossary |
| `/about` | Project purpose, technology, limitations and applications |
| `/history` | Saved-history availability notice |
| `/admin`, `/admin/login` and supported sections | Access-unavailable state. Sections include sources, datasets, models, evaluation, retrieval, logs and settings. |
| Unknown paths | Application not-found view |

## Frontend feature inventory

| Area | Implemented and verified | Prepared for future services |
| --- | --- | --- |
| Homepage, navigation and theme | Responsive layout, interactive examples, keyboard navigation, and persisted light/dark preference | Public learning material operates independently. |
| Analyzer | Four input tabs, local source validation, image preview and cleanup, draft retention, and connection status | Actual submission, URL extraction, OCR, and inference require reviewed APIs. |
| Results and evidence | Claim switching, explanation, uncertainty, score and confidence fields, filters, sorting, provenance and safe highlighting in the isolated preview | Live classifications, evidence and job states come from validated backend data. |
| Education and history | Category examples and pipeline exploration, plus a history availability state | Saved analyses require authorized history and result lookup. |
| Administration | Access boundary and preview dashboards, tables, dataset and model details, evaluation and retrieval | Authentication, scoped reads and write operations require confirmed authorized APIs. |
| API infrastructure | Central Fetch client, payload adapters, response decoding, polling, and browser cancellation tested with injected responses | Synchronous analyzer routes are connected locally. Server cancellation is unavailable. |
| Tests and builds | Lint, automated regression tests, Chromium checks, lazy-loaded routes and preview exclusion | Real end-to-end testing follows the backend handoff. |

## Development-only results preview

Stop the active development server, then run from `frontend/`:

```powershell
npm.cmd run dev -- --mode results-preview
```

Open `/dev/results` at the printed address. Use **Preview scenario** to try classified, uncertain and missing-data cases. Switch claims, compare passages, and inspect evidence filters and technical details. The records and metrics are illustrative. The regular results route uses its current empty or service-unavailable state.

## Development-only admin preview

Stop the active development server, then run from `frontend/`:

```powershell
npm.cmd run dev -- --mode admin-preview
```

Open `/dev/admin` at the printed address. Explore the overview, sources, datasets, models, evaluation, retrieval and index, logs and capabilities. The dashboard uses illustrative records and metrics. Forms validate local drafts and write controls remain disabled. [Academic demonstration guide](PROJECT_DEMO_GUIDE.md)

## Production build and verification

From `frontend/`:

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
npm.cmd run preview
```

Vite writes static files to `dist/`. Open the address printed by `preview`, normally [http://localhost:4173](http://localhost:4173). Production excludes both preview routes, their data, and mock HTTP behavior. The public educational examples remain available. The preview command is for checking the generated build locally. Serve `dist/` with a static host for a future release.

The [frontend test report](FRONTEND_TEST_REPORT.md) records Phase 10A smoke tests, the prior full browser matrix, the dependency audit baseline, build measurements, and known limits.

## Environment configuration

The frontend works with no local environment file. [.env.example](.env.example) supplies provisional values for future integration.

| Setting | Purpose |
| --- | --- |
| `VITE_API_INTEGRATION_ENABLED` | Set `true` to enable the confirmed analyzer. Live analysis also requires a reviewed runtime mapping in [apiContract.js](src/services/apiContract.js). |
| `VITE_API_BASE_URL` | Use `http://127.0.0.1:8000` for the local backend. |
| `API_PROXY_TARGET` | Optional local Vite development proxy target, such as `http://127.0.0.1:8000`. Use the backend origin and keep the API prefix in the base URL. |

For local development, copy the example to `.env.development.local`. See the [backend integration handoff](BACKEND_INTEGRATION_HANDOFF.md). For a hosted build, supply public `VITE_*` values in the build environment and rebuild when they change. Vite includes those values in the client bundle. Keep private keys, passwords and server credentials on the backend. [Vite environment variables](https://vite.dev/guide/env-and-mode)

## Deployment preparation

Run `npm.cmd run build` locally or `npm run build` on a Linux build service with the locked dependencies installed. Publish the contents of `frontend/dist/` over HTTPS at the site root. Serve existing assets from their own paths. For other frontend navigation paths, return `index.html` with the requested URL intact. A refresh on a nested route goes to the host first, so React Router can match that path only after the host delivers the app shell.

| Provider | Suggested setup for a future frontend-only deployment |
| --- | --- |
| Vercel | Use `frontend` as the project root when importing the whole repository. Select the Vite preset, build with `npm run build`, and verify output is `dist`. For SPA history, the Vite guide gives a `vercel.json` rewrite from `/(.*)` to `/index.html` at the configured project root. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite#using-vite-to-make-spas) |
| Netlify | Use `frontend` as the base directory, build with `npm run build`, and publish `dist` relative to that base. The SPA rule is `/* /index.html 200` in a published `_redirects` file. If adopted later, placing that file in `frontend/public/` lets Vite copy it into the build. [Vite on Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/) · [Netlify history fallback](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/#history-pushstate-and-single-page-apps) |

The provider rules are deployment instructions. This checkout remains provider-neutral, and the verification used local Vite only.

### Connect a separately hosted FastAPI service after Phase 5B

- **Same-origin API.** Route the confirmed API prefix, such as `/api/v1`, to the backend through the production proxy **before** the SPA fallback. Preserve the expected path and backend status/content type. The browser then uses a relative API base.
- **Cross-origin API.** Use the confirmed public HTTPS API base. FastAPI must allow the actual frontend origin and the agreed methods, headers, preflight, and credentials if used. Verify ownership and authorization against the backend.
- **Local development.** Vite can proxy relative API requests to `API_PROXY_TARGET` when the reviewed mapping and enable flag are present. That development proxy is outside the static build. Live analysis requires the deployed backend and reconciled contract.

## Folder structure

```text
frontend/
  public/              Public static assets
  src/
    pages/, components/ Route views and reusable interface pieces
    contexts/, hooks/  In-memory state and lifecycle
    schemas/, services/ Validation, adapters, and gated HTTP client
    constants/, utils/ Shared definitions and presentation helpers
    styles/            Layout, design tokens and feature styles
  tests/               Automated tests, browser suite and isolated previews
  dist/                Generated static build
```

## Version control

Git was unavailable during Phase 10A verification, and this workspace has no repository metadata at the project or frontend root. For future collaboration, set up Git separately and check `git --version` in a new terminal. Coordinate with the team about the canonical repository before creating history. If a repository is already available, inspect `git status --short --branch` and `git status --short --ignored`.

The frontend [.gitignore](.gitignore) covers the build output, dependencies, local npm cache, private environment files and local config. Keep source, tests, fixtures, docs, the package lockfile and `.env.example` under version control when the team approves. Review the ignore rules of each teammate module before staging a shared workspace.

## Limits and roadmap

The current frontend supports academic and portfolio walkthroughs with illustrative data. Live analysis, stored history, verified model and retrieval metrics, real sessions, and administrative operations require the backend and ML/retrieval materials. Full accessibility conformance and live end-to-end verification remain pending.

The next phase is **5B — Actual Backend Integration** after the handoff is ready and approved. **9B — Real End-to-End Integration Testing** and **10B — Final Integrated Project Verification** follow. [Resume checkpoint](DEVELOPMENT_PROGRESS.md#resume-here-for-phase-5b)

## Documentation index

| Document | Use |
| --- | --- |
| [Frontend architecture](FRONTEND_ARCHITECTURE.md) | App structure, request lifecycle, data boundaries and preview isolation |
| [Backend integration handoff](BACKEND_INTEGRATION_HANDOFF.md) | Teammate materials and the Phase 5B plan |
| [API contract](API_CONTRACT.md) | Proposed payloads, states, endpoints and capability requirements |
| [Academic demo guide](PROJECT_DEMO_GUIDE.md) | Walkthrough of the public site and both previews |
| [Frontend test report](FRONTEND_TEST_REPORT.md) | Commands, measured verification and coverage limits |
| [Development progress](DEVELOPMENT_PROGRESS.md) · [Project instructions](AGENTS.md) | Approved phases and instructions for resuming |
| [Updated presentation](../docs/mini_pro.pptx) · [Original synopsis](../docs/mini_project.pdf) | Original project design and academic context |
