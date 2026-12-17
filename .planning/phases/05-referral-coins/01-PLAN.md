# Phase 05 Execution Plan — Invite & Referral Code (`200 Coins on 1st Order`)

Goal: Let existing customers share a personal **Invite / Referral Code** (`/?invite=LOOP-...`) so new shoppers receive **up to 200 Coins on their 1st Completed order** (`>= ₹200` grants full `200 Coins`; `< ₹200` grants `FLOOR(total)` coins) while the inviter earns **`+50 Coins`**.

Target Requirements: `REQ-23`, `REQ-24`, `REQ-25`

---

## Wave 1 — Database Schema, RLS & Domain Contracts

### T1 — Migration `006` & `007` + Shared Types + Schema Loader
- **Requirements**: `REQ-23`, `REQ-24`, `REQ-25`
- **Owned Files**:
  - `supabase/migrations/006_referral_codes.sql`
  - `supabase/migrations/007_referral_rls.sql`
  - `backend/src/database/database.service.ts`
  - `docker-compose.yml`
  - `backend/src/common/types.ts`
  - `frontend/src/types.ts`
- **Specification**:
  1. Add `referral_code text unique` column to `public.profiles` (idempotent `ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referral_code text` + partial unique index `idx_profiles_referral_code`).
  2. Create `public.customer_referrals` table:
     - `id uuid primary key default gen_random_uuid()`
     - `referrer_id uuid not null references public.profiles(id) on delete cascade`
     - `referee_id uuid not null unique references public.profiles(id) on delete cascade`
     - `code_used text not null`
     - `status text not null default 'Registered' check (status in ('Registered', 'PendingOrder', 'Awarded'))`
     - `qualifying_order_id uuid references public.orders(id) on delete set null`
     - `referee_bonus_coins int not null default 0 check (referee_bonus_coins >= 0 and referee_bonus_coins <= 200)`
     - `referrer_bonus_coins int not null default 0 check (referrer_bonus_coins >= 0)`
     - `awarded_at timestamptz`
     - `created_at timestamptz not null default now()`
     - `constraint customer_referrals_no_self check (referrer_id <> referee_id)`
     - Foreign-key indexes on `referrer_id` and `qualifying_order_id`.
  3. Enable RLS on `public.customer_referrals` in `007_referral_rls.sql` with single `SELECT` policy matching `(select auth.uid())` for either `referrer_id` or `referee_id` (zero overlapping permissive policies).
  4. Register `006_referral_codes.sql` in `DatabaseService.resolveSchemaPaths()` and `docker-compose.yml`.
  5. Export shared types: `ReferralStatus = 'Registered' | 'PendingOrder' | 'Awarded'`, `ReferralInviteView`, `ReferralValidationView`, plus `referralCode?: string` on `AuthUser` / registration payloads.
- **Verification**:
  - `npm run typecheck` passes (`0` errors).
  - Apply `006_referral_codes.sql` and `007_referral_rls.sql` to live Supabase (`sxeedtcfgpsrzvtzdowg`) and run `get_advisors` (`security` + `performance`) to confirm zero new warnings.

---

## Wave 2 — Parallel Backend Slices (Non-Overlapping File Ownership)

### T2 — Personal Invite Codes, Validation, Auth Attribution & Seed Data
- **Requirements**: `REQ-23`, `REQ-24`
- **Owned Files**:
  - `backend/src/auth/auth.dto.ts`
  - `backend/src/auth/auth.service.ts`
  - `backend/src/loyalty/loyalty.service.ts`
  - `backend/src/loyalty/loyalty.controller.ts`
  - `backend/src/database/seed.service.ts`
- **Specification**:
  1. Add optional `@IsString() @MinLength(4) @MaxLength(32)` `referralCode?: string` (trimmed & uppercased) to `RegisterCustomerDto`.
  2. In `AuthService.registerCustomer()`: wrap profile insert + unique `referral_code` generation (`LOOP-<PREFIX>-<RAND>`) + optional `referralCode` lookup & `INSERT INTO customer_referrals (referrer_id, referee_id, code_used, status)` inside `this.db.transaction(...)`. Reject unknown/non-customer/inactive codes cleanly (`BadRequestException`), and update `toAuthUser` & queries to return `referralCode`.
  3. Add public validation endpoint `GET /api/loyalty/referral/validate?code=...` (accessible without auth for Sign Up modal AND authenticated for Cart Drawer — keep `LoyaltyController` method `@Get('referral/validate')` public by moving guard from class-level to protected routes `@UseGuards(AuthGuard, RolesGuard) @Roles('customer')` on `GET /api/loyalty`, `POST /api/loyalty/redeem`). Return `{ valid, code, referrerName?, bonusSummary }`.
  4. Extend `LoyaltyService.buildPassport` to return `referralCode`, `invitedReferrals: ReferralInviteView[]`, `receivedReferral: { referrerName: string; codeUsed: string; status: ReferralStatus; refereeBonusCoins: number } | null`, and `hasEligibleFirstOrder: boolean`.
  5. Update `SeedService` to give demo customers deterministic codes (`LOOP-KARTHIK`, `LOOP-MEENA`), assign personal codes to any customer profiles, and seed 1 sample `Registered` referral (or keep Karthik clean / test-ready without blocking first-order demo tests — let's seed Meenakshi as `'LOOP-MEENA'` so new demo registrations or fresh users can invite/apply freely, plus a completed referral example on a secondary record if helpful without blocking Karthik!).
- **Verification**:
  - `npm run typecheck --workspace=backend` passes.

### T3 — 1st-Order Bonus Calculation & Atomic Completion Settlement
- **Requirements**: `REQ-24`, `REQ-25`
- **Owned Files**:
  - `backend/src/orders/orders.dto.ts`
  - `backend/src/orders/orders.service.ts`
  - `backend/src/orders/orders.logic.spec.ts`
- **Specification**:
  1. Export pure function `calculateInviteFirstOrderBonus(orderTotal: number): number`:
     - If `!Number.isFinite(orderTotal) || orderTotal <= 0`, return `0`.
     - If `orderTotal >= 200`, return `200`; else `Math.floor(orderTotal)` (capped at `200`, integer coins).
  2. Add optional `referralCode?: string` (`@IsOptional() @IsString()`) to `CheckoutDto`.
  3. Inside `OrdersService.checkout()` transaction:
     - Lock customer profile (`FOR UPDATE`).
     - Check prior active/completed order count (`WHERE customer_id = $1 AND status IN ('Pending','Accepted','Ready','Completed')`).
     - If `dto.referralCode` is supplied:
       - Reject (`400`/`409`) if customer already has `>= 1` prior non-cancelled/non-rejected order or an `Awarded` / conflicting `PendingOrder` referral row.
       - Look up `profiles` (`role = 'customer'`, `UPPER(referral_code) = UPPER($1)`), block self-referral (`id === customer.sub`), and upsert `customer_referrals` row (`status = 'Registered'`).
     - If customer has a `customer_referrals` row in `'Registered'` status and zero prior active/completed orders, bind `qualifying_order_id = createdOrderIds[0]` (preferring the first order in the 1st checkout with highest total, or `createdOrderIds[0]` sorted by highest `total` so the customer gets the maximum bonus up to `200` on split carts!) and transition row to `'PendingOrder'`.
  4. Inside `OrdersService.transitionOrderStatus()`:
     - When `dto.status === 'Rejected' || dto.status === 'Cancelled'`: if `customer_referrals` has `qualifying_order_id = order.id AND status = 'PendingOrder'`, revert `status = 'Registered', qualifying_order_id = NULL`.
     - When `dto.status === 'Completed'`: lock `customer_referrals` (`WHERE qualifying_order_id = $1 AND status = 'PendingOrder' FOR UPDATE`). If found:
       - `refereeBonus = calculateInviteFirstOrderBonus(Number(order.total))` (`up to 200 Coins`, `200` for `>= ₹200`)
       - `referrerBonus = 50`
       - Insert `'EARNED'` entries into `loyalty_ledger` for both `referee_id` (if `refereeBonus > 0`) and `referrer_id`, and update `customer_referrals` to `status = 'Awarded', referee_bonus_coins = $2, referrer_bonus_coins = $3, awarded_at = now()`.
  5. Add unit tests in `orders.logic.spec.ts` covering `calculateInviteFirstOrderBonus` (`0`, `30`, `199`, `200`, `540`, `5000`).
- **Verification**:
  - `npm test` (`orders.logic.spec.ts` + all existing unit tests) passes cleanly.

---

## Wave 3 — Frontend Invite UI, Integration & Full E2E Verification

### T4 — Frontend Invite Pre-fill, Auth Input, Cart Drawer Apply & Coins Share Panel
- **Requirements**: `REQ-23`, `REQ-24`
- **Owned Files**:
  - `frontend/src/api/client.ts`
  - `frontend/src/App.tsx`
  - `frontend/src/pages/LandingPage.tsx`
  - `frontend/src/components/AuthModal.tsx`
  - `frontend/src/components/CustomerCartDrawer.tsx`
  - `frontend/src/pages/CustomerDashboard.tsx`
- **Specification**:
  1. Add `api.validateReferralCode(code)` and optional `referralCode` on `registerCustomer` & `checkout` in `client.ts`.
  2. Read `?invite=` / `?ref=` URL query param on load (`App.tsx` -> `LandingPage.tsx`) so opening an invite link auto-opens `AuthModal` in Customer Register mode with the invite code pre-filled and validated.
  3. Add optional **Invite / Referral Code** input with live validation feedback inside `AuthModal.tsx` (`Customer` registration tab).
  4. Add compact **1st-Order Invite Code (`Up to 200 Coins`)** input inside `CustomerCartDrawer.tsx` when `loyalty?.hasEligibleFirstOrder` is true (or showing pre-linked banner `"Invite code LOOP-... applied — earn +200 Coins on this 1st order completion!"`).
  5. Add **"Send Invite · Friend Gets 200 Coins"** card inside the Customer **Coins** (`loyalty`) tab (`CustomerDashboard.tsx`): displays user's own `referralCode`, **Copy Code**, **Copy Invite Link & Message**, live invite count, and status list.
- **Verification**:
  - `npm run typecheck --workspace=frontend` and `npm run build` pass with zero TS/Vite errors.

### T5 — PostgreSQL E2E Coverage, Live Supabase Validation & Docs
- **Requirements**: `REQ-23`, `REQ-24`, `REQ-25`
- **Owned Files**:
  - `backend/test/app.e2e-spec.ts`
  - `README.md`
  - `.planning/STATE.md`
  - `.planning/REQUIREMENTS.md`
  - `.planning/ROADMAP.md`
- **Specification**:
  1. Extend `backend/test/app.e2e-spec.ts` with Scenario 20:
     - Register fresh Customer B using Customer A's referral code (verify `GET /api/loyalty/referral/validate`), reject self-referral (`400`), place `₹340` 1st order -> complete as retailer -> verify Customer B earns regular coins + **`200` invite bonus coins** and Customer A earns **`+50` inviter coins**, and verify a 2nd-order checkout rejects reuse of referral codes (`400`/`409`). Also test cancel-before-complete resets eligibility cleanly!
  2. Update `README.md` with invite code feature & API endpoint docs.
  3. Run full check chain (`npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`), apply `006` + `007` on live Supabase, re-verify advisors + `/api/demo/reset` + invite endpoints over HTTP, and update `.planning/STATE.md` / `REQUIREMENTS.md` / `ROADMAP.md` / `PRD.md`.
- **Verification**:
  - `npm run typecheck && npm test && npm run test:e2e && npm run build` all pass cleanly (`exit 0`).
