# Requirements Matrix

| ID | Description | Status | Phase |
|---|---|---|---|
| REQ-01 | Customer & Retailer JWT role isolation (`@Roles`) | Done | Phase 1 |
| REQ-02 | Atomic stock reservation, deduction, release & oversell prevention | Done | Phase 1 |
| REQ-03 | Multi-store split cart, Nearby Stock Radar & Find It For Me | Done | Phase 1 |
| REQ-04 | Eucalyptus & Sand theme + Retailer margin/health analytics | Done | Phase 1 |
| REQ-05 | Live-DB Chatbot (`POST /api/chatbot/message`, `ChatbotWidget`) | Done | Phase 2 |
| REQ-06 | Payment Gateway (`Credit Card`, `Debit Card`, `UPI`, `COD` + refunds) | Done | Phase 2 |
| REQ-07 | Bangalore City & Bengaluru Rural registration + filters + 10-store seed | Done | Phase 2 |
| REQ-08 | Progressive Loyalty Coins (`₹50 = 1 Coin`, `10 Coins = ₹1`, `₹15,000+ = +100` bonus, checkout & voucher redeem) | Done | Phase 2 |
| REQ-09 | Retailer Order Prediction for Next Month (`GET /api/orders/prediction`) | Done | Phase 2 |
| REQ-10 | Bilateral Feedback Form for Customer & Retailer (`GET/POST /api/feedback`) | Done | Phase 2 |
| REQ-11 | Interactive Chrome DevTools desktop UI walkthrough | Pending (`DevToolsActivePort` required) | Phase 3 |
| REQ-12 | Deployed Render + Vercel E2E verification & CodeRabbit review pass | Pending | Phase 3 |
| REQ-13 | Region, locality & pincode discovery across stores, products & radar | Done | Phase 4 |
| REQ-14 | Multi-shop product comparison (`Pack:` vs `Variant differs:`) | Done | Phase 4 |
| REQ-15 | Reverse / Photo search swappable adapter (`LocalMetadataVisionAdapter`) | Done | Phase 4 |
| REQ-16 | Customer saved products shortlist & recent search history (`SavedModule`) | Done | Phase 4 |
| REQ-17 | Brand identity, logo upload & multi-branch store mapping (`BrandsModule`) | Done | Phase 4 |
| REQ-18 | Targeted promotion campaigns with entitlement checks (`PromotionsModule`) | Done | Phase 4 |
| REQ-19 | Concurrency-locked Neighbourhood Group Deals (`GroupDealsModule`) | Done | Phase 4 |
| REQ-20 | Phone-call ordering & callback inbox (`order_source = 'PHONE'`) | Done | Phase 4 |
| REQ-21 | Simulated delivery commission ledger, refunds & settlement statements (`BillingModule`) | Done | Phase 4 |
| REQ-22 | Monthly & 12-month annual simulated subscription plans (`SubscriptionsModule`) | Done | Phase 4 |
| REQ-23 | Personal customer invite/referral code (`LOOP-...`), validation & Send Invite share card in Coins tab | Done | Phase 5 |
| REQ-24 | Invite code & `?invite=` pre-fill during Customer Sign Up (`AuthModal`) and 1st-Order Cart (`CustomerCartDrawer`) | Done | Phase 5 |
| REQ-25 | Atomic 1st-order `Completed` payout (`MIN(200, FLOOR(total))` up to 200 Coins for new user + `50` inviter coins, anti-self-referral & cancel safety) | Done | Phase 5 |
| REQ-26 | `10 Loyalty Coins = ₹1` checkout multiples & starter voucher tiers (`100=₹10`, `250=₹25`, `500=₹50`) | Done | Phase 6 |
| REQ-27 | Indian-only 11-language UI & `Ask LOCALLOOP` chatbot (`en-IN`, `kn`, `hi`, `ta`, `te`, `ml`, `mr`, `bn`, `gu`, `pa`, `or`) with strict `400` validation rejection of foreign codes | Done | Phase 6 |
| REQ-28 | Multi-year (`1-Year`, `2-Year` 15% off, `3-Year` 25% off) Shop Owner plans across `subscription_plans`, Sign Up (`AuthModal`), and `Plan & Billing` | Done | Phase 7 |
| REQ-29 | Role-guarded (`@Roles('developer')`) Developer Subscription Console to monitor all stores' yearly licenses, assign/extend multi-year terms, and inspect simulated invoices | Done | Phase 7 |
| REQ-30 | Chat-driven Indian language switching (`switchLanguage` intent in `ChatbotService` + live `setLang()` & inline selector in `ChatbotWidget` + non-Indian language guard) | Done | Phase 7 |
| REQ-31 | Multilingual Voice-to-Type (`Mic`) speech-to-text input in `ChatbotWidget` across all 11 Indian BCP-47 locales (`en-IN` .. `or-IN`) with graceful fallback & zero `any` casts | Done | Phase 7 |
