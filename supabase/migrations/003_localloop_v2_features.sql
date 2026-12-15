-- LOCALLOOP v2 Features Migration (Bangalore City / Bengaluru Rural, Payment Gateway, Loyalty Coins, Feedback)

alter table public.profiles
  add column if not exists region text not null default 'Bangalore City'
  check (region in ('Bangalore City', 'Bengaluru Rural'));

alter table public.stores
  add column if not exists region text not null default 'Bangalore City'
  check (region in ('Bangalore City', 'Bengaluru Rural'));

create index if not exists idx_stores_region on public.stores(region);

alter table public.orders
  add column if not exists discount_amount numeric(10,2) not null default 0 check (discount_amount >= 0),
  add column if not exists coins_redeemed int not null default 0 check (coins_redeemed >= 0),
  add column if not exists payment_method text not null default 'COD'
    check (payment_method in ('Credit Card', 'Debit Card', 'COD', 'UPI')),
  add column if not exists payment_status text not null default 'Pending'
    check (payment_status in ('Pending', 'Paid', 'Refunded')),
  add column if not exists payment_reference text;

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('customer', 'retailer')),
  rating int not null check (rating between 1 and 5),
  category text not null,
  region text not null default 'Bangalore City',
  comment text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_feedback_profile on public.feedback(profile_id, created_at desc);

alter table public.feedback enable row level security;

drop policy if exists "feedback_select_own" on public.feedback;
create policy "feedback_select_own" on public.feedback
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = feedback.profile_id and p.auth_user_id = (select auth.uid())
    )
  );

drop policy if exists "feedback_insert_own" on public.feedback;
create policy "feedback_insert_own" on public.feedback
  for insert to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = feedback.profile_id and p.auth_user_id = (select auth.uid())
    )
  );
