# LOCALLOOP Agent Instructions (`AGENTS.md`)

Workspace rule file for **LOCALLOOP** (*NestJS REST API + React Vite Tailwind Frontend + PostgreSQL/Supabase*), integrating the 4-plugin autonomous workflow stack: **Get Shit Done (GSD)**, **Multi-Model Routing (Roo/ZooCode/Cline pattern)**, **Ralph Loop (`PRD.md`)**, and **CodeRabbit Security & Bug Review**.

---

## 1. Repository & Commands

- **Backend (`backend/`)**: NestJS 11 (`@nestjs/common`, `pg`, `@electric-sql/pglite`, `class-validator`, `@nestjs/jwt`). Runs on `:3000`.
- **Frontend (`frontend/`)**: React 19, Vite 6, Tailwind CSS 3 (`Eucalyptus & Sand` palette tokens in `frontend/tailwind.config.js`), Lucide Icons. Runs on `:5173` in dev, or served statically from `frontend/dist` by NestJS in `npm start`.
- **Database (`supabase/migrations/`)**: PostgreSQL 16+ / Supabase SQL migrations `001_localloop_schema.sql`, `002_supabase_rls_and_storage.sql`, `003_localloop_v2_features.sql`.

### Verified Scripts (`package.json`)
- Dev (API + Vite): `npm run dev`
- Strict TypeScript Check (Backend + Frontend): `npm run typecheck`
- Backend Unit Tests: `npm test`
- PostgreSQL Supertest E2E Tests: `npm run test:e2e`
- Production Build: `npm run build`
- Production Start: `npm start`

---

## 2. Engineering & Security Guardrails

1. **Strict TypeScript**: Never introduce `any` or unsafe `as` casts. Keep `tsc --noEmit` passing across both workspaces.
2. **DTO Validation & Role Isolation**:
   - NestJS uses `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`. Always define explicit DTOs with `class-validator` decorators.
   - Guard customer and retailer endpoints with `@UseGuards(AuthGuard, RolesGuard)` and `@Roles('customer' | 'retailer')`.
3. **Atomic PostgreSQL Transactions**:
   - Use `this.db.transaction(async (tx) => ...)` with row-level locks (`FOR UPDATE`) for stock reservations/deductions, split-store checkout, Loyalty Coin deductions/refunds, and reward redemptions.
   - Maintain `CHECK (reserved >= 0 AND reserved <= stock)` integrity.
4. **Supabase RLS & Schema Hygiene**:
   - Every table under `public` must have Row Level Security enabled with `(select auth.uid())` policies and proper foreign-key indexes.
5. **Loyalty & Region Domain Rules**:
   - Regions are strictly `'Bangalore City' | 'Bengaluru Rural'`.
   - Payment methods are strictly `'Credit Card' | 'Debit Card' | 'COD' | 'UPI'`.
   - Loyalty Coins: `0` coins under `₹50`, `Math.floor(total / 50)` for `>= ₹50` (`₹50 = 1 Coin`), `+100` bonus coins on single orders `>= ₹15,000`, `1 Loyalty Coin = ₹1`.
6. **Secret Safety**:
   - Never read into commits or expose `backend/.env`, database passwords, JWT secrets, Supabase `service_role` keys, or GitHub PAT tokens in tracked files or git remotes.

---

## 3. 4-Plugin Autonomous Workflow Stack

### A. Get Shit Done (GSD) — Phase Planning & Context Control
- Upstream tools: `npx get-shit-done-cc@latest` (`gsd-build/get-shit-done` / active successor `open-gsd/gsd-core`) + installed native Antigravity plugin `gsd`.
- Persistent workspace state lives in `.planning/`:
  - `.planning/PROJECT.md` — architecture, invariants, constraints
  - `.planning/REQUIREMENTS.md` — tracked `REQ-xx` acceptance items
  - `.planning/ROADMAP.md` — ordered phases & completion status
  - `.planning/STATE.md` — current checkpoint and next action
- Follow the GSD loop for non-trivial changes: **Discuss (`gsd-discuss-phase`) → Plan (`gsd-plan-phase`) → Execute (`gsd-execute-phase`) → Verify (`gsd-verify-work`)**. Keep plans atomic (3–6 tasks) and delegate independent multi-file slices to `gsd-executor` subagents with explicit file ownership so main reasoning avoids context rot.

### B. Multi-Model Agent Discipline *(Roo Code Pattern · Archived May 2026)*
- Note: `RooCodeInc/Roo-Code` was archived in May 2026 (community alternatives: **ZooCode**, **Cline**).
- Apply strict role/model separation in Antigravity subagents:
  - Use lightweight read-only subagents (`research`) for broad codebase/doc exploration.
  - Use capable execution/reasoning models (`gsd-executor`, `self`) for schema/transaction/state-machine edits and complex debugging.

### C. Ralph Loop for Antigravity — Persistent Iterative Delivery (`PRD.md`)
- Extension ID: `abhishekbhakat.ralph-loop-for-antigravity` (source: `github.com/abhishekbhakat/ralph-loop-for-antigravity`).
- Work iteratively against `PRD.md` at repository root:
  - Pick the next unchecked `[ ]` requirement in `PRD.md`.
  - Implement minimal, clean code + tests for that slice.
  - Mark `[x]` in `PRD.md` and `.planning/STATE.md` **only after** verifying `npm run typecheck`, `npm test`, `npm run test:e2e`, and `npm run build` pass cleanly after the final edit.

### D. CodeRabbit — Real-Time Bug & Security Review
- Extension ID: `coderabbit.coderabbit-vscode` · Antigravity Marketplace plugin: `CodeRabbit` (`antigravity-plugins-partners/plugin/coderabbit`) · CLI: `coderabbit review --agent`.
- Run a pre-push review checklist on every diff before committing:
  - Auth/RBAC bypasses, missing `@Roles(...)` or missing `storeId` ownership checks.
  - Concurrency/race risks on stock or balance updates without `FOR UPDATE`.
  - Input validation gaps against `ValidationPipe`, XSS/HTML injection in UI components, or leaked `.env`/credentials in `git diff --cached`.
