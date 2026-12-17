-- LOCALLOOP Phase 5: Referral RLS Policy

ALTER TABLE public.customer_referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "customer_referrals_select_participant" ON public.customer_referrals;
CREATE POLICY "customer_referrals_select_participant" ON public.customer_referrals
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE (p.id = customer_referrals.referrer_id OR p.id = customer_referrals.referee_id)
        AND p.auth_user_id = (select auth.uid())
    )
  );
