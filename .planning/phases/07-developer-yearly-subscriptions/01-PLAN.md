# Phase 7 Execution Plan: Developer & Multi-Year Shop Owner Subscriptions (`01-PLAN.md`)

**Goal**: Add multi-year (`1-Year`, `2-Year · 15% off`, `3-Year · 25% off`) shop owner developer subscription tiers, optional yearly plan checkout during Retailer Sign Up, enhanced duration filtering in `Plan & Billing`, a role-guarded `@Roles('developer')` **Developer Subscription Console**, 11-language Indian localization across every view, natural-language Indian language switching, and **Voice-to-Type (Mic)** speech-to-text inside **Ask LOCALLOOP**.

**Linked Requirements**: `REQ-28`, `REQ-29`, `REQ-30`, `REQ-31`  
**Context**: `.planning/phases/07-developer-yearly-subscriptions/CONTEXT.md`

---

## Wave 1: Schema, Migrations, Seed & Shared Contracts

### T1 — Multi-Year SQL Migrations, RLS, Seed Plans & Type Contracts
- **Requirements**: `REQ-28`, `REQ-29`
- **Files Owned**:
  - `supabase/migrations/008_multiyear_developer_subscriptions.sql` *(new)*
  - `supabase/migrations/009_developer_sub_rls.sql` *(new)*
  - `backend/src/database/database.service.ts`
  - `backend/src/database/seed.service.ts`
  - `backend/src/common/types.ts`
  - `frontend/src/types.ts`
- **Specification**:
  1. Create `008_multiyear_developer_subscriptions.sql` (Postgres 16+/Supabase + PGlite compatible):
     - Idempotently drop inline check constraints via `pg_constraint` on `profiles.role`, `subscription_plans.billing_period`, `subscription_plans.duration_months`, and `retailer_subscriptions.billing_period`, then add explicit named checks:
       - `profiles_role_check`: `role IN ('retailer', 'customer', 'developer')`
       - `subscription_plans_billing_period_check`: `billing_period IN ('Monthly', 'Annual', '2-Year', '3-Year')`
       - `subscription_plans_duration_months_check`: `duration_months IN (1, 12, 24, 36)`
       - `retailer_subscriptions_billing_period_check`: `billing_period IN ('Monthly', 'Annual', '2-Year', '3-Year')`
     - Add `discount_percent int NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 90)` and `duration_years int GENERATED ALWAYS AS (CASE WHEN duration_months >= 12 THEN duration_months / 12 ELSE 0 END) STORED` (or plain column `duration_years int NOT NULL DEFAULT 0 CHECK (duration_years >= 0)` for widest PGlite/Postgres compatibility — use explicit `duration_years int NOT NULL DEFAULT 0` updated cleanly in seed).
     - Add `assigned_by_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL` + FK index on `retailer_subscriptions(assigned_by_profile_id)` where not null.
     - Insert/upsert the 4 multi-year plans (`standard-2yr` `₹5,083` / `24 mo` / `15% off`, `standard-3yr` `₹6,728` / `36 mo` / `25% off`, `premium-2yr` `₹11,883` / `24 mo` / `15% off`, `premium-3yr` `₹15,728` / `36 mo` / `25% off`).
  2. Create `009_developer_sub_rls.sql`:
     - Add clean `(select auth.uid())`-wrapped SELECT/INSERT/UPDATE RLS policies on `retailer_subscriptions`, `subscription_invoices`, `subscription_events`, `stores`, and `profiles` (for developer inspection/management when signed in via Supabase Auth) avoiding overlapping permissive policy warnings.
  3. Update `database.service.ts` `resolveSchemaPaths()` to include `008_multiyear_developer_subscriptions.sql`!
  4. Update `seed.service.ts`:
     - Seed all `9` plans (`free-starter`, `standard-monthly`, `standard-annual`, `standard-2yr`, `standard-3yr`, `premium-monthly`, `premium-annual`, `premium-2yr`, `premium-3yr`).
     - Seed demo developer profile (`Veena Platform Developer`, role `'developer'`, phone `'9876500000'`, PIN `'1234'`, `is_demo = true`) in `resetDemoData()` without changing seeded store (`10`) or product (`21`) counts.
     - Seed a second sample 2-Year subscription for one store (or keep Nandi Provisions on `1-Year` + add a 2-Year sample on an additional rural store like `Devanahalli Fresh Mart` so the Developer Console starts with multi-year diversity immediately).
  5. Update `UserRole`, `SubscriptionPeriod`, `SubscriptionPlan`, `ChatbotResponse.switchLanguage?: IndianLanguageCode`, `DeveloperStoreLicenseView`, `DeveloperSubscriptionOverview` in `backend/src/common/types.ts` and `frontend/src/types.ts`.
- **Verification**: `npm --workspace=backend run typecheck` passes after Wave 1 migrations/types land.

---

## Wave 2: Parallel Backend & Frontend Implementation Slices

*(Zero overlapping file edits across `T2`, `T3`, `T4` — safe for parallel `gsd-executor` subagents.)*

### T2 — Backend Auth Role Expansion & Retailer Sign-Up Plan Activation
- **Requirements**: `REQ-28`, `REQ-29`
- **Files Owned**:
  - `backend/src/auth/auth.dto.ts`
  - `backend/src/auth/auth.decorators.ts`
  - `backend/src/auth/auth.controller.ts`
  - `backend/src/auth/auth.service.ts`
- **Specification**:
  1. Update `isAuthUser` in `auth.decorators.ts` to recognize `'retailer' | 'customer' | 'developer'`.
  2. Allow `'developer'` in `LoginDto.role` (`auth.dto.ts`) and `POST /api/auth/demo/:role` (`auth.controller.ts`).
  3. Extend `RegisterRetailerDto` with optional `@IsString() planCode?: string`, `@IsIn(['Credit Card', 'Debit Card', 'UPI']) paymentMethod?: ...`, and `@ValidateNested() paymentDetails?: PaymentDetailsDto`.
  4. In `AuthService.registerRetailer`:
     - Resolve selected `planCode` (`dto.planCode?.trim() || 'free-starter'`) inside `this.db.transaction(...)`; throw `NotFoundException` if active plan does not exist.
     - If `Number(plan.price) > 0`, validate payment via `validateAndAuthorizePayment(method, dto.paymentDetails)` and compute `ends_at = now + duration_months` using exact calendar months.
     - Insert `retailer_subscriptions`, `subscription_invoices` (`SimulatedPaid`), and `subscription_events` (`ACTIVATED` at registration) atomically inside the registration transaction so a new shop owner immediately starts with their chosen Free / 1-Year / 2-Year / 3-Year license.
- **Verification**: `tsc --noEmit` inside `backend/`.

### T3 — Backend Developer Subscription Console Endpoints & Multi-Year Checkout
- **Requirements**: `REQ-28`, `REQ-29`
- **Files Owned**:
  - `backend/src/subscriptions/subscriptions.dto.ts`
  - `backend/src/subscriptions/subscriptions.service.ts`
  - `backend/src/subscriptions/subscriptions.controller.ts`
- **Specification**:
  1. Extend `SubscriptionPlanView` with `durationYears: number` and `discountPercent: number`.
  2. Add DTOs in `subscriptions.dto.ts`:
     - `DeveloperAssignPlanDto`: `@IsString() @IsNotEmpty() planCode!: string`, `@IsOptional() @IsInt() @Min(1) @Max(5) extendYears?: number`, `@IsOptional() @IsBoolean() autoRenew?: boolean`, `@IsOptional() @IsString() @MaxLength(240) notes?: string`.
     - `DeveloperUpdateStatusDto`: `@IsIn(['Trial', 'Active', 'PastDue', 'Expired', 'Cancelled']) status!: SubscriptionStatus`, `@IsOptional() @IsBoolean() autoRenew?: boolean`, `@IsOptional() @IsString() @MaxLength(240) notes?: string`.
  3. Add strict `@UseGuards(AuthGuard, RolesGuard)` + `@Roles('developer')` controller routes:
     - `GET /api/subscriptions/developer/overview`: runs expiry pass on stale active paid rows, lists every store paired with owner details, active plan, `durationYears`, `endsAt`, latest invoice, KPI totals (total stores, active paid licenses, yearly breakdown `1yr`/`2yr`/`3yr`, total subscription revenue `₹`), recent events, and plan catalog.
     - `POST /api/subscriptions/developer/stores/:storeId/assign`: executes inside `this.db.transaction(...)` with `FOR UPDATE` on store/subscription, supports setting any active plan OR stacking `+extendYears * 12` months from `MAX(now(), current_ends_at)` when extending an active paid term, logs simulated invoice + `DEVELOPER_ASSIGNED` event.
     - `PATCH /api/subscriptions/developer/stores/:storeId/status`: locks subscription row (`FOR UPDATE`), updates status/autoRenew, logs `DEVELOPER_STATUS_UPDATE` event.
- **Verification**: `tsc --noEmit` inside `backend/`.

### T4 — Frontend API Client, 11-Language Dictionaries, AuthModal Picker & Plan/Billing UI
- **Requirements**: `REQ-28`, `REQ-29`, `REQ-30`, `REQ-31`
- **Files Owned**:
  - `frontend/src/api/client.ts`
  - `frontend/src/i18n/languages.ts`
  - `frontend/src/i18n/locales/*.ts` (all 11 files)
  - `frontend/src/components/AuthModal.tsx`
  - `frontend/src/components/RetailerExtensionsTabs.tsx`
- **Specification**:
  1. Add typed `developerLogin` support (`demoLogin('developer')`), `getDeveloperSubscriptionsOverview()`, `developerAssignStorePlan(storeId, payload)`, `developerUpdateStoreSubStatus(storeId, payload)`, and extend `registerRetailer` payload with `planCode`, `paymentMethod`, `paymentDetails` in `frontend/src/api/client.ts`.
  2. Add `speechLang` (`'en-IN'`, `'kn-IN'`, `'hi-IN'`, `'ta-IN'`, `'te-IN'`, `'ml-IN'`, `'mr-IN'`, `'bn-IN'`, `'gu-IN'`, `'pa-IN'`, `'or-IN'`) to `IndianLanguageOption` in `frontend/src/i18n/languages.ts`.
  3. Add localized `developerSub`, yearly plan labels, and chatbot voice UI keys (`voiceStart`, `voiceStop`, `voiceListening`, `voiceDenied`, `voiceNoSpeech`, `voiceUnsupported`) across all 11 Indian-only locale files (`enIn`, `kn`, `hi`, `ta`, `te`, `ml`, `mr`, `bn`, `gu`, `pa`, `or`).
  4. Enhance `AuthModal.tsx` Retailer Sign Up tab: load `api.listSubscriptionPlans()`, display a compact **Shop Owner Developer License Plan** selector highlighting `Free Starter (₹0)`, `Standard Growth 1-Yr / 2-Yr (-15%) / 3-Yr (-25%)`, and `Premium Partner 1-Yr / 2-Yr (-15%) / 3-Yr (-25%)`, and show quick simulated UPI/Card payment fields only when a paid plan is selected (`default: 'free-starter'`).
  5. Enhance `RetailerSubscriptionsAndBillingTab` in `RetailerExtensionsTabs.tsx`: add period filter buttons (`All Plans`, `Yearly Plans (1–3 Yrs)`, `Monthly & Free`), display `durationYears` / savings badges (`Save 15%` / `Save 25%`), and show current license expiry + duration clearly.
- **Verification**: `tsc --noEmit` inside `frontend/`.

---

## Wave 3: Developer Console UI, Routing & Full Verification

### T5 — Developer Console Page, Landing Entry, Chat Language Switch & Voice-to-Type
- **Requirements**: `REQ-28`, `REQ-29`, `REQ-30`, `REQ-31`
- **Files Owned**:
  - `frontend/src/utils/speech.ts` *(new)*
  - `frontend/src/pages/DeveloperDashboard.tsx` *(new)*
  - `frontend/src/pages/LandingPage.tsx`
  - `frontend/src/App.tsx`
  - `frontend/src/components/ChatbotWidget.tsx`
  - `backend/src/chatbot/chatbot-i18n.util.ts`
  - `backend/src/chatbot/chatbot.service.ts`
- **Specification**:
  1. Create `frontend/src/utils/speech.ts`: safe runtime Web Speech (`SpeechRecognition` / `webkitSpeechRecognition`) detector and strictly typed wrapper (`SpeechRecognitionController`) with zero `any` or unsafe `as` casts, plus clean transcript merging helper.
  2. Create `DeveloperDashboard.tsx` using Eucalyptus & Sand tokens + `useI18n()`:
     - Header (`BrandHeader` + `Developer Mode` badge + Logout button) and simulated billing notice.
     - KPI Summary Cards (`Total Shops`, `Active Yearly Licenses`, `2-Yr & 3-Yr Multi-Year`, `Subscription Revenue (₹)`).
     - Filters (`Search shop/owner`, `Region`, `Period / Status`) + Store License Management Table showing store, region/locality, owner phone, current plan, `durationYears` badge, expiry date, auto-renew, and inline actions (`Assign 1-Yr / 2-Yr / 3-Yr / Free`, `+1 Yr Extend`, `Toggle Status / Pause Renewal`).
     - Simulated Invoice & Audit Event Feed showing recent activations/extensions/status updates across stores.
  3. Update `LandingPage.tsx` with a compact **Developer & Platform Subscriptions** bar/card offering `Demo Developer Login` and `Developer Sign In` alongside existing Customer & Shop Owner cards.
  4. Route `user.role === 'developer'` in `App.tsx` to `<DeveloperDashboard />`.
  5. **In-Chat Indian Language Switching & Voice-to-Type (`ChatbotService` + `ChatbotWidget`)**:
     - Detect language-change queries in `ChatbotService.respond(...)` *before* stock fallback (e.g. `"change the language to hindi"`, typoed `"change the languageto hindi"`, `"switch to kannada"`, `"hindi"`, `"ಕನ್ನಡ"`, etc., using stem/keyword rules across all 11 Indian languages + native names) and return `switchLanguage: targetCode` alongside a localized confirmation reply and localized suggestion pills in that target Indian language.
     - If a user requests a non-Indian foreign language (e.g. French, Spanish, German, Japanese, Chinese, Arabic), reply cleanly stating LOCALLOOP supports strictly the 11 Indian languages (no `switchLanguage`, no false stock search).
     - In `ChatbotWidget.tsx`, add:
       - Inline `<select>` Indian language switcher in the header, plus auto-calling `setLang(res.switchLanguage)` whenever `res.switchLanguage` is returned.
       - **Voice-to-Type (`Mic` / `MicOff`) button** next to the chat text input using `speech.ts` and `languageMeta.speechLang`, showing a live listening banner (`voiceListening`), streaming recognized text cleanly into `input`, stopping automatically on submit/close/unmount/language switch, and showing clear localized messages when mic access is denied or unsupported by the browser.
- **Verification**: `npm run typecheck` exits `0`.

### T6 — Unit & E2E Tests, Live Supabase Migration Apply & Full Release Gate
- **Requirements**: `REQ-28`, `REQ-29`, `REQ-30`, `REQ-31`
- **Files Owned**:
  - `backend/src/subscriptions/subscriptions-multiyear.spec.ts` *(new)*
  - `backend/src/chatbot/chatbot-i18n.spec.ts`
  - `backend/test/app.e2e-spec.ts`
  - `PRD.md`, `README.md`, `.planning/ROADMAP.md`, `.planning/REQUIREMENTS.md`, `.planning/STATE.md`, `.planning/phases/07-developer-yearly-subscriptions/SUMMARY.md` *(new)*
- **Specification**:
  1. Write unit tests in `subscriptions-multiyear.spec.ts` verifying 1/2/3-year plan duration month math, 15%/25% multi-year pricing calculation, and non-developer authorization rejection; add unit tests in `chatbot-i18n.spec.ts` verifying `"change the languageto hindi"` -> `'hi'`, `"switch to kannada"` -> `'kn'`, and foreign language guard (`'french'` -> non-Indian notice, `switchLanguage: undefined`).
  2. Add E2E Scenarios 21–22 in `backend/test/app.e2e-spec.ts`:
     - Verify `GET /api/subscriptions/plans` returns all `9` plans including `2-Year` (24 mo) and `3-Year` (36 mo).
     - Register a new Retailer selecting `'standard-2yr'` via `POST /api/auth/register/retailer`, confirming `billingPeriod: '2-Year'`, `endsAt` ~24 months ahead, and generated `SimulatedPaid` invoice.
     - Verify `@Roles('developer')` isolation (`customer` and `retailer` get `403` on `/api/subscriptions/developer/overview`), login as demo developer (`POST /api/auth/demo/developer`), load all stores overview, assign/extend a store to `'premium-3yr'` (`36` months), and update subscription status (`Active`/`Cancelled`), asserting DB state & invoice/event creation.
     - Verify `POST /api/chatbot/message` with `{ message: 'change the languageto hindi' }` returns `switchLanguage: 'hi'` + Hindi reply (and `{ message: 'switch to french' }` returns Indian-only notice without switching).
  3. Apply `008_multiyear_developer_subscriptions.sql` & `009_developer_sub_rls.sql` cleanly to live Supabase (`sxeedtcfgpsrzvtzdowg`), trigger reset/seed or idempotent seed on live DB, check Supabase security/performance advisors, and run `PRD.md` Definition of Done (`npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`, live HTTP smoke checks) after final edits.

