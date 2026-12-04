CREATE OR REPLACE FUNCTION public.admin_today_history()
RETURNS TABLE(id uuid, full_name text, phone text, aadhaar_last4 text, status text, refund_status text, api_route text, pan_number text, created_at timestamp with time zone)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
  SELECT ps.id,
         COALESCE(p.full_name,'')::text,
         COALESCE(p.phone,'')::text,
         ps.aadhaar_last4::text,
         ps.status::text,
         ps.refund_status::text,
         COALESCE(ps.api_route,'-')::text,
         ps.pan_number::text,
         ps.created_at
    FROM public.pan_searches ps
    LEFT JOIN public.profiles p ON p.user_id = ps.user_id
    WHERE ps.created_at >= (date_trunc('day', (now() AT TIME ZONE 'Asia/Kolkata')) AT TIME ZONE 'Asia/Kolkata')
    ORDER BY ps.created_at DESC
    LIMIT 5000;
END $function$;