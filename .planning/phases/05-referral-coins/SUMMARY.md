# Phase 5 Summary — Customer Invite & Referral Code (`200 Coins on 1st Order`)

**Status:** Verified Complete  
**Requirements:** `REQ-23`, `REQ-24`, `REQ-25`

---

## Implemented Architecture & Files

### Wave 1 — Schema, RLS & Shared Types (`T1`)
- [supabase/migrations/006_referral_codes.sql](../../../supabase/migrations/006_referral_codes.sql): Added `profiles.referral_code` (`UNIQUE`), `customer_referrals` table (`Registered` | `PendingOrder` | `Awarded`, `UNIQUE (referee_id)`), and FK indexes (`idx_customer_referrals_referrer`, `idx_customer_referrals_order`). Applied to live Supabase `sxeedtcfgpsrzvtzdowg`.
- [supabase/migrations/007_referral_rls.sql](../../../supabase/migrations/007_referral_rls.sql): Enabled RLS on `customer_referrals` with `customer_referrals_select_participant` policy (`(select auth.uid())`). Applied to live Supabase `sxeedtcfgpsrzvtzdowg`.
- [backend/src/database/database.service.ts](../../../backend/src/database/database.service.ts) & [docker-compose.yml](../../../docker-compose.yml): Added `006_referral_codes.sql` to embedded PGlite initialization and Docker initdb mount.
- [backend/src/common/types.ts](../../../backend/src/common/types.ts) & [frontend/src/types.ts](../../../frontend/src/types.ts): Added `ReferralStatus`, `ReferralInviteView`, `ReceivedReferralView`, `ReferralValidationView`, `AuthUser.referralCode`, and extended `LoyaltyPassport`.

### Wave 2 — Backend Auth, Loyalty, Seed & Atomic Checkout Settlement (`T2`, `T3`)
- [backend/src/auth/auth.dto.ts](../../../backend/src/auth/auth.dto.ts) & [backend/src/auth/auth.service.ts](../../../backend/src/auth/auth.service.ts): Added optional `referralCode` to `RegisterCustomerDto`, transactional `LOOP-<PREFIX>-<HEX>` generation for customers, self-referral/invalid code validation, and `Registered` attribution creation.
- [backend/src/loyalty/loyalty.controller.ts](../../../backend/src/loyalty/loyalty.controller.ts) & [backend/src/loyalty/loyalty.service.ts](../../../backend/src/loyalty/loyalty.service.ts): Added public `GET /api/loyalty/referral/validate?code=...`, scoped `@Roles('customer')` to `getPassport`/`redeem`, and exposed `referralCode`, `hasEligibleFirstOrder`, `receivedReferral`, and `invitedReferrals`.
- [backend/src/database/seed.service.ts](../../../backend/src/database/seed.service.ts): Cleared `customer_referrals` before `profiles` on demo reset and seeded deterministic codes `LOOP-KARTHIK` and `LOOP-MEENA`.
- [backend/src/orders/orders.dto.ts](../../../backend/src/orders/orders.dto.ts), [backend/src/orders/orders.service.ts](../../../backend/src/orders/orders.service.ts), and [backend/src/orders/orders.logic.spec.ts](../../../backend/src/orders/orders.logic.spec.ts): Exported `calculateInviteFirstOrderBonus`, bound optional 1st-order checkout `referralCode` with `FOR UPDATE` locks (`PendingOrder` on highest net order), released `PendingOrder -> Registered` on `Cancelled`/`Rejected`, and atomically awarded up to `200` referee coins + `50` inviter coins in `loyalty_ledger` upon 1st `Completed` order.

### Wave 3 — Frontend Referral UX, E2E Coverage & Docs (`T4`, `T5`)
- [frontend/src/api/client.ts](../../../frontend/src/api/client.ts), [frontend/src/App.tsx](../../../frontend/src/App.tsx), [frontend/src/pages/LandingPage.tsx](../../../frontend/src/pages/LandingPage.tsx), [frontend/src/components/AuthModal.tsx](../../../frontend/src/components/AuthModal.tsx), [frontend/src/components/CustomerCartDrawer.tsx](../../../frontend/src/components/CustomerCartDrawer.tsx), and [frontend/src/pages/CustomerDashboard.tsx](../../../frontend/src/pages/CustomerDashboard.tsx): Added `?invite=`/`?ref=` auto-open Customer Sign Up pre-fill, debounced invite code validation, 1st-order checkout code panel, and Coins tab **Send Your Invite Code** card (`Copy Code`, `Send Invite Link`, received banner, and invited friends status list).
- [backend/test/app.e2e-spec.ts](../../../backend/test/app.e2e-spec.ts): Added Scenario 20 covering validation, Sign Up attribution, `>= ₹200` completion payout (`205` referee total = `200` bonus + `5` base, `+50` referrer), 2nd-order rejection (`409`), self-referral guard (`400`/`409`), and cancel-before-completion release (`PendingOrder -> Registered -> retry -> Awarded`).

---

## Verification Evidence

- `npm run typecheck` (`backend` + `frontend` `tsc --noEmit`): exited `0`.
- `npm test` (Jest unit suites): `3` suites passed, `6` tests passed (`pricing.util.spec.ts`, `password.util.spec.ts`, `orders.logic.spec.ts`).
- `npm run test:e2e` (PostgreSQL/PGlite Supertest): `PASS test/app.e2e-spec.ts` (all 20 scenarios passed).
- `npm run build` (`nest build` + `tsc -b && vite build`): exited `0`.
- Live Supabase (`sxeedtcfgpsrzvtzdowg`): `get_advisors` (`security` + `performance`) showed zero RLS/policy regressions on `customer_referrals`; temporary production server smoke check (`POST /api/demo/reset`, `GET /api/loyalty/referral/validate?code=LOOP-KARTHIK`, `POST /api/auth/demo/customer`, `GET /api/loyalty`, `GET /`) returned `resetStores: 10`, `resetProducts: 21`, `validateValid: true`, `passportReferralCode: "LOOP-KARTHIK"`, `passportPointsBalance: 42`, and `spaStatus: 200`.
