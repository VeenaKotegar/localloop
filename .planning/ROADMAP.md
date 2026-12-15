# Delivery Roadmap

## [x] Phase 1 — Core Marketplace & Nature UI
- **Scope**: NestJS modules (`auth`, `stores`, `products`, `cart`, `orders`, `requests`, `loyalty`, `demo`), PostgreSQL migrations `001`–`002`, React + Tailwind Eucalyptus & Sand UI.
- **Verification**: `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build` all pass.

## [x] Phase 2 — v2 Feature Pack
- **Scope**: Chatbot (`ChatbotModule`, `ChatbotWidget`), Payment Gateway (`Credit Card`, `Debit Card`, `UPI`, `COD` + auto-refund), Bangalore City & Bengaluru Rural coverage (`10` stores / `21` products), progressive Loyalty Coins (`₹50 = 1 Coin = ₹1`, `₹15,000+ = +100` bonus), Retailer Next-Month Order Prediction, Bilateral Feedback (`feedback` table + UI), migration `003_localloop_v2_features.sql`.
- **Verification**: `tsc --noEmit` (0 errors), `jest` (3 suites, 5 tests passed), `app.e2e-spec.ts` (15 scenarios passed), live Supabase reset & HTTP checks passed (`d21a736` pushed to `VeenaKotegar/localloop`).

## [ ] Phase 3 — Live Desktop Chrome Walkthrough & Deployment Sign-Off
- **Scope**: Enable Chrome remote debugging (`DevToolsActivePort`) to run full interactive click walkthrough, verify deployed Render/Vercel stack, and run CodeRabbit review on any new PR.
- **Exit Criterion**: Chrome DevTools walkthrough passes with zero console/network errors and `PRD.md` backlog items verified.
