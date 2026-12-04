
-- ============ 1) profiles: extra signals ============
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS signup_ip inet,
  ADD COLUMN IF NOT EXISTS signup_device_fingerprint text,
  ADD COLUMN IF NOT EXISTS signup_user_agent text,
  ADD COLUMN IF NOT EXISTS email_domain text,
  ADD COLUMN IF NOT EXISTS first_search_ip inet,
  ADD COLUMN IF NOT EXISTS first_search_device_fingerprint text;

CREATE INDEX IF NOT EXISTS idx_profiles_signup_ip ON public.profiles(signup_ip);
CREATE INDEX IF NOT EXISTS idx_profiles_signup_device_fp ON public.profiles(signup_device_fingerprint);
CREATE INDEX IF NOT EXISTS idx_profiles_email_domain ON public.profiles(email_domain);
CREATE INDEX IF NOT EXISTS idx_profiles_phone ON public.profiles(phone);

-- ============ 2) blocklist ============
CREATE TABLE IF NOT EXISTS public.referral_blocklist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('email_domain','email','phone','ip','device_fp')),
  value text NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  UNIQUE (kind, value)
);
GRANT SELECT ON public.referral_blocklist TO authenticated;
GRANT ALL ON public.referral_blocklist TO service_role;
ALTER TABLE public.referral_blocklist ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins manage blocklist" ON public.referral_blocklist;
CREATE POLICY "admins manage blocklist" ON public.referral_blocklist
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'admin'));

-- ============ 3) audit ============
CREATE TABLE IF NOT EXISTS public.referral_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid,
  referred_user_id uuid,
  decision text NOT NULL CHECK (decision IN ('paid','rejected')),
  reason text,
  signals jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.referral_attempts TO authenticated;
GRANT ALL ON public.referral_attempts TO service_role;
ALTER TABLE public.referral_attempts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admins read attempts" ON public.referral_attempts;
CREATE POLICY "admins read attempts" ON public.referral_attempts
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(),'admin'));
CREATE INDEX IF NOT EXISTS idx_referral_attempts_referrer ON public.referral_attempts(referrer_id, created_at DESC);

-- ============ 4) defaults ============
INSERT INTO public.app_settings(key, value, updated_at) VALUES
  ('ref_max_per_day', to_jsonb(5::int), now()),
  ('ref_max_per_month', to_jsonb(30::int), now()),
  ('ref_max_signups_per_ip_30d', to_jsonb(3::int), now()),
  ('ref_min_signup_to_search_sec', to_jsonb(30::int), now())
ON CONFLICT (key) DO NOTHING;

-- ============ 5) seed disposable email domains ============
INSERT INTO public.referral_blocklist(kind, value, reason) VALUES
  ('email_domain','mailinator.com','disposable'),
  ('email_domain','tempmail.com','disposable'),
  ('email_domain','temp-mail.org','disposable'),
  ('email_domain','temp-mail.io','disposable'),
  ('email_domain','guerrillamail.com','disposable'),
  ('email_domain','guerrillamail.net','disposable'),
  ('email_domain','guerrillamail.org','disposable'),
  ('email_domain','sharklasers.com','disposable'),
  ('email_domain','10minutemail.com','disposable'),
  ('email_domain','10minutemail.net','disposable'),
  ('email_domain','20minutemail.com','disposable'),
  ('email_domain','yopmail.com','disposable'),
  ('email_domain','yopmail.net','disposable'),
  ('email_domain','trashmail.com','disposable'),
  ('email_domain','trashmail.net','disposable'),
  ('email_domain','dispostable.com','disposable'),
  ('email_domain','getnada.com','disposable'),
  ('email_domain','nada.email','disposable'),
  ('email_domain','maildrop.cc','disposable'),
  ('email_domain','mailnesia.com','disposable'),
  ('email_domain','mintemail.com','disposable'),
  ('email_domain','throwawaymail.com','disposable'),
  ('email_domain','fakeinbox.com','disposable'),
  ('email_domain','mailcatch.com','disposable'),
  ('email_domain','spamgourmet.com','disposable'),
  ('email_domain','mohmal.com','disposable'),
  ('email_domain','tempinbox.com','disposable'),
  ('email_domain','emailondeck.com','disposable'),
  ('email_domain','mytemp.email','disposable'),
  ('email_domain','tmpmail.org','disposable'),
  ('email_domain','tmpmail.net','disposable'),
  ('email_domain','grr.la','disposable'),
  ('email_domain','spam4.me','disposable'),
  ('email_domain','spamex.com','disposable'),
  ('email_domain','tempr.email','disposable'),
  ('email_domain','discard.email','disposable'),
  ('email_domain','discardmail.com','disposable'),
  ('email_domain','wegwerfemail.de','disposable'),
  ('email_domain','tempemail.net','disposable'),
  ('email_domain','tempemail.com','disposable'),
  ('email_domain','fake-mail.com','disposable'),
  ('email_domain','burnermail.io','disposable'),
  ('email_domain','mail-temporaire.fr','disposable'),
  ('email_domain','jetable.org','disposable'),
  ('email_domain','meltmail.com','disposable'),
  ('email_domain','my10minutemail.com','disposable'),
  ('email_domain','minuteinbox.com','disposable'),
  ('email_domain','tempmailaddress.com','disposable'),
  ('email_domain','tempmail.plus','disposable'),
  ('email_domain','tempmailo.com','disposable'),
  ('email_domain','luxusmail.org','disposable'),
  ('email_domain','mailpoof.com','disposable'),
  ('email_domain','byom.de','disposable'),
  ('email_domain','dropmail.me','disposable'),
  ('email_domain','rootfest.net','disposable'),
  ('email_domain','spambox.us','disposable'),
  ('email_domain','crazymailing.com','disposable'),
  ('email_domain','altmails.com','disposable'),
  ('email_domain','disposablemail.com','disposable'),
  ('email_domain','emailfake.com','disposable'),
  ('email_domain','tempail.com','disposable'),
  ('email_domain','vomoto.com','disposable'),
  ('email_domain','tempmail.dev','disposable'),
  ('email_domain','mail.tm','disposable'),
  ('email_domain','mail.gw','disposable'),
  ('email_domain','onetimeemail.net','disposable'),
  ('email_domain','tempmailbox.com','disposable')
ON CONFLICT (kind, value) DO NOTHING;

-- ============ 6) record_signup_context ============
CREATE OR REPLACE FUNCTION public.record_signup_context(
  p_device_fp text, p_user_agent text, p_ip text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;
  UPDATE public.profiles
    SET signup_device_fingerprint = COALESCE(signup_device_fingerprint, NULLIF(p_device_fp,'')),
        signup_user_agent = COALESCE(signup_user_agent, NULLIF(p_user_agent,'')),
        signup_ip = COALESCE(signup_ip,
                             CASE WHEN p_ip IS NULL OR p_ip='' THEN NULL ELSE p_ip::inet END),
        updated_at = now()
    WHERE user_id = v_user;
END $$;
REVOKE ALL ON FUNCTION public.record_signup_context(text,text,text) FROM public;
GRANT EXECUTE ON FUNCTION public.record_signup_context(text,text,text) TO authenticated;

-- ============ 7) ensure email_domain backfilled on existing users via trigger updates only ============
-- (no broad data write here)

-- ============ 8) updated handle_new_user_profile: store email_domain, reject self-referral and blocked-domain referrers ============
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_mobile text := NEW.raw_user_meta_data ->> 'mobile';
  v_name   text := NEW.raw_user_meta_data ->> 'full_name';
  v_ref_in text := upper(NULLIF(btrim(COALESCE(NEW.raw_user_meta_data ->> 'referral_code','')),''));
  v_phone  text;
  v_referrer uuid;
  v_my_code text;
  v_email_domain text;
BEGIN
  IF v_mobile IS NOT NULL AND v_mobile ~ '^\d{10}$' THEN
    v_phone := '91' || v_mobile;
  END IF;
  v_email_domain := lower(split_part(COALESCE(NEW.email,''), '@', 2));
  v_my_code := public.gen_referral_code();

  IF v_ref_in IS NOT NULL AND length(v_ref_in) BETWEEN 4 AND 12 THEN
    SELECT user_id INTO v_referrer FROM public.profiles WHERE referral_code = v_ref_in;
    IF v_referrer = NEW.id THEN v_referrer := NULL; END IF;
  END IF;

  INSERT INTO public.profiles(user_id, full_name, phone, referral_code, referred_by, email_domain)
  VALUES (NEW.id, v_name, v_phone, v_my_code, v_referrer, NULLIF(v_email_domain,''))
  ON CONFLICT (user_id) DO UPDATE
    SET full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
        phone     = COALESCE(EXCLUDED.phone,     public.profiles.phone),
        referral_code = COALESCE(public.profiles.referral_code, EXCLUDED.referral_code),
        referred_by = COALESCE(public.profiles.referred_by, EXCLUDED.referred_by),
        email_domain = COALESCE(public.profiles.email_domain, EXCLUDED.email_domain),
        updated_at = now();

  IF v_referrer IS NOT NULL THEN
    INSERT INTO public.referrals(referrer_id, referred_user_id, code_used, status)
    VALUES (v_referrer, NEW.id, v_ref_in, 'pending')
    ON CONFLICT (referred_user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END $$;

-- ============ 9) updated pan_search_complete with guard chain ============
CREATE OR REPLACE FUNCTION public.pan_search_complete(
  p_search_id uuid, p_pan text, p_tracking text, p_response jsonb,
  p_device_fp text DEFAULT NULL, p_ip text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_ref public.referrals%ROWTYPE;
  v_reward numeric;
  v_ref_txn text;
  v_first_search boolean := false;

  v_referrer_profile public.profiles%ROWTYPE;
  v_referrer_email text;
  v_user_email text;

  v_max_day int;
  v_max_month int;
  v_max_per_ip int;
  v_min_delay int;

  v_reject_reason text := NULL;
  v_signals jsonb := '{}'::jsonb;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;

  UPDATE public.pan_searches
    SET status='success', pan_number=p_pan, tracking_id=p_tracking,
        response_data=p_response, completed_at=now()
    WHERE id = p_search_id AND user_id = v_user;

  SELECT * INTO v_profile FROM public.profiles WHERE user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  -- Capture first-search context (IP / device_fp)
  IF v_profile.first_search_at IS NULL THEN
    v_first_search := true;
    UPDATE public.profiles
      SET first_search_at = now(),
          first_search_device_fingerprint = NULLIF(p_device_fp,''),
          first_search_ip = CASE WHEN p_ip IS NULL OR p_ip='' THEN NULL ELSE p_ip::inet END,
          updated_at = now()
      WHERE user_id = v_user;
  END IF;

  IF NOT v_first_search THEN RETURN; END IF;
  IF v_profile.referred_by IS NULL THEN RETURN; END IF;

  SELECT * INTO v_ref FROM public.referrals WHERE referred_user_id = v_user FOR UPDATE;
  IF NOT FOUND OR v_ref.status <> 'pending' THEN RETURN; END IF;

  -- Load thresholds
  SELECT COALESCE((value)::text::int, 5)  INTO v_max_day    FROM public.app_settings WHERE key='ref_max_per_day';
  SELECT COALESCE((value)::text::int, 30) INTO v_max_month  FROM public.app_settings WHERE key='ref_max_per_month';
  SELECT COALESCE((value)::text::int, 3)  INTO v_max_per_ip FROM public.app_settings WHERE key='ref_max_signups_per_ip_30d';
  SELECT COALESCE((value)::text::int, 30) INTO v_min_delay  FROM public.app_settings WHERE key='ref_min_signup_to_search_sec';

  SELECT * INTO v_referrer_profile FROM public.profiles WHERE user_id = v_ref.referrer_id;
  SELECT email::text INTO v_referrer_email FROM auth.users WHERE id = v_ref.referrer_id;
  SELECT email::text INTO v_user_email     FROM auth.users WHERE id = v_user;

  v_signals := jsonb_build_object(
    'email_domain', v_profile.email_domain,
    'signup_ip', v_profile.signup_ip::text,
    'signup_device_fp', v_profile.signup_device_fingerprint,
    'first_search_ip', v_profile.first_search_ip::text,
    'first_search_device_fp', v_profile.first_search_device_fingerprint,
    'phone', v_profile.phone,
    'referrer_signup_ip', v_referrer_profile.signup_ip::text,
    'referrer_signup_device_fp', v_referrer_profile.signup_device_fingerprint,
    'referrer_phone', v_referrer_profile.phone
  );

  -- (a) self-referral via shared signals
  IF v_ref.referrer_id = v_user THEN v_reject_reason := 'self_referral'; END IF;

  IF v_reject_reason IS NULL AND v_referrer_profile.user_id IS NOT NULL THEN
    IF v_profile.phone IS NOT NULL AND v_profile.phone = v_referrer_profile.phone THEN
      v_reject_reason := 'same_phone_as_referrer';
    ELSIF v_profile.signup_ip IS NOT NULL AND v_profile.signup_ip = v_referrer_profile.signup_ip THEN
      v_reject_reason := 'same_ip_as_referrer';
    ELSIF v_profile.signup_device_fingerprint IS NOT NULL
          AND v_profile.signup_device_fingerprint = v_referrer_profile.signup_device_fingerprint THEN
      v_reject_reason := 'same_device_as_referrer';
    ELSIF v_user_email IS NOT NULL AND v_referrer_email IS NOT NULL
          AND lower(v_user_email) = lower(v_referrer_email) THEN
      v_reject_reason := 'same_email_as_referrer';
    END IF;
  END IF;

  -- (b) blocklist
  IF v_reject_reason IS NULL THEN
    IF EXISTS (SELECT 1 FROM public.referral_blocklist b
               WHERE (b.kind='email_domain' AND b.value=lower(v_profile.email_domain))
                  OR (b.kind='email' AND b.value=lower(COALESCE(v_user_email,'')))
                  OR (b.kind='phone' AND b.value=COALESCE(v_profile.phone,''))
                  OR (b.kind='ip' AND b.value=COALESCE(v_profile.signup_ip::text,''))
                  OR (b.kind='device_fp' AND b.value=COALESCE(v_profile.signup_device_fingerprint,''))) THEN
      v_reject_reason := 'blocklist_hit';
    END IF;
  END IF;

  -- (c) duplicate phone across users
  IF v_reject_reason IS NULL AND v_profile.phone IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.profiles p
               WHERE p.user_id <> v_user AND p.phone = v_profile.phone) THEN
      v_reject_reason := 'duplicate_phone';
    END IF;
  END IF;

  -- (d) duplicate device_fp across users
  IF v_reject_reason IS NULL AND v_profile.signup_device_fingerprint IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM public.profiles p
               WHERE p.user_id <> v_user
                 AND p.signup_device_fingerprint = v_profile.signup_device_fingerprint) THEN
      v_reject_reason := 'duplicate_device';
    END IF;
  END IF;

  -- (e) IP velocity
  IF v_reject_reason IS NULL AND v_profile.signup_ip IS NOT NULL THEN
    IF (SELECT count(*) FROM public.profiles p
        WHERE p.signup_ip = v_profile.signup_ip
          AND p.created_at > now() - interval '30 days') > v_max_per_ip THEN
      v_reject_reason := 'ip_velocity_exceeded';
    END IF;
  END IF;

  -- (f) min signup-to-search delay
  IF v_reject_reason IS NULL THEN
    IF v_profile.created_at > now() - make_interval(secs => v_min_delay) THEN
      v_reject_reason := 'signup_to_search_too_fast';
    END IF;
  END IF;

  -- (g) referrer velocity caps
  IF v_reject_reason IS NULL THEN
    IF (SELECT count(*) FROM public.referrals r
        WHERE r.referrer_id = v_ref.referrer_id AND r.status='paid'
          AND r.paid_at > now() - interval '1 day') >= v_max_day THEN
      v_reject_reason := 'referrer_daily_cap';
    ELSIF (SELECT count(*) FROM public.referrals r
           WHERE r.referrer_id = v_ref.referrer_id AND r.status='paid'
             AND r.paid_at > now() - interval '30 days') >= v_max_month THEN
      v_reject_reason := 'referrer_monthly_cap';
    END IF;
  END IF;

  IF v_reject_reason IS NOT NULL THEN
    UPDATE public.referrals
      SET status='rejected', reward_amount=0, search_id=p_search_id,
          updated_at=now()
      WHERE id = v_ref.id;
    INSERT INTO public.referral_attempts(referrer_id, referred_user_id, decision, reason, signals)
    VALUES (v_ref.referrer_id, v_user, 'rejected', v_reject_reason, v_signals);
    RETURN;
  END IF;

  -- All checks passed — credit referrer instantly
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
  INSERT INTO public.referral_attempts(referrer_id, referred_user_id, decision, reason, signals)
  VALUES (v_ref.referrer_id, v_user, 'paid', 'ok', v_signals);
END $$;

-- ============ 10) admin RPCs for blocklist & thresholds ============
CREATE OR REPLACE FUNCTION public.admin_add_blocklist(p_kind text, p_value text, p_reason text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_kind NOT IN ('email_domain','email','phone','ip','device_fp') THEN RAISE EXCEPTION 'invalid_kind'; END IF;
  INSERT INTO public.referral_blocklist(kind, value, reason, created_by)
  VALUES (p_kind, lower(btrim(p_value)), NULLIF(btrim(p_reason),''), auth.uid())
  ON CONFLICT (kind, value) DO UPDATE SET reason = EXCLUDED.reason
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION public.admin_remove_blocklist(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  DELETE FROM public.referral_blocklist WHERE id = p_id;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_referral_threshold(p_key text, p_value int)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_key NOT IN ('ref_max_per_day','ref_max_per_month','ref_max_signups_per_ip_30d','ref_min_signup_to_search_sec') THEN
    RAISE EXCEPTION 'invalid_key';
  END IF;
  IF p_value < 0 OR p_value > 100000 THEN RAISE EXCEPTION 'invalid_value'; END IF;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES (p_key, to_jsonb(p_value), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now(), updated_by=auth.uid();
  RETURN p_value;
END $$;

REVOKE ALL ON FUNCTION public.admin_add_blocklist(text,text,text) FROM public;
REVOKE ALL ON FUNCTION public.admin_remove_blocklist(uuid) FROM public;
REVOKE ALL ON FUNCTION public.admin_set_referral_threshold(text,int) FROM public;
GRANT EXECUTE ON FUNCTION public.admin_add_blocklist(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_blocklist(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_referral_threshold(text,int) TO authenticated;
