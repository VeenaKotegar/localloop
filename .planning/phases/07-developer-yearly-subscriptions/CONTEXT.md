# Phase 7 Context: Developer & Multi-Year Shop Owner Subscriptions

**Slug**: `07-developer-yearly-subscriptions`  
**Status**: Discussed — Ready for `/gsd-plan-phase`

---

## Locked Decisions (`D1`–`D6`)

- **D1 — Multi-Year Duration Support (`1 Year`, `2 Years`, `3 Years`)**:
  - Extend `SubscriptionPeriod` and `subscription_plans` / `retailer_subscriptions` CHECK constraints to allow `'Monthly'`, `'Annual'` (1 Year / 12 months), `'2-Year'` (24 months), and `'3-Year'` (36 months) alongside `duration_months IN (1, 12, 24, 36)`.
  - Preserve existing `free-starter`, `standard-monthly`, `standard-annual`, `premium-monthly`, and `premium-annual` codes for 100% backward compatibility.
- **D2 — Multi-Year Pricing & Savings Formula**:
  - Seed 4 new multi-year plans with **15% off on 2-Year** and **25% off on 3-Year** vs. annual equivalent:
    - `standard-2yr`: Standard Growth (`2 Years` / 24 mo) = `₹5,083` (`15% off` `2 × ₹2,990`)
    - `standard-3yr`: Standard Growth (`3 Years` / 36 mo) = `₹6,728` (`25% off` `3 × ₹2,990`)
    - `premium-2yr`: Premium Partner (`2 Years` / 24 mo) = `₹11,883` (`15% off` `2 × ₹6,990`)
    - `premium-3yr`: Premium Partner (`3 Years` / 36 mo) = `₹15,728` (`25% off` `3 × ₹6,990`)
- **D3 — Shop Owner Registration & Self-Serve Plan Picker**:
  - Add an optional Shop Owner Plan Picker (`Free Starter`, `1 Year`, `2 Years (-15%)`, `3 Years (-25%)`) inside `AuthModal` (Retailer Sign Up tab) and `POST /api/auth/register/retailer` (`planCode?`, `paymentMethod?`, `paymentDetails?`), defaulting to `'free-starter'` when omitted so existing API callers and flows remain unbroken.
  - Inside `RetailerExtensionsTabs.tsx` (`Plan & Billing`), display a duration filter (`All` / `Monthly` / `Yearly Plans: 1–3 Yrs`) with clear duration badge (`12 Months`, `24 Months · Save 15%`, `36 Months · Save 25%`) and simulated invoice tracking.
- **D4 — Developer Subscription Console & Dedicated RBAC Role (`'developer'`)**:
  - Add `'developer'` to `UserRole` (`'retailer' | 'customer' | 'developer'`) and `profiles.role` CHECK constraint via new SQL migration `008_multiyear_developer_subscriptions.sql`, plus Supabase RLS update `009_developer_sub_rls.sql`.
  - Provide a seeded demo Developer account (`is_demo = true`, `POST /api/auth/demo/developer`) and a **Developer Subscription Console** accessible from `LandingPage` ("Developer Console") showing all stores' yearly plans, expiry dates, simulated invoices, event audit logs, and lifetime multi-year revenue.
  - Guard all `/api/subscriptions/developer/*` endpoints strictly with `@UseGuards(AuthGuard, RolesGuard)` and `@Roles('developer')` (`403 Forbidden` for `customer` and `retailer`).
- **D5 — Developer Plan Management Actions (Atomic Transactions)**:
  - Developer operators can view every store's license (`GET /api/subscriptions/developer/overview`), switch/assign a store to any `1-Year` / `2-Year` / `3-Year` / `Free` plan or grant a `+1 / +2 / +3 Year` extension (`POST /api/subscriptions/developer/stores/:storeId/assign`), and update status/auto-renew (`PATCH /api/subscriptions/developer/stores/:storeId/status`).
  - All mutations execute inside `this.db.transaction(...)` with `FOR UPDATE` locking on `retailer_subscriptions`, creating `subscription_invoices` (Simulated) and immutable `subscription_events` audit entries.
- **D6 — Indian-Only 11-Language Parity**:
  - Translate all new Yearly plan badges, AuthModal Shop Owner plan picker strings, and Developer Subscription Console labels across all 11 supported Indian languages (`en-IN`, `kn`, `hi`, `ta`, `te`, `ml`, `mr`, `bn`, `gu`, `pa`, `or`).
- **D7 — Chatbot Natural-Language Indian Language Switching & Foreign Guard**:
  - Handle chat requests such as `"change the language to hindi"`, `"change the languageto hindi"` (typo-tolerant on `language`/`lang`/`bhasha`/`switch`/`change`), `"switch to kannada"`, or native script requests (`"हिन्दी"`, `"ಕನ್ನಡ"`, `"தமிழ்"`, etc.) by returning `switchLanguage?: IndianLanguageCode` in `ChatbotResponseView` and immediately calling `setLang(res.switchLanguage)` in `ChatbotWidget.tsx`, while replying in the newly active Indian language.
  - Also provide an inline compact language selector inside the `ChatbotWidget` header, and reject foreign language requests (e.g. French, Spanish, German, Japanese, Chinese, Arabic) with a friendly message clarifying LOCALLOOP supports strictly the 11 Indian languages.
- **D8 — Voice-to-Type (Speech-to-Text) in `Ask LOCALLOOP` Chatbot**:
  - Add a **Mic (`Voice to Type`)** toggle button beside the input field in `ChatbotWidget.tsx` backed by a strict-TypeScript Web Speech API wrapper (`frontend/src/utils/speech.ts` using `SpeechRecognition` / `webkitSpeechRecognition` feature detection via runtime property guards, zero `any` or unsafe `as` casts).
  - Bind recognition locale automatically to `languageMeta.speechLang` (`en-IN`, `kn-IN`, `hi-IN`, `ta-IN`, `te-IN`, `ml-IN`, `mr-IN`, `bn-IN`, `gu-IN`, `pa-IN`, `or-IN`) so users can dictate queries in whichever of the 11 Indian languages is active.
  - Display live listening indicator while capturing speech, populate recognized transcript directly into the chat input box (preserving any existing draft prefix with a clean space), and stop recognition automatically when toggled off, submitted, closed, or unmounted, with non-fatal localized messages for permission denied (`not-allowed`), no speech (`no-speech`), or unsupported browsers.

---

## Excluded Alternatives
- Replacing Monthly plans entirely with Yearly-only (Monthly + Free remain intact per user preference).
- Leaving Developer management without a console UI or exposing admin mutations on public/retailer routes.
- Introducing real payment card charging (remains *Simulated Billing (Demo Mode)*).

---

## Invariants & Constraints
1. Existing stores default cleanly to `Free Starter` (or their current plan) with zero data loss or broken `ENDS_AT` checks.
2. `endDate` math uses exact calendar month increments (`setMonth(end.getMonth() + durationMonths)` for `12`, `24`, or `36` months).
3. All DB schema migrations must apply idempotently to both embedded PGlite (E2E) and live Supabase (`sxeedtcfgpsrzvtzdowg`) with clean RLS advisors (`(select auth.uid())`, proper FK indexes).
4. Strict TypeScript (`no any`, no unsafe `as` casts) across backend and frontend, plus full `PRD.md` DoD verification before completion.

---

## Likely Files & Interfaces Touched
- **Database**: `supabase/migrations/008_multiyear_developer_subscriptions.sql`, `supabase/migrations/009_developer_sub_rls.sql`, `backend/src/database/database.service.ts` (migration file list), `backend/src/database/seed.service.ts`
- **Backend**: `backend/src/common/types.ts`, `backend/src/auth/auth.dto.ts`, `backend/src/auth/auth.service.ts`, `backend/src/subscriptions/subscriptions.dto.ts`, `backend/src/subscriptions/subscriptions.service.ts`, `backend/src/subscriptions/subscriptions.controller.ts`
- **Frontend**: `frontend/src/types.ts`, `frontend/src/api/client.ts`, `frontend/src/components/AuthModal.tsx`, `frontend/src/components/RetailerExtensionsTabs.tsx`, `frontend/src/pages/LandingPage.tsx`, `frontend/src/pages/DeveloperDashboard.tsx`, `frontend/src/App.tsx`, `frontend/src/i18n/locales/*.ts`
- **Tests**: `backend/src/subscriptions/` unit specs & `backend/test/app.e2e-spec.ts`
