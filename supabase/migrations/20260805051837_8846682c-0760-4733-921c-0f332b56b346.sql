INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('api_route_active', to_jsonb('A'::text), now())
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('api_route_version', to_jsonb(0), now())
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS "authenticated can read notif settings" ON public.app_settings;
CREATE POLICY "authenticated can read notif settings"
ON public.app_settings FOR SELECT TO authenticated
USING (key = ANY (ARRAY['notif_enabled','notif_banner','notif_version','panfinder_enabled','panfinder_message','panfinder_version','api_route_active','api_route_version']));

CREATE OR REPLACE FUNCTION public.get_api_route()
RETURNS TABLE(route text, version integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT
    COALESCE((SELECT value #>> '{}' FROM public.app_settings WHERE key='api_route_active'), 'A'),
    COALESCE((SELECT (value)::text::int FROM public.app_settings WHERE key='api_route_version'), 0);
$$;

CREATE OR REPLACE FUNCTION public.admin_get_api_route()
RETURNS TABLE(route text, version integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY SELECT * FROM public.get_api_route();
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_api_route(p_route text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE v_version int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_route NOT IN ('A','B','C') THEN RAISE EXCEPTION 'invalid_route'; END IF;

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('api_route_active', to_jsonb(p_route), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  v_version := EXTRACT(EPOCH FROM now())::int;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('api_route_version', to_jsonb(v_version), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(v_version), updated_at = now(), updated_by = auth.uid();

  RETURN v_version;
END $$;