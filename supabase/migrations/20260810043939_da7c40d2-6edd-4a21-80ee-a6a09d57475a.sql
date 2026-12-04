CREATE OR REPLACE FUNCTION public.get_panfinder_visible()
RETURNS TABLE(visible boolean, version integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    COALESCE((SELECT (value)::text::boolean FROM public.app_settings WHERE key='panfinder_visible'), true),
    COALESCE((SELECT (value)::text::int FROM public.app_settings WHERE key='panfinder_visible_version'), 0);
$$;

CREATE OR REPLACE FUNCTION public.admin_get_panfinder_visible()
RETURNS TABLE(visible boolean, version integer)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY SELECT * FROM public.get_panfinder_visible();
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_panfinder_visible(p_visible boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_version int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('panfinder_visible', to_jsonb(COALESCE(p_visible, true)), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  v_version := EXTRACT(EPOCH FROM now())::int;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('panfinder_visible_version', to_jsonb(v_version), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(v_version), updated_at = now(), updated_by = auth.uid();

  RETURN COALESCE(p_visible, true);
END $$;

REVOKE ALL ON FUNCTION public.get_panfinder_visible() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_get_panfinder_visible() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_panfinder_visible(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_panfinder_visible() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_panfinder_visible() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_panfinder_visible(boolean) TO authenticated, service_role;