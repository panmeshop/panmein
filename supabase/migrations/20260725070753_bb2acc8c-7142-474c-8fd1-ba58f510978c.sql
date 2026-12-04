
-- Extend RLS to allow authenticated users to read panfinder gating keys
DROP POLICY IF EXISTS "authenticated can read notif settings" ON public.app_settings;
CREATE POLICY "authenticated can read notif settings"
ON public.app_settings
FOR SELECT
TO authenticated
USING (key IN ('notif_enabled','notif_banner','notif_version','panfinder_enabled','panfinder_message','panfinder_version'));

-- Public getter (used by user-side PAN Finder page)
CREATE OR REPLACE FUNCTION public.get_panfinder_gate()
RETURNS TABLE(enabled boolean, message text, version integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    COALESCE((SELECT (value)::text::boolean FROM public.app_settings WHERE key='panfinder_enabled'), true),
    COALESCE((SELECT value #>> '{}' FROM public.app_settings WHERE key='panfinder_message'), ''),
    COALESCE((SELECT (value)::text::int FROM public.app_settings WHERE key='panfinder_version'), 0);
$$;
GRANT EXECUTE ON FUNCTION public.get_panfinder_gate() TO authenticated;

-- Admin getter
CREATE OR REPLACE FUNCTION public.admin_get_panfinder()
RETURNS TABLE(enabled boolean, message text, version integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
  SELECT
    COALESCE((SELECT (value)::text::boolean FROM public.app_settings WHERE key='panfinder_enabled'), true),
    COALESCE((SELECT value #>> '{}' FROM public.app_settings WHERE key='panfinder_message'), ''),
    COALESCE((SELECT (value)::text::int FROM public.app_settings WHERE key='panfinder_version'), 0);
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_panfinder_enabled(p_enabled boolean)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('panfinder_enabled', to_jsonb(p_enabled), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('panfinder_version', to_jsonb(EXTRACT(EPOCH FROM now())::int), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(EXTRACT(EPOCH FROM now())::int), updated_at = now(), updated_by = auth.uid();

  RETURN p_enabled;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_panfinder_message(p_message text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_version int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF length(COALESCE(p_message,'')) > 5000 THEN RAISE EXCEPTION 'message_too_large'; END IF;

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('panfinder_message', to_jsonb(p_message), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  v_version := EXTRACT(EPOCH FROM now())::int;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('panfinder_version', to_jsonb(v_version), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(v_version), updated_at = now(), updated_by = auth.uid();

  RETURN v_version;
END $$;

-- Seed defaults
INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('panfinder_enabled', to_jsonb(true), now())
ON CONFLICT (key) DO NOTHING;
INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('panfinder_message', to_jsonb(''::text), now())
ON CONFLICT (key) DO NOTHING;
INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('panfinder_version', to_jsonb(0), now())
ON CONFLICT (key) DO NOTHING;
