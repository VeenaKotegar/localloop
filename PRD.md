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
- [x] **Progressive Loyalty Coins (`1 Coin = ₹1`)**: `< ₹50` earns `0`, `>= ₹50` earns `FLOOR(total / 50)` coins, single orders `>= ₹15,000` grant `+100` bonus coins, checkout coin slider applies instant `₹1/coin` discount, and cancellations refund redeemed coins.
- [x] **Retailer Order Prediction for Next Month**: `GET /api/orders/prediction` + Next Month Prediction tab showing projected orders, min/max confidence interval, projected revenue & profit, pickup ratio, top payment method, and SKU restock planner.
- [x] **Feedback Form for Both Ends**: `feedback` table + RLS (`003_localloop_v2_features.sql`), `GET/POST /api/feedback`, and [FeedbackSection.tsx](frontend/src/components/FeedbackSection.tsx) in both Customer and Retailer portals.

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
