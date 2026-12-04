
-- Referral system

-- 1) Profiles: referral_code + referred_by + first search tracking
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS referred_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS first_search_at timestamptz;

-- 2) Generator for unique 6-char alphanumeric (uppercase) referral codes
CREATE OR REPLACE FUNCTION public.gen_referral_code()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no confusing 0/O/I/1
  code text;
  i int;
  tries int := 0;
BEGIN
  LOOP
    code := '';
    FOR i IN 1..6 LOOP
      code := code || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE referral_code = code);
    tries := tries + 1;
    IF tries > 20 THEN RAISE EXCEPTION 'referral_code_gen_failed'; END IF;
  END LOOP;
  RETURN code;
END $$;

-- 3) Backfill existing profiles missing code
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT user_id FROM public.profiles WHERE referral_code IS NULL LOOP
    UPDATE public.profiles SET referral_code = public.gen_referral_code() WHERE user_id = r.user_id;
  END LOOP;
END $$;

-- 4) Referrals table — history & reward state
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  code_used text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','rejected')),
  reward_amount numeric(12,2),
  search_id uuid REFERENCES public.pan_searches(id) ON DELETE SET NULL,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own referrals (as referrer or referred)"
  ON public.referrals FOR SELECT TO authenticated
  USING (auth.uid() = referrer_id OR auth.uid() = referred_user_id);

CREATE POLICY "Admins can view all referrals"
  ON public.referrals FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON public.referrals(referrer_id);
CREATE INDEX IF NOT EXISTS idx_referrals_status ON public.referrals(status);

-- 5) Seed default reward amount
INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('referral_reward_amount', to_jsonb(10::numeric), now())
ON CONFLICT (key) DO NOTHING;

-- 6) Updated handle_new_user_profile to capture referral_code + assign own code
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_mobile text := NEW.raw_user_meta_data ->> 'mobile';
  v_name   text := NEW.raw_user_meta_data ->> 'full_name';
  v_ref_in text := upper(NULLIF(btrim(COALESCE(NEW.raw_user_meta_data ->> 'referral_code','')),''));
  v_phone  text;
  v_referrer uuid;
  v_my_code text;
BEGIN
  IF v_mobile IS NOT NULL AND v_mobile ~ '^\d{10}$' THEN
    v_phone := '91' || v_mobile;
  END IF;

  v_my_code := public.gen_referral_code();

  IF v_ref_in IS NOT NULL AND length(v_ref_in) BETWEEN 4 AND 12 THEN
    SELECT user_id INTO v_referrer FROM public.profiles WHERE referral_code = v_ref_in;
    IF v_referrer = NEW.id THEN v_referrer := NULL; END IF;
  END IF;

  INSERT INTO public.profiles(user_id, full_name, phone, referral_code, referred_by)
  VALUES (NEW.id, v_name, v_phone, v_my_code, v_referrer)
  ON CONFLICT (user_id) DO UPDATE
    SET full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
        phone     = COALESCE(EXCLUDED.phone,     public.profiles.phone),
        referral_code = COALESCE(public.profiles.referral_code, EXCLUDED.referral_code),
        referred_by = COALESCE(public.profiles.referred_by, EXCLUDED.referred_by),
        updated_at = now();

  IF v_referrer IS NOT NULL THEN
    INSERT INTO public.referrals(referrer_id, referred_user_id, code_used, status)
    VALUES (v_referrer, NEW.id, v_ref_in, 'pending')
    ON CONFLICT (referred_user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END $$;

-- 7) Referral reward getter / admin setter
CREATE OR REPLACE FUNCTION public.get_referral_reward()
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((value)::text::numeric, 10) FROM public.app_settings WHERE key='referral_reward_amount'
$$;

CREATE OR REPLACE FUNCTION public.admin_set_referral_reward(p_amount numeric)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_amt numeric := ROUND(COALESCE(p_amount,0)::numeric,2);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF v_amt < 0 OR v_amt > 100000 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('referral_reward_amount', to_jsonb(v_amt), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();
  RETURN v_amt;
END $$;

-- 8) Updated pan_search_complete: on first successful search, credit referrer
CREATE OR REPLACE FUNCTION public.pan_search_complete(p_search_id uuid, p_pan text, p_tracking text, p_response jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_ref public.referrals%ROWTYPE;
  v_reward numeric;
  v_ref_txn text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;

  UPDATE public.pan_searches
    SET status='success', pan_number=p_pan, tracking_id=p_tracking,
        response_data=p_response, completed_at=now()
    WHERE id = p_search_id AND user_id = v_user;

  -- Referral reward trigger (only on FIRST successful search for this user)
  SELECT * INTO v_profile FROM public.profiles WHERE user_id = v_user FOR UPDATE;
  IF FOUND AND v_profile.first_search_at IS NULL THEN
    UPDATE public.profiles SET first_search_at = now(), updated_at = now()
      WHERE user_id = v_user;

    IF v_profile.referred_by IS NOT NULL THEN
      SELECT * INTO v_ref FROM public.referrals
        WHERE referred_user_id = v_user FOR UPDATE;
      IF FOUND AND v_ref.status = 'pending' THEN
        v_reward := public.get_referral_reward();
        IF v_reward > 0 THEN
          INSERT INTO public.wallets(user_id, balance) VALUES (v_ref.referrer_id, 0)
            ON CONFLICT (user_id) DO NOTHING;
          UPDATE public.wallets SET balance = balance + v_reward, updated_at = now()
            WHERE user_id = v_ref.referrer_id;
          v_ref_txn := 'REFERRAL:' || v_ref.id::text;
          INSERT INTO public.wallet_transactions(user_id, amount, type, note, ref_txn_id, status)
          VALUES (v_ref.referrer_id, v_reward, 'credit',
                  'Referral bonus (a new user completed first PAN search)',
                  v_ref_txn, 'completed');
        END IF;
        UPDATE public.referrals
          SET status='paid', reward_amount=v_reward, search_id=p_search_id,
              paid_at=now(), updated_at=now()
          WHERE id = v_ref.id;
      END IF;
    END IF;
  END IF;
END $$;

-- 9) Listing helpers (RLS-safe RPCs)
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
    COALESCE((SELECT sum(reward_amount) FROM public.referrals r WHERE r.referrer_id = v_user AND r.status='paid'),0)::numeric;
END $$;

CREATE OR REPLACE FUNCTION public.list_my_referrals()
RETURNS TABLE(id uuid, referred_name text, referred_email text, status text,
              reward_amount numeric, created_at timestamptz, paid_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;
  RETURN QUERY
  SELECT r.id,
         COALESCE(p.full_name, '')::text,
         COALESCE(u.email, '')::text,
         r.status, r.reward_amount, r.created_at, r.paid_at
    FROM public.referrals r
    LEFT JOIN public.profiles p ON p.user_id = r.referred_user_id
    LEFT JOIN auth.users u ON u.id = r.referred_user_id
    WHERE r.referrer_id = v_user
    ORDER BY r.created_at DESC
    LIMIT 200;
END $$;
