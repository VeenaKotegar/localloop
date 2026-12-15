# LOCALLOOP: Implementation Guide

*Your Neighbourhood, Just a Tap Away!*

This guide documents the **LOCALLOOP** full-stack web application: how the **NestJS** backend API, **React + Vite** web frontend (styled with the **Eucalyptus & Sand** nature palette from Stitch), and **PostgreSQL / Supabase** persistence layer are structured, run, verified, and deployed.

---

## 1. Architecture Overview

| Layer | Technology | Purpose |
|---|---|---|
| Backend API | **NestJS** (`backend/`, TypeScript, Express) | Modular REST API, role-based guards, atomic stock & checkout transactions, margin analytics, and static frontend serving in production |
| Frontend Web App | **React + TypeScript + Vite + Tailwind CSS** (`frontend/`) | Responsive Retailer & Customer dashboards generated from the Stitch **Eucalyptus & Sand** design system (`assets/7232453503348399679`) |
| Database & Auth | **PostgreSQL / Supabase** (`supabase/migrations/001_localloop_schema.sql`) | Multi-device relational storage, Row Level Security (RLS), atomic PL/pgSQL stock reservation & order state transitions, optional Supabase Storage for product photos |
| Design Source | **Google Stitch** (`projects/6047353098360636176`) | Landing page, Customer Marketplace, and Shop Owner Selling Assistant screens in nature-inspired Eucalyptus & Sand tokens |
| Roles | Retailer (`retailer`) & Customer (`customer`) | Strictly separated dashboards and role-protected API routes |

---

## 2. Design System: Eucalyptus & Sand (Nature Palette)

Replaces the earlier generic navy/grey placeholder palette with a grounded, organic neighbourhood market palette:

| Token | Hex | Role |
|---|---|---|
| Canvas / Surface | `#FBF9F2` / `#F5F3EC` | Warm Sand page background |
| Elevated Card | `#FFFFFF` | Crisp Linen product, order, and KPI cards |
| Surface Low / Oat | `#F0EEE7` / `#F6F4ED` | Secondary containers, calculator inset, disabled buttons |
| Primary | `#1F4E4A` (`#003734` ink) | Deep Eucalyptus CTAs, brand mark, active tabs |
| Secondary | `#6B9080` (`#426657`) | Seafoam Sage live stock badges, category highlights |
| Secondary Container | `#DCE7E0` / `#C1E8D6` | Soft Mint Mist banners (*Store of the Day*, mode pills) |
| Accent / Tertiary | `#D4774B` (`#783109`) | Terracotta Clay order alerts, offers, loyalty stars |
| Warning | `#C98A2C` | Harvest Amber low-stock warnings & pending states |
| Danger | `#BA1A1A` | Brick Terracotta reject order & validation alerts |
| Border / Outline | `#D5D0BF` / `#C0C8C6` | Warm Driftwood subtle borders |
| Text Primary / Muted | `#1B1C18` / `#404847` | Deep Pine Ink & Muted Sage Ink |

- **Typography**: `Plus Jakarta Sans` (headlines/branding) + `Inter` (body, tables, and `tabular-nums` for `₹` prices & quantities).
- **Shape**: `12px` (`rounded-xl`) cards, `8px` (`rounded-lg`) controls, `9999px` pill badges.

---

## 3. Environment Setup & Running Locally

### Prerequisites
- Node.js 20+ (verified on v24.x) and `npm`
- A **Supabase** project or **PostgreSQL 16+** database (`DATABASE_URL`)

### Step 1: Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` and fill in your PostgreSQL / Supabase credentials:

```env
PORT=3000
NODE_ENV=development
JWT_SECRET=replace-with-a-strong-random-secret

# PostgreSQL / Supabase direct connection string
DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:5432/postgres
PG_SSL=true

# Optional: Supabase Auth / Storage integration
SUPABASE_URL=https://[YOUR-PROJECT-REF].supabase.co
SUPABASE_ANON_KEY=[YOUR-ANON-KEY]
SUPABASE_SERVICE_ROLE_KEY=[YOUR-SERVICE-ROLE-KEY]
SUPABASE_STORAGE_BUCKET=product-images

# Optional: Set to true only for offline local/test runs without external Postgres
USE_EMBEDDED_PG=false
```

### Step 2: Apply the PostgreSQL / Supabase Schema
Run `supabase/migrations/001_localloop_schema.sql` in the **Supabase SQL Editor** (or via `psql "$DATABASE_URL" -f supabase/migrations/001_localloop_schema.sql`).

### Step 3: Install, Build, and Run

```bash
# Install workspace dependencies
npm install

# Run backend + frontend in development (NestJS on :3000, Vite on :5173)
npm run dev

# Or build both and serve the full app through NestJS on http://localhost:3000
npm run build
npm start
```

---

## 4. Code Structure

```text
├── backend/                     # NestJS API server
│   ├── src/
│   │   ├── auth/                # Role registration, PIN/password login, demo login, JWT & role guards
│   │   ├── database/            # PostgreSQL pool / embedded PGlite test adapter & migration loader
│   │   ├── stores/              # Store listing, Store of the Day, offers, geolocation/locality distance
│   │   ├── products/            # Product CRUD, low-stock threshold alerts, pricing & margin calculator, photo upload
│   │   ├── cart/                # Persistent customer cart & split-by-store preview
│   │   ├── orders/              # Atomic checkout split, Accept/Reject/Ready/Complete state machine
│   │   ├── requests/            # FIND IT FOR ME requests & retailer replies
│   │   ├── loyalty/             # Loyalty Passport balance, ledger, reward catalog & redemption
│   │   └── demo/                # Demo seed & idempotent RESET DEMO DATA endpoint
│   └── test/                    # Unit + PostgreSQL integration/e2e tests
├── frontend/                    # React + Vite + Tailwind web app (Stitch Eucalyptus & Sand UI)
│   └── src/
│       ├── api/                 # Typed REST client for NestJS API
│       ├── components/          # Shared badges, navbar, modals, margin calculator
│       └── pages/               # LandingPage, CustomerDashboard, RetailerDashboard
├── supabase/
│   └── migrations/
│       └── 001_localloop_schema.sql
├── implement (1).md             # This implementation guide
└── project_plan.md              # Complete project plan
```

---

## 5. Corrected Data Model & PostgreSQL Schema

All schema ambiguities from the initial prototype guide are resolved:
- **Postal `pincode` vs Login `pin_hash`**: `pincode` holds the 6-digit neighbourhood postal code (e.g. `600017`), while optional quick login credentials are stored securely as `pin_hash` / `password_hash` (never plaintext PINs).
- **Pricing Calculator Support**: `products` includes `cost_price` alongside `price` and `mrp`, enabling real `profit_per_unit = price - cost_price` and `margin_percent` calculations.
- **Variants & Low-Stock Thresholds**: `products` defines `variant` (e.g. `5 kg`, `500 ml`), `low_stock_threshold` (default `5`), and `sales_count` for fast/slow mover tracking.
- **Loyalty Ledger & Rewards**: Explicit `loyalty_ledger` and `loyalty_rewards` tables track earned and redeemed points with auditability.
- **Retailer Replies to FIND IT FOR ME**: `request_replies` links stores and quoted prices back to customer `requests`.

```sql
create extension if not exists pgcrypto;

create table profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  role text not null check (role in ('retailer', 'customer')),
  name text not null,
  phone text not null unique,
  pincode text not null,
  locality text not null,
  pin_hash text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references profiles(id) on delete cascade,
  name text not null,
  category text not null check (category in ('Grocery', 'Pharma', 'Hardware', 'Clothing', 'Electronics', 'Other')),
  locality text not null,
  pincode text not null,
  distance_km numeric(5,2) not null default 0.50 check (distance_km >= 0),
  lat numeric(9,6),
  lng numeric(9,6),
  phone text,
  offer text,
  is_store_of_day boolean not null default false,
  created_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  name text not null,
  category text not null check (category in ('Grocery', 'Pharma', 'Hardware', 'Clothing', 'Electronics', 'Other')),
  variant text not null default '1 unit',
  description text not null default '',
  cost_price numeric(10,2) not null check (cost_price >= 0),
  price numeric(10,2) not null check (price > 0),
  mrp numeric(10,2) not null check (mrp >= price),
  stock int not null check (stock >= 0),
  reserved int not null default 0 check (reserved >= 0 and reserved <= stock),
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  sales_count int not null default 0 check (sales_count >= 0),
  available boolean not null default true,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table cart_items (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references profiles(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  qty int not null check (qty > 0),
  created_at timestamptz not null default now(),
  unique (customer_id, product_id)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  store_id uuid not null references stores(id),
  customer_id uuid not null references profiles(id),
  total numeric(10,2) not null check (total >= 0),
  mode text not null check (mode in ('Pickup', 'Delivery')),
  address text not null default '',
  status text not null default 'Pending'
    check (status in ('Pending', 'Accepted', 'Rejected', 'Ready', 'Completed', 'Cancelled')),
  rejection_reason text,
  points_earned int not null default 0 check (points_earned >= 0),
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid not null references products(id),
  product_name text not null,
  variant text not null default '1 unit',
  qty int not null check (qty > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0)
);

create table requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references profiles(id) on delete cascade,
  item_name text not null,
  category text not null,
  locality text not null,
  notes text not null default '',
  status text not null default 'Open' check (status in ('Open', 'Fulfilled', 'Closed')),
  created_at timestamptz not null default now()
);

create table request_replies (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references requests(id) on delete cascade,
  store_id uuid not null references stores(id) on delete cascade,
  quoted_price numeric(10,2) not null check (quoted_price > 0),
  available_qty int not null default 1 check (available_qty > 0),
  message text not null default '',
  selected_by_customer boolean not null default false,
  created_at timestamptz not null default now(),
  unique (request_id, store_id)
);

create table loyalty_rewards (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  points_cost int not null check (points_cost > 0),
  discount_value numeric(10,2) not null check (discount_value >= 0),
  active boolean not null default true
);

create table loyalty_ledger (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references profiles(id) on delete cascade,
  order_id uuid references orders(id) on delete set null,
  reward_id uuid references loyalty_rewards(id) on delete set null,
  points_delta int not null,
  kind text not null check (kind in ('EARNED', 'REDEEMED', 'ADJUSTED')),
  description text not null,
  created_at timestamptz not null default now()
);
```

---

## 6. Core Business Rules & Atomic Concurrency

**Available stock** = `stock - reserved` (enforced by DB constraint `reserved >= 0 AND reserved <= stock`).

| Event | Atomic Effect (PostgreSQL Transaction) |
|---|---|
| Customer places order (multi-store cart) | Locks `products` rows with `FOR UPDATE`; validates `qty > 0`, `available = true`, and `stock - reserved >= qty`; increments `reserved += qty`; splits cart into one `orders` row per `store_id`; clears `cart_items`. Duplicate submission blocked via `idempotency_key` + request lock. |
| Retailer **Accepts** (`Pending → Accepted`) | Validates retailer owns `order.store_id`; locks `products`; decrements `reserved -= qty`, decrements `stock -= qty`, increments `sales_count += qty`. |
| Retailer **Rejects** (`Pending → Rejected`) or Customer **Cancels** (`Pending → Cancelled`) | Releases `reserved -= qty`. Cannot reject/cancel once already `Accepted` or `Completed`. |
| Retailer marks **Ready** (`Accepted → Ready`) | Updates order status to `Ready` so customer knows pickup/delivery is packed. |
| Retailer marks **Completed** (`Accepted/Ready → Completed`) | Sets `completed_at = now()`, calculates `FLOOR(total / 10)` loyalty points, inserts `EARNED` row into `loyalty_ledger` once (idempotent). |
| Available stock reaches `0` | Customer UI displays **OUT OF STOCK** and disables the **+ Add to Cart** button; API rejects any add/checkout over available stock. |

**Atomic PostgreSQL reservation guard (excerpt):**

```sql
create or replace function reserve_product_stock(p_product_id uuid, p_qty int)
returns boolean
language plpgsql
as $$
declare
  v_updated uuid;
begin
  if p_qty is null or p_qty <= 0 then
    raise exception 'Quantity must be positive';
  end if;

  update products
     set reserved = reserved + p_qty,
         updated_at = now()
   where id = p_product_id
     and available = true
     and (stock - reserved) >= p_qty
  returning id into v_updated;

  return v_updated is not null;
end;
$$;
```

**Loyalty Passport rule:**
- Earn `FLOOR(order_total / 10)` points (`₹10 = 1 pt`) strictly when an order transitions to `Completed`.
- Balance = `COALESCE(SUM(points_delta), 0)` from `loyalty_ledger`.
- Customers redeem rewards from `loyalty_rewards` (e.g., `50 pts → ₹25 Neighbourhood Voucher`, `120 pts → Free Local Delivery Pass`, `200 pts → ₹100 Artisan Basket Credit`).

---

## 7. Demo Script (Faculty / Evaluator Presentation)

1. Open LOCALLOOP Landing Page (`http://localhost:3000` or `http://localhost:5173`) → click **Demo Retailer Login (Sri Murugan Provisions)**.
2. Navigate to **Products** → click **+ ADD NEW PRODUCT** → enter item details (Cost Price, Selling Price, MRP, Stock, Threshold, and optional photo) → **SAVE PRODUCT**.
3. Check **Pricing & Tools** to show live **Profit / Unit** and **Margin %** alongside **Stock Health** alerts.
4. Click **Logout** → click **Demo Customer Login**.
5. On **Shop**, search for the new product (or check **Nearby Stock Radar**) → click **+ Add to Cart** (optionally add from a second store to show split cart).
6. Proceed to **Checkout** → choose **Pickup** or **Delivery** → **Place Order** (check **My Orders** showing `Pending`).
7. Click **Logout** → **Demo Retailer Login** → see the Terracotta Clay **New Pending Orders** banner → click **ACCEPT ORDER**, then **MARK AS READY**, then **MARK COMPLETED**.
8. Click **Logout** → **Demo Customer Login** → **My Orders** shows `Completed` and **Loyalty Passport** reflects newly earned points; test **FIND IT FOR ME** or reward redemption.
9. Return to Landing Page → click **Reset Demo Data** to restore clean seed state across the database.

---

## 8. Supabase Upgrade & Production Deployment Notes

Because the app already runs on NestJS + PostgreSQL SQL migrations:
- **Database**: Point `DATABASE_URL` to Supabase Postgres and execute `supabase/migrations/001_localloop_schema.sql` (includes RLS policies for `profiles`, `stores`, `products`, `orders`, `order_items`, `requests`, `request_replies`, and `loyalty_ledger`).
- **Storage**: Create a public bucket `product-images` in Supabase Storage and set `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env` so product image uploads store directly in Supabase Storage (falling back to safe local static `/uploads` or data URLs during local development).
- **Realtime**: Enable Supabase Realtime on `orders` and `request_replies` or use the NestJS live polling/SSE updates built into the dashboards.
- **Hosting**: Deploy the NestJS app (serving the built Vite bundle) to Render / Railway / Fly.io, or host `frontend/` on Vercel/Netlify and `backend/` on any Node.js host with `CORS_ORIGIN` configured.

---

## 9. Testing & Verification Checklist

- [ ] **Role isolation**: Retailer JWT receives `403 Forbidden` on customer endpoints (`cart`, `checkout`, `loyalty/redeem`), and Customer JWT receives `403 Forbidden` on retailer endpoints (`products POST/PATCH/DELETE`, `orders/:id/status`).
- [ ] **Live visibility**: New product saved by retailer appears immediately in customer search & Nearby Stock Radar.
- [ ] **Out-of-stock guard**: `stock - reserved === 0` displays `OUT OF STOCK` with `+ Add to Cart` disabled, and API rejects direct cart/checkout calls.
- [ ] **Oversell prevention**: Ordering `qty > available` is rejected atomically inside PostgreSQL transaction (`409 Conflict`).
- [ ] **Stock lifecycle**: `Pending` increments `reserved`; `Reject` or `Cancel` decrements `reserved`; `Accept` decrements both `reserved` and `stock`.
- [ ] **Multi-store split**: A 2-store cart creates 2 distinct `orders` rows with separate `order_code`s, visible only to their respective store owners.
- [ ] **Duplicate submit protection**: Re-submitting the same `idempotency_key` returns the existing orders without double-reserving stock.
- [ ] **Loyalty accuracy**: Points increment by `FLOOR(total / 10)` only once when an order becomes `Completed`, and reward redemption verifies sufficient balance atomically.
- [ ] **Demo reset**: `POST /api/demo/reset` restores clean 10-store, 21-product, demo customer, and sample order state.

---

## 10. Disclaimer

All sample stores, products, and customer profiles in the demo seed are fictional data for educational and prototyping demonstrations. Checkout is simulated and no real payment gateway is charged.
