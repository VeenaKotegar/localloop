# LOCALLOOP

*Your Neighbourhood, Just a Tap Away!*

LOCALLOOP is a full-stack neighbourhood marketplace connecting small local shops (`Grocery`, `Pharma`, `Hardware`, `Clothing`, `Electronics`, `Other`) with nearby customers for real-time shelf stock discovery, store pickup, local delivery, and loyalty rewards.

Built with a **NestJS** REST API (`backend/`), a **React + TypeScript + Vite + Tailwind CSS** web frontend (`frontend/`) styled in the **Eucalyptus & Sand** nature palette, and **PostgreSQL / Supabase** (`supabase/migrations/`).

---

## Key Features & Functions

### For Customers
- **Shop & Search**: Search items or stores, filter by category (`All`, `Grocery`, `Pharma`, `Hardware`, `Clothing`, `Electronics`, `Other`), visit **Store of the Day**, and see live available stock badges (`N in stock`, `Low: N left`, `OUT OF STOCK`).
- **Nearby Stock Radar**: Compare which nearby shops carry an item, sorted by distance (`km`), available shelf stock, and selling price.
- **Split-Store Cart & Checkout**: Add products from multiple stores in one server-persisted cart; checkout atomically splits the cart into one order per store (`Pickup` or `Delivery`) with duplicate-submit protection via `idempotencyKey`.
- **Order Tracking & Cancel**: Track order progress (`Pending → Accepted → Ready → Completed` or `Rejected` / `Cancelled`) and cancel `Pending` orders (releasing reserved stock).
- **Find It For Me**: Broadcast enquiries for unavailable items to nearby stores, compare store quotes, and select a winning quote (`Fulfilled`).
- **Loyalty Passport**: Earn **1 point per ₹10** (`FLOOR(total / 10)`) once an order transitions to `Completed`, inspect the ledger, and atomically redeem local reward vouchers.

### For Shop Owners (Retailers)
- **Selling Assistant Home**: KPI cards (`Confirmed Sales`, `Active Orders`, `Low / Out Stock`, `Local Customers`), a pending-orders alert banner, and the **Live Order Inbox**.
- **Product Management & Photo Upload**: Add, edit (including availability toggle inside the edit modal), quick-restock (`+5 Stock`), or delete products (blocked when `reserved > 0`) with Cost Price, Selling Price, MRP, pack/variant, and low-stock threshold. Uploads accept `PNG`, `JPEG`, `WEBP`, or `SVG` up to `2 MB` and save to **Supabase Storage** (`product-images` bucket) when configured, falling back to local `backend/uploads/`.
- **Order Lifecycle Management**: Accept (`reserved -= qty`, `stock -= qty`, `sales_count += qty`), Reject (`reserved -= qty`), Mark Ready, and Mark Completed (awards customer loyalty points once).
- **Stock Health Analytics**: View total SKUs, in-stock SKUs, shelf sales/profit value, low-stock threshold alerts, **Fast Movers**, and **Slow Movers**.
- **Pricing & Margin Calculator + Store Promos**: Interactive calculator for Profit/Unit (`₹`), Margin (`%`), Discount (`%`), and batch sales/profit totals, plus store offer and **Store of the Day** controls.
- **Demand Alerts**: View customer **Find It For Me** requests and reply with quoted price, available quantity, and notes.

### Core Reliability & Security Rules
- **Role Isolation**: JWT Bearer auth (`AuthGuard`) and `@Roles(...)` (`RolesGuard`) isolate customer vs. retailer routes (`403 Forbidden` across roles). PINs are salted and hashed with Node `scrypt` (`hashPin` / `verifyPin`).
- **Atomic Stock & Loyalty Transactions**:
  - `checkout` locks `products` rows (`FOR UPDATE OF p`) and invokes `reserve_product_stock(p_product_id, p_qty)`.
  - `transitionOrderStatus` locks `orders` (`FOR UPDATE`) and invokes `deduct_reserved_stock` on `Accepted` or `release_product_stock` on `Rejected` / `Cancelled`.
  - `redeemReward` locks `profiles` (`FOR UPDATE`) before inserting a negative `REDEEMED` entry into `loyalty_ledger`.
  - PostgreSQL enforces `CHECK (reserved >= 0 AND reserved <= stock)`.
- **One-Click Demo & Reset**: **Demo Customer Login**, **Demo Retailer Login (Sri Murugan Provisions)**, and **Reset Demo Data** (`POST /api/demo/reset` seeds 10 stores, 21 products, 3 orders, 3 rewards, loyalty ledger, and 1 sample enquiry).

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
│   │   ├── auth/                # Registration, scrypt PIN login, demo login, JWT & role guards
│   │   ├── cart/                # Persistent customer cart grouped by store
│   │   ├── common/              # Shared types & scrypt PIN hashing helpers + spec
│   │   ├── database/            # pg Pool / embedded PGlite adapter & demo seed service
│   │   ├── demo/                # Health check & demo reset endpoints
│   │   ├── loyalty/             # Loyalty Passport balance, ledger & atomic reward redemption
│   │   ├── orders/              # Atomic multi-store checkout & order state machine + spec
│   │   ├── products/            # Catalog CRUD, Nearby Stock Radar, margin calculator & upload + spec
│   │   ├── requests/            # FIND IT FOR ME enquiries & retailer replies
│   │   └── stores/              # Store listings, Store of the Day & promotions
│   └── test/                    # PostgreSQL E2E test suite (app.e2e-spec.ts)
├── frontend/                    # React + TypeScript + Vite + Tailwind CSS web app
│   ├── public/assets/products/  # 13 local SVG product illustrations
│   ├── src/
│   │   ├── api/client.ts        # Typed REST client (supports VITE_API_URL)
│   │   ├── components/          # BrandHeader, BrandFooter & AuthModal
│   │   ├── pages/               # LandingPage, CustomerDashboard, RetailerDashboard
│   │   ├── types.ts             # Frontend domain types
│   │   └── vite-env.d.ts        # Vite env typings
│   ├── .env.example             # VITE_API_URL template for separate frontend hosting
│   ├── tailwind.config.js       # Eucalyptus & Sand theme tokens
│   └── vercel.json              # Vercel SPA rewrite configuration
├── supabase/migrations/
│   ├── 001_localloop_schema.sql          # Tables, FK indexes & atomic PL/pgSQL stock functions
│   └── 002_supabase_rls_and_storage.sql  # Row Level Security policies & product-images bucket
├── render.yaml                  # Render Web Service blueprint for backend
├── docker-compose.yml           # Optional local PostgreSQL 16 service
├── implement (1).md             # Implementation & database reference guide
└── project_plan.md              # Project plan, design & testing matrix
```

---

## How to Use (Demo Walkthrough)

1. Open the Landing Page and click **Demo Retailer Login (Sri Murugan Provisions)** (or click **Register Shop**).
2. View pending orders in **Live Order Inbox**, test the **Margin Quick Calculator**, or click **+ ADD NEW PRODUCT** to publish a new shelf item.
3. Click **Logout**, then click **Demo Customer Login** (`Karthik Subramanian`).
4. Search for your new item in **Shop** or **Nearby Stock Radar**, click **+ Add to Cart** across 1 or more shops, pick **Store Pickup** or **Local Delivery**, and click **Place Order**.
5. Log back in as Retailer → click **ACCEPT ORDER** → **MARK AS READY** → **MARK COMPLETED**.
6. Log back in as Customer → open **My Orders** and **Loyalty Passport** to see the updated order status, newly awarded points, and reward redemption.
7. Click **Reset Demo Data** on the Landing Page anytime to restore the original sample dataset.

*(Demo phone/PIN logins: Customer `9876500001` / PIN `1234`, Retailer `9876500002` / PIN `1234`, second demo customer `9876500003` / PIN `1234`.)*

---

## Running Locally

### Prerequisites
- **Node.js 20+** and **npm**
- One database option below (**Supabase**, **Docker PostgreSQL**, or **Embedded PostgreSQL**)

### 1. Install Dependencies
```bash
npm install
```

### 2. Choose Database Mode

#### Option A — Supabase / External PostgreSQL
1. Run `supabase/migrations/001_localloop_schema.sql` and `supabase/migrations/002_supabase_rls_and_storage.sql` in your Supabase SQL Editor.
2. Copy `backend/.env.example` to `backend/.env` and configure:
   - `DATABASE_URL` (use Supabase **Session pooler** URI on port `5432` for IPv4 networks, percent-encoding special password characters like `@` → `%40`)
   - `JWT_SECRET` (strong random secret)
   - `PG_SSL=true`, `USE_EMBEDDED_PG=false`
   - Optional: `AUTO_MIGRATE=false` (defaults to `true`), `AUTO_SEED=true` (defaults to `true`)
   - Optional (for Supabase Storage image uploads): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=product-images`

#### Option B — Local PostgreSQL via Docker Compose
1. Start Postgres 16 (automatically runs `001_localloop_schema.sql`):
   ```bash
   docker compose up -d
   ```
2. In `backend/.env`, set `DATABASE_URL=postgresql://postgres:localloop_dev_password@localhost:5432/localloop`, `PG_SSL=false`, and `USE_EMBEDDED_PG=false`.

#### Option C — Zero-Config Embedded PostgreSQL (Offline Preview)
Uses in-memory `@electric-sql/pglite` running `001_localloop_schema.sql` (resets on restart):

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

Open **http://localhost:3000** (or **http://localhost:5173** in dev mode).

---

## REST API Overview

| Group | Endpoints | Access |
|---|---|---|
| Health & Demo | `GET /api/health`, `POST /api/demo/reset` | Public |
| Auth | `POST /api/auth/register/customer`, `POST /api/auth/register/retailer`, `POST /api/auth/login`, `POST /api/auth/demo/:role`, `GET /api/auth/me` | Public / Bearer JWT |
| Stores | `GET /api/stores` (`?category=`), `GET /api/stores/summary`, `PATCH /api/stores/mine` | Public / Retailer |
| Products & Radar | `GET /api/products` (`?search=&category=&storeId=&inStockOnly=`), `GET /api/products/radar` (`?search=&category=`), `GET /api/products/mine`, `POST /api/products/pricing-preview`, `POST /api/products/upload`, `POST/PATCH/DELETE /api/products` | Public / Retailer |
| Cart | `GET /api/cart`, `POST /api/cart/items`, `PATCH/DELETE /api/cart/items/:productId`, `DELETE /api/cart` | Customer |
| Orders | `POST /api/orders/checkout`, `GET /api/orders/customer`, `GET /api/orders/retailer`, `PATCH /api/orders/:id/status` (`Accepted \| Rejected \| Ready \| Completed` for Retailer; `Cancelled` for Customer on `Pending` orders) | Customer / Retailer |
| Find It For Me | `GET /api/requests`, `POST /api/requests`, `POST /api/requests/:id/replies`, `POST /api/requests/:id/select-reply/:replyId` | Customer / Retailer |
| Loyalty | `GET /api/loyalty`, `POST /api/loyalty/redeem` | Customer |

---

## Deploying to Render + Vercel

1. **Backend on Render (`render.yaml`)**:
   - Create a Web Service from this repository (Build Command: `npm install --include=dev && npm run build --workspace=backend`, Start Command: `npm run start:prod --workspace=backend`).
   - Set `DATABASE_URL`, `JWT_SECRET`, `PG_SSL=true`, `AUTO_MIGRATE=false`, `AUTO_SEED=true`, `USE_EMBEDDED_PG=false`, `CORS_ORIGIN=*` (temporarily until Vercel deploys), and optionally `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET=product-images`.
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

# Backend unit tests (pricing.util.spec.ts, password.util.spec.ts, orders.logic.spec.ts)
npm test

# PostgreSQL E2E tests (runs against embedded PGlite + 001_localloop_schema.sql)
npm run test:e2e

# Production builds (backend + frontend)
npm run build
```

---

## Disclaimer

All sample stores, products, and customer accounts seeded by the demo script are fictional data for educational and prototyping demonstrations. Checkout is simulated and no real payment gateway is charged.
