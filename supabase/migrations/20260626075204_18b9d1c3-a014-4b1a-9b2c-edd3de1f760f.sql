CREATE OR REPLACE FUNCTION public.admin_list_users(p_search text DEFAULT NULL::text)
 RETURNS TABLE(user_id uuid, email text, phone text, full_name text, balance numeric, created_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
  SELECT u.id, u.email::text, COALESCE(p.phone, '')::text, COALESCE(p.full_name,'')::text,
         COALESCE(w.balance, 0)::numeric, u.created_at
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.user_id = u.id
    LEFT JOIN public.wallets w  ON w.user_id = u.id
    WHERE p_search IS NULL OR p_search = ''
       OR u.email ILIKE '%'||p_search||'%'
       OR COALESCE(p.phone,'') ILIKE '%'||p_search||'%'
       OR COALESCE(p.full_name,'') ILIKE '%'||p_search||'%'
       OR u.id::text = p_search
    ORDER BY u.created_at DESC
    LIMIT 5000;
END $function$;