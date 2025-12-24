FRONTEND FOUNDATION RUNBOOK

Project: HeatSeaker / EquiSense Web (ROI-first, scalable)

Objective
	1.	Migrate from Vite → Next.js (App Router) with clean project structure and tooling.
	2.	Implement server-side BFF routes that integrate with the existing backend API documented in /docs (specifically BACKEND_API_REFERENCE.md).
	3.	Add tests (unit tests for ROI math + API client behavior, and basic route handler tests).

Non-Negotiables
	•	No UI pages/components yet (beyond minimal Next scaffold).
	•	No API key in browser bundle.
	•	TypeScript everywhere.
	•	Clean folder boundaries, no “utility soup”.
	•	Tests are required.
	•	Docs are required.
	•	Use modern Next.js conventions (App Router + route handlers).
	•	All backend interactions must be typed and normalized.

⸻

Phase 0 — Preflight & Safety

0.1 Create a working branch
	•	Branch name: chore/next-foundation-bff

0.2 Inventory current repo state

Agent should report:
	•	current package.json dependencies
	•	whether there is any existing src/ directory
	•	current scripts
	•	whether Vite config exists (vite.config.*, index.html, src/main.tsx)

⸻

Phase 1 — Migrate from Vite → Next.js (App Router)

1.1 Remove Vite-specific structure (carefully)

Delete (only if present):
	•	vite.config.*
	•	index.html
	•	Vite entry files (src/main.*, src/App.*) only if they are pure Vite bootstrap and not reusable logic.
	•	Vite scripts from package.json (vite, build, preview) once replaced.

Do not delete /docs content. Preserve docs.

1.2 Install Next.js + baseline tooling

Add dependencies (latest stable versions consistent with repo):
	•	next, react, react-dom
	•	TypeScript already expected
	•	Add lint/test stack (see Phase 3)

Add/confirm scripts:
	•	dev: next dev
	•	build: next build
	•	start: next start
	•	lint: next lint
	•	test: run vitest/jest (decide in Phase 3)

1.3 Create Next.js App Router skeleton

Create:
	•	app/layout.tsx
	•	app/page.tsx (minimal placeholder page, no design)
	•	app/api/ directory (empty for now)
	•	next.config.js or next.config.mjs (minimal)
	•	tsconfig.json updated for Next (or create if missing)

Layout/page requirement:
	•	Keep minimal “foundation only” content:
	•	page.tsx can just render “EquiSense Web — foundation scaffold”.

1.4 Set repository conventions

Add:
	•	.editorconfig
	•	README.md update: how to run dev server, env setup
	•	If not present: .gitignore (ensure .env* excluded except .env.example)

⸻

Phase 2 — Backend Integration (BFF Route Handlers + Typed Service Layer)

2.1 Define folder structure (strict)

Create:

/src
  /lib
    env.ts
    http.ts
    errors.ts
    format.ts
  /types
    api.ts
    races.ts
    roi.ts
  /services
    heatseaker
      backendClient.ts
      endpoints.ts
      roiMath.ts
/app
  /api
    /heatseaker
      /health/route.ts
      /health-db/route.ts
      /tracks/route.ts
      /entries-daily/route.ts
      /winners-daily/route.ts
      /roi-daily/route.ts
/docs
  FRONTEND_API_INTEGRATION.md
.env.example

2.2 Environment variable policy (must be server-only)

Create .env.example:
	•	HEATSEAKER_API_BASE_URL=http://localhost:8080
	•	HEATSEAKER_API_KEY=__REQUIRED__

Rules:
	•	Never use NEXT_PUBLIC_* for API key
	•	src/lib/env.ts must validate required env vars on server usage.

2.3 Implement a typed backend client (server-side only)

Source of truth: /docs/BACKEND_API_REFERENCE.md (use it; do not guess endpoints).

Implement:
	•	src/services/heatseaker/endpoints.ts — constants for endpoint paths.
	•	src/services/heatseaker/backendClient.ts — a typed fetch wrapper that:
	•	injects x-api-key header for protected endpoints
	•	supports query params
	•	normalizes errors into ApiError
	•	uses AbortController timeout
	•	returns parsed JSON with runtime sanity checks (lightweight).

Create types:
	•	src/types/races.ts for Track, DailyRaceEntryRecord, DailyRaceWinnerRecord, etc.
	•	src/types/api.ts for success/error response wrappers.

2.4 Implement ROI math layer (pure functions, testable)

Create src/services/heatseaker/roiMath.ts:
	•	computeDailyRoiSummary(entries, winners, betAmount=2.0)
	•	Must be deterministic, no side effects.
	•	Handle:
	•	0 entries → roiPct = 0, winRatePct = 0, totals 0
	•	null/undefined payout fields
	•	winners lookup by race_id
	•	win condition: winning_horse_number === horse_number

Return typed:
	•	DailyRoiSummary in src/types/roi.ts

2.5 Implement Next.js route handlers (BFF)

All route handlers live under:
app/api/heatseaker/*

Implement these routes:

Public passthrough
	•	GET /api/heatseaker/health
	•	GET /api/heatseaker/health-db

Protected passthrough (server injects API key)
	•	GET /api/heatseaker/tracks
	•	GET /api/heatseaker/entries-daily?date=YYYY-MM-DD&trackCode=AQU?
	•	GET /api/heatseaker/winners-daily?date=YYYY-MM-DD&trackCode=AQU?

Derived endpoint
	•	GET /api/heatseaker/roi-daily?date=YYYY-MM-DD&trackCode=AQU?&betAmount=2?
	•	Calls entries + winners in parallel
	•	Runs computeDailyRoiSummary
	•	Returns { success: true, summary, entriesCount, winnersCount }

Rules:
	•	Validate query params (date format, betAmount numeric)
	•	Return proper status codes:
	•	400 for invalid input
	•	pass through backend non-2xx into a consistent error format
	•	Do not leak internal stack traces.

2.6 Write integration docs

Create /docs/FRONTEND_API_INTEGRATION.md covering:
	•	architecture overview (Next.js as BFF)
	•	env vars
	•	route list + example curl calls
	•	error shapes
	•	notes on date format and trackCode optionality

⸻

Phase 3 — Testing & Quality Gates (No Slop)

3.1 Tooling choices

Use Vitest (fast for TS libs) + @testing-library/react is optional since no UI.
Add:
	•	vitest
	•	tsx or equivalent if needed
	•	eslint (Next)
	•	prettier + config

3.2 Unit tests (required)

Create:

src/services/heatseaker/__tests__/roiMath.test.ts
Test cases:
	•	0 entries / 0 winners
	•	entries but no winners
	•	one winner, payout present
	•	winner payout null → payout treated as 0
	•	multiple races, correct mapping by race_id

src/services/heatseaker/__tests__/backendClient.test.ts
Mock fetch and test:
	•	injects x-api-key
	•	handles non-2xx with ApiError
	•	parses json
	•	timeout behavior (if feasible)

3.3 Route handler tests (required, lightweight)

Test the derived BFF route roi-daily:
	•	invalid date -> 400
	•	success -> returns expected shape
Use a request/response harness suitable for Next route handlers (agent chooses best approach; document it).

3.4 Add CI-friendly commands

Ensure:
	•	npm run lint
	•	npm run test
	•	npm run build

No failing tests allowed.

⸻

Phase 4 — Verification Checklist (Agent must complete)

Agent must output:
	1.	A full file tree of created files
	2.	A list of dependency changes
	3.	How to run locally:
	•	env setup
	•	dev server
	•	example curl calls to BFF endpoints
	4.	Test results summary
	5.	A short note on how this supports future UI porting (without implementing UI)

⸻

Agent Execution Rules
	•	Work in commits per phase:
	•	Commit 1: Next migration scaffold
	•	Commit 2: types + backend client
	•	Commit 3: route handlers + derived endpoint
	•	Commit 4: tests + docs + cleanup
	•	No giant “one commit” dumps.
	•	Do not add UI libraries yet (shadcn/tailwind can wait until UI port begins).
	•	No “temporary hacks” — if something is unclear, add a TODO + a doc note.

⸻

Start Command for Agent

“Follow this runbook phase-by-phase. Begin with Phase 0 preflight, then execute Phase 1. Pause after each phase to summarize changes and confirm the repo builds/tests before proceeding.”

⸻

If you want, I can also generate a repo-local FOUNDATION_CONTRACT.md (design + code laws) that your Cursor agents must follow going forward—so you don’t get drift when you start porting UI.