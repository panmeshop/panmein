CREATE OR REPLACE FUNCTION public.pan_search_debit(p_aadhaar text, p_amount numeric, p_client_txn_id text, p_txn_ref text)
 RETURNS TABLE(search_id uuid, txn_ref text, balance numeric, reused boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_existing public.pan_searches%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_new_search_id uuid;
  v_amt numeric := ROUND(COALESCE(p_amount, 0)::numeric, 2);
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;
  IF p_aadhaar IS NULL OR p_aadhaar !~ '^\d{12}$' THEN RAISE EXCEPTION 'invalid_aadhaar'; END IF;
  IF v_amt <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  IF p_client_txn_id IS NULL OR length(p_client_txn_id) < 6 THEN RAISE EXCEPTION 'invalid_client_txn_id'; END IF;

  SELECT * INTO v_existing FROM public.pan_searches ps
    WHERE ps.user_id = v_user AND ps.client_txn_id = p_client_txn_id
    FOR UPDATE;
  IF FOUND THEN
    SELECT * INTO v_wallet FROM public.wallets w WHERE w.user_id = v_user FOR UPDATE;
    RETURN QUERY SELECT v_existing.id, v_existing.txn_ref, COALESCE(v_wallet.balance, 0)::numeric, true;
    RETURN;
  END IF;

  SELECT * INTO v_wallet FROM public.wallets w WHERE w.user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.wallets(user_id, balance) VALUES (v_user, 0)
    RETURNING * INTO v_wallet;
  END IF;

  IF v_wallet.balance < v_amt THEN
    RAISE EXCEPTION 'insufficient_balance';
  END IF;

  UPDATE public.wallets w
    SET balance = w.balance - v_amt, updated_at = now()
    WHERE w.user_id = v_user
    RETURNING * INTO v_wallet;

  INSERT INTO public.pan_searches(
    user_id, aadhaar_last4, status, client_txn_id, amount, txn_ref
  ) VALUES (
    v_user, right(p_aadhaar, 4), 'pending', p_client_txn_id, v_amt, p_txn_ref
  ) RETURNING id INTO v_new_search_id;

  INSERT INTO public.wallet_transactions(
    user_id, amount, type, note, search_id, ref_txn_id, status
  ) VALUES (
    v_user, v_amt, 'debit', 'PAN Finder Charge', v_new_search_id, p_txn_ref, 'completed'
  );

  RETURN QUERY SELECT v_new_search_id, p_txn_ref, v_wallet.balance::numeric, false;
END;
$function$;

CREATE OR REPLACE FUNCTION public.pan_search_refund(p_search_id uuid, p_reason text)
 RETURNS TABLE(balance numeric, already_refunded boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_search public.pan_searches%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_refund_ref text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;

  SELECT * INTO v_search FROM public.pan_searches ps
    WHERE ps.id = p_search_id AND ps.user_id = v_user
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'search_not_found'; END IF;

  IF v_search.refund_status = 'refunded' THEN
    SELECT * INTO v_wallet FROM public.wallets w WHERE w.user_id = v_user;
    RETURN QUERY SELECT COALESCE(v_wallet.balance, 0)::numeric, true;
    RETURN;
  END IF;

  v_refund_ref := COALESCE(v_search.txn_ref, v_search.id::text) || ':REFUND';

  IF EXISTS (SELECT 1 FROM public.wallet_transactions tx
              WHERE tx.user_id = v_user AND tx.ref_txn_id = v_refund_ref) THEN
    UPDATE public.pan_searches ps
      SET refund_status='refunded', refund_reason=COALESCE(ps.refund_reason, p_reason),
          refunded_at=COALESCE(ps.refunded_at, now())
      WHERE ps.id = p_search_id;
    SELECT * INTO v_wallet FROM public.wallets w WHERE w.user_id = v_user;
    RETURN QUERY SELECT COALESCE(v_wallet.balance, 0)::numeric, true;
    RETURN;
  END IF;

  SELECT * INTO v_wallet FROM public.wallets w WHERE w.user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.wallets(user_id, balance) VALUES (v_user, 0) RETURNING * INTO v_wallet;
  END IF;

  UPDATE public.wallets w
    SET balance = w.balance + v_search.amount, updated_at = now()
    WHERE w.user_id = v_user
    RETURNING * INTO v_wallet;

  INSERT INTO public.wallet_transactions(
    user_id, amount, type, note, search_id, ref_txn_id, status
  ) VALUES (
    v_user, v_search.amount, 'credit', 'PAN Finder Refund: ' || COALESCE(p_reason, 'failed'),
    p_search_id, v_refund_ref, 'completed'
  );

  UPDATE public.pan_searches ps
    SET refund_status='refunded', refund_reason=p_reason, refunded_at=now(),
        status = CASE WHEN ps.status = 'pending' THEN 'rejected' ELSE ps.status END
    WHERE ps.id = p_search_id;

  RETURN QUERY SELECT v_wallet.balance::numeric, false;
END;
$function$;