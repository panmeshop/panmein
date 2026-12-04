-- Sweet (Independence Day) settings read function
CREATE OR REPLACE FUNCTION public.get_sweet_settings()
RETURNS TABLE(flag_enabled boolean, flowers_enabled boolean, song_enabled boolean, song_url text, version integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    COALESCE((SELECT (value)::text::boolean FROM public.app_settings WHERE key='sweet_flag_enabled'), false),
    COALESCE((SELECT (value)::text::boolean FROM public.app_settings WHERE key='sweet_flowers_enabled'), false),
    COALESCE((SELECT (value)::text::boolean FROM public.app_settings WHERE key='sweet_song_enabled'), false),
    COALESCE((SELECT value #>> '{}' FROM public.app_settings WHERE key='sweet_song_url'), ''),
    COALESCE((SELECT (value)::text::int FROM public.app_settings WHERE key='sweet_version'), 0);
$$;

GRANT EXECUTE ON FUNCTION public.get_sweet_settings() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_get_sweet_settings()
RETURNS TABLE(flag_enabled boolean, flowers_enabled boolean, song_enabled boolean, song_url text, version integer)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY SELECT * FROM public.get_sweet_settings();
END $$;

GRANT EXECUTE ON FUNCTION public.admin_get_sweet_settings() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_set_sweet_flag(p_key text, p_value jsonb)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_version int;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_key NOT IN ('sweet_flag_enabled','sweet_flowers_enabled','sweet_song_enabled','sweet_song_url') THEN
    RAISE EXCEPTION 'invalid_key';
  END IF;

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES (p_key, p_value, now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  v_version := EXTRACT(EPOCH FROM now())::int;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('sweet_version', to_jsonb(v_version), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(v_version), updated_at = now(), updated_by = auth.uid();

  RETURN v_version;
END $$;

GRANT EXECUTE ON FUNCTION public.admin_set_sweet_flag(text, jsonb) TO authenticated, service_role;

-- Allow reading only the sweet_* keys from clients (needed for realtime updates), including visitors
DROP POLICY IF EXISTS "anyone can read sweet settings" ON public.app_settings;
CREATE POLICY "anyone can read sweet settings"
ON public.app_settings
FOR SELECT
TO anon, authenticated
USING (key = ANY (ARRAY['sweet_flag_enabled','sweet_flowers_enabled','sweet_song_enabled','sweet_song_url','sweet_version']));

GRANT SELECT ON public.app_settings TO anon;