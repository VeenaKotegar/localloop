# Delivery Roadmap

## [x] Phase 1 — Core Marketplace & Nature UI
- **Scope**: NestJS modules (`auth`, `stores`, `products`, `cart`, `orders`, `requests`, `loyalty`, `demo`), PostgreSQL migrations `001`–`002`, React + Tailwind Eucalyptus & Sand UI.
- **Verification**: `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build` all pass.

## [x] Phase 2 — v2 Feature Pack
- **Scope**: Chatbot (`ChatbotModule`, `ChatbotWidget`), Payment Gateway (`Credit Card`, `Debit Card`, `UPI`, `COD` + auto-refund), Bangalore City & Bengaluru Rural coverage (`10` stores / `21` products), progressive Loyalty Coins (`₹50 = 1 Coin`, `10 Coins = ₹1`, `₹15,000+ = +100` bonus), Retailer Next-Month Order Prediction, Bilateral Feedback (`feedback` table + UI), migration `003_localloop_v2_features.sql`.
- **Verification**: `tsc --noEmit` (0 errors), `jest` (3 suites, 5 tests passed), `app.e2e-spec.ts` (15 scenarios passed), live Supabase reset & HTTP checks passed (`d21a736` pushed to `VeenaKotegar/localloop`).

## [x] Phase 4 — v3 Marketplace Extensions Pack
- **Scope**: Locality & Pincode discovery (`GET /api/locations`), Compare Shops (`GET /api/products/compare`), Reverse/Photo Search Adapter (`POST /api/products/reverse-search`), Saved Products & Recent Searches (`SavedModule`), Brand Profiles & Multi-Branch Locations (`BrandsModule`), Targeted Promotions (`PromotionsModule`), Concurrency-Locked Neighbourhood Group Deals (`GroupDealsModule`), Phone Callbacks & Manual Phone Ordering, Simulated Settlement/Commission Ledger (`BillingModule`), and Monthly/12-Month Annual Simulated Subscriptions (`SubscriptionsModule`), migrations `004_localloop_extensions.sql` & `005_localloop_extensions_rls.sql`.
- **Verification**: Migrations `004` + `005` (with split RLS policies) applied to live Supabase (`sxeedtcfgpsrzvtzdowg`), Supabase advisors clear of policy-overlap warnings, `npm run typecheck`, `npm test` (3 suites, 5 tests), `npm run test:e2e`, `npm run build`, and live production server HTTP checks pass.

## [x] Phase 5 — Customer Referral & Invite Code (Up to 200 Coins on 1st Order)
- **Scope**: Send personal Invite Code (`LOOP-...` & `/?invite=...` link) for new shoppers to earn up to `200 Coins` (`200` for `>= ₹200`, `FLOOR(total)` below `₹200`) on their 1st Completed order (+ `50 Coins` for the inviter), with application in both Sign Up (`AuthModal`) & 1st-Order Cart Drawer (`CustomerCartDrawer`), atomic `FOR UPDATE` settlement, cancel/reject unlock (`PendingOrder -> Registered`), and sharing card in the Coins tab.
- **Verification**: Migrations `006_referral_codes.sql` + `007_referral_rls.sql` applied to live Supabase (`sxeedtcfgpsrzvtzdowg`), Supabase advisors clear of policy regressions on `customer_referrals`, `npm run typecheck`, `npm test` (`3` suites, `6` tests), `npm run test:e2e` (Scenarios 1–20), `npm run build`, and live Supabase production HTTP smoke checks pass.

## [x] Phase 6 — Indian Languages Only Multi-Language UI & Chatbot (`10 Coins = ₹1`)
- **Scope**: Updated loyalty valuation to `10 Loyalty Coins = ₹1` (`loyalty.util.ts` + starter vouchers `100=₹10`, `250=₹25`, `500=₹50`), added strict Indian-only 11-language frontend i18n (`en-IN`, `kn`, `hi`, `ta`, `te`, `ml`, `mr`, `bn`, `gu`, `pa`, `or`) across every portal/modal/drawer + `Ask LOCALLOOP` chatbot, and added backend `ChatbotModule` localization + native-script intent/product matching with strict `INDIAN_LANGUAGE_CODES` DTO validation.
- **Verification**: `npm run typecheck`, `npm test` (`4` suites, `11` tests), `npm run test:e2e` (Scenarios 1–20 including `kn`, `hi`, and `400` rejection on `fr`), `npm run build`, and live PostgreSQL HTTP smoke checks pass.

## [x] Phase 7 — Developer & Multi-Year Shop Owner Subscriptions (`1 / 2 / 3 Years`), Chat Language Switch & Voice-to-Type
- **Scope**: Multi-year (`1-Year`, `2-Year` @ `15% off`, `3-Year` @ `25% off`) shop owner plans in `subscription_plans`, optional yearly plan picker in Retailer Sign Up (`AuthModal`), enhanced yearly cards in `Plan & Billing`, a role-guarded (`@Roles('developer')`) **Developer Subscription Console** (`DeveloperDashboard.tsx`) across all 11 Indian languages, chat-driven Indian language switching (`"change the language to hindi"`, etc.) & foreign-language guard in `ChatbotService` / `ChatbotWidget`, plus Web Speech **Voice-to-Type (`Mic`)** across all 11 Indian speech locales.
- **Verification**: Migrations `008`/`009` applied to live Supabase (`sxeedtcfgpsrzvtzdowg`), `npm run typecheck`, `npm test` (`5` suites, `15` tests), `npm run test:e2e` (Scenarios `1–22`), `npm run build`, and live Supabase HTTP smoke checks pass.

## [ ] Phase 3 — Live Desktop Chrome Walkthrough & Deployment Sign-Off
- **Scope**: Enable Chrome remote debugging (`DevToolsActivePort`) to run full interactive click walkthrough, verify deployed Render/Vercel stack, and run CodeRabbit review on any new PR.
- **Exit Criterion**: Chrome DevTools walkthrough passes with zero console/network errors and `PRD.md` backlog items verified.
