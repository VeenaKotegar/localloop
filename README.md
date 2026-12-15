# LOCALLOOP

*Your Neighbourhood, Just a Tap Away!*

LOCALLOOP is a full-stack neighbourhood marketplace connecting small local shops (grocery, pharma, hardware, clothing, electronics, and stationery) with nearby customers for real-time shelf stock discovery, store pickup, local delivery, and loyalty rewards.

Built with a **NestJS** REST API (`backend/`), a **React + Vite + Tailwind CSS** web frontend (`frontend/`) styled in the **Eucalyptus & Sand** nature palette, and **PostgreSQL / Supabase** (`supabase/migrations/`).

---

## Key Features & Functions

### For Customers
- **Shop & Search**: Search items or stores, filter by category (`All`, `Grocery`, `Pharma`, `Hardware`, `Clothing`, `Electronics`, `Other`), view **Store of the Day** offers, and see live available stock badges (`In Stock`, `Low Stock`, `OUT OF STOCK`).
- **Nearby Stock Radar**: Compare which nearby shops currently have an item in stock, sorted by walking distance (`km`), stock count, and price.
- **Split-Store Cart & Checkout**: Add products from multiple local stores in one cart; checkout atomically splits the cart into one order per store (`Pickup` or `Delivery`) with duplicate-click idempotency protection.
- **Order Tracking & Cancel**: Track order progress (`Pending → Accepted → Ready → Completed` or `Rejected` / `Cancelled`) and cancel `Pending` orders (releasing reserved shelf stock).
- **Find It For Me**: Broadcast a request for hard-to-find items to nearby stores, compare retailer price/stock quotes, and select the best offer.
- **Loyalty Passport**: Earn **1 point per ₹10** (`FLOOR(total / 10)`) automatically when an order transitions to `Completed`, inspect the points ledger, and redeem local reward vouchers.

### For Shop Owners (Retailers)
- **Selling Assistant Home**: High-contrast KPI summary cards (`Confirmed Sales`, `Active Orders`, `Low / Out Stock`, `Local Customers`), a prominent pending-orders alert banner, and the **Live Order Inbox**.
- **Product Management & Photo Upload**: Add, edit, toggle availability, quick-restock (`+5`), or delete products with Cost Price, Selling Price, MRP, variant, and low-stock alert threshold. Product photo uploads store in **Supabase Storage** (`product-images` bucket) when configured, falling back to local `/uploads/` during local dev.
- **Order Lifecycle Management**: Accept (`reserved -= qty`, `stock -= qty`, `sales_count += qty`), Reject (`reserved -= qty`), Mark Ready, and Mark Completed (awards customer loyalty points once).
- **Stock Health Analytics**: Track low-stock threshold alerts, out-of-stock SKUs, total shelf sales/profit value, **Fast Movers**, and **Slow Movers**.
- **Pricing & Margin Calculator + Store Promos**: Live calculator for Profit/Unit (`₹`), Margin (`%`), Discount (`%`), and batch sales/profit totals, plus store offer & **Store of the Day** promotion controls.
- **Demand Alerts**: View customer **Find It For Me** enquiries and send price & stock quotes.

### Core Reliability & Security Rules
- **Role Isolation**: JWT Bearer authentication (`AuthGuard`) and `@Roles(...)` (`RolesGuard`) strictly isolate customer vs. retailer endpoints (`403 Forbidden` across roles).
- **Atomic Stock Concurrency**: Available stock (`stock - reserved`) is guarded inside PostgreSQL transactions using `FOR UPDATE` row locking and PL/pgSQL functions (`reserve_product_stock`, `release_product_stock`, `deduct_reserved_stock`) plus DB `CHECK (reserved >= 0 AND reserved <= stock)` constraints.
- **One-Click Demo & Reset**: Instant **Demo Customer Login**, **Demo Retailer Login (Sri Murugan Provisions)**, and **Reset Demo Data** (`POST /api/demo/reset` restores 10 stores, 21 products, sample orders, loyalty data, and requests).

---

## Nature Design System — Eucalyptus & Sand

Designed in Google Stitch (`projects/6047353098360636176`, design system `assets/7232453503348399679`):

| Token | Hex | Purpose |
|---|---|---|
| Warm Sand Surface | `#FBF9F2` / `#F5F3EC` | Page canvas |
| Crisp Linen Card | `#FFFFFF` | Product, order, and KPI cards |
| Deep Eucalyptus | `#1F4E4A` / `#003734` | Primary buttons, brand header, active navigation |
| Seafoam Sage | `#6B9080` / `#DCE7E0` | In-stock pills, Store of the Day banner, customer badges |
| Terracotta Clay | `#D4774B` / `#783109` | Pending order alerts, savings pills, loyalty accents |
| Harvest Amber | `#C98A2C` | Low-stock & pending indicators |
| Warm Driftwood | `#D5D0BF` | Subtle card borders |
| Deep Pine Ink | `#1B1C18` / `#404847` | Primary & muted typography (`Plus Jakarta Sans` + `Inter`) |

---

## Project Structure

```text
├── backend/                     # NestJS REST API (TypeScript)
│   ├── src/
│   │   ├── auth/                # Registration, scrypt PIN login, demo login, JWT & role guards
│   │   ├── cart/                # Persistent customer cart grouped by store
│   │   ├── common/              # Shared types & PIN hashing helpers
│   │   ├── database/            # PostgreSQL pool / embedded PGlite adapter & demo seed service
│   │   ├── demo/                # Health check & demo reset endpoints
│   │   ├── loyalty/             # Loyalty Passport balance, ledger & atomic reward redemption
│   │   ├── orders/              # Atomic multi-store checkout & order state machine
│   │   ├── products/            # Catalog CRUD, Nearby Stock Radar, margin calculator & photo upload
│   │   ├── requests/            # FIND IT FOR ME enquiries & retailer replies
│   │   └── stores/              # Store listings, Store of the Day & promotions
│   └── test/                    # PostgreSQL E2E test suite
├── frontend/                    # React + TypeScript + Vite + Tailwind CSS web app
│   ├── public/assets/products/  # Local SVG product illustrations
│   ├── src/api/                 # Typed REST client (supports VITE_API_URL)
│   ├── src/components/          # Brand header/footer & Auth modal
│   ├── src/pages/               # LandingPage, CustomerDashboard, RetailerDashboard
│   └── vercel.json              # Vercel SPA rewrite configuration
├── supabase/migrations/
│   ├── 001_localloop_schema.sql          # Tables, FK indexes & atomic PL/pgSQL stock functions
│   └── 002_supabase_rls_and_storage.sql  # Row Level Security policies & product-images bucket
├── render.yaml                  # Render Web Service blueprint for backend
├── docker-compose.yml           # Optional local PostgreSQL 16 service
├── implement (1).md             # Detailed implementation & upgrade guide
└── project_plan.md              # Full product, design & testing plan
```

---

## How to Use (Demo Walkthrough)

1. Open the Landing Page and click **Demo Retailer Login (Sri Murugan Provisions)** (or register your own shop).
2. View pending orders in the **Live Order Inbox**, test the **Margin Quick Calculator**, or click **+ ADD NEW PRODUCT** to publish a new shelf item.
3. Click **Logout**, then click **Demo Customer Login** (`Karthik Subramanian`).
4. Search for your new item in **Shop** or **Nearby Stock Radar**, click **+ Add to Cart** across 1 or more shops, choose **Store Pickup** or **Local Delivery**, and click **Place Order**.
5. Log back in as Retailer → click **ACCEPT ORDER** → **MARK AS READY** → **MARK COMPLETED**.
6. Log back in as Customer → open **My Orders** and **Loyalty Passport** to see the updated order status, newly awarded points, and reward redemption.
7. Click **Reset Demo Data** on the Landing Page anytime to restore the original sample dataset.

*(Demo phone/PIN credentials if signing in manually: Customer `9876500001` / PIN `1234`, Retailer `9876500002` / PIN `1234`.)*

---

## Running Locally

### Prerequisites
- **Node.js 20+** and **npm**
- A **Supabase / PostgreSQL** database (or use `USE_EMBEDDED_PG=true` for zero-config offline preview)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Backend Environment
Copy `backend/.env.example` to `backend/.env`:

- **With Supabase / PostgreSQL**:
  1. Run `supabase/migrations/001_localloop_schema.sql` and `supabase/migrations/002_supabase_rls_and_storage.sql` in your Supabase SQL Editor.
  2. Set `DATABASE_URL` (use the Supabase **Session pooler** URI on port `5432` for IPv4 networks, percent-encoding special password characters like `@` → `%40`), `JWT_SECRET`, `PG_SSL=true`, `AUTO_MIGRATE=false`, `AUTO_SEED=true`, and `USE_EMBEDDED_PG=false`.
  3. Optionally set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` for Supabase Storage uploads.

- **Quick Offline Preview (Embedded PostgreSQL)**:
  ```powershell
  $env:USE_EMBEDDED_PG = 'true'
  npm run build
  npm start
  ```

### 3. Build & Start
```bash
# Development mode (NestJS API on :3000 + Vite HMR on :5173)
npm run dev

# Production mode (NestJS serves API + built React app on :3000)
npm run build
npm start
```

Open **http://localhost:3000** (or **http://localhost:5173** in dev mode).

---

## REST API Overview

| Group | Endpoints | Access |
|---|---|---|
| Health & Demo | `GET /api/health`, `POST /api/demo/reset` | Public |
| Auth | `POST /api/auth/register/customer`, `POST /api/auth/register/retailer`, `POST /api/auth/login`, `POST /api/auth/demo/:role`, `GET /api/auth/me` | Public / Bearer JWT |
| Stores | `GET /api/stores`, `GET /api/stores/summary`, `PATCH /api/stores/mine` | Public / Retailer |
| Products & Radar | `GET /api/products`, `GET /api/products/radar`, `GET /api/products/mine`, `POST /api/products/pricing-preview`, `POST /api/products/upload`, `POST/PATCH/DELETE /api/products` | Public / Retailer |
| Cart | `GET /api/cart`, `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/:productId`, `DELETE /api/cart` | Customer |
| Orders | `POST /api/orders/checkout`, `GET /api/orders/customer`, `GET /api/orders/retailer`, `PATCH /api/orders/:id/status` | Customer / Retailer |
| Find It For Me | `GET /api/requests`, `POST /api/requests`, `POST /api/requests/:id/replies`, `POST /api/requests/:id/select-reply/:replyId` | Customer / Retailer |
| Loyalty | `GET /api/loyalty`, `POST /api/loyalty/redeem` | Customer |

---

## Deploying to Render + Vercel

1. **Backend on Render**:
   - Create a Web Service from this repo using `render.yaml` (Build Command: `npm install --include=dev && npm run build --workspace=backend`, Start Command: `npm run start:prod --workspace=backend`).
   - Add your `DATABASE_URL`, `JWT_SECRET`, `PG_SSL=true`, `AUTO_MIGRATE=false`, `AUTO_SEED=true`, `USE_EMBEDDED_PG=false`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `CORS_ORIGIN`.
2. **Frontend on Vercel**:
   - Import the repo with **Root Directory** = `frontend` and **Framework Preset** = `Vite`.
   - Set only `VITE_API_URL` = `https://<your-render-backend-url>` (no trailing `/`, and do **not** add backend secrets or `NODE_ENV=production` to Vercel).
3. Update `CORS_ORIGIN` on Render to your deployed `https://<your-app>.vercel.app` URL.

---

## Verification & Testing

```bash
# TypeScript checks (backend + frontend)
npm run typecheck

# Backend unit tests (pricing margin, PIN hashing, loyalty math)
npm test

# PostgreSQL end-to-end tests (role guards, stock lifecycle, split orders, loyalty, requests, demo reset)
npm run test:e2e

# Production builds
npm run build
```

---

## Disclaimer

All sample stores, products, and customer accounts seeded by the demo script are fictional data for educational and prototyping demonstrations. Checkout is simulated and no real payment gateway is charged.
