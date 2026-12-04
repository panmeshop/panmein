
-- Drop both overloads of pan_search_complete (the 6-arg anti-abuse version and the 4-arg legacy)
DROP FUNCTION IF EXISTS public.pan_search_complete(uuid, text, text, jsonb, text, text);
DROP FUNCTION IF EXISTS public.pan_search_complete(uuid, text, text, jsonb);

-- Recreate clean 4-arg version: marks search success, sets first_search_at, no referral logic
CREATE OR REPLACE FUNCTION public.pan_search_complete(
  p_search_id uuid,
  p_pan text,
  p_tracking text,
  p_response jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;

  UPDATE public.pan_searches
    SET status='success', pan_number=p_pan, tracking_id=p_tracking,
        response_data=p_response, completed_at=now()
    WHERE id = p_search_id AND user_id = v_user;

  UPDATE public.profiles
    SET first_search_at = now(), updated_at = now()
    WHERE user_id = v_user AND first_search_at IS NULL;
END $$;

-- Drop referral-related functions
DROP FUNCTION IF EXISTS public.record_signup_context(text, text, text);
DROP FUNCTION IF EXISTS public.admin_add_blocklist(text, text, text);
DROP FUNCTION IF EXISTS public.admin_remove_blocklist(uuid);
DROP FUNCTION IF EXISTS public.admin_set_referral_threshold(text, integer);
DROP FUNCTION IF EXISTS public.admin_set_referral_reward(numeric);
DROP FUNCTION IF EXISTS public.get_referral_reward();
DROP FUNCTION IF EXISTS public.get_my_referral_summary();
DROP FUNCTION IF EXISTS public.list_my_referrals();
DROP FUNCTION IF EXISTS public.gen_referral_code();

-- Drop referral tables (CASCADE removes any FK / policies / grants)
DROP TABLE IF EXISTS public.referral_attempts CASCADE;
DROP TABLE IF EXISTS public.referral_blocklist CASCADE;
DROP TABLE IF EXISTS public.referrals CASCADE;

-- Simplify new-user trigger: only basic profile (name + phone), no referral logic
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_mobile text := NEW.raw_user_meta_data ->> 'mobile';
  v_name   text := NEW.raw_user_meta_data ->> 'full_name';
  v_phone  text;
BEGIN
  IF v_mobile IS NOT NULL AND v_mobile ~ '^\d{10}$' THEN
    v_phone := '91' || v_mobile;
  END IF;

  INSERT INTO public.profiles(user_id, full_name, phone)
  VALUES (NEW.id, v_name, v_phone)
  ON CONFLICT (user_id) DO UPDATE
    SET full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
        phone     = COALESCE(EXCLUDED.phone,     public.profiles.phone),
        updated_at = now();

  RETURN NEW;
END $$;

-- Drop referral / anti-abuse columns from profiles
ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS referral_code,
  DROP COLUMN IF EXISTS referred_by,
  DROP COLUMN IF EXISTS signup_ip,
  DROP COLUMN IF EXISTS signup_device_fingerprint,
  DROP COLUMN IF EXISTS signup_user_agent,
  DROP COLUMN IF EXISTS email_domain,
  DROP COLUMN IF EXISTS first_search_ip,
  DROP COLUMN IF EXISTS first_search_device_fingerprint;

-- Remove referral-related app_settings keys
DELETE FROM public.app_settings
  WHERE key IN (
    'referral_reward_amount',
    'ref_max_per_day',
    'ref_max_per_month',
    'ref_max_signups_per_ip_30d',
    'ref_min_signup_to_search_sec'
  );
