# LOCALLOOP: Complete Project Plan

*Your Neighbourhood, Just a Tap Away!*

---

## Plan structure at a glance

1. Project overview
2. Problem and research foundation
3. Vision, objectives and success measures
4. Users and personas
5. Scope (in, out, later)
6. Solution and feature plan
7. Idea prioritisation (MoSCoW and impact-effort)
8. System architecture and data model
9. Design plan (Stitch & Eucalyptus & Sand Palette)
10. Delivery phases and timeline
11. Team roles
12. Testing and quality plan
13. Demonstration plan
14. Business model and sustainability
15. Risks and mitigation
16. Roadmap beyond v1
17. Deliverables checklist

---

## 1. Project overview

| Item | Detail |
|---|---|
| Project name | LOCALLOOP |
| Type | College innovation and full-stack prototyping project |
| One-line idea | A shared digital marketplace connecting small neighbourhood retailers with nearby customers |
| Inspiration | Competing with Amazon, Flipkart, Blinkit and Zepto at the local level |
| Application stack | **NestJS** REST API (`backend/`) + **React / Vite / Tailwind** web app (`frontend/`) + **PostgreSQL / Supabase** (`supabase/migrations/001_localloop_schema.sql`) |
| Design system | Google Stitch **Eucalyptus & Sand** nature palette (`projects/6047353098360636176`) |
| Demo data | Fictional sample stores and products seeded into PostgreSQL with one-click reset |

---

## 2. Problem and research foundation

**Design-thinking methods used:** brainstorming, mind mapping, How Might We, dot voting, journey mapping.

**Empathy mapping sectors (Says / Thinks / Does / Feels):** Pharma, Grocery, Clothing, Hardware, Electronics and other retail.

**Common retailer pain points found**
- Customers check prices on apps before buying in store.
- Online discounts and fast delivery are hard to match.
- Unsold stock, and difficulty tracking what is on the shelf.
- Pressure on margins and supplier delays.
- Little knowledge of customer behaviour; struggle to keep repeat customers.

**Three problems identified and scored (Business Impact, Chance of Progress)**

| # | Problem | Notes |
|---|---|---|
| 1 | Digital competition and declining customer reach | Scored highest on impact → **top priority** |
| 2 | Inefficient inventory and pricing management | Addressed by stock tools, low-stock alerts, and margin calculator |
| 3 | Lack of digital adoption and customer retention | Addressed by Loyalty Passport and store offers |

**How Might We:** *How might we encourage customers to choose neighbourhood stores over e-commerce?*

---

## 3. Vision, objectives and success measures

**Vision:** every neighbourhood shop is discoverable, trusted and one tap away.

**Objectives**
1. Give shops digital visibility without needing their own app.
2. Let customers see which nearby shop has an item in stock.
3. Make stock, margin calculation, and order handling simple for non-technical owners.
4. Reward people for shopping locally.

**Success measures (v1 web app)**

| Measure | Target |
|---|---|
| End-to-end demo (upload → order → accept → complete → loyalty) | Works reliably with database persistence and zero errors |
| Time to add a product | Under 1 minute |
| Overselling in concurrent/boundary tests | Zero cases (atomic PostgreSQL row-locked reservation) |
| Faculty feedback | Clear understanding of problem, solution, architecture, and flow |

**Success measures (pilot, later)**

| Measure | Example target |
|---|---|
| Shops onboarded in one locality | 10 to 20 |
| Orders per shop per week | 15 or more |
| Repeat customer share | 30% or more |
| Order acceptance rate | 85% or more |

---

## 4. Users and personas

| Persona | Needs | Design response |
|---|---|---|
| **Shop owner** (e.g. grocery or hardware, low tech comfort) | Simple tools, more customers, profit visibility, know what is selling | Large buttons, plain language, live profit/margin calculator, clear pending order alerts |
| **Neighbourhood customer** | Quick local availability, reliable pickup or delivery, rewards | Modern marketplace cards, Nearby Stock Radar, split-store cart, Loyalty Passport |
| **Faculty / evaluators** | Clear problem-solution fit, real API/DB persistence, working flow | Demo logins, one-click Reset Demo Data, verified automated tests |

---

## 5. Scope

**In scope (v1 full-stack build)**
- Landing page with two role entries (`Customer` and `Shop Owner`), registration/sign-in, demo logins, and Reset Demo Data
- **NestJS API + PostgreSQL/Supabase schema**: JWT role authentication, stores, products, cart, split orders, requests + replies, loyalty ledger & rewards
- **Retailer dashboard**: revenue/order/stock KPIs, new-order banner, product CRUD with photo upload & `cost_price`, inventory health (available, low, out-of-stock, fast/slow movers), pricing & margin calculator, store offers, FIND IT FOR ME reply inbox
- **Customer dashboard**: search, category chips, Store of the Day, Nearby Stock Radar (distance-sorted), FIND IT FOR ME requests & retailer quotes, multi-store split cart & checkout, live order tracking, order cancellation (`Pending`), Loyalty Passport earn/redeem
- Atomic stock reservation, deduction, release, and automated backend/frontend test verification

**Out of scope for now**
- Live third-party payment gateway (e.g. Razorpay), third-party delivery fleet GPS tracking, native iOS/Android app store binaries

**Planned later**
- Neighbourhood group deals, WhatsApp catalogue sharing, QR storefront posters, live driver tracking

---

## 6. Solution and feature plan

| Module | Features | Status |
|---|---|---|
| Access & Auth | Role selection, registration, PIN/login, demo login, logout, JWT role guards | Implemented (v1) |
| Retailer dashboard | KPI stats, Terracotta new-order alert banner, low-stock alerts | Implemented (v1) |
| Product management | Add, edit, remove, photo upload, availability toggle, cost price & thresholds | Implemented (v1) |
| Order management | Accept, Reject, Ready, Completed, grouped by status, multi-store isolation | Implemented (v1) |
| Inventory analytics | Available, low, out-of-stock, fast and slow movers (`sales_count`) | Implemented (v1) |
| Pricing calculator | Cost price vs selling price, profit per unit (`₹`), margin `%`, total stock value | Implemented (v1) |
| Engagement | Repeat customer count, store-level offers, Store of the Day | Implemented (v1) |
| Customer shop | Search, category filter chips, Store of the Day banner, savings badges | Implemented (v1) |
| Nearby Stock Radar | Distance-sorted stores with live stock, price, and distance (`km`) | Implemented (v1) |
| FIND IT FOR ME | Customer enquiry broadcast + retailer quote replies + customer selection | Implemented (v1) |
| Cart and checkout | Quantities, store-wise subtotals, pickup/delivery, split orders, duplicate protection | Implemented (v1) |
| Order tracking | `Pending → Accepted → Ready → Completed` (or `Rejected` / `Cancelled`) | Implemented (v1) |
| Loyalty Coins | Progressive earn: `0` under `₹50`, `FLOOR(total / 50)` (`₹50 = 1 Coin`) + `+100` bonus at `₹15,000+`; `1 Coin = ₹1` discount/rewards | Implemented (v2) |
| Payment Gateway | Checkout supporting **Credit Card**, **Debit Card**, **UPI**, & **COD**, plus coin discounts & auto-refunds | Implemented (v2) |
| Regional Discovery | **Bangalore City** & **Bengaluru Rural** store/product/radar filtering and registration | Implemented (v2) |
| Demand Prediction | Retailer **Order Prediction for Next Month** (`confidenceMin–Max`, revenue, profit, SKU restock plan) | Implemented (v2) |
| Bilateral Feedback | Customer & Retailer 1–5 star **Feedback Form** + live community pulse (`GET/POST /api/feedback`) | Implemented (v2) |
| AI Chatbot | Live-DB **LOCALLOOP Assistant** answering stock, regions, coins, payments, orders & predictions | Implemented (v2) |
| Stock logic | Atomic PostgreSQL row-locked reserve on order, release on reject/cancel, deduct on accept | Implemented (v1) |
| Group deals & GPS drivers | Neighbourhood group buying, live courier GPS map, WhatsApp storefront bots | Roadmap (v3) |

---

## 7. Idea prioritisation

Based on the team's Idea Prioritisation Matrix (impact against effort):

| Quadrant | Ideas | Decision |
|---|---|---|
| **Quick wins** | Loyalty and rewards, retailer dashboard, pricing calculator, FIND IT FOR ME replies | Included in v1 |
| **Major projects** | Common LOCALLOOP web app (NestJS + React), Nearby Stock Radar, atomic multi-store checkout | Core of v1 |
| **Fill-ins** | Store of the Day, store offers, inventory fast/slow movers | Included in v1 |
| **Avoid / reconsider** | Separate apps for every store, costly delivery infrastructure, unlimited discounts | Deliberately excluded |

**MoSCoW summary**
- **Must:** two role modes with strict API guards, product upload, customer visibility, split cart, order to retailer, accept/reject/ready/complete sync, atomic stock handling
- **Should:** loyalty ledger & rewards, nearby stock radar, pricing & margin calculator, low-stock alerts, FIND IT FOR ME replies
- **Could:** group deals, festival campaigns, WhatsApp catalogue sharing, QR storefronts
- **Won't (now):** real payments, own delivery fleet

---

## 8. System architecture and data model

**v1 Production-Ready Full-Stack Architecture**

```text
React + Vite + Tailwind Web App (Eucalyptus & Sand UI)
        │  HTTPS / REST + JWT Bearer Auth
        ▼
NestJS API Server (backend/)
 ├─ AuthModule       (Registration, PIN/Password login, Demo login, Role Guards)
 ├─ StoresModule     (Stores, Store of the Day, Offers, Locality/Distance)
 ├─ ProductsModule   (CRUD, Image upload, Margin calculator, Low-stock alerts)
 ├─ CartModule       (Server-persisted cart grouped by store)
 ├─ OrdersModule     (Atomic split checkout, Order state machine, Idempotency)
 ├─ RequestsModule   (FIND IT FOR ME enquiries & Retailer replies)
 ├─ LoyaltyModule    (Loyalty Coins ledger ₹50=1 Coin=₹1, ₹15k+ bonus & rewards)
 ├─ FeedbackModule   (Customer & Retailer 1–5 star feedback)
 ├─ ChatbotModule    (Live-DB assistant for shoppers & merchants)
 └─ DemoModule       (Bangalore City & Bengaluru Rural seed + Reset Demo Data)
        │  pg Pool / Transactions / PL/pgSQL
        ▼
PostgreSQL / Supabase (RLS + Atomic Stock Functions + Storage)
```

**Core entities:** `profiles` (`region`), `stores` (`region`), `products` (`cost_price`, `stock`, `reserved`, `low_stock_threshold`), `cart_items`, `orders` (`payment_method`, `payment_status`, `payment_reference`, `coins_redeemed`, `discount_amount`), `order_items`, `requests`, `request_replies`, `loyalty_rewards`, `loyalty_ledger`, `feedback`. Full SQL DDL and rules are in [implement (1).md](implement%20(1).md).

**Key rules**
- Available stock = `stock - reserved` (guarded by `CHECK (reserved >= 0 AND reserved <= stock)`).
- Each product belongs to one store; each order links one customer and one store.
- A multi-store cart is atomically split into one order per store inside a single DB transaction.
- Retailers access only their own store's products and orders; customers access only their own cart, orders, and loyalty ledger.

---

## 9. Design plan (Stitch & Eucalyptus & Sand Palette)

- **Brand:** LOCALLOOP, tagline *"Your Neighbourhood, Just a Tap Away!"*
- **Design Source:** Google Stitch project `LOCALLOOP Neighbourhood Marketplace` (`projects/6047353098360636176`, design system `assets/7232453503348399679`). *(Note: Mobbin MCP was unavailable without a paid Mobbin plan, so all UI exploration and design generation was executed in Google Stitch.)*
- **Nature Colour Palette — Eucalyptus & Sand:**
  - **Primary:** Deep Eucalyptus (`#1F4E4A` / `#003734`) — primary action buttons, brand header, trust accents
  - **Background Canvas:** Warm Sand (`#FBF9F2` / `#F5F3EC`) & Oat Stone (`#F0EEE7`) — sunlit, calm, organic base
  - **Cards:** Crisp Linen White (`#FFFFFF`) with Warm Driftwood borders (`#D5D0BF` / `#C0C8C6`)
  - **Secondary:** Seafoam Sage (`#6B9080` / `#426657`) & Soft Mint Mist (`#DCE7E0`) — category highlights, in-stock pills
  - **Accents:** Terracotta Clay (`#D4774B`) for offers/alerts/Store of the Day, Harvest Amber (`#C98A2C`) for low-stock warnings, Brick Terracotta (`#BA1A1A`) for reject/errors
- **Typography:** `Plus Jakarta Sans` (headlines) + `Inter` (body, forms, and tabular numerals for prices)
- **Retailer feel:** simple selling assistant, large buttons, plain language, clear profit visibility
- **Customer feel:** warm neighbourhood marketplace, category chips, scannable product cards, sticky split-store cart
- **Principles:** responsive mobile-first layout, `12px` rounded cards, clear status pills, accessible contrast, friendly empty states

---

## 10. Delivery phases and timeline

| Phase | Activities | Output |
|---|---|---|
| 1. Discover & Define | Empathy maps, problem scoring, HMW, MoSCoW prioritisation | Validated problem statement & scope |
| 2. Design (Stitch) | Eucalyptus & Sand design system, Landing, Customer & Retailer screens | Stitch design tokens & verified layouts |
| 3. Backend (NestJS + Postgres) | PostgreSQL/Supabase schema, atomic transactions, NestJS REST modules | Tested NestJS API server |
| 4. Frontend (React + Tailwind) | Landing, Customer Shop/Radar/Cart/Orders/Loyalty, Retailer Portal | Full responsive web UI |
| 5. Verify | Unit tests, PostgreSQL integration tests, TypeScript checks, live browser E2E | Passing test suite & browser walkthrough |
| 6. Present | Deployment, live demo rehearsal, presentation | Faculty & user demo |

---

## 11. Team roles

| Role | Responsibility |
|---|---|
| Project lead / product manager | Plan, scope, presentation |
| Research lead | Empathy maps, shopkeeper interviews, insights |
| UI/UX designer | Stitch design system, Eucalyptus & Sand styling, user flows |
| Full-stack developer(s) | NestJS API, PostgreSQL/Supabase schema, React frontend, deployment |
| Tester / documentation | Automated tests, usability feedback, documentation alignment |

---

## 12. Testing and quality plan

| Type | What is verified |
|---|---|
| TypeScript & Lint | `tsc --noEmit` across `backend/` and `frontend/`, zero type errors |
| Unit & Service Tests | Stock math, pricing margin calculator, loyalty rounding, order state transitions |
| PostgreSQL Integration Tests | Real SQL schema constraints, atomic `reserve_product_stock`, multi-store checkout split, rollback on insufficient stock |
| Role Access & API E2E | Customer vs Retailer JWT isolation, duplicate idempotency protection, demo reset |
| Live Browser Verification | Landing → Demo Retailer Add Product → Demo Customer Cart/Checkout → Retailer Accept/Complete → Loyalty points |
| Usability | Ask 3 to 5 local shop owners to add a product and accept an order unaided |

Detailed test checklist is in [implement (1).md](implement%20(1).md).

---

## 13. Demonstration plan

1. Show the problem, HMW, and **Eucalyptus & Sand** nature UI on the Landing Page across **Bangalore City** & **Bengaluru Rural**.
2. Click **Demo Retailer Login (Nandi Provisions)**, add a product with cost & selling price, check **Pricing & Tools**, **Stock Health**, **Next Month Prediction**, and **Feedback**, then log out.
3. Click **Demo Customer Login**, filter by **Bangalore City** or **Bengaluru Rural**, add items to the **Split-Store Cart**, pick **Credit Card / Debit Card / UPI / COD**, toggle **Loyalty Coins (`1 Coin = ₹1`)**, and place an order.
4. Log back in as Retailer, observe the Terracotta **Pending Orders** banner, **Accept**, **Mark Ready**, and **Complete** the order.
5. Log back in as Customer to verify order status & payment ref, newly earned **Loyalty Coins** (`₹50 = 1 Coin`, `₹15,000+ = +100 bonus`), submit feedback, and test the **LOCALLOOP Assistant** chatbot.
6. Click **Reset Demo Data** on the Landing Page to restore the seeded Bengaluru marketplace.

---

## 14. Business model and sustainability

| Stream | Idea |
|---|---|
| Free starter plan | Basic listing and order inbox for small shops to drive local adoption |
| Premium retailer plan | Margin analytics, Store of the Day placement, promotional banners |
| Small commission | Tiny flat fee or percentage only on completed orders |
| Sponsored local offers | Neighbourhood festival and seasonal campaigns |

**Why it can work:** low onboarding friction for shops, one shared marketplace instead of separate apps per store, and local loyalty points that keep spending inside the neighbourhood.

---

## 15. Risks and mitigation

| Risk | Impact | Mitigation |
|---|---|---|
| Shop owners find tech intimidating | Low adoption | Large high-contrast buttons, plain language, margin helper, demo mode |
| Stock data goes out of date | Wrong availability / overselling | PostgreSQL row-locked reservation, low-stock threshold alerts, quick +/- stock edits |
| Customers see too few nearby shops | Weak value | Locality-by-locality onboarding + FIND IT FOR ME demand broadcasts |
| Delivery logistics cost | Margin erosion | Pickup-first workflow (`Pickup` default) + local shop delivery option |
| Database setup friction for evaluators | Setup delay | Complete single-file SQL migration (`001_localloop_schema.sql`) + clear `.env.example` |
| Privacy of customer details | Trust loss | Retailers see only order-relevant contact/delivery address; PINs hashed |

---

## 16. Roadmap beyond v1

| Stage | Focus |
|---|---|
| **v1 (current)** | NestJS API + React web app (Eucalyptus & Sand) + PostgreSQL/Supabase schema + full demo flow |
| **v1.5** | Production Supabase Realtime subscriptions, Supabase Auth OTP, and Supabase Storage photo CDN |
| **v2** | Neighbourhood group deals, live GPS distance calculation, push/WhatsApp order alerts |
| **v3** | Razorpay UPI checkout, local delivery partner dispatch, QR storefront posters |
| **Pilot** | 10 to 20 shops in one neighbourhood, tracking repeat orders and acceptance rate |

---

## 17. Deliverables checklist

- [x] Stitch nature design system & UI screens (`Eucalyptus & Sand`, project `6047353098360636176`)
- [x] Corrected Implementation Guide ([implement (1).md](implement%20(1).md))
- [x] Corrected Complete Project Plan (this file)
- [x] PostgreSQL / Supabase migration SQL (`supabase/migrations/001_localloop_schema.sql`, `supabase/migrations/002_supabase_rls_and_storage.sql`)
- [x] NestJS backend API & automated unit/PostgreSQL E2E tests (`backend/`)
- [x] React + Vite + Tailwind frontend (`frontend/`)
- [ ] Live browser UI walkthrough & user feedback notes from shop owners and customers
- [ ] Final presentation slides
