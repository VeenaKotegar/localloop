# LOCALLOOP — Neighbourhood Marketplace

*Your Neighbourhood, Just a Tap Away!*

LOCALLOOP connects neighbourhood retail stores across **Bangalore City** and **Bengaluru Rural** with nearby shoppers using a warm **Eucalyptus & Sand** interface (`React + Vite + Tailwind`), an atomic **NestJS** REST API (`backend/`), and **PostgreSQL / Supabase** persistence (`supabase/migrations/`).

---

## Key Features

### For Shoppers (Customer Portal)
- **Bangalore City & Bengaluru Rural Filtering**: Filter stores, product shelves, and Nearby Stock Radar across **Bangalore City** (`Indiranagar`, `Koramangala`, `Jayanagar`, `Basavanagudi`, `Whitefield`, `Malleswaram`) and **Bengaluru Rural** (`Devanahalli`, `Hoskote`, `Doddaballapura`, `Nelamangala`), or pick a region during registration.
- **Real-Time Shelf Stock & Nearby Stock Radar**: Distance-sorted live availability (`availableStock = stock - reserved`), out-of-stock guards, and one-click cart additions.
- **Split-Store Cart & Multi-Mode Checkout**: Group items from multiple neighbourhood shops in one cart (`Pickup` or `Local Delivery`) while atomically generating separate per-store orders inside a PostgreSQL transaction.
- **Interactive Payment Gateway**: Supports **Credit Card**, **Debit Card**, **UPI**, and **COD** (`Cash on Delivery`) with payment status tracking (`Paid` / `Pending` / `Refunded`) and unique transaction references. Cancelling or rejecting an order automatically refunds both payment status and any redeemed coins.
- **Loyalty Coins (`1 Loyalty Coin = ₹1`)**:
  - **Progressive Earn**: Orders under `₹50` earn `0` coins; orders `₹50+` earn `FLOOR(total / 50)` coins (`₹50 = 1 Coin`).
  - **High-Value Bonus**: Single orders of **`₹15,000+`** unlock **`+100` Bonus Loyalty Coins** (e.g., `₹15,000` earns `300 + 100 = 400` coins).
  - **Redeem Anywhere**: Apply Loyalty Coins (`1 Coin = ₹1`) directly as an instant discount at checkout or redeem rewards in the **Loyalty Coins** tab.
- **Find It For Me**: Broadcast open item requests to nearby stores and compare live shop quotes.
- **Customer Feedback Form**: Submit 1–5 star ratings and suggestions visible across the community pulse.

### For Shop Owners (Retailer Portal)
- **Instant Order Inbox**: Real-time Pending, Accepted, Ready, Completed, Rejected, and Cancelled order management showing payment method, payment status, transaction reference, and Loyalty Coins used.
- **Inventory & Margin Analytics**: Create/edit products with photo upload (Supabase Storage or local upload fallback), cost price, selling price, MRP, profit-per-unit/margin calculator, low-stock threshold alerts, and fast/slow movers.
- **Order Prediction for Next Month**: Forecasts next-month order count (with `min–max` confidence range), projected monthly revenue & profit, pickup share, top payment method, and SKU-level restock recommendations (`Restock Now`, `Monitor`, `Healthy`).
- **Retailer Feedback Form**: Dedicated merchant feedback form alongside community customer reviews.

### Assistant Chatbot (`Ask LOCALLOOP`)
- **Live-DB Neighbourhood Assistant**: Floating chat drawer across Landing, Customer, and Retailer portals powered by `POST /api/chatbot/message`. Queries live PostgreSQL stock by region (`Bangalore City` / `Bengaluru Rural`), summarizes Loyalty Coin rules & live balances, explains Payment Gateway methods, tracks customer/store orders, and surfaces Retailer Next-Month Predictions & low-stock alerts.

---

## Tech Stack

| Layer | Stack | Location |
|---|---|---|
| Backend API | NestJS, TypeScript, Express, `pg`, JWT (`@nestjs/jwt`) | `backend/` |
| Frontend Web App | React 19, TypeScript, Vite, Tailwind CSS (`Eucalyptus & Sand`), Lucide Icons | `frontend/` |
| Database | PostgreSQL 16+ / Supabase (`PL/pgSQL`, Row Level Security) | `supabase/migrations/` |
| Testing | Jest unit tests + Supertest PostgreSQL E2E tests (`@electric-sql/pglite` or Postgres) | `backend/test/` |

---

## Local Setup & Running

### 1. Prerequisites
- **Node.js 20+** and `npm`
- **PostgreSQL 16+** or a **Supabase** project (or set `USE_EMBEDDED_PG=true` in `backend/.env` for zero-setup embedded PostgreSQL)

### 2. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env`:

```env
PORT=3000
NODE_ENV=development
JWT_SECRET=replace-with-a-strong-random-secret

# PostgreSQL / Supabase Session Pooler connection string
DATABASE_URL=postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-1-eu-west-1.pooler.supabase.com:5432/postgres
PG_SSL=true
AUTO_MIGRATE=false
AUTO_SEED=true

# Optional Supabase Storage credentials
SUPABASE_URL=https://[PROJECT-REF].supabase.co
SUPABASE_ANON_KEY=[YOUR-PUBLISHABLE-OR-ANON-KEY]
SUPABASE_SERVICE_ROLE_KEY=[YOUR-SERVICE-ROLE-KEY]
SUPABASE_STORAGE_BUCKET=product-images

# Set to true only for standalone offline runs without external Postgres
USE_EMBEDDED_PG=false
```

For separate frontend hosting (e.g., Vercel frontend + Render backend), set `VITE_API_URL` in `frontend/.env` (or in Vercel Environment Variables) to your deployed backend URL, and set `CORS_ORIGIN` on the backend to your frontend origin.

### 3. Apply Database Migrations (Supabase SQL Editor)
Apply all three migrations in order:
1. `supabase/migrations/001_localloop_schema.sql` — Base schema, indexes, atomic stock triggers/functions
2. `supabase/migrations/002_supabase_rls_and_storage.sql` — Row Level Security policies and Storage bucket rules
3. `supabase/migrations/003_localloop_v2_features.sql` — Bengaluru regions (`Bangalore City` / `Bengaluru Rural`), payment fields, Loyalty Coin discount columns, and `feedback` table + RLS policies

### 4. Install, Verify, and Start

```bash
# Install all workspace dependencies
npm install

# Run frontend & backend in development mode (Vite on :5173, NestJS on :3000)
npm run dev

# Or build both workspaces and serve production bundle on http://localhost:3000
npm run build
npm start
```

### 5. Demo Accounts (PIN: `1234`)
- **Demo Customer (Bangalore City)**: Phone `9876500001` / PIN `1234` (*Karthik Subramanian*, starts with **42 Loyalty Coins** = `₹42`)
- **Second Sample Customer (Bengaluru Rural)**: Phone `9876500003` / PIN `1234` (*Meenakshi Sundaram*)
- **Demo Retailer (`Nandi Provisions`, Indiranagar, Bangalore City)**: Phone `9876500002` / PIN `1234` (*Murugan Sundaram*)
- Click **Reset Demo Data** on the Landing Page (or call `POST /api/demo/reset`) to restore the 10 Bengaluru stores, 21 products, 6 sample orders, and 3 sample feedback entries.

---

## Testing & Verification Commands

```bash
# Strict TypeScript check across backend and frontend
npm run typecheck

# Backend unit tests (pricing margin, PIN hashing, Loyalty Coins & order prediction logic)
npm test

# Full PostgreSQL / Supertest E2E suite (auth isolation, stock locks, UPI/Card/COD payments,
# ₹50/₹15,000 Loyalty Coins & refunds, Bengaluru regions, prediction, feedback, chatbot, demo reset)
npm run test:e2e

# Production build for both NestJS API and Vite React app
npm run build
```

---

## Disclaimer
All sample stores, products, and customer accounts seeded by the demo script are fictional data for educational and prototyping demonstrations. Checkout and payment authorization are simulated and no real financial transactions are processed.
