
ALTER TABLE public.pan_searches ADD COLUMN IF NOT EXISTS aadhaar_full text;

CREATE OR REPLACE FUNCTION public.admin_failed_searches_today()
RETURNS TABLE(
  id uuid,
  full_name text,
  phone text,
  aadhaar_full text,
  aadhaar_last4 text,
  reason text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN QUERY
  SELECT ps.id,
         COALESCE(p.full_name,'')::text,
         COALESCE(p.phone,'')::text,
         ps.aadhaar_full,
         ps.aadhaar_last4,
         COALESCE(ps.refund_reason, ps.status, 'failed')::text,
         ps.created_at
    FROM public.pan_searches ps
    LEFT JOIN public.profiles p ON p.user_id = ps.user_id
    WHERE (ps.status IN ('rejected','failed') OR ps.refund_status = 'refunded')
      AND ps.created_at >= (date_trunc('day', (now() AT TIME ZONE 'Asia/Kolkata')) AT TIME ZONE 'Asia/Kolkata')
    ORDER BY ps.created_at DESC
    LIMIT 5000;
END $$;
