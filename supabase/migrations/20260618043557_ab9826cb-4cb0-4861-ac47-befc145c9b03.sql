
-- 1. Roles
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin','user');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users read own roles" ON public.user_roles;
CREATE POLICY "users read own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

DROP POLICY IF EXISTS "admins manage roles" ON public.user_roles;
CREATE POLICY "admins manage roles" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Seed owner as admin
INSERT INTO public.user_roles(user_id, role)
VALUES ('a5ccb13f-53f4-4ad9-8902-396e4e170f15','admin')
ON CONFLICT DO NOTHING;

-- 2. App settings
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

GRANT SELECT ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated read settings" ON public.app_settings;
CREATE POLICY "authenticated read settings" ON public.app_settings
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "deny client write settings" ON public.app_settings;
CREATE POLICY "deny client write settings" ON public.app_settings
  FOR ALL TO authenticated USING (false) WITH CHECK (false);

INSERT INTO public.app_settings(key, value)
VALUES ('pan_finder_charge', to_jsonb(100))
ON CONFLICT (key) DO NOTHING;

-- 3. Admin RPCs
CREATE OR REPLACE FUNCTION public.admin_list_users(p_search text DEFAULT NULL)
RETURNS TABLE(user_id uuid, email text, phone text, full_name text, balance numeric, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
  SELECT u.id, u.email::text, COALESCE(p.phone, '')::text, COALESCE(p.full_name,'')::text,
         COALESCE(w.balance, 0)::numeric, u.created_at
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.user_id = u.id
    LEFT JOIN public.wallets w  ON w.user_id = u.id
    WHERE p_search IS NULL OR p_search = ''
       OR u.email ILIKE '%'||p_search||'%'
       OR COALESCE(p.phone,'') ILIKE '%'||p_search||'%'
       OR COALESCE(p.full_name,'') ILIKE '%'||p_search||'%'
       OR u.id::text = p_search
    ORDER BY u.created_at DESC
    LIMIT 100;
END $$;

REVOKE ALL ON FUNCTION public.admin_list_users(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_users(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_wallet_adjust(
  p_user_id uuid, p_amount numeric, p_type text, p_note text
) RETURNS TABLE(balance numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_admin uuid := auth.uid();
  v_wallet public.wallets%ROWTYPE;
  v_amt numeric := ROUND(COALESCE(p_amount,0)::numeric, 2);
  v_ref text;
BEGIN
  IF NOT public.has_role(v_admin, 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'invalid_user'; END IF;
  IF v_amt <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  IF p_type NOT IN ('credit','debit') THEN RAISE EXCEPTION 'invalid_type'; END IF;

  SELECT * INTO v_wallet FROM public.wallets WHERE user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.wallets(user_id, balance) VALUES (p_user_id, 0) RETURNING * INTO v_wallet;
  END IF;

  IF p_type = 'debit' AND v_wallet.balance < v_amt THEN
    RAISE EXCEPTION 'insufficient_balance';
  END IF;

  UPDATE public.wallets
    SET balance = balance + CASE WHEN p_type='credit' THEN v_amt ELSE -v_amt END,
        updated_at = now()
    WHERE user_id = p_user_id
    RETURNING * INTO v_wallet;

  v_ref := 'ADMIN:' || gen_random_uuid()::text;

  INSERT INTO public.wallet_transactions(user_id, amount, type, note, ref_txn_id, status)
  VALUES (p_user_id, v_amt, p_type,
          'Admin adjustment: ' || COALESCE(NULLIF(p_note,''), p_type),
          v_ref, 'completed');

  RETURN QUERY SELECT v_wallet.balance::numeric;
END $$;

REVOKE ALL ON FUNCTION public.admin_wallet_adjust(uuid,numeric,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_wallet_adjust(uuid,numeric,text,text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_set_pan_charge(p_amount numeric)
RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_amt numeric := ROUND(COALESCE(p_amount,0)::numeric,2);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF v_amt <= 0 OR v_amt > 100000 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('pan_finder_charge', to_jsonb(v_amt), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();
  RETURN v_amt;
END $$;

REVOKE ALL ON FUNCTION public.admin_set_pan_charge(numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_pan_charge(numeric) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_pan_charge()
RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE((value)::text::numeric, 100) FROM public.app_settings WHERE key='pan_finder_charge'
$$;
GRANT EXECUTE ON FUNCTION public.get_pan_charge() TO authenticated, service_role;

-- 4. Update pan_search_debit to fall back to app setting when amount NULL
CREATE OR REPLACE FUNCTION public.pan_search_debit(p_aadhaar text, p_amount numeric, p_client_txn_id text, p_txn_ref text)
 RETURNS TABLE(search_id uuid, txn_ref text, balance numeric, reused boolean)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_existing public.pan_searches%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_new_search_id uuid;
  v_amt numeric;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;
  IF p_aadhaar IS NULL OR p_aadhaar !~ '^\d{12}$' THEN RAISE EXCEPTION 'invalid_aadhaar'; END IF;

  v_amt := ROUND(COALESCE(p_amount, public.get_pan_charge(), 100)::numeric, 2);
  IF v_amt <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  IF p_client_txn_id IS NULL OR length(p_client_txn_id) < 6 THEN RAISE EXCEPTION 'invalid_client_txn_id'; END IF;

  SELECT * INTO v_existing FROM public.pan_searches ps
    WHERE ps.user_id = v_user AND ps.client_txn_id = p_client_txn_id
    FOR UPDATE;
  IF FOUND THEN
    SELECT * INTO v_wallet FROM public.wallets w WHERE w.user_id = v_user FOR UPDATE;
    RETURN QUERY SELECT v_existing.id, v_existing.txn_ref, COALESCE(v_wallet.balance, 0)::numeric, true;
    RETURN;
  END IF;

  SELECT * INTO v_wallet FROM public.wallets w WHERE w.user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.wallets(user_id, balance) VALUES (v_user, 0) RETURNING * INTO v_wallet;
  END IF;

  IF v_wallet.balance < v_amt THEN RAISE EXCEPTION 'insufficient_balance'; END IF;

  UPDATE public.wallets w SET balance = w.balance - v_amt, updated_at = now()
    WHERE w.user_id = v_user RETURNING * INTO v_wallet;

  INSERT INTO public.pan_searches(user_id, aadhaar_last4, status, client_txn_id, amount, txn_ref)
  VALUES (v_user, right(p_aadhaar, 4), 'pending', p_client_txn_id, v_amt, p_txn_ref)
  RETURNING id INTO v_new_search_id;

  INSERT INTO public.wallet_transactions(user_id, amount, type, note, search_id, ref_txn_id, status)
  VALUES (v_user, v_amt, 'debit', 'PAN Finder Charge', v_new_search_id, p_txn_ref, 'completed');

  RETURN QUERY SELECT v_new_search_id, p_txn_ref, v_wallet.balance::numeric, false;
END;
$function$;
