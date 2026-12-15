-- LOCALLOOP PostgreSQL Schema (v2)
-- Compatible with Supabase PostgreSQL 15+ and standard PostgreSQL 16+ (uses built-in gen_random_uuid())

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  role text not null check (role in ('retailer', 'customer')),
  name text not null,
  phone text not null unique,
  pincode text not null,
  locality text not null,
  region text not null default 'Bangalore City' check (region in ('Bangalore City', 'Bengaluru Rural')),
  pin_hash text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_auth_user on profiles(auth_user_id) where auth_user_id is not null;

create table if not exists stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references profiles(id) on delete cascade,
  name text not null,
  category text not null check (category in ('Grocery', 'Pharma', 'Hardware', 'Clothing', 'Electronics', 'Other')),
  locality text not null,
  region text not null default 'Bangalore City' check (region in ('Bangalore City', 'Bengaluru Rural')),
  pincode text not null,
  distance_km numeric(5,2) not null default 0.50 check (distance_km >= 0),
  lat numeric(9,6),
  lng numeric(9,6),
  phone text,
  offer text,
  is_store_of_day boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_stores_region on stores(region);

create table if not exists products (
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

create index if not exists idx_products_store on products(store_id);
create index if not exists idx_products_category on products(category);

create table if not exists cart_items (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references profiles(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  qty int not null check (qty > 0),
  created_at timestamptz not null default now(),
  unique (customer_id, product_id)
);

create index if not exists idx_cart_customer on cart_items(customer_id);
create index if not exists idx_cart_product on cart_items(product_id);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  store_id uuid not null references stores(id),
  customer_id uuid not null references profiles(id),
  total numeric(10,2) not null check (total >= 0),
  discount_amount numeric(10,2) not null default 0 check (discount_amount >= 0),
  coins_redeemed int not null default 0 check (coins_redeemed >= 0),
  mode text not null check (mode in ('Pickup', 'Delivery')),
  address text not null default '',
  payment_method text not null default 'COD'
    check (payment_method in ('Credit Card', 'Debit Card', 'COD', 'UPI')),
  payment_status text not null default 'Pending'
    check (payment_status in ('Pending', 'Paid', 'Refunded')),
  payment_reference text,
  status text not null default 'Pending'
    check (status in ('Pending', 'Accepted', 'Rejected', 'Ready', 'Completed', 'Cancelled')),
  rejection_reason text,
  points_earned int not null default 0 check (points_earned >= 0),
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_orders_store_status on orders(store_id, status);
create index if not exists idx_orders_customer on orders(customer_id, created_at desc);
create index if not exists idx_orders_idempotency on orders(customer_id, idempotency_key);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  product_name text not null,
  variant text not null default '1 unit',
  qty int not null check (qty > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0)
);

create index if not exists idx_order_items_order on order_items(order_id);
create index if not exists idx_order_items_product on order_items(product_id);

create table if not exists requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references profiles(id) on delete cascade,
  item_name text not null,
  category text not null,
  locality text not null,
  notes text not null default '',
  status text not null default 'Open' check (status in ('Open', 'Fulfilled', 'Closed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_requests_customer on requests(customer_id);

create table if not exists request_replies (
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

create index if not exists idx_request_replies_store on request_replies(store_id);

create table if not exists loyalty_rewards (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  points_cost int not null check (points_cost > 0),
  discount_value numeric(10,2) not null check (discount_value >= 0),
  active boolean not null default true
);

create table if not exists loyalty_ledger (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references profiles(id) on delete cascade,
  order_id uuid references orders(id) on delete set null,
  reward_id uuid references loyalty_rewards(id) on delete set null,
  points_delta int not null,
  kind text not null check (kind in ('EARNED', 'REDEEMED', 'ADJUSTED')),
  description text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_loyalty_customer on loyalty_ledger(customer_id, created_at desc);
create index if not exists idx_loyalty_order on loyalty_ledger(order_id);
create index if not exists idx_loyalty_reward on loyalty_ledger(reward_id);

create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles(id) on delete cascade,
  role text not null check (role in ('customer', 'retailer')),
  rating int not null check (rating between 1 and 5),
  category text not null,
  region text not null default 'Bangalore City',
  comment text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_feedback_profile on feedback(profile_id, created_at desc);

-- Atomic stock reservation guard (prevents overselling and negative quantity abuse)
create or replace function reserve_product_stock(p_product_id uuid, p_qty int)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_updated uuid;
begin
  if p_qty is null or p_qty <= 0 then
    raise exception 'Quantity must be positive';
  end if;

  update public.products
     set reserved = reserved + p_qty,
         updated_at = now()
   where id = p_product_id
     and available = true
     and (stock - reserved) >= p_qty
  returning id into v_updated;

  return v_updated is not null;
end;
$$;

-- Atomic release on reject/cancel
create or replace function release_product_stock(p_product_id uuid, p_qty int)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_updated uuid;
begin
  if p_qty is null or p_qty <= 0 then
    raise exception 'Quantity must be positive';
  end if;

  update public.products
     set reserved = reserved - p_qty,
         updated_at = now()
   where id = p_product_id
     and reserved >= p_qty
  returning id into v_updated;

  return v_updated is not null;
end;
$$;

-- Atomic deduction when retailer accepts an order
create or replace function deduct_reserved_stock(p_product_id uuid, p_qty int)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_updated uuid;
begin
  if p_qty is null or p_qty <= 0 then
    raise exception 'Quantity must be positive';
  end if;

  update public.products
     set reserved = reserved - p_qty,
         stock = stock - p_qty,
         sales_count = sales_count + p_qty,
         updated_at = now()
   where id = p_product_id
     and reserved >= p_qty
     and stock >= p_qty
  returning id into v_updated;

  return v_updated is not null;
end;
$$;
