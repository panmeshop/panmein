
-- Block direct client UPDATE/DELETE on pan_searches (mutations go through SECURITY DEFINER RPCs)
CREATE POLICY "deny client update pan_searches" ON public.pan_searches FOR UPDATE TO authenticated, anon USING (false) WITH CHECK (false);
CREATE POLICY "deny client delete pan_searches" ON public.pan_searches FOR DELETE TO authenticated, anon USING (false);

-- Block direct client INSERT/UPDATE/DELETE on wallet_topups (managed by webhook RPCs)
CREATE POLICY "deny client insert wallet_topups" ON public.wallet_topups FOR INSERT TO authenticated, anon WITH CHECK (false);
CREATE POLICY "deny client update wallet_topups" ON public.wallet_topups FOR UPDATE TO authenticated, anon USING (false) WITH CHECK (false);
CREATE POLICY "deny client delete wallet_topups" ON public.wallet_topups FOR DELETE TO authenticated, anon USING (false);

-- Block client DELETE on wallet_transactions and wallets
CREATE POLICY "deny client delete wallet_transactions" ON public.wallet_transactions FOR DELETE TO authenticated, anon USING (false);
CREATE POLICY "deny client update wallet_transactions" ON public.wallet_transactions FOR UPDATE TO authenticated, anon USING (false) WITH CHECK (false);
CREATE POLICY "deny client delete wallets" ON public.wallets FOR DELETE TO authenticated, anon USING (false);

-- Lock down SECURITY DEFINER functions: only the roles that should call them
REVOKE ALL ON FUNCTION public.wallet_topup_credit(text, text, numeric, timestamptz, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_topup_credit(text, text, numeric, timestamptz, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.wallet_topup_mark_status(text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_topup_mark_status(text, text, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.pan_search_debit(text, numeric, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pan_search_debit(text, numeric, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.pan_search_complete(uuid, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pan_search_complete(uuid, text, text, jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.pan_search_refund(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pan_search_refund(uuid, text) TO authenticated, service_role;
