ALTER TABLE public.wallet_topups ADD COLUMN gateway text NOT NULL DEFAULT 'autoupi';
UPDATE public.wallet_topups SET gateway = 'panmanager' WHERE payment_url LIKE 'https://www.panmanagerai.in/%' OR payment_url LIKE 'https://panmanagerai.in/%';
CREATE UNIQUE INDEX wallet_topups_provider_order_unique ON public.wallet_topups(gateway, gateway_order_id) WHERE gateway_order_id IS NOT NULL AND gateway_order_id <> '';
INSERT INTO public.app_settings(key, value) VALUES ('wallet_gateway', '"autoupi"'::jsonb) ON CONFLICT (key) DO NOTHING;
CREATE OR REPLACE FUNCTION public.get_wallet_gateway() RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'unauthorized'; END IF;
 RETURN COALESCE((SELECT value #>> '{}' FROM public.app_settings WHERE key = 'wallet_gateway'), 'autoupi');
END; $$;
REVOKE ALL ON FUNCTION public.get_wallet_gateway() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_wallet_gateway() TO authenticated;
CREATE OR REPLACE FUNCTION public.admin_set_wallet_gateway(p_gateway text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
 IF p_gateway IS NULL OR p_gateway NOT IN ('autoupi', 'autoupi2') THEN RAISE EXCEPTION 'invalid_gateway'; END IF;
 INSERT INTO public.app_settings(key,value,updated_at,updated_by) VALUES ('wallet_gateway',to_jsonb(p_gateway),now(),auth.uid()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=EXCLUDED.updated_at,updated_by=EXCLUDED.updated_by;
 RETURN p_gateway;
END; $$;
REVOKE ALL ON FUNCTION public.admin_set_wallet_gateway(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_wallet_gateway(text) TO authenticated;
CREATE POLICY "authenticated read wallet gateway" ON public.app_settings FOR SELECT TO authenticated USING (key = 'wallet_gateway');