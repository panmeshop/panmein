CREATE OR REPLACE FUNCTION public.admin_list_users_page(p_search text DEFAULT '', p_page integer DEFAULT 1)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_search text := left(btrim(COALESCE(p_search, '')), 100);
  v_pattern text;
  v_total bigint;
  v_page integer;
  v_users jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  v_pattern := '%' || replace(replace(replace(v_search, E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_') || '%';
  SELECT count(*) INTO v_total
  FROM auth.users u LEFT JOIN public.profiles p ON p.user_id = u.id
  WHERE v_search = '' OR u.email ILIKE v_pattern
    OR COALESCE(p.phone, '') ILIKE v_pattern
    OR COALESCE(p.full_name, '') ILIKE v_pattern OR u.id::text = v_search;
  v_page := LEAST(GREATEST(COALESCE(p_page, 1), 1), GREATEST(1, ((v_total + 9) / 10)::integer));
  SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC, r.user_id DESC), '[]'::jsonb)
  INTO v_users
  FROM (
    SELECT paged.id AS user_id, COALESCE(paged.email, '')::text AS email,
      COALESCE(paged.phone, '')::text AS phone, COALESCE(paged.full_name, '')::text AS full_name,
      COALESCE(w.balance, 0)::numeric AS balance, paged.created_at
    FROM (
      SELECT u.id, u.email, p.phone, p.full_name, u.created_at
      FROM auth.users u LEFT JOIN public.profiles p ON p.user_id = u.id
      WHERE v_search = '' OR u.email ILIKE v_pattern
        OR COALESCE(p.phone, '') ILIKE v_pattern
        OR COALESCE(p.full_name, '') ILIKE v_pattern OR u.id::text = v_search
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT 10 OFFSET ((v_page::bigint - 1) * 10)
    ) paged
    LEFT JOIN public.wallets w ON w.user_id = paged.id
  ) r;
  RETURN jsonb_build_object('users', v_users, 'total', v_total, 'page', v_page, 'pageSize', 10);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_list_users_page(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users_page(text, integer) TO authenticated;