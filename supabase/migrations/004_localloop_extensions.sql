-- LOCALLOOP v3 Extensions Migration
-- Adds: localities/saved items/recent searches, brands & multi-branch locations,
-- promotions, neighbourhood group deals, phone callbacks, subscription plans & billing,
-- and delivery commission/settlement ledgers.

-- 1. Extend orders with order_source, delivery_fee, and commission snapshot columns
alter table public.orders
  add column if not exists order_source text not null default 'WEB'
    check (order_source in ('WEB', 'PHONE', 'GROUP_DEAL')),
  add column if not exists delivery_fee numeric(10,2) not null default 0
    check (delivery_fee >= 0),
  add column if not exists commission_rate_snapshot numeric(5,4) not null default 0
    check (commission_rate_snapshot >= 0 and commission_rate_snapshot <= 1),
  add column if not exists commission_amount numeric(10,2) not null default 0
    check (commission_amount >= 0),
  add column if not exists net_retailer_amount numeric(10,2) not null default 0
    check (net_retailer_amount >= 0);

-- 2. Saved products & recent searches (Section 4.4)
create table if not exists public.customer_saved_products (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (customer_id, product_id)
);

create index if not exists idx_saved_products_customer on public.customer_saved_products(customer_id, created_at desc);
create index if not exists idx_saved_products_product on public.customer_saved_products(product_id);

create table if not exists public.customer_recent_searches (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  query text not null,
  category text not null default 'All',
  region text not null default 'All',
  locality text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_recent_searches_customer on public.customer_recent_searches(customer_id, created_at desc);

-- 3. Brands & branch locations (Section 4.5)
create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null,
  slug text not null unique,
  logo_url text,
  description text not null default '',
  category text not null check (category in ('Grocery', 'Pharma', 'Hardware', 'Clothing', 'Electronics', 'Other')),
  contact_phone text,
  website_url text,
  status text not null default 'Active' check (status in ('Active', 'Paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.brand_locations (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands(id) on delete cascade,
  store_id uuid references public.stores(id) on delete set null,
  branch_name text not null,
  region text not null default 'Bangalore City' check (region in ('Bangalore City', 'Bengaluru Rural')),
  locality text not null,
  pincode text not null,
  phone text,
  status text not null default 'Active' check (status in ('Active', 'Inactive')),
  created_at timestamptz not null default now(),
  unique (brand_id, branch_name, pincode)
);

create index if not exists idx_brand_locations_brand on public.brand_locations(brand_id);
create index if not exists idx_brand_locations_store on public.brand_locations(store_id);

-- 4. Store & Brand Promotion Campaigns (Section 4.6)
create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  brand_id uuid references public.brands(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  title text not null,
  description text not null default '',
  banner_url text,
  campaign_type text not null check (campaign_type in ('NewBrandLaunch', 'BranchExpansion', 'StorePromo', 'ProductSpotlight')),
  target_region text not null default 'Bangalore City' check (target_region in ('All', 'Bangalore City', 'Bengaluru Rural')),
  target_locality text not null default '',
  target_pincode text not null default '',
  budget numeric(10,2) not null default 0 check (budget >= 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  status text not null default 'Draft' check (status in ('Draft', 'PendingApproval', 'Scheduled', 'Active', 'Paused', 'Completed', 'Rejected')),
  impressions int not null default 0 check (impressions >= 0),
  clicks int not null default 0 check (clicks >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_promotions_store_status on public.promotions(store_id, status);
create index if not exists idx_promotions_region_status on public.promotions(target_region, status);
create index if not exists idx_promotions_brand on public.promotions(brand_id);
create index if not exists idx_promotions_product on public.promotions(product_id);

-- 5. Neighbourhood Group Deals (Section 4.7)
create table if not exists public.group_deals (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  title text not null,
  normal_price numeric(10,2) not null check (normal_price > 0),
  deal_price numeric(10,2) not null check (deal_price > 0 and deal_price < normal_price),
  min_qty int not null check (min_qty >= 2),
  max_qty int not null check (max_qty >= min_qty),
  current_qty int not null default 0 check (current_qty >= 0 and current_qty <= max_qty),
  mode text not null default 'Pickup' check (mode in ('Pickup', 'Delivery')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  status text not null default 'Open' check (status in ('Open', 'Successful', 'Expired', 'Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_group_deals_store_status on public.group_deals(store_id, status);
create index if not exists idx_group_deals_product on public.group_deals(product_id);

create table if not exists public.group_deal_participants (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.group_deals(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  qty int not null check (qty > 0),
  order_id uuid references public.orders(id) on delete set null,
  status text not null default 'Joined' check (status in ('Joined', 'Left', 'Converted', 'Refunded')),
  joined_at timestamptz not null default now(),
  unique (deal_id, customer_id)
);

create index if not exists idx_deal_participants_deal on public.group_deal_participants(deal_id);
create index if not exists idx_deal_participants_customer on public.group_deal_participants(customer_id);
create index if not exists idx_deal_participants_order on public.group_deal_participants(order_id);

-- 6. Phone-Call Ordering & Callback Requests (Section 4.8)
create table if not exists public.phone_callbacks (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade,
  customer_phone text not null,
  notes text not null default '',
  status text not null default 'Requested' check (status in ('Requested', 'CalledBack', 'Converted', 'Closed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_phone_callbacks_store on public.phone_callbacks(store_id, created_at desc);
create index if not exists idx_phone_callbacks_customer on public.phone_callbacks(customer_id);

-- 7. Retailer Subscription Plans & Invoices (Section 4.10)
create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  tier text not null check (tier in ('Free', 'Standard', 'Premium')),
  billing_period text not null check (billing_period in ('Monthly', 'Annual')),
  price numeric(10,2) not null check (price >= 0),
  duration_months int not null check (duration_months in (1, 12)),
  max_active_promotions int not null check (max_active_promotions >= 0),
  max_active_group_deals int not null check (max_active_group_deals >= 0),
  analytics_enabled boolean not null default false,
  features jsonb not null default '[]'::jsonb,
  active boolean not null default true
);

create table if not exists public.retailer_subscriptions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null unique references public.stores(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id),
  plan_name_snapshot text not null,
  tier text not null check (tier in ('Free', 'Standard', 'Premium')),
  billing_period text not null check (billing_period in ('Monthly', 'Annual')),
  price_snapshot numeric(10,2) not null check (price_snapshot >= 0),
  status text not null check (status in ('Trial', 'Active', 'PastDue', 'Expired', 'Cancelled')),
  auto_renew boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_retailer_subs_owner on public.retailer_subscriptions(owner_id);
create index if not exists idx_retailer_subs_plan on public.retailer_subscriptions(plan_id);

create table if not exists public.subscription_invoices (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.retailer_subscriptions(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  invoice_code text not null unique,
  amount numeric(10,2) not null check (amount >= 0),
  status text not null check (status in ('SimulatedPaid', 'Pending', 'Void')),
  due_at timestamptz not null default now(),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_sub_invoices_store on public.subscription_invoices(store_id, created_at desc);
create index if not exists idx_sub_invoices_sub on public.subscription_invoices(subscription_id);

create table if not exists public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.retailer_subscriptions(id) on delete cascade,
  event_type text not null,
  description text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_sub_events_sub on public.subscription_events(subscription_id, created_at desc);

-- 8. Delivery Billing, Commission & Settlement Ledger (Section 4.9)
create table if not exists public.platform_settings (
  id int primary key check (id = 1),
  commission_rate numeric(5,4) not null default 0.0500 check (commission_rate >= 0 and commission_rate <= 0.5),
  delivery_base_fee numeric(10,2) not null default 25.00 check (delivery_base_fee >= 0),
  commission_scope text not null default 'DELIVERY_ONLY' check (commission_scope in ('DELIVERY_ONLY', 'ALL_COMPLETED')),
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id, commission_rate, delivery_base_fee, commission_scope)
values (1, 0.0500, 25.00, 'DELIVERY_ONLY')
on conflict (id) do nothing;

create table if not exists public.platform_ledger (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  entry_type text not null check (entry_type in ('ORDER_CREDIT', 'COMMISSION_DEBIT', 'REFUND_REVERSAL', 'SETTLEMENT_PAYOUT')),
  gross_amount numeric(10,2) not null default 0,
  commission_amount numeric(10,2) not null default 0,
  net_amount numeric(10,2) not null,
  description text not null,
  simulated boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_platform_ledger_store on public.platform_ledger(store_id, created_at desc);
create index if not exists idx_platform_ledger_order on public.platform_ledger(order_id);
create unique index if not exists idx_platform_ledger_order_entry
  on public.platform_ledger(order_id, entry_type)
  where order_id is not null and entry_type in ('ORDER_CREDIT', 'COMMISSION_DEBIT', 'REFUND_REVERSAL');

create table if not exists public.retailer_settlements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  period_label text not null,
  gross_amount numeric(10,2) not null,
  commission_amount numeric(10,2) not null,
  adjustments_amount numeric(10,2) not null default 0,
  net_amount numeric(10,2) not null,
  status text not null default 'SimulatedSettled' check (status in ('SimulatedPending', 'SimulatedSettled')),
  reference text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists idx_retailer_settlements_store on public.retailer_settlements(store_id, created_at desc);
