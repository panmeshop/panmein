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
    COALESCE((SELECT (s.value)::text FROM public.app_settings AS s WHERE s.key = 'apk_url'), ''),
    COALESCE((SELECT (s.value)::text FROM public.app_settings AS s WHERE s.key = 'apk_path'), ''),
    COALESCE((SELECT s.updated_at FROM public.app_settings AS s WHERE s.key = 'apk_url'), NULL::timestamptz);
END $$;

-- Regression check: execute the reader with a transaction-local admin context.
DO $$
DECLARE
  v_admin uuid;
  v_original_sub text := current_setting('request.jwt.claim.sub', true);
  v_result record;
  v_expected timestamptz;
BEGIN
  SELECT r.user_id INTO v_admin FROM public.user_roles AS r WHERE r.role = 'admin' LIMIT 1;
  IF v_admin IS NOT NULL THEN
    PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
    SELECT * INTO STRICT v_result FROM public.admin_get_apk();
    SELECT s.updated_at INTO v_expected FROM public.app_settings AS s WHERE s.key = 'apk_url';
    IF v_result.updated_at IS DISTINCT FROM v_expected THEN
      RAISE EXCEPTION 'admin_get_apk date regression';
    END IF;
    PERFORM set_config('request.jwt.claim.sub', COALESCE(v_original_sub, ''), true);
  END IF;
END $$;