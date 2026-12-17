-- LOCALLOOP Phase 5: Invite & Referral Code System (Up to 200 Coins on 1st Order)
-- Compatible with PostgreSQL 16+ / Supabase and PGlite

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referral_code text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_referral_code
  ON profiles(UPPER(referral_code))
  WHERE referral_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS customer_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  referee_id uuid NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  code_used text NOT NULL,
  status text NOT NULL DEFAULT 'Registered'
    CHECK (status IN ('Registered', 'PendingOrder', 'Awarded')),
  qualifying_order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  referee_bonus_coins int NOT NULL DEFAULT 0 CHECK (referee_bonus_coins >= 0 AND referee_bonus_coins <= 200),
  referrer_bonus_coins int NOT NULL DEFAULT 0 CHECK (referrer_bonus_coins >= 0),
  awarded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT customer_referrals_no_self CHECK (referrer_id <> referee_id)
);

CREATE INDEX IF NOT EXISTS idx_customer_referrals_referrer
  ON customer_referrals(referrer_id);

CREATE INDEX IF NOT EXISTS idx_customer_referrals_order
  ON customer_referrals(qualifying_order_id)
  WHERE qualifying_order_id IS NOT NULL;
