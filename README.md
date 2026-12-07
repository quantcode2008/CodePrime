# BriefReady

BriefReady is a single-flow web app that transforms raw, vague client project requests into quote-verified, editable structured briefs.

## Monorepo Structure

- `apps/web`: React + Vite + TypeScript + Tailwind CSS + shadcn/ui + Zustand + React Router
- `apps/api`: Node + Express + TypeScript + Zod + Helmet + CORS + express-rate-limit + Pino (`tsx` dev runner)
- `packages/shared`: Shared Zod schemas and inferred TypeScript types (`@briefready/shared`)

## Quick Start

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy environment templates for each app:

   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   ```

3. Build `@briefready/shared` and start both apps in development mode:
   ```bash
   npm run build --workspace=@briefready/shared
   npm run dev
   ```
   - Web app: `http://localhost:5173` (proxies `/api` to `http://localhost:3001`)
   - API server: `http://localhost:3001` (`GET /api/health`)

## Scripts

- `npm run dev` — Run API and web dev servers together
- `npm run typecheck` — Typecheck all workspaces
- `npm run lint` — Run ESLint and Prettier check
- `npm run test` — Run Vitest suites across all workspaces
- `npm run build` — Build `shared`, `api`, and `web`
