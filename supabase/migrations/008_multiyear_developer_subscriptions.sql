-- LOCALLOOP Phase 7: Multi-Year Shop Owner Plans & Developer Subscription Console
-- Compatible with PostgreSQL 16+ / Supabase and PGlite

DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS %I', c.conname);
  END LOOP;

  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('retailer', 'customer', 'developer'));

  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.subscription_plans'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) LIKE '%billing_period%'
        OR pg_get_constraintdef(oid) LIKE '%duration_months%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.subscription_plans DROP CONSTRAINT IF EXISTS %I', c.conname);
  END LOOP;

  ALTER TABLE public.subscription_plans
    ADD CONSTRAINT subscription_plans_billing_period_check
    CHECK (billing_period IN ('Monthly', 'Annual', '2-Year', '3-Year'));

  ALTER TABLE public.subscription_plans
    ADD CONSTRAINT subscription_plans_duration_months_check
    CHECK (duration_months IN (1, 12, 24, 36));

  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.retailer_subscriptions'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%billing_period%'
  LOOP
    EXECUTE format('ALTER TABLE public.retailer_subscriptions DROP CONSTRAINT IF EXISTS %I', c.conname);
  END LOOP;

  ALTER TABLE public.retailer_subscriptions
    ADD CONSTRAINT retailer_subscriptions_billing_period_check
    CHECK (billing_period IN ('Monthly', 'Annual', '2-Year', '3-Year'));
END $$;

ALTER TABLE public.subscription_plans
  ADD COLUMN IF NOT EXISTS discount_percent int NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 90),
  ADD COLUMN IF NOT EXISTS duration_years int NOT NULL DEFAULT 0 CHECK (duration_years >= 0);

UPDATE public.subscription_plans
SET duration_years = CASE WHEN duration_months >= 12 THEN duration_months / 12 ELSE 0 END,
    discount_percent = CASE
      WHEN code = 'standard-annual' OR code = 'premium-annual' THEN 17
      WHEN code = 'standard-2yr' OR code = 'premium-2yr' THEN 15
      WHEN code = 'standard-3yr' OR code = 'premium-3yr' THEN 25
      ELSE discount_percent
    END;

ALTER TABLE public.retailer_subscriptions
  ADD COLUMN IF NOT EXISTS assigned_by_profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_retailer_subs_assigned_by
  ON public.retailer_subscriptions(assigned_by_profile_id)
  WHERE assigned_by_profile_id IS NOT NULL;

INSERT INTO public.subscription_plans (
  code, name, tier, billing_period, price, duration_months, duration_years, discount_percent,
  max_active_promotions, max_active_group_deals, analytics_enabled, features
) VALUES
  ('standard-2yr', 'Standard Growth (2 Years)', 'Standard', '2-Year', 5083, 24, 2, 15, 3, 5, true, '["Save 15% on 2-year lock-in", "Demand prediction", "3 active promotions", "5 concurrent group deals"]'::jsonb),
  ('standard-3yr', 'Standard Growth (3 Years)', 'Standard', '3-Year', 6728, 36, 3, 25, 3, 5, true, '["Save 25% on 3-year license", "Demand prediction", "3 active promotions", "5 concurrent group deals"]'::jsonb),
  ('premium-2yr', 'Premium Partner (2 Years)', 'Premium', '2-Year', 11883, 24, 2, 15, 10, 15, true, '["Save 15% on 2-year license", "10 promotions", "15 group deals", "Priority Store of the Day"]'::jsonb),
  ('premium-3yr', 'Premium Partner (3 Years)', 'Premium', '3-Year', 15728, 36, 3, 25, 10, 15, true, '["Save 25% on 3-year license", "10 promotions", "15 group deals", "Priority Store of the Day"]'::jsonb)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  tier = EXCLUDED.tier,
  billing_period = EXCLUDED.billing_period,
  price = EXCLUDED.price,
  duration_months = EXCLUDED.duration_months,
  duration_years = EXCLUDED.duration_years,
  discount_percent = EXCLUDED.discount_percent,
  max_active_promotions = EXCLUDED.max_active_promotions,
  max_active_group_deals = EXCLUDED.max_active_group_deals,
  analytics_enabled = EXCLUDED.analytics_enabled,
  features = EXCLUDED.features,
  active = true;
