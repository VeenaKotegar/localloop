# PRD — LOCALLOOP Neighbourhood Marketplace

Target repository: `localloop-monorepo` (`NestJS + React Vite + PostgreSQL/Supabase`)
Compatible with **Ralph Loop for Antigravity** (`PRD.md` task loop) and **GSD** (`.planning/`).

---

## Completed Foundation (v1 & v2 Verified)

- [x] **Core Marketplace & Atomic Inventory**: Role-isolated JWT auth (`customer` / `retailer`), 10 Bengaluru stores, 21 seeded products, split-store cart checkout (`Pickup` / `Delivery`), row-locked `reserve_product_stock` / `deduct_reserved_stock` / `release_product_stock`, Nearby Stock Radar, Find It For Me requests & replies, pricing margin calculator, and `POST /api/demo/reset`.
- [x] **Eucalyptus & Sand Nature UI**: Google Stitch palette tokens across [tailwind.config.js](frontend/tailwind.config.js), [LandingPage.tsx](frontend/src/pages/LandingPage.tsx), [CustomerDashboard.tsx](frontend/src/pages/CustomerDashboard.tsx), and [RetailerDashboard.tsx](frontend/src/pages/RetailerDashboard.tsx).
- [x] **Assistant Chatbot (`Ask LOCALLOOP`)**: `POST /api/chatbot/message` + floating [ChatbotWidget.tsx](frontend/src/components/ChatbotWidget.tsx) querying live products by region, payment options, Loyalty Coin rules/balances, orders, feedback pulse, and retailer forecasts.
- [x] **Interactive Payment Gateway**: Credit Card, Debit Card, UPI, and COD validation & transaction references (`paymentMethod`, `paymentStatus`, `paymentReference`), COD settlement on completion, and automatic `Refunded` state on cancellation/rejection.
- [x] **Bangalore City & Bengaluru Rural Taxonomy**: `region` column & filter support across registration ([AuthModal.tsx](frontend/src/components/AuthModal.tsx)), `/api/stores`, `/api/products`, and `/api/products/radar` (`6` Bangalore City stores, `4` Bengaluru Rural stores).
- [x] **Progressive Loyalty Coins (`10 Coins = ₹1`)**: `< ₹50` earns `0`, `>= ₹50` earns `FLOOR(total / 50)` coins, single orders `>= ₹15,000` grant `+100` bonus coins, checkout coin slider applies instant `10 Coins = ₹1` discount in multiples of `10` (`100 Coins = ₹10`, `250 Coins = ₹25`, `500 Coins = ₹50` vouchers), and cancellations refund redeemed coins.
- [x] **Retailer Order Prediction for Next Month**: `GET /api/orders/prediction` + Next Month Prediction tab showing projected orders, min/max confidence interval, projected revenue & profit, pickup ratio, top payment method, and SKU restock planner.
- [x] **Feedback Form for Both Ends**: `feedback` table + RLS (`003_localloop_v2_features.sql`), `GET/POST /api/feedback`, and [FeedbackSection.tsx](frontend/src/components/FeedbackSection.tsx) in both Customer and Retailer portals.

---

## Completed Extensions (v3 Verified)

- [x] **Region, Locality & Pincode Discovery**: `GET /api/locations` plus `locality`/`pincode`/`search` filters across `/api/stores`, `/api/products`, and `/api/products/radar` alongside a locality selector in [CustomerDashboard.tsx](frontend/src/pages/CustomerDashboard.tsx).
- [x] **Multi-Shop Product Comparison & Reverse/Photo Search Adapter**: `GET /api/products/compare` + `CompareModal` with explicit `Pack:` / `Variant differs:` differentiation, and `POST /api/products/reverse-search` (`LocalMetadataVisionAdapter` (`providerConfigured: false`) with fallback to search / Find It For Me) in [CustomerDiscoveryPanels.tsx](frontend/src/components/CustomerDiscoveryPanels.tsx).
- [x] **Saved Shortlist & Recent Searches**: `SavedModule` (`customer_saved_products`, `customer_recent_searches`), customer-scoped endpoints (`/api/saved/*`), and bookmarking/re-run UI in [CustomerExtensionsTabs.tsx](frontend/src/components/CustomerExtensionsTabs.tsx).
- [x] **Brand Profiles, Multi-Branch Locations & Promotion Campaigns**: `BrandsModule` & `PromotionsModule` supporting brand logos, branch mapping across regions without pooling inventory, entitlement-checked activation, and customer promo browsing in [RetailerExtensionsTabs.tsx](frontend/src/components/RetailerExtensionsTabs.tsx).
- [x] **Neighbourhood Group Deals**: `GroupDealsModule` using PostgreSQL `FOR UPDATE` locks on join/leave/auto-expiry, transitioning to `Successful` at `min_qty` and unlocking discounted checkout (`order_source = 'GROUP_DEAL'`).
- [x] **Phone-Call Ordering & Callbacks**: `CallStoreModal` (`tel:` + clipboard + `POST /api/orders/callbacks`), retailer callback status workflow (`GET /api/orders/callbacks/mine`, `PATCH /api/orders/callbacks/:id`), and atomic `POST /api/orders/phone-order` (`order_source = 'PHONE'`).
- [x] **Simulated Delivery Billing Ledger & Subscription Plans (Monthly & Annual)**: `BillingModule` (`ORDER_CREDIT`, `COMMISSION_DEBIT` on Delivery orders, `REFUND_REVERSAL`, payout statements) and `SubscriptionsModule` (Free / Standard / Premium × Monthly & 12-Month Annual with server-enforced promotion/deal slot limits), clearly labelled *Simulated Billing (Demo Mode)* / *Simulated Settlement Ledger (Demo Mode)*.
- [x] **Customer Invite & Referral Codes (`200 Coins on 1st Order`)**: Personal uppercase `LOOP-...` codes & `/?invite=` share links, public `GET /api/loyalty/referral/validate`, Sign Up (`AuthModal`) & 1st-Order Checkout (`CustomerCartDrawer`) attribution, atomic `FOR UPDATE` payout (`MIN(200, FLOOR(total))` up to `200` bonus coins for new user + `50` inviter coins on 1st `Completed` order), cancel/reject unlock back to `Registered`, and Coins tab Send Invite sharing card (`customer_referrals` + `006`/`007` RLS).
- [x] **Indian Languages Only Multi-Language UI & Chatbot**: Strict 11-language Indian locale switcher (`en-IN`, `kn`, `hi`, `ta`, `te`, `ml`, `mr`, `bn`, `gu`, `pa`, `or`) across all Landing, Auth, Customer, Cart, Discovery, Extensions, Feedback, Retailer, and Developer views (`frontend/src/i18n/`), plus localized `Ask LOCALLOOP` UI, chat-driven language switching (`"change the language to hindi"` -> live `switchLanguage`), foreign-language guard, and multilingual Voice-to-Type (`Mic`) dictation ([speech.ts](frontend/src/utils/speech.ts)).
- [x] **Developer & Multi-Year Shop Owner Subscriptions (`1 / 2 / 3 Years`)**: Expanded `subscription_plans` (`008`/`009`) with `2-Year` (`15% off`) and `3-Year` (`25% off`) shop owner tiers, Retailer Sign-Up yearly plan selector ([AuthModal.tsx](frontend/src/components/AuthModal.tsx)), duration filter/badges in `Plan & Billing`, and role-guarded `@Roles('developer')` Console ([DeveloperDashboard.tsx](frontend/src/pages/DeveloperDashboard.tsx)) to assign/extend multi-year licenses and audit invoices.

---

## Upcoming Verification & Release Tasks (Ralph Loop Backlog)

- [ ] **Desktop Browser Interactive Walkthrough (Chrome DevTools)**: With Chrome remote debugging active (`DevToolsActivePort` present), run end-to-end UI click verification across Landing, Chatbot, Retailer Next Month Prediction, Feedback, Payment Gateway, Region filters, and Loyalty Coins flows.
- [ ] **Production Deployment Smoke Verification (Render + Vercel)**: Confirm deployed Vercel frontend (`VITE_API_URL`) connects cleanly to Render backend (`CORS_ORIGIN` pinned to production frontend origin) against live Supabase Postgres.
- [ ] **Security & Code Review Pass (CodeRabbit)**: Run `coderabbit review --agent` (or CodeRabbit IDE/Marketplace review) across any upcoming feature branch before merging to `main`.

---

## Definition of Done (Every PRD Task)
1. `npm run typecheck` exits `0`
2. `npm test` passes all unit suites
3. `npm run test:e2e` passes all PostgreSQL E2E scenarios
4. `npm run build` succeeds for both `backend/` and `frontend/`
5. Never stage or commit `backend/.env` or API tokens
