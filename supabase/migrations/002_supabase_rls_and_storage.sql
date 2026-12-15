-- LOCALLOOP Supabase Row Level Security & Storage Bucket Policies
-- Uses (select auth.uid()) InitPlan optimization and explicit role targets.

alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.products enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.requests enable row level security;
alter table public.request_replies enable row level security;
alter table public.loyalty_rewards enable row level security;
alter table public.loyalty_ledger enable row level security;
alter table public.feedback enable row level security;

-- Profiles: authenticated users read and update only their own profile
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = auth_user_id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = auth_user_id)
  with check ((select auth.uid()) = auth_user_id);

-- Stores: public read, retailer owner modify
create policy "stores_select_all" on public.stores
  for select to anon, authenticated
  using (true);

create policy "stores_owner_insert" on public.stores
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = stores.owner_id and p.auth_user_id = (select auth.uid()) and p.role = 'retailer'
    )
  );

create policy "stores_owner_update" on public.stores
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = stores.owner_id and p.auth_user_id = (select auth.uid()) and p.role = 'retailer'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = stores.owner_id and p.auth_user_id = (select auth.uid()) and p.role = 'retailer'
    )
  );

create policy "stores_owner_delete" on public.stores
  for delete to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = stores.owner_id and p.auth_user_id = (select auth.uid()) and p.role = 'retailer'
    )
  );

-- Products: public read, store owner write
create policy "products_select_all" on public.products
  for select to anon, authenticated
  using (true);

create policy "products_owner_insert" on public.products
  for insert to authenticated
  with check (
    exists (
      select 1 from public.stores s
      join public.profiles p on p.id = s.owner_id
      where s.id = products.store_id and p.auth_user_id = (select auth.uid()) and p.role = 'retailer'
    )
  );

create policy "products_owner_update" on public.products
  for update to authenticated
  using (
    exists (
      select 1 from public.stores s
      join public.profiles p on p.id = s.owner_id
      where s.id = products.store_id and p.auth_user_id = (select auth.uid()) and p.role = 'retailer'
    )
  )
  with check (
    exists (
      select 1 from public.stores s
      join public.profiles p on p.id = s.owner_id
      where s.id = products.store_id and p.auth_user_id = (select auth.uid()) and p.role = 'retailer'
    )
  );

create policy "products_owner_delete" on public.products
  for delete to authenticated
  using (
    exists (
      select 1 from public.stores s
      join public.profiles p on p.id = s.owner_id
      where s.id = products.store_id and p.auth_user_id = (select auth.uid()) and p.role = 'retailer'
    )
  );

-- Cart items: customer owns their cart
create policy "cart_customer_select" on public.cart_items
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = cart_items.customer_id and p.auth_user_id = (select auth.uid())
    )
  );

create policy "cart_customer_insert" on public.cart_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = cart_items.customer_id and p.auth_user_id = (select auth.uid())
    )
  );

create policy "cart_customer_update" on public.cart_items
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = cart_items.customer_id and p.auth_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = cart_items.customer_id and p.auth_user_id = (select auth.uid())
    )
  );

create policy "cart_customer_delete" on public.cart_items
  for delete to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = cart_items.customer_id and p.auth_user_id = (select auth.uid())
    )
  );

-- Orders: customer reads own orders, retailer reads own store orders
create policy "orders_select_participant" on public.orders
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = orders.customer_id and p.auth_user_id = (select auth.uid())
    )
    or exists (
      select 1 from public.stores s
      join public.profiles p on p.id = s.owner_id
      where s.id = orders.store_id and p.auth_user_id = (select auth.uid())
    )
  );

create policy "order_items_select_participant" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      join public.profiles c on c.id = o.customer_id
      where o.id = order_items.order_id and c.auth_user_id = (select auth.uid())
    )
    or exists (
      select 1 from public.orders o
      join public.stores s on s.id = o.store_id
      join public.profiles r on r.id = s.owner_id
      where o.id = order_items.order_id and r.auth_user_id = (select auth.uid())
    )
  );

-- Requests & replies
create policy "requests_select_authenticated" on public.requests
  for select to authenticated
  using (true);

create policy "requests_customer_insert" on public.requests
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = requests.customer_id and p.auth_user_id = (select auth.uid()) and p.role = 'customer'
    )
  );

create policy "replies_select_authenticated" on public.request_replies
  for select to authenticated
  using (true);

-- Loyalty: rewards public read, ledger customer own read
create policy "rewards_select_all" on public.loyalty_rewards
  for select to anon, authenticated
  using (active = true);

create policy "loyalty_ledger_own" on public.loyalty_ledger
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = loyalty_ledger.customer_id and p.auth_user_id = (select auth.uid())
    )
  );

create policy "feedback_select_own" on public.feedback
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = feedback.profile_id and p.auth_user_id = (select auth.uid())
    )
  );

create policy "feedback_insert_own" on public.feedback
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = feedback.profile_id and p.auth_user_id = (select auth.uid())
    )
  );

-- Public bucket for product photos
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "product_images_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'product-images');

create policy "product_images_auth_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images');

create policy "product_images_auth_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images')
  with check (bucket_id = 'product-images');
