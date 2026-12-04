-- ===== APK app download settings =====
CREATE OR REPLACE FUNCTION public.get_apk()
RETURNS TABLE(url text, updated_at timestamptz)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT
    COALESCE((SELECT (value)::text FROM public.app_settings WHERE key = 'apk_url'), ''),
    COALESCE((SELECT updated_at FROM public.app_settings WHERE key = 'apk_url'), now() - interval '1 day');
$$;

CREATE OR REPLACE FUNCTION public.admin_get_apk()
RETURNS TABLE(url text, path text, updated_at timestamptz)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
  SELECT
    COALESCE((SELECT (value)::text FROM public.app_settings WHERE key = 'apk_url'), ''),
    COALESCE((SELECT (value)::text FROM public.app_settings WHERE key = 'apk_path'), ''),
    COALESCE((SELECT updated_at FROM public.app_settings WHERE key = 'apk_url'), NULL::timestamptz);
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_apk(p_path text, p_url text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_path IS NULL OR p_path = '' OR position('..' in p_path) > 0 OR left(p_path, 1) = '/' THEN
    RAISE EXCEPTION 'invalid_path';
  END IF;
  IF p_url IS NULL OR left(p_url, 8) <> 'https://' THEN RAISE EXCEPTION 'invalid_url'; END IF;

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('apk_path', to_jsonb(p_path), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('apk_url', to_jsonb(p_url), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();

  RETURN p_url;
END $$;

CREATE OR REPLACE FUNCTION public.admin_delete_apk()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('apk_path', to_jsonb(''::text), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(''::text), updated_at = now(), updated_by = auth.uid();

  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('apk_url', to_jsonb(''::text), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE SET value = to_jsonb(''::text), updated_at = now(), updated_by = auth.uid();

  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.get_apk() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_get_apk() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_apk(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_delete_apk() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_apk() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_apk() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_apk(text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_delete_apk() TO authenticated, service_role;

-- ===== Storage: only admins manage the apk bucket =====
DROP POLICY IF EXISTS "admins manage apk files" ON storage.objects;
CREATE POLICY "admins manage apk files"
ON storage.objects
FOR ALL
TO authenticated
USING (bucket_id = 'apk' AND public.has_role(auth.uid(), 'admin'))
WITH CHECK (bucket_id = 'apk' AND public.has_role(auth.uid(), 'admin'));