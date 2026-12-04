CREATE OR REPLACE FUNCTION public.get_my_referral_summary()
RETURNS TABLE(code text, reward_amount numeric, total_signups bigint, total_paid bigint,
              total_pending bigint, total_earned numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;
  RETURN QUERY
  SELECT
    (SELECT p.referral_code FROM public.profiles p WHERE p.user_id = v_user),
    public.get_referral_reward(),
    COALESCE((SELECT count(*) FROM public.referrals r WHERE r.referrer_id = v_user),0),
    COALESCE((SELECT count(*) FROM public.referrals r WHERE r.referrer_id = v_user AND r.status='paid'),0),
    COALESCE((SELECT count(*) FROM public.referrals r WHERE r.referrer_id = v_user AND r.status='pending'),0),
    COALESCE((SELECT sum(r.reward_amount) FROM public.referrals r WHERE r.referrer_id = v_user AND r.status='paid'),0)::numeric;
END $$;