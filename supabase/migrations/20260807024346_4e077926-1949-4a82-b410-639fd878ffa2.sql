INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('api_route_auto', to_jsonb(false), now())
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS "authenticated can read notif settings" ON public.app_settings;
CREATE POLICY "authenticated can read notif settings"
ON public.app_settings FOR SELECT TO authenticated
USING (key = ANY (ARRAY['notif_enabled','notif_banner','notif_version','panfinder_enabled','panfinder_message','panfinder_version','api_route_active','api_route_version','api_route_auto']));

CREATE OR REPLACE FUNCTION public.get_api_route_auto()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE((SELECT (value)::text::boolean FROM public.app_settings WHERE key='api_route_auto'), false);
$$;

CREATE OR REPLACE FUNCTION public.admin_get_route_auto()
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN public.get_api_route_auto();
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_route_auto(p_enabled boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_version int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('api_route_auto', to_jsonb(COALESCE(p_enabled,false)), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  v_version := EXTRACT(EPOCH FROM now())::int;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('api_route_version', to_jsonb(v_version), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(v_version), updated_at = now(), updated_by = auth.uid();

  RETURN COALESCE(p_enabled,false);
END $$;