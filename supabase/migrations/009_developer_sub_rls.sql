-- LOCALLOOP Phase 7 RLS Policies for Developer Role Subscription Inspection

drop policy if exists "retailer_subscriptions_own" on public.retailer_subscriptions;
create policy "retailer_subscriptions_own" on public.retailer_subscriptions
  for select to authenticated
  using (
    exists (select 1 from public.profiles p where p.id = retailer_subscriptions.owner_id and p.auth_user_id = (select auth.uid()))
    or exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.role = 'developer')
  );

drop policy if exists "retailer_subscriptions_developer_write" on public.retailer_subscriptions;
drop policy if exists "retailer_subscriptions_developer_insert" on public.retailer_subscriptions;
create policy "retailer_subscriptions_developer_insert" on public.retailer_subscriptions
  for insert to authenticated
  with check (
    exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.role = 'developer')
  );

drop policy if exists "retailer_subscriptions_developer_update" on public.retailer_subscriptions;
create policy "retailer_subscriptions_developer_update" on public.retailer_subscriptions
  for update to authenticated
  using (
    exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.role = 'developer')
  )
  with check (
    exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.role = 'developer')
  );

drop policy if exists "subscription_invoices_own" on public.subscription_invoices;
create policy "subscription_invoices_own" on public.subscription_invoices
  for select to authenticated
  using (
    exists (select 1 from public.stores s join public.profiles p on p.id = s.owner_id where s.id = subscription_invoices.store_id and p.auth_user_id = (select auth.uid()))
    or exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.role = 'developer')
  );

drop policy if exists "subscription_invoices_developer_insert" on public.subscription_invoices;
create policy "subscription_invoices_developer_insert" on public.subscription_invoices
  for insert to authenticated
  with check (
    exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.role = 'developer')
  );

drop policy if exists "subscription_events_own" on public.subscription_events;
create policy "subscription_events_own" on public.subscription_events
  for select to authenticated
  using (
    exists (
      select 1 from public.retailer_subscriptions rs join public.profiles p on p.id = rs.owner_id
      where rs.id = subscription_events.subscription_id and p.auth_user_id = (select auth.uid())
    )
    or exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.role = 'developer')
  );

drop policy if exists "subscription_events_developer_insert" on public.subscription_events;
create policy "subscription_events_developer_insert" on public.subscription_events
  for insert to authenticated
  with check (
    exists (select 1 from public.profiles p where p.auth_user_id = (select auth.uid()) and p.role = 'developer')
  );
