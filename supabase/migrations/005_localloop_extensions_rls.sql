-- LOCALLOOP v3 Extensions RLS Policies

alter table public.customer_saved_products enable row level security;
alter table public.customer_recent_searches enable row level security;
alter table public.brands enable row level security;
alter table public.brand_locations enable row level security;
alter table public.promotions enable row level security;
alter table public.group_deals enable row level security;
alter table public.group_deal_participants enable row level security;
alter table public.phone_callbacks enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.retailer_subscriptions enable row level security;
alter table public.subscription_invoices enable row level security;
alter table public.subscription_events enable row level security;
alter table public.platform_settings enable row level security;
alter table public.platform_ledger enable row level security;
alter table public.retailer_settlements enable row level security;

-- Saved items & recent searches: customer owns their rows
drop policy if exists "saved_products_own" on public.customer_saved_products;
create policy "saved_products_own" on public.customer_saved_products
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = customer_saved_products.customer_id and p.auth_user_id = (select auth.uid())))
  with check (exists (select 1 from public.profiles p where p.id = customer_saved_products.customer_id and p.auth_user_id = (select auth.uid())));

drop policy if exists "recent_searches_own" on public.customer_recent_searches;
create policy "recent_searches_own" on public.customer_recent_searches
  for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = customer_recent_searches.customer_id and p.auth_user_id = (select auth.uid())))
  with check (exists (select 1 from public.profiles p where p.id = customer_recent_searches.customer_id and p.auth_user_id = (select auth.uid())));

-- Brands & branches: public read active, owner modify
drop policy if exists "brands_select_all" on public.brands;
create policy "brands_select_all" on public.brands for select to anon, authenticated using (true);

drop policy if exists "brands_owner_write" on public.brands;
drop policy if exists "brands_owner_insert" on public.brands;
create policy "brands_owner_insert" on public.brands
  for insert to authenticated
  with check (exists (select 1 from public.profiles p where p.id = brands.owner_id and p.auth_user_id = (select auth.uid())));

drop policy if exists "brands_owner_update" on public.brands;
create policy "brands_owner_update" on public.brands
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = brands.owner_id and p.auth_user_id = (select auth.uid())))
  with check (exists (select 1 from public.profiles p where p.id = brands.owner_id and p.auth_user_id = (select auth.uid())));

drop policy if exists "brands_owner_delete" on public.brands;
create policy "brands_owner_delete" on public.brands
  for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = brands.owner_id and p.auth_user_id = (select auth.uid())));

drop policy if exists "brand_locations_select_all" on public.brand_locations;
create policy "brand_locations_select_all" on public.brand_locations for select to anon, authenticated using (true);

drop policy if exists "brand_locations_owner_write" on public.brand_locations;
drop policy if exists "brand_locations_owner_insert" on public.brand_locations;
create policy "brand_locations_owner_insert" on public.brand_locations
  for insert to authenticated
  with check (
    exists (
      select 1 from public.brands b
      join public.profiles p on p.id = b.owner_id
      where b.id = brand_locations.brand_id and p.auth_user_id = (select auth.uid())
    )
  );

drop policy if exists "brand_locations_owner_update" on public.brand_locations;
create policy "brand_locations_owner_update" on public.brand_locations
  for update to authenticated
  using (
    exists (
      select 1 from public.brands b
      join public.profiles p on p.id = b.owner_id
      where b.id = brand_locations.brand_id and p.auth_user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.brands b
      join public.profiles p on p.id = b.owner_id
      where b.id = brand_locations.brand_id and p.auth_user_id = (select auth.uid())
    )
  );

drop policy if exists "brand_locations_owner_delete" on public.brand_locations;
create policy "brand_locations_owner_delete" on public.brand_locations
  for delete to authenticated
  using (
    exists (
      select 1 from public.brands b
      join public.profiles p on p.id = b.owner_id
      where b.id = brand_locations.brand_id and p.auth_user_id = (select auth.uid())
    )
  );

-- Promotions: public read active, retailer manage own store
drop policy if exists "promotions_select_eligible" on public.promotions;
create policy "promotions_select_eligible" on public.promotions
  for select to anon, authenticated
  using (status = 'Active' or exists (
    select 1 from public.stores s join public.profiles p on p.id = s.owner_id
    where s.id = promotions.store_id and p.auth_user_id = (select auth.uid())
  ));

drop policy if exists "promotions_owner_write" on public.promotions;
drop policy if exists "promotions_owner_insert" on public.promotions;
create policy "promotions_owner_insert" on public.promotions
  for insert to authenticated
  with check (exists (
    select 1 from public.stores s join public.profiles p on p.id = s.owner_id
    where s.id = promotions.store_id and p.auth_user_id = (select auth.uid())
  ));

drop policy if exists "promotions_owner_update" on public.promotions;
create policy "promotions_owner_update" on public.promotions
  for update to authenticated
  using (exists (
    select 1 from public.stores s join public.profiles p on p.id = s.owner_id
    where s.id = promotions.store_id and p.auth_user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.stores s join public.profiles p on p.id = s.owner_id
    where s.id = promotions.store_id and p.auth_user_id = (select auth.uid())
  ));

drop policy if exists "promotions_owner_delete" on public.promotions;
create policy "promotions_owner_delete" on public.promotions
  for delete to authenticated
  using (exists (
    select 1 from public.stores s join public.profiles p on p.id = s.owner_id
    where s.id = promotions.store_id and p.auth_user_id = (select auth.uid())
  ));

-- Group deals: public read, retailer owner manage, customer join own participation
drop policy if exists "group_deals_select_all" on public.group_deals;
create policy "group_deals_select_all" on public.group_deals for select to anon, authenticated using (true);

drop policy if exists "group_deals_owner_write" on public.group_deals;
drop policy if exists "group_deals_owner_insert" on public.group_deals;
create policy "group_deals_owner_insert" on public.group_deals
  for insert to authenticated
  with check (exists (
    select 1 from public.stores s join public.profiles p on p.id = s.owner_id
    where s.id = group_deals.store_id and p.auth_user_id = (select auth.uid())
  ));

drop policy if exists "group_deals_owner_update" on public.group_deals;
create policy "group_deals_owner_update" on public.group_deals
  for update to authenticated
  using (exists (
    select 1 from public.stores s join public.profiles p on p.id = s.owner_id
    where s.id = group_deals.store_id and p.auth_user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.stores s join public.profiles p on p.id = s.owner_id
    where s.id = group_deals.store_id and p.auth_user_id = (select auth.uid())
  ));

drop policy if exists "group_deals_owner_delete" on public.group_deals;
create policy "group_deals_owner_delete" on public.group_deals
  for delete to authenticated
  using (exists (
    select 1 from public.stores s join public.profiles p on p.id = s.owner_id
    where s.id = group_deals.store_id and p.auth_user_id = (select auth.uid())
  ));

drop policy if exists "deal_participants_own" on public.group_deal_participants;
create policy "deal_participants_own" on public.group_deal_participants
  for all to authenticated
  using (exists (
    select 1 from public.profiles p where p.id = group_deal_participants.customer_id and p.auth_user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.profiles p where p.id = group_deal_participants.customer_id and p.auth_user_id = (select auth.uid())
  ));

-- Phone callbacks: customer creates/sees own, store owner sees own store
drop policy if exists "phone_callbacks_participant" on public.phone_callbacks;
create policy "phone_callbacks_participant" on public.phone_callbacks
  for all to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = phone_callbacks.customer_id and p.auth_user_id = (select auth.uid()))
    or exists (select 1 from public.stores s join public.profiles p on p.id = s.owner_id where s.id = phone_callbacks.store_id and p.auth_user_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.profiles p where p.id = phone_callbacks.customer_id and p.auth_user_id = (select auth.uid()))
  );

-- Subscriptions, plans, invoices, events, platform settings & billing ledgers
drop policy if exists "subscription_plans_select_all" on public.subscription_plans;
create policy "subscription_plans_select_all" on public.subscription_plans for select to anon, authenticated using (true);

drop policy if exists "platform_settings_select_all" on public.platform_settings;
create policy "platform_settings_select_all" on public.platform_settings for select to authenticated using (true);

drop policy if exists "retailer_subscriptions_own" on public.retailer_subscriptions;
create policy "retailer_subscriptions_own" on public.retailer_subscriptions
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = retailer_subscriptions.owner_id and p.auth_user_id = (select auth.uid())));

drop policy if exists "subscription_invoices_own" on public.subscription_invoices;
create policy "subscription_invoices_own" on public.subscription_invoices
  for select to authenticated
  using (exists (select 1 from public.stores s join public.profiles p on p.id = s.owner_id where s.id = subscription_invoices.store_id and p.auth_user_id = (select auth.uid())));

drop policy if exists "subscription_events_own" on public.subscription_events;
create policy "subscription_events_own" on public.subscription_events
  for select to authenticated
  using (exists (
    select 1 from public.retailer_subscriptions rs join public.profiles p on p.id = rs.owner_id
    where rs.id = subscription_events.subscription_id and p.auth_user_id = (select auth.uid())
  ));

drop policy if exists "platform_ledger_own" on public.platform_ledger;
create policy "platform_ledger_own" on public.platform_ledger
  for select to authenticated
  using (exists (select 1 from public.stores s join public.profiles p on p.id = s.owner_id where s.id = platform_ledger.store_id and p.auth_user_id = (select auth.uid())));

drop policy if exists "retailer_settlements_own" on public.retailer_settlements;
create policy "retailer_settlements_own" on public.retailer_settlements
  for select to authenticated
  using (exists (select 1 from public.stores s join public.profiles p on p.id = s.owner_id where s.id = retailer_settlements.store_id and p.auth_user_id = (select auth.uid())));
