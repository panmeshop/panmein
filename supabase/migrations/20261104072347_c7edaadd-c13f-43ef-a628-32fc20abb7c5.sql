ALTER FUNCTION public.get_wallet_gateway() SECURITY INVOKER;
CREATE OR REPLACE FUNCTION public.admin_set_wallet_gateway(p_gateway text) RETURNS text LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
 IF p_gateway IS NULL OR p_gateway NOT IN ('autoupi', 'autoupi2') THEN RAISE EXCEPTION 'invalid_gateway'; END IF;
 INSERT INTO public.app_settings(key,value,updated_at) VALUES ('wallet_gateway',to_jsonb(p_gateway),now()) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=EXCLUDED.updated_at;
 RETURN p_gateway;
END; $$;
REVOKE ALL ON FUNCTION public.admin_set_wallet_gateway(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_wallet_gateway(text) TO service_role;