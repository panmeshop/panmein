CREATE OR REPLACE FUNCTION public.pan_reconcile_stuck_searches(p_older_than_minutes integer DEFAULT 10)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rec record;
  v_wallet public.wallets%ROWTYPE;
  v_ref text;
  v_count int := 0;
BEGIN
  FOR v_rec IN
    SELECT id FROM public.pan_searches
    WHERE status = 'pending'
      AND refund_status = 'none'
      AND amount > 0
      AND pan_number IS NULL
      AND response_data IS NULL
      AND created_at < now() - make_interval(mins => GREATEST(COALESCE(p_older_than_minutes, 10), 1))
    ORDER BY created_at
    LIMIT 500
  LOOP
    DECLARE
      v_search public.pan_searches%ROWTYPE;
    BEGIN
      SELECT * INTO v_search FROM public.pan_searches
        WHERE id = v_rec.id FOR UPDATE;

      -- re-check under lock: never touch a search that has a PAN / provider response / already refunded
      IF v_search.status <> 'pending'
         OR v_search.refund_status <> 'none'
         OR v_search.pan_number IS NOT NULL
         OR v_search.response_data IS NOT NULL
         OR COALESCE(v_search.amount, 0) <= 0 THEN
        CONTINUE;
      END IF;

      v_ref := COALESCE(v_search.txn_ref, v_search.id::text) || ':REFUND';

      IF EXISTS (
        SELECT 1 FROM public.wallet_transactions tx
        WHERE tx.user_id = v_search.user_id AND tx.ref_txn_id = v_ref
      ) THEN
        UPDATE public.pan_searches
          SET refund_status = 'refunded',
              refund_reason = COALESCE(refund_reason, 'Auto reconcile: stuck pending'),
              refunded_at = COALESCE(refunded_at, now()),
              status = 'rejected'
          WHERE id = v_search.id;
        CONTINUE;
      END IF;

      SELECT * INTO v_wallet FROM public.wallets w
        WHERE w.user_id = v_search.user_id FOR UPDATE;
      IF NOT FOUND THEN
        INSERT INTO public.wallets(user_id, balance) VALUES (v_search.user_id, 0)
          RETURNING * INTO v_wallet;
      END IF;

      UPDATE public.wallets w
        SET balance = w.balance + v_search.amount, updated_at = now()
        WHERE w.user_id = v_search.user_id;

      INSERT INTO public.wallet_transactions(user_id, amount, type, note, search_id, ref_txn_id, status)
      VALUES (v_search.user_id, v_search.amount, 'credit',
              'PAN Finder Refund: auto reconcile (no provider response)',
              v_search.id, v_ref, 'completed');

      UPDATE public.pan_searches
        SET refund_status = 'refunded',
            refund_reason = 'Auto reconcile: stuck pending (no provider response)',
            refunded_at = now(),
            status = 'rejected'
        WHERE id = v_search.id;

      v_count := v_count + 1;
    END;
  END LOOP;

  RETURN v_count;
END $$;

REVOKE ALL ON FUNCTION public.pan_reconcile_stuck_searches(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pan_reconcile_stuck_searches(integer) FROM anon;
REVOKE ALL ON FUNCTION public.pan_reconcile_stuck_searches(integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.pan_reconcile_stuck_searches(integer) TO service_role;