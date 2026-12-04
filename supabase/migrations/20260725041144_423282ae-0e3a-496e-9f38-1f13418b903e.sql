
-- Seed defaults for notification settings (idempotent)
INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('notif_enabled', to_jsonb(false), now())
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('notif_banner', to_jsonb(''::text), now())
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('notif_version', to_jsonb(0), now())
ON CONFLICT (key) DO NOTHING;

-- Allow all authenticated users to read notification settings only
DROP POLICY IF EXISTS "authenticated can read notif settings" ON public.app_settings;
CREATE POLICY "authenticated can read notif settings"
ON public.app_settings
FOR SELECT
TO authenticated
USING (key IN ('notif_enabled', 'notif_banner', 'notif_version'));

-- Enable realtime for app_settings so users see toggle in real time
ALTER PUBLICATION supabase_realtime ADD TABLE public.app_settings;

-- Admin RPCs for notification management
CREATE OR REPLACE FUNCTION public.admin_get_notification()
RETURNS TABLE(enabled boolean, banner text, version integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
  SELECT
    COALESCE((SELECT (value)::text::boolean FROM public.app_settings WHERE key='notif_enabled'), false),
    COALESCE((SELECT value #>> '{}' FROM public.app_settings WHERE key='notif_banner'), ''),
    COALESCE((SELECT (value)::text::int FROM public.app_settings WHERE key='notif_version'), 0);
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_notification_enabled(p_enabled boolean)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('notif_enabled', to_jsonb(p_enabled), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('notif_version', to_jsonb(EXTRACT(EPOCH FROM now())::int), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(EXTRACT(EPOCH FROM now())::int), updated_at = now(), updated_by = auth.uid();

  RETURN p_enabled;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_notification_banner(p_banner text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_version int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF length(COALESCE(p_banner,'')) > 2000000 THEN RAISE EXCEPTION 'banner_too_large'; END IF;

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('notif_banner', to_jsonb(p_banner), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  v_version := EXTRACT(EPOCH FROM now())::int;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('notif_version', to_jsonb(v_version), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(v_version), updated_at = now(), updated_by = auth.uid();

  RETURN v_version;
END $$;

CREATE OR REPLACE FUNCTION public.get_notification()
RETURNS TABLE(enabled boolean, banner text, version integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    COALESCE((SELECT (value)::text::boolean FROM public.app_settings WHERE key='notif_enabled'), false),
    COALESCE((SELECT value #>> '{}' FROM public.app_settings WHERE key='notif_banner'), ''),
    COALESCE((SELECT (value)::text::int FROM public.app_settings WHERE key='notif_version'), 0);
$$;
