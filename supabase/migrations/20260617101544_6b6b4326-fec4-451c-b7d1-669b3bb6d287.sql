
-- 1) Profiles table to store WhatsApp number (+ name)
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name  text,
  phone      text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.tg_profiles_set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;
CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.tg_profiles_set_updated_at();

-- Auto-create profile from signup metadata (mobile is the 10-digit number)
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_profile();

-- Backfill from existing users
INSERT INTO public.profiles(user_id, full_name, phone)
SELECT u.id,
       u.raw_user_meta_data ->> 'full_name',
       CASE WHEN (u.raw_user_meta_data ->> 'mobile') ~ '^\d{10}$'
            THEN '91' || (u.raw_user_meta_data ->> 'mobile') END
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

-- 2) Low-balance notification flag on wallets (once per drop below threshold)
ALTER TABLE public.wallets
  ADD COLUMN IF NOT EXISTS low_balance_notified boolean NOT NULL DEFAULT false;
