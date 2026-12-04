
REVOKE EXECUTE ON FUNCTION public.wallet_topup_credit(text,text,numeric,timestamptz,jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.wallet_topup_mark_status(text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_topup_credit(text,text,numeric,timestamptz,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.wallet_topup_mark_status(text,text,jsonb) TO service_role;
