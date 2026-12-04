INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('support_number', to_jsonb('+919394723921'::text), now())
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('support_number_version', to_jsonb(EXTRACT(EPOCH FROM now())::int), now())
ON CONFLICT (key) DO NOTHING;

DROP POLICY IF EXISTS "authenticated can read notif settings" ON public.app_settings;
CREATE POLICY "authenticated can read notif settings"
ON public.app_settings FOR SELECT TO authenticated
USING (key = ANY (ARRAY['notif_enabled','notif_banner','notif_version','panfinder_enabled','panfinder_message','panfinder_version','api_route_active','api_route_version','api_route_auto','support_number','support_number_version']));

CREATE OR REPLACE FUNCTION public.get_support_number()
RETURNS TABLE(number text, version integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    COALESCE((SELECT value #>> '{}' FROM public.app_settings WHERE key='support_number'), '+919394723921'),
    COALESCE((SELECT (value)::text::int FROM public.app_settings WHERE key='support_number_version'), 0);
$$;

CREATE OR REPLACE FUNCTION public.admin_get_support_number()
RETURNS TABLE(number text, version integer)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY SELECT * FROM public.get_support_number();
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_support_number(p_number text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_version int; v_num text := btrim(COALESCE(p_number,''));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF v_num !~ '^\+?\d{10,15}$' THEN RAISE EXCEPTION 'invalid_number'; END IF;

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('support_number', to_jsonb(v_num), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  v_version := EXTRACT(EPOCH FROM now())::int;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('support_number_version', to_jsonb(v_version), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(v_version), updated_at = now(), updated_by = auth.uid();

  RETURN v_version;
END $$;