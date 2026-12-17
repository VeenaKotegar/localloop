# LOCALLOOP Agent Instructions (`AGENTS.md`)

Workspace rule file for **LOCALLOOP** (*NestJS REST API + React Vite Tailwind Frontend + PostgreSQL/Supabase*).

---

## 1. Repository & Commands

- **Backend (`backend/`)**: NestJS 11 (`@nestjs/common`, `pg`, `@electric-sql/pglite`, `class-validator`, `@nestjs/jwt`). Runs on `:3000`.
- **Frontend (`frontend/`)**: React 19, Vite 6, Tailwind CSS 3 (`Eucalyptus & Sand` palette tokens in `frontend/tailwind.config.js`), Lucide Icons. Runs on `:5173` in dev, or served statically from `frontend/dist` by NestJS in `npm start`.
- **Database (`supabase/migrations/`)**: PostgreSQL 16+ / Supabase SQL migrations `001_localloop_schema.sql`, `002_supabase_rls_and_storage.sql`, `003_localloop_v2_features.sql`, `004_localloop_extensions.sql`, `005_localloop_extensions_rls.sql`.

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
   - Loyalty Coins: `0` coins under `₹50`, `Math.floor(total / 50)` for `>= ₹50` (`₹50 = 1 Coin`), `+100` bonus coins on single orders `>= ₹15,000`, `10 Loyalty Coins = ₹1` (redeemed in multiples of `10` Coins).
6. **Secret Safety**:
   - Never read into commits or expose `backend/.env`, database passwords, JWT secrets, Supabase `service_role` keys, or GitHub PAT tokens in tracked files or git remotes.
