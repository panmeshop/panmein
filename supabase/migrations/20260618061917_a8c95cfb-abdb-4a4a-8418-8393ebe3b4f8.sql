
-- Seed min topup setting if missing
INSERT INTO public.app_settings(key, value, updated_at)
VALUES ('min_topup_amount', to_jsonb(1::numeric), now())
ON CONFLICT (key) DO NOTHING;

-- Add app_settings to realtime publication so min updates are live
ALTER PUBLICATION supabase_realtime ADD TABLE public.app_settings;
ALTER TABLE public.app_settings REPLICA IDENTITY FULL;

-- Admin-only setter for min topup amount
CREATE OR REPLACE FUNCTION public.admin_set_min_topup(p_amount numeric)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_amt numeric := ROUND(COALESCE(p_amount,0)::numeric,2);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF v_amt < 1 OR v_amt > 100000 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  INSERT INTO public.app_settings(key, value, updated_at, updated_by)
  VALUES ('min_topup_amount', to_jsonb(v_amt), now(), auth.uid())
  ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value, updated_at = now(), updated_by = auth.uid();
  RETURN v_amt;
END $$;

-- Reader available to authenticated (and SECURITY DEFINER so it bypasses RLS-less reads)
CREATE OR REPLACE FUNCTION public.get_min_topup()
RETURNS numeric
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT COALESCE((value)::text::numeric, 1) FROM public.app_settings WHERE key='min_topup_amount'
$$;
