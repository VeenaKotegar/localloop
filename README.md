# LOCALLOOP

*Your Neighbourhood, Just a Tap Away!*

LOCALLOOP is a full-stack neighbourhood marketplace connecting local retail shops across **Bangalore City** and **Bengaluru Rural** (`Grocery`, `Pharma`, `Hardware`, `Clothing`, `Electronics`, `Other`) with nearby customers for real-time shelf stock discovery, store pickup, local delivery, interactive payments, demand forecasting, feedback, and Loyalty Coins.

Built with a **NestJS** REST API (`backend/`), a **React + TypeScript + Vite + Tailwind CSS** web frontend (`frontend/`) styled in the **Eucalyptus & Sand** nature palette, and **PostgreSQL / Supabase** (`supabase/migrations/`).

---

## Key Features & Functions

### For Customers
- **Region, Locality & Pincode Filtering**: Register with your Bengaluru region (`Bangalore City` or `Bengaluru Rural`) and filter stores, Shop catalogue cards, and **Nearby Stock Radar** by region, locality/pincode (`GET /api/locations`), and category (`All`, `Grocery`, `Pharma`, `Hardware`, `Clothing`, `Electronics`, `Other`).
- **Shop, Compare & Bookmark**: Search items or stores, save favourite items & recent searches (`Promos & Saved`), open **Compare Shops** side-by-side (`Lowest Price`, `Nearest`, `Highest Stock`, `Top Rated`) with explicit `Pack:` / `Variant differs:` labelling, and check live stock badges (`N in stock`, `Low: N left`, `OUT OF STOCK`).
- **Search by Photo (Adapter)**: Upload a product photo (`PNG`, `JPEG`, `WEBP`, `SVG` up to `2 MB`) + optional hint in **Shop** (`POST /api/products/reverse-search`) using the swappable `LocalMetadataVisionAdapter` (`providerConfigured: false` by default, with clear fallback to keyword search & **Find It For Me**).
- **Nearby Stock Radar & Brand Promos**: Compare which nearby shops across Bangalore City & Bengaluru Rural carry an item sorted by distance (`km`), shelf stock, and price, and browse eligible active brand/store campaigns (`GET /api/promotions/eligible`).
- **Neighbourhood Group Deals**: Join or leave bulk community deals (`Group Deals`), tracked atomically via row-locked capacity (`FOR UPDATE`) so deals transition cleanly to `Successful` upon hitting `min_qty` and unlock one-tap checkout at `dealPrice`.
- **Phone-Call Ordering & Callbacks**: Tap **Call Store** on any item or shop to view store contact details, copy the number, or request a callback (`POST /api/orders/callbacks`) for phone-assisted checkout.
- **Split-Store Cart & Checkout**: Add products from multiple stores in one server-persisted cart; checkout atomically splits the cart into one order per store (`Pickup` or `Delivery` with server-configured delivery fee) with duplicate-submit protection via `idempotencyKey`.
- **Interactive Payment Gateway**: Choose **Credit Card**, **Debit Card**, **UPI**, or **COD** (`Cash on Delivery`) at checkout with instant gateway validation (`Paid` / `Pending` / `Refunded`) and unique transaction references (`PAY-CC-...`, `PAY-DC-...`, `PAY-UPI-...`, `COD-...`). Cancelling or rejecting an order automatically refunds payment status and any redeemed Loyalty Coins.
- **Order Tracking & Cancel**: Track order progress (`Pending → Accepted → Ready → Completed` or `Rejected` / `Cancelled`) and cancel `Pending` orders (releasing reserved stock & coins).
- **Find It For Me**: Broadcast enquiries for unavailable items to nearby stores, compare store quotes, and select a winning quote (`Fulfilled`).
- **Loyalty Coins (`10 Loyalty Coins = ₹1`)**:
  - **Progressive Earn**: Orders under `₹50` earn `0` coins; completed orders of `₹50+` earn `FLOOR(total / 50)` coins (`₹50 = 1 Coin`).
  - **High-Value Single-Order Bonus**: Single completed orders of **`₹15,000+`** unlock **`+100` Bonus Loyalty Coins** (e.g., `₹15,000` earns `300 + 100 = 400` coins).
  - **Redeem at Checkout or Passport**: Toggle Loyalty Coins directly at checkout in multiples of `10` Coins (`10 Coins = ₹1` instant discount) or redeem starter vouchers from **`100 Coins = ₹10`** (`250 Coins = ₹25`, `500 Coins = ₹50`) in the **Coins** tab.
- **Customer Feedback Form**: Submit 1–5 star ratings and category feedback visible across both Customer and Retailer views.

### For Shop Owners (Retailers)
- **Selling Assistant Home & Phone Callbacks**: KPI cards (`Confirmed Sales`, `Active Orders`, `Low / Out Stock`, `Local Customers`), pending-orders alert banner, **Live Order Inbox**, **Customer Phone Callbacks** status management (`POST` -> `Called` / `Closed`), and **Create Phone Order** (`order_source = 'PHONE'`).
- **Product Management & Photo Upload**: Add, edit (including availability toggle inside the edit modal), quick-restock (`+5 Stock`), or delete products (blocked when `reserved > 0`) with Cost Price, Selling Price, MRP, pack/variant, and low-stock threshold. Uploads accept `PNG`, `JPEG`, `WEBP`, or `SVG` up to `2 MB` and save to **Supabase Storage** (`product-images` bucket) when configured, falling back to local `backend/uploads/`.
- **Brand Profile & Promos (`Brand & Promos`)**: Manage your shared brand identity, upload a brand logo (`POST /api/brands/mine/upload-logo`), register multiple branch locations across `Bangalore City` / `Bengaluru Rural` without merging per-store inventory, and create/submit/pause targeted promotion campaigns gated by plan entitlements.
- **Group Deals (`Group Deals`)**: Launch community group deals with `min_qty`, `max_qty`, `dealPrice`, and expiry dates; cancel or monitor live subscriber counts.
- **Order Lifecycle & Payment Visibility**: Accept (`reserved -= qty`, `stock -= qty`, `sales_count += qty`), Reject (`reserved -= qty`, refunds paid/redeemed coins), Mark Ready, and Mark Completed (settles COD to `Paid`, awards progressive Loyalty Coins once, and posts immutable `ORDER_CREDIT` / `COMMISSION_DEBIT` rows to the settlement ledger). Each order card displays order source (`WEB` / `PHONE` / `GROUP_DEAL`), payment method, status, transaction reference, and coins used.
- **Stock Health & Next Month Order Prediction**: View total SKUs, in-stock SKUs, shelf sales/profit value, low-stock threshold alerts, **Fast Movers** / **Slow Movers**, and next-month demand forecasting (`GET /api/orders/prediction`) with revenue/profit projections and SKU restock status (`Restock Now`, `Monitor`, `Healthy`).
- **Subscription Plans & Simulated Billing (`Plan & Billing` + Registration Picker)**: Choose **Free Starter**, **Standard Growth**, or **Premium Partner** across `Monthly`, **1-Year** (`12 mo`), **2-Year** (`24 mo · 15% off`), and **3-Year** (`36 mo · 25% off`) tiers right during Shop Owner Sign Up or inside `Plan & Billing`, inspect invoice history, toggle renewal (`cancel-renewal` / `renew`), inspect the **Simulated Settlement Ledger** (`5%` default commission on `Delivery` orders), process `REFUND_REVERSAL` entries, and generate settlement statements.
- **Developer Subscription Console (`@Roles('developer')`)**: Sign in via **Demo Developer Login** or `Developer Sign In` on the landing page to view every shop owner's active yearly license, expiry date, simulated invoices, and audit event log, assign `1/2/3-Year` plans, extend licenses by `+1 Year`, and toggle license status.
- **Pricing & Margin Calculator + Store Promos**: Interactive calculator for Profit/Unit (`₹`), Margin (`%`), Discount (`%`), and batch sales/profit totals, plus store offer and **Store of the Day** controls.
- **Demand Alerts & Feedback**: View customer **Find It For Me** requests with quoted price/notes and inspect Community Pulse ratings.

### Assistant Chatbot (`Ask LOCALLOOP`) & Indian-Only Multi-Language UI + Voice-to-Type
- **11 Indian Languages Only**: Switch the entire interface and **Ask LOCALLOOP** chatbot strictly across `English (India) (en-IN)`, `ಕನ್ನಡ (Kannada)`, `हिन्दी (Hindi)`, `தமிழ் (Tamil)`, `తెలుగు (Telugu)`, `മലയാളം (Malayalam)`, `मराठी (Marathi)`, `বাংলা (Bengali)`, `ગુજરાતી (Gujarati)`, `ਪੰਜਾਬੀ (Punjabi)`, and `ଓଡ଼ିଆ (Odia)` from any header switcher, inside the chatbot header dropdown, or by typing chat commands like `"change the language to hindi"` (foreign languages return an Indian-only notice; non-Indian API codes return `400 Bad Request`).
- **Multilingual Voice-to-Type (`Mic`)**: Dictate chat questions using Web Speech recognition bound to the active Indian language (`en-IN`, `kn-IN`, `hi-IN`, `ta-IN`, `te-IN`, `ml-IN`, `mr-IN`, `bn-IN`, `gu-IN`, `pa-IN`, `or-IN`).
- **Live-DB Neighbourhood Assistant**: Floating chat widget available across Landing, Customer, Retailer, and Developer screens (`POST /api/chatbot/message`). Supports region-scoped (`All`, `Bangalore City`, `Bengaluru Rural`) and Indian-language queries (including native-script keywords & product synonyms) to look up live product availability & prices (with one-tap `Add to Cart`), explain Loyalty Coin rules (`₹50 = 1 Coin`, `10 Coins = ₹1`, `₹15,000+ = +100 Bonus`) and live balances, list supported payment methods, track customer/store orders, summarize community ratings, and surface **Order Prediction for Next Month** and low-stock alerts for signed-in shop owners.

### Core Reliability & Security Rules
- **Role Isolation**: JWT Bearer auth (`AuthGuard`) and `@Roles(...)` (`RolesGuard`) isolate customer vs. retailer routes (`403 Forbidden` across roles). PINs are salted and hashed with Node `scrypt` (`hashPin` / `verifyPin`).
- **Atomic Stock & Loyalty Transactions**:
  - `checkout` locks `products` rows (`FOR UPDATE OF p`) and invokes `reserve_product_stock(p_product_id, p_qty)`.
  - `transitionOrderStatus` locks `orders` (`FOR UPDATE`) and invokes `deduct_reserved_stock` on `Accepted` or `release_product_stock` on `Rejected` / `Cancelled`.
  - `redeemReward` locks `profiles` (`FOR UPDATE`) before inserting a negative `REDEEMED` entry into `loyalty_ledger`.
  - PostgreSQL enforces `CHECK (reserved >= 0 AND reserved <= stock)`.
- **One-Click Demo & Reset**: **Demo Customer Login** (`Karthik Subramanian`, Bangalore City), **Demo Retailer Login (Nandi Provisions)** (Indiranagar, Bangalore City), and **Reset Demo Data** (`POST /api/demo/reset` seeds `10` Bengaluru stores — `6` in Bangalore City and `4` in Bengaluru Rural — `21` products, `6` orders, `3` loyalty rewards, loyalty ledger, `1` sample enquiry, and `3` feedback reviews).

---

## Nature Design System — Eucalyptus & Sand

Designed in Google Stitch (`projects/6047353098360636176`, design system `assets/7232453503348399679`) and defined in [frontend/tailwind.config.js](frontend/tailwind.config.js):

| Token | Hex | Role |
|---|---|---|
| `surface` / `background` | `#FBF9F2` | Warm Sand page canvas |
| `surface-container-low` / `surface-container` | `#F6F4ED` / `#F0EEE7` | Oat tonal containers & disabled controls |
| `surface-container-lowest` | `#FFFFFF` | Crisp Linen cards |
| `primary-container` / `primary` | `#1F4E4A` / `#003734` | Deep Eucalyptus CTAs, header mark, active tabs |
| `secondary` / `secondary-container` | `#6B9080` / `#DCE7E0` | Seafoam Sage stock badges & Store of the Day banner |
| `tertiary-container` / `tertiary` | `#D4774B` / `#783109` | Terracotta Clay pending alerts, offers & loyalty accents |
| `amber` / `error` | `#C98A2C` / `#BA1A1A` | Low-stock warnings & reject/error actions |
| `outline-variant` | `#D5D0BF` | Warm Driftwood card borders |
| `on-surface` / `on-surface-variant` | `#1B1C18` / `#404847` | Deep Pine Ink typography (`Plus Jakarta Sans` + `Inter`) |

---

## Project Structure

```text
├── backend/                     # NestJS REST API (TypeScript)
│   ├── src/
│   │   ├── auth/                # Registration (region/locality/pincode), scrypt PIN login, demo login, JWT & guards
│   │   ├── billing/             # Simulated commission ledger, refund reversals & settlement statements
│   │   ├── brands/              # Brand identity, logo upload & multi-branch store locations
│   │   ├── cart/                # Persistent customer cart grouped by store
│   │   ├── chatbot/             # Live-DB chatbot controller, service & DTO
│   │   ├── common/              # Shared domain types & scrypt PIN hashing helpers + spec
│   │   ├── database/            # pg Pool / embedded PGlite adapter & Bengaluru demo seed service
│   │   ├── demo/                # Health check & demo reset endpoints
│   │   ├── feedback/            # Bilateral Customer & Retailer 1–5 star feedback endpoints
│   │   ├── group-deals/         # Row-locked Neighbourhood Group Deals lifecycle & deal checkout
│   │   ├── loyalty/             # Loyalty Coins ledger & atomic reward redemption
│   │   ├── orders/              # Split checkout, phone callbacks/phone orders, Payment Gateway & prediction + spec
│   │   ├── products/            # Catalog CRUD, Compare Shops, Reverse/Photo search adapter, Radar & upload + spec
│   │   ├── promotions/          # Entitlement-gated brand/store promotion campaigns & eligible feed
│   │   ├── requests/            # FIND IT FOR ME enquiries & retailer replies
│   │   ├── saved/               # Customer saved products shortlist & recent search history
│   │   ├── stores/              # Region/locality/pincode discovery (/api/locations, /api/stores) & store updates
│   │   └── subscriptions/       # Simulated Monthly & 12-Month Annual plans, invoices & entitlements
│   └── test/                    # PostgreSQL E2E test suite (app.e2e-spec.ts)
├── frontend/                    # React + TypeScript + Vite + Tailwind CSS web app
│   ├── public/assets/products/  # 22 real product & brand photographs (.jpg)
│   ├── src/
│   │   ├── api/client.ts        # Typed REST client (supports VITE_API_URL)
│   │   ├── components/          # BrandHeader, AuthModal, ChatbotWidget, FeedbackSection, Discovery/Extension Panels
│   │   ├── pages/               # LandingPage, CustomerDashboard, RetailerDashboard
│   │   ├── types.ts             # Frontend domain types
│   │   └── vite-env.d.ts        # Vite env typings
│   ├── .env.example             # VITE_API_URL template for separate frontend hosting
│   ├── tailwind.config.js       # Eucalyptus & Sand theme tokens
│   └── vercel.json              # Vercel SPA rewrite configuration
├── supabase/migrations/
│   ├── 001_localloop_schema.sql          # Tables, FK indexes & atomic PL/pgSQL stock functions
│   ├── 002_supabase_rls_and_storage.sql  # Row Level Security policies & product-images bucket
│   ├── 003_localloop_v2_features.sql     # Regions, payment columns, Loyalty discounts & feedback RLS
│   ├── 004_localloop_extensions.sql      # Locality/pincode, saved, brands, promos, group deals, phone orders, billing & subs
│   └── 005_localloop_extensions_rls.sql  # Row Level Security policies for all v3 extension tables
├── render.yaml                  # Render Web Service blueprint for backend
├── docker-compose.yml           # Optional local PostgreSQL 16 service
├── implement (1).md             # Implementation & database reference guide
└── project_plan.md              # Project plan, design & testing matrix
```

---

## How to Use (Demo Walkthrough)

1. Open the Landing Page (`http://localhost:3000` or `http://localhost:5173`) and open **Ask LOCALLOOP** in the bottom-right corner to query Bangalore City / Bengaluru Rural stores, product stock, Payment options, or Loyalty Coin rules.
2. Click **Demo Retailer Login (Nandi Provisions)** (Indiranagar, Bangalore City) or click **Register Shop**.
3. Explore **Home**, **Next Month Prediction**, **Brand & Promos**, **Group Deals**, **Plan & Billing** (Simulated Billing & Commission Ledger), **Feedback**, and **Pricing & Tools**, inspect **Customer Phone Callbacks** or **Create Phone Order**, or click **+ Add Product** in **Products**.
4. Click **Logout**, then click **Demo Customer Login** (`Karthik Subramanian`, starts with **42 Loyalty Coins** = `₹4.20`, up to `40` Coins = `₹4` instant discount).
5. On **Shop** or **Nearby Stock Radar**, filter by **Region**, **Locality**, and Category, try **Compare Shops** or **Search by Photo**, bookmark items to **Promos & Saved**, join a deal in **Group Deals**, request a callback via **Call Store**, add items from 1 or more stores to the **Split-Store Cart**, toggle **Use Loyalty Coins (`10 Coins = ₹1`)**, select **Credit Card / Debit Card / UPI / COD**, and click **Pay / Place Order**.
6. Log back in as Retailer → **ACCEPT ORDER** → **MARK AS READY** → **MARK COMPLETED** (orders `>= ₹50` award `FLOOR(total / 50)` coins; single orders `>= ₹15,000` add `+100` bonus coins).
7. Log back in as Customer → check **My Orders**, **Loyalty Coins**, and submit feedback in **Feedback**.
8. Click **Reset Demo Data** on the Landing Page anytime to restore the clean `10`-store / `21`-product Bengaluru dataset.

*(Demo credentials: Customer `9876500001` / PIN `1234`, Retailer `9876500002` / PIN `1234`, Bengaluru Rural customer `9876500003` / PIN `1234`.)*

---

## Running Locally (New Machine or Fresh GitHub Clone)

### Prerequisites
- **Node.js 20+** and `npm`
- One database option below (**Supabase**, **Docker PostgreSQL**, or **Embedded PostgreSQL**)

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/VeenaKotegar/localloop.git
cd localloop
npm install
```

### 2. Choose Database Mode

#### Option A — Supabase / External PostgreSQL
1. Run `001_localloop_schema.sql`, `002_supabase_rls_and_storage.sql`, `003_localloop_v2_features.sql`, `004_localloop_extensions.sql`, and `005_localloop_extensions_rls.sql` from `supabase/migrations/` in order in your Supabase SQL Editor.
2. Copy `backend/.env.example` to `backend/.env` and configure:
   - `DATABASE_URL` (use Supabase **Session pooler** URI on port `5432` for IPv4 networks, percent-encoding special password characters like `@` → `%40`)
   - `JWT_SECRET` (strong random secret)
   - `PG_SSL=true`, `USE_EMBEDDED_PG=false`
   - Optional: `AUTO_MIGRATE=false` (defaults to `true`), `AUTO_SEED=true` (defaults to `true`)
   - Optional (for Supabase Storage image uploads): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=product-images`

#### Option B — Local PostgreSQL via Docker Compose
1. Start Postgres 16 (automatically runs `001_localloop_schema.sql` and `004_localloop_extensions.sql`):
   ```bash
   docker compose up -d
   ```
2. In `backend/.env`, set `DATABASE_URL=postgresql://postgres:localloop_dev_password@localhost:5432/localloop`, `PG_SSL=false`, and `USE_EMBEDDED_PG=false`.

#### Option C — Zero-Config Embedded PostgreSQL (Offline Preview)
Uses embedded `@electric-sql/pglite` running `001_localloop_schema.sql` + `004_localloop_extensions.sql` (resets on restart):

```powershell
# PowerShell
$env:USE_EMBEDDED_PG = 'true'
npm run build
npm start
```

```bash
# Bash / macOS / Linux
npm run build
USE_EMBEDDED_PG=true npm start
```

### 3. Build & Start
```bash
# Development (NestJS API on :3000 + Vite HMR on :5173 proxying /api and /uploads)
npm run dev

# Production (NestJS serves API + built frontend/dist on :3000)
npm run build
npm start
```

Open **http://localhost:3000** (or **http://localhost:5173** in dev mode). Do not run from `.gitignore` — use the `npm run ...` scripts defined in [package.json](package.json).

---

## REST API Overview

| Group | Endpoints | Access |
|---|---|---|
| Health & Demo | `GET /api/health`, `POST /api/demo/reset` | Public |
| Auth | `POST /api/auth/register/customer`, `POST /api/auth/register/retailer`, `POST /api/auth/login`, `POST /api/auth/demo/:role`, `GET /api/auth/me` | Public / Bearer JWT |
| Stores & Locations | `GET /api/locations`, `GET /api/stores` (`?category=&region=&locality=&pincode=&search=`), `GET /api/stores/summary`, `PATCH /api/stores/mine` | Public / Retailer |
| Products, Compare & Photo Search | `GET /api/products`, `GET /api/products/radar`, `GET /api/products/compare`, `POST /api/products/reverse-search` (multipart `file`), `GET /api/products/mine`, `POST /api/products/pricing-preview`, `POST /api/products/upload`, `POST/PATCH/DELETE /api/products` | Public / Retailer |
| Saved & History | `GET /api/saved`, `POST/DELETE /api/saved/:productId`, `GET/POST/DELETE /api/saved/recent-searches` | Customer |
| Brands & Promos | `GET /api/brands`, `GET/PUT /api/brands/mine`, `POST /api/brands/mine/upload-logo`, `POST/DELETE /api/brands/mine/locations`, `GET /api/promotions/eligible`, `GET /api/promotions/mine`, `POST/PATCH /api/promotions`, `POST /api/promotions/:id/{submit,pause,click}` | Public / Retailer |
| Group Deals | `GET /api/group-deals`, `GET /api/group-deals/mine`, `GET /api/group-deals/:id`, `POST /api/group-deals`, `POST /api/group-deals/:id/{join,cancel,checkout}`, `DELETE /api/group-deals/:id/leave` | Public / Customer / Retailer |
| Cart | `GET /api/cart`, `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/:productId`, `DELETE /api/cart` | Customer |
| Orders, Phone & Prediction | `POST /api/orders/checkout`, `POST /api/orders/phone-order`, `POST /api/orders/callbacks`, `GET /api/orders/callbacks/mine`, `PATCH /api/orders/callbacks/:id`, `GET /api/orders/customer`, `GET /api/orders/retailer`, `GET /api/orders/prediction`, `PATCH /api/orders/:id/status` | Customer / Retailer |
| Subscriptions & Billing | `GET /api/subscriptions/plans`, `GET /api/subscriptions/mine`, `POST /api/subscriptions/{checkout,cancel-renewal,renew}`, `GET /api/subscriptions/developer/overview`, `POST /api/subscriptions/developer/stores/:storeId/assign`, `PATCH /api/subscriptions/developer/stores/:storeId/status`, `GET /api/retailer/billing/{summary,ledger,statements}`, `POST /api/retailer/billing/statements/generate`, `POST /api/retailer/billing/refund/:orderId` | Public / Retailer / Developer |
| Find It For Me | `GET /api/requests`, `POST /api/requests`, `POST /api/requests/:id/replies`, `POST /api/requests/:id/select-reply/:replyId` | Customer / Retailer |
| Loyalty Coins & Referrals | `GET /api/loyalty`, `POST /api/loyalty/redeem`, `GET /api/loyalty/referral/validate` | Public / Customer |
| Feedback | `GET /api/feedback`, `POST /api/feedback` | Customer & Retailer |
| Chatbot | `POST /api/chatbot/message` (`{ message, region?, language? }`) | Public / Optional JWT |

### Invite & Referral Codes (`Up to 200 Coins on 1st Order`)

- Every registered customer receives a unique uppercase `LOOP-...` invite code (seeded demo accounts: Karthik `LOOP-KARTHIK`, Meenakshi `LOOP-MEENA`) and shareable `/?invite=LOOP-...` link in the **Coins** tab.
- New shoppers can apply an invite code during **Customer Sign Up** (`?invite=` auto-fill or manual input) or inside the **1st-Order Checkout Drawer** (`Apply`).
- When the invited customer's **1st order** completes (`Completed`), they earn up to **`200 Bonus Coins`** (`200` on orders `>= ₹200`, or `FLOOR(total)` below `₹200`) stacked on top of standard `FLOOR(total / 50)` Loyalty Coins, and the inviter earns **`+50 Bonus Coins`**. Cancelling or rejecting before completion reverts the referral to `Registered` so the shopper can retry on their next 1st-order checkout.

---

## Deploying to Render + Vercel

1. **Backend on Render (`render.yaml`)**:
   - Create a Web Service from this repository (Build Command: `npm install --include=dev && npm run build --workspace=backend`, Start Command: `npm run start:prod --workspace=backend`).
   - Set `DATABASE_URL`, `JWT_SECRET`, `PG_SSL=true`, `AUTO_MIGRATE=false`, `AUTO_SEED=true`, `USE_EMBEDDED_PG=false`, `CORS_ORIGIN=*` (temporarily until Vercel deploys), and optionally `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=product-images`.
2. **Frontend on Vercel**:
   - Import this repository with **Root Directory** = `frontend` and **Framework Preset** = `Vite`.
   - Add **only** `VITE_API_URL=https://<your-render-backend-url>` (no trailing `/`).
   - **Important**: Do **not** add backend secrets (`DATABASE_URL`, `JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`) or `NODE_ENV=production` to Vercel (`vite`, `typescript`, and `tailwindcss` live in `frontend/package.json` `devDependencies` and would be skipped if `NODE_ENV=production` is set during install).
3. Update `CORS_ORIGIN` on Render to your exact Vercel URL (`https://<your-app>.vercel.app`, no trailing `/`).

---

## Verification & Testing

```bash
# TypeScript checks (backend + frontend)
npm run typecheck

# Backend unit tests (pricing, password, chatbot-i18n, subscriptions-multiyear, orders.logic)
npm test

# PostgreSQL E2E tests (runs against embedded PGlite + 001, 004 & 006 migrations)
npm run test:e2e

# Production builds (backend + frontend)
npm run build
```

---

## Disclaimer

All sample stores, products, brands, and customer accounts seeded by the demo script are fictional data for educational and prototyping demonstrations. Checkout payment authorization, retailer subscription billing (`Simulated Billing (Demo Mode)`), and commission settlement ledgers (`Simulated Settlement Ledger (Demo Mode)`) are simulated locally without charging payment cards or settling bank transfers. Photo/reverse search runs against local image metadata/keywords via `LocalMetadataVisionAdapter` (`providerConfigured: false`) unless an external vision provider is configured.
