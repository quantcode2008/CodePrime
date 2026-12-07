# BriefReady

**Turn vague client requests into quote-verified, editable project briefs.**

BriefReady converts messy, ambiguous client emails and project inquiries into structured scoping briefs where every requirement is grounded in a verbatim quote from the source text, subjective buzzwords are flagged with targeted follow-up questions, and missing project decisions are surfaced explicitly before estimation begins.

---

## The Problem

Client discovery starts with unstructured messages such as _"Need a modern website for my cafe, something clean and quick, ASAP."_ Turning these into actionable scopes breaks down in three predictable ways:

1. **Subjective requirements get treated as facts:** Words like _"modern"_, _"simple"_, _"user-friendly"_, or _"affordable"_ hide wildly different expectations across client and delivery teams.
2. **Critical omissions go unnoticed until mid-build:** Budgets, target launch dates, content ownership, page/screen counts, and success metrics are routinely absent—causing late rework and scope creep.
3. **Naive AI summarizers hallucinate certainty:** Asking a standard LLM to "write a project brief" often invents deliverables, assumes timelines, or paraphrases vague wishes as `Confirmed` requirements.

## The Solution

BriefReady separates **what the client actually wrote** from **what needs clarification** and **what is missing altogether**:

- **Strict Tri-State Classification:** Every extracted item is marked `Confirmed`, `Unclear`, or `Missing` (with missing items defaulting to `To be confirmed`).
- **Quote-Grounded Verification:** Every `Confirmed` or `Unclear` item must link back to a verbatim quote in the client request, verified server-side.
- **Interactive Split Workspace:** Desktop displays the sticky **Original Request** on the left alongside the **Structured Brief** on the right (with state-preserving tabs on mobile/tablet). Clicking **Show in request** scrolls to and highlights the exact supporting quote—including repeated quotes and whitespace differences.
- **Inline Editing & Client-Ready Exports:** Edit any field inline, track deliverables via an interactive checklist, curate/reorder clarifying questions, undo deletions, and export via **Copy full brief** (Markdown), **Copy questions only**, **Download `.md`**, or **Download `.txt`**.
- **Deterministic Mock Mode Fallback:** Works out of the box with zero API keys (clearly indicated with a `Mock mode` banner in the UI so demo output is never confused with live LLM extraction), or connects to Anthropic / OpenAI in live mode.

---

## Screenshots

> Add captured screenshots to `docs/screenshots/` before final submission.

| View                                                                                    | Screenshot Placeholder                                                      |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Landing Page (`/`)** — Editorial hero & live-HTML sample brief preview                | `![BriefReady Landing Page](docs/screenshots/landing-page.png)`             |
| **Workspace (`/app`)** — Split view with quote verification & vague-term tooltips       | `![BriefReady Split Workspace](docs/screenshots/workspace-split-view.png)`  |
| **Editing & Export** — Inline item editing, status rules, checklist, and export bar     | `![BriefReady Edit and Export](docs/screenshots/workspace-edit-export.png)` |
| **Mobile View (`360px`)** — Accessible tab switcher preserving request & analysis state | `![BriefReady Mobile Tabs](docs/screenshots/workspace-mobile.png)`          |

---

## Architecture

BriefReady is organized as an npm workspace monorepo sharing end-to-end Zod schemas across frontend and backend:

```mermaid
flowchart LR
    User["User Browser<br/>React 19 + Vite + Zustand"] -->|"POST /api/analyse<br/>GET /api/health"| Express["Express API (@briefready/api)<br/>Helmet + CORS + Rate Limiter"]
    Shared["@briefready/shared<br/>Zod Contracts & Types"] -.->|"Shared Validation"| User
    Shared -.->|"Request / Response Validation"| Express

    Express --> Sanitise["1. Input Sanitiser<br/>Trim, LF norm, injection framing"]
    Sanitise --> Provider{"2. LlmProvider"}
    Provider -->|"LLM_PROVIDER=anthropic"| Anthropic["Anthropic Messages API<br/>Tool Use + JSON Schema"]
    Provider -->|"LLM_PROVIDER=openai"| OpenAI["OpenAI Chat Completions<br/>Strict json_schema"]
    Provider -->|"MOCK_MODE=true or no key"| Mock["MockLlmProvider<br/>Sentence Heuristics"]

    Anthropic --> Verify["3. Anti-Hallucination Pipeline<br/>Zod + Retry + Quote Verify + Demotion"]
    OpenAI --> Verify
    Mock --> Verify

    Verify --> Lexicon["4. Vague-Term Lexicon<br/>27 terms + Unicode word boundaries"]
    Lexicon --> Coverage["5. Missing-Decision Coverage<br/>6 core checks + <=10 questions"]
    Coverage -->|"Validated AnalyseResponse JSON"| User
```

### Repository Structure

- `packages/shared` (`@briefready/shared`): Zod schemas (`AnalyseRequestSchema`, `BriefItemSchema`, `VagueTermSchema`, `ClarifyingQuestionSchema`, `AnalyseResponseSchema`, `ApiErrorSchema`, `HealthStatusSchema`) and inferred TypeScript types.
- `apps/api` (`@briefready/api`): Express API with `POST /api/analyse` and `GET /api/health`, Helmet security headers, strict origin CORS lock, per-IP rate limiting, Pino structured logging (redacting request bodies and keys), Anthropic/OpenAI/Mock providers, and verification pipeline.
- `apps/web` (`@briefready/web`): React + Vite + TypeScript + Tailwind CSS v4 + Zustand workspace UI and editorial landing page.

---

## Anti-Hallucination Pipeline (Explained Simply)

Instead of trusting raw LLM JSON directly in the browser, `AnalyseService` (`apps/api/src/services/analyse.ts`) runs every request through five sequential guardrails:

```text
[Client Request]
   │  Trim, normalise newlines, strip control chars, wrap in <client_request> delimiters
   ▼
1. Schema Enforcement ──▶ JSON Schema (tool use / strict mode, temp 0.1) + Zod parse (1 retry, else 502)
   │
   ▼
2. Quote Verification ──▶ Normalise whitespace & check case-insensitive substring match in original text
   │
   ▼
3. Demotion / Drop    ──▶ Bad quote? Confirmed + keyword match -> demote to Unclear (+ demotedCount);
   │                      no match in request -> drop completely; Missing -> force quote: null
   ▼
4. Vague-Term Lexicon ──▶ Deterministic Unicode word-boundary scan (27 subjective terms) + exact offsets
   │
   ▼
5. Missing Coverage   ──▶ Append unaddressed core decisions (audience, timeline, budget, content,
                          page/screen count, success criteria) + generate up to 10 prioritised questions
```

1. **Schema Enforcement & Prompt-Injection Defence:** User text is sanitised and isolated inside `<client_request>...</client_request>` tags with explicit system instructions to treat it strictly as untrusted data. Live providers use low temperature (`0.1`) with strict JSON Schema enforcement; invalid model output triggers one automatic validation-error retry before returning `502 LLM_INVALID_OUTPUT`.
2. **Server-Side Quote Verification (`verifyBriefItemQuotes`):** Every `confirmed` or `unclear` item's `quote` is whitespace-normalised and checked as a case-insensitive substring of the sanitised request. `missing` items always have `quote: null`.
3. **Automatic Demotion & Dropping:** If a `confirmed` item cites a hallucinated or altered quote, the server searches for keyword-supported sentences in the original text. If found, it **demotes the item to `unclear`**, swaps in the verified supporting sentence, appends an explanatory note, and increments `meta.demotedCount` (surfaced as a notice in the UI). Unverified claims with no textual evidence—or missing quotes—are dropped.
4. **Deterministic Vague-Term Lexicon (`findVagueTermsInText`):** A curated lexicon of 27 ambiguous words and phrases (`modern`, `clean`, `simple`, `quick`, `fast`, `ASAP`, `as soon as possible`, `soon`, `affordable`, `cheap`, `user-friendly`, `easy to use`, `intuitive`, `minimal`, `premium`, `professional`, `something like`, `a few`, etc.) runs with Unicode word-boundary regexes (`(?<![\p{L}\p{M}\p{N}_])`) so `"cleanup"` never false-triggers `"clean"`. Verified model terms and lexicon matches are merged with exact `start`/`end` character offsets.
5. **Missing-Decision Coverage (`appendMissingDecisions`):** Even if the model overlooks them, the backend guarantees six standard scoping dimensions are checked and appended as `missing` (`To be confirmed`) when uncovered: **Target audience**, **Launch deadline**, **Project budget**, **Content ownership**, **Number of pages / screens**, and **Success criteria**. `buildPrioritisedQuestions` ensures every `unclear` and `missing` item has an actionable clarifying question (capped at 10).

---

## Run Instructions

### Prerequisites

- **Node.js** `20+` (CI and Docker target **Node 22**) and **npm** `10+`

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Files

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

By default, leaving `ANTHROPIC_API_KEY` and `OPENAI_API_KEY` empty runs BriefReady in deterministic **Mock Mode** (`MOCK_MODE=false` with `LLM_PROVIDER=auto` automatically falls back to `mock` when no key is set). To run against a live LLM, set `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` in `apps/api/.env`.

### 3. Build Shared Contracts & Start Development Servers

```bash
npm run build --workspace=@briefready/shared
npm run dev
```

- **Web App:** `http://localhost:5173` (Vite dev server proxies `/api` to `http://localhost:3001`)
- **API Server:** `http://localhost:3001` (`GET /api/health` returns `{"status":"ok","mode":"mock"|"live"}`)

### 4. Local Production Build & Start

```bash
npm run build
NODE_ENV=production PORT=3001 WEB_ORIGIN=http://localhost:5173 MOCK_MODE=true npm run start --workspace=@briefready/api
```

For Vercel (web) and Render / Railway / Docker (API) deployment instructions, see [`docs/DEPLOY.md`](docs/DEPLOY.md).

---

## Environment Variables

Reference templates live in [`.env.example`](.env.example), [`apps/api/.env.example`](apps/api/.env.example), and [`apps/web/.env.example`](apps/web/.env.example).

| Variable                | Scope | Default                     | Description                                                                                                      |
| ----------------------- | ----- | --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`              | API   | `development`               | `development`, `test`, or `production`                                                                           |
| `PORT`                  | API   | `3001`                      | HTTP port bound by Express (`1`–`65535`)                                                                         |
| `WEB_ORIGIN`            | API   | `http://localhost:5173`     | Comma-separated allowed CORS origins (`http`/`https`, no `*`; **required** in `production`, alias `CORS_ORIGIN`) |
| `LOG_LEVEL`             | API   | `info`                      | Pino log level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`)                                    |
| `LLM_PROVIDER`          | API   | `auto`                      | Provider selection: `auto`, `anthropic`, `openai`, or `mock`                                                     |
| `MOCK_MODE`             | API   | `false`                     | Set `true` to force deterministic mock extraction regardless of keys                                             |
| `ANTHROPIC_API_KEY`     | API   | `""`                        | Anthropic API key (used by `AnthropicLlmProvider`)                                                               |
| `ANTHROPIC_MODEL`       | API   | `claude-3-5-sonnet-latest`  | Anthropic model identifier                                                                                       |
| `OPENAI_API_KEY`        | API   | `""`                        | OpenAI / OpenAI-compatible API key                                                                               |
| `OPENAI_BASE_URL`       | API   | `https://api.openai.com/v1` | OpenAI-compatible API base URL                                                                                   |
| `OPENAI_MODEL`          | API   | `gpt-4o-mini`               | OpenAI model identifier                                                                                          |
| `RATE_LIMIT_WINDOW_MS`  | API   | `60000`                     | Per-IP rate-limit window for `POST /api/analyse` (`1000`–`3600000` ms)                                           |
| `RATE_LIMIT_MAX`        | API   | `10`                        | Max requests per IP per window (`1`–`1000`)                                                                      |
| `VITE_APP_NAME`         | Web   | `BriefReady`                | Application display name                                                                                         |
| `VITE_API_PROXY_TARGET` | Web   | `http://localhost:3001`     | Vite local `/api` dev-proxy target                                                                               |
| `VITE_API_URL`          | Web   | `""` (relative `/api`)      | Deployed API origin for production SPA builds (e.g. `https://briefready-api.onrender.com`)                       |

---

## Test & Verification Commands

| Check                | Command                                             | What It Covers                                                                                   |
| -------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Full test suite      | `npm run test`                                      | Vitest suites across `@briefready/shared`, `@briefready/api`, and `@briefready/web`              |
| API coverage         | `npm run test:coverage --workspace=@briefready/api` | Coverage report for `apps/api/src/services/**` and `apps/api/src/lib/**`                         |
| Type checking        | `npm run typecheck`                                 | Strict `tsc --noEmit` across all 3 workspaces                                                    |
| Linting & formatting | `npm run lint`                                      | `eslint .` (`typescript-eslint` strict type-checked rules, zero `any`) + `prettier --check .`    |
| Auto-format          | `npm run format`                                    | `prettier --write .`                                                                             |
| Production build     | `npm run build`                                     | Builds `@briefready/shared`, `@briefready/api`, and Vite production bundle for `@briefready/web` |

---

## Known Limitations

- **Stateless session / no persistence:** Briefs live in client memory (Zustand store) and are exported as `.md` or `.txt`; there is no database, user authentication, or saved workspace history yet.
- **Input & question bounds:** Requests must be `20`–`8,000` characters (`projectName` max `100`), summaries are capped at 2 sentences, and clarifying questions are capped at `10` per analysis.
- **English-centric post-processing heuristics:** Non-English requests are supported by the live LLM prompt (quotes copied in the source language with English labels/summaries), but the built-in 27-term `VAGUE_LEXICON` and `verifyQuotes.ts` keyword fallback (`[a-z0-9]+`) are primarily English-oriented.
- **Mock Mode is heuristic-based:** When running without an API key, `MockLlmProvider` uses deterministic regex/sentence heuristics rather than semantic reasoning.
- **Single-instance rate limiting & timeouts:** `express-rate-limit` stores counters in process memory (resets on restart and is not shared across horizontal replicas), and upstream LLM calls time out at `30s` (client timeout `35s`).

---

## Roadmap

- [ ] **Brief Persistence & Versioning:** Optional database storage with shareable read-only brief links and revision diffs.
- [ ] **Client Follow-Up Portal:** Send the generated clarifying questions link directly to clients so answers automatically promote `Unclear` / `Missing` items to `Confirmed`.
- [ ] **Multilingual Vague-Term Lexicons:** Expand deterministic vague-term detection beyond English.
- [ ] **PM & Doc Integrations:** One-click export to Linear, Jira, Notion, and formatted PDF proposals.
- [ ] **Distributed Rate Limiting:** Optional Redis store for `express-rate-limit` in multi-instance API deployments.

---

## AI-Assistance Disclosure

This project was developed with AI assistance from **Antigravity** and an **LLM** for code generation, refactoring, automated test scaffolding, deployment configuration, and documentation drafting. All architecture decisions, anti-hallucination verification rules, UI/UX iterations, edge-case testing, and final code reviews were directed and verified locally using `typecheck`, `lint`, `vitest`, production builds, and browser QA checks.

### Libraries & Boilerplate Used

- **Shared (`@briefready/shared`):** `zod` (runtime schema validation and TypeScript type inference).
- **Backend (`@briefready/api`):** `express`, `cors`, `helmet`, `express-rate-limit`, `dotenv`, `pino`, `zod`; dev/test tooling: `tsx`, `vitest`, `@vitest/coverage-v8`, `supertest`.
- **Frontend (`@briefready/web`):** `react`, `react-dom`, `react-router-dom`, `zustand`, `lucide-react`, `@fontsource/inter`, `@radix-ui/react-slot`, `class-variance-authority`, `clsx`, `tailwind-merge`, `tailwindcss`, `@tailwindcss/vite`, `vite`; dev/test tooling: `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`.
- **Monorepo Tooling:** `typescript`, `tsc-alias`, `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-config-prettier`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `prettier`, `globals`.
- **UI Primitives & Config Boilerplate:** Tailwind CSS v4 CSS-variable design tokens, [shadcn/ui](https://ui.shadcn.com) (`new-york` zinc base style) primitives for `Button`, `Badge`, and `Card` (`apps/web/src/components/ui/` + `apps/web/src/lib/utils.ts`), and standard `Dockerfile` / `render.yaml` / `railway.json` / `vercel.json` / GitHub Actions templates customized for this monorepo.

### Team Contributions

> Replace `[Team Member]` below with names from your team plan before submission.

| Area         | Team Member(s)             | Scope & Deliverables                                                                                                                                                                                                                                                                                                            |
| ------------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Backend**  | `[Team Member — Backend]`  | `@briefready/shared` Zod contracts, Express API (`POST /api/analyse`, `GET /api/health`), LLM providers (`Anthropic`, `OpenAI`, `Mock`), anti-hallucination pipeline (`verifyQuotes`, `vagueTerms`, `appendMissingDecisions`), Pino logging, security headers/CORS/rate limiting, and Supertest/Vitest suite.                   |
| **Frontend** | `[Team Member — Frontend]` | React Router routes (`/` and `/app`), Zustand workspace state (`briefStore`, `healthStore`), typed Zod API client (`lib/api.ts`) with `AbortController` cancellation & `Retry-After` handling, highlight/scroll-to-quote matching, inline editors, undo toast, deliverables checklist, export generators, and RTL/Vitest tests. |
| **UI/UX**    | `[Team Member — UI/UX]`    | Editorial light-mode design system (`Inter`, `8px` grid, `Confirmed`/`Unclear`/`Missing` AA-contrast status palette), landing page (`LandingHeader`, `CafePreviewCard`), responsive split-panel / mobile-tab layout, keyboard reordering & accessible controls.                                                                 |
| **Research** | `[Team Member — Research]` | Client scoping failure analysis, prompt-engineering & injection-defence rules, curated 27-term vague-word lexicon with clarifying question templates, standard missing-decision rubric, QA edge-case matrix, and judge documentation.                                                                                           |
