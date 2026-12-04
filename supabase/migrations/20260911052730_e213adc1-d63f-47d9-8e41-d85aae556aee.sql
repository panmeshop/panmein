CREATE TABLE public.registration_payments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email text NOT NULL,
  full_name text,
  mobile text,
  merchant_order_id text NOT NULL UNIQUE,
  gateway_order_id text,
  amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  payment_url text,
  paid_at timestamp with time zone,
  failed_at timestamp with time zone,
  consumed_at timestamp with time zone,
  created_user_id uuid,
  response_data jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.registration_payments TO service_role;

ALTER TABLE public.registration_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "no client access registration_payments"
  ON public.registration_payments FOR ALL
  TO anon, authenticated
  USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.tg_registration_payments_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END $$;

CREATE TRIGGER registration_payments_set_updated_at
BEFORE UPDATE ON public.registration_payments
FOR EACH ROW EXECUTE FUNCTION public.tg_registration_payments_updated_at();

CREATE OR REPLACE FUNCTION public.get_registration_fee()
RETURNS TABLE(enabled boolean, amount numeric, version integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    COALESCE((SELECT (value)::text::boolean FROM public.app_settings WHERE key='registration_fee_enabled'), false),
    COALESCE((SELECT (value)::text::numeric FROM public.app_settings WHERE key='registration_fee_amount'), 99),
    COALESCE((SELECT (value)::text::int FROM public.app_settings WHERE key='registration_fee_version'), 0);
$$;

GRANT EXECUTE ON FUNCTION public.get_registration_fee() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_get_registration_fee()
RETURNS TABLE(enabled boolean, amount numeric, version integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY SELECT * FROM public.get_registration_fee();
END $$;

GRANT EXECUTE ON FUNCTION public.admin_get_registration_fee() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_registration_fee(p_enabled boolean, p_amount numeric)
RETURNS TABLE(enabled boolean, amount numeric, version integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_amt numeric; v_version int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;

  IF p_amount IS NOT NULL THEN
    v_amt := ROUND(p_amount::numeric, 2);
    IF v_amt < 1 OR v_amt > 100000 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
    INSERT INTO public.app_settings(key, value, updated_at, updated_by)
    VALUES ('registration_fee_amount', to_jsonb(v_amt), now(), auth.uid())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();
  END IF;

  IF p_enabled IS NOT NULL THEN
    INSERT INTO public.app_settings(key, value, updated_at, updated_by)
    VALUES ('registration_fee_enabled', to_jsonb(p_enabled), now(), auth.uid())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();
  END IF;

  v_version := EXTRACT(EPOCH FROM now())::int;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('registration_fee_version', to_jsonb(v_version), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(v_version), updated_at = now(), updated_by = auth.uid();

  RETURN QUERY SELECT * FROM public.get_registration_fee();
END $$;

GRANT EXECUTE ON FUNCTION public.admin_set_registration_fee(boolean, numeric) TO authenticated;

INSERT INTO public.app_settings(key, value)
VALUES ('registration_fee_enabled', to_jsonb(false)), ('registration_fee_amount', to_jsonb(99::numeric))
ON CONFLICT (key) DO NOTHING;