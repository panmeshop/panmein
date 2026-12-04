-- Add idempotency + audit columns to pan_searches
ALTER TABLE public.pan_searches
  ADD COLUMN IF NOT EXISTS txn_ref text,
  ADD COLUMN IF NOT EXISTS refund_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS refund_reason text,
  ADD COLUMN IF NOT EXISTS refunded_at timestamptz,
  ADD COLUMN IF NOT EXISTS pan_number text,
  ADD COLUMN IF NOT EXISTS tracking_id text,
  ADD COLUMN IF NOT EXISTS response_data jsonb,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS pan_searches_user_client_txn_uq
  ON public.pan_searches (user_id, client_txn_id)
  WHERE client_txn_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS pan_searches_txn_ref_uq
  ON public.pan_searches (txn_ref) WHERE txn_ref IS NOT NULL;

-- Add audit columns to wallet_transactions
ALTER TABLE public.wallet_transactions
  ADD COLUMN IF NOT EXISTS search_id uuid,
  ADD COLUMN IF NOT EXISTS ref_txn_id text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'completed';

CREATE UNIQUE INDEX IF NOT EXISTS wallet_tx_user_ref_uq
  ON public.wallet_transactions (user_id, ref_txn_id)
  WHERE ref_txn_id IS NOT NULL;

-- Atomic debit + create pan search (idempotent on client_txn_id)
CREATE OR REPLACE FUNCTION public.pan_search_debit(
  p_aadhaar text,
  p_amount numeric,
  p_client_txn_id text,
  p_txn_ref text
)
RETURNS TABLE(search_id uuid, txn_ref text, balance numeric, reused boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

  -- Idempotency: return existing row if same client_txn_id already processed
  SELECT * INTO v_existing FROM public.pan_searches
    WHERE user_id = v_user AND client_txn_id = p_client_txn_id
    FOR UPDATE;
  IF FOUND THEN
    SELECT * INTO v_wallet FROM public.wallets WHERE user_id = v_user FOR UPDATE;
    RETURN QUERY SELECT v_existing.id, v_existing.txn_ref, COALESCE(v_wallet.balance, 0)::numeric, true;
    RETURN;
  END IF;

  -- Lock wallet row (create empty row if missing)
  SELECT * INTO v_wallet FROM public.wallets WHERE user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.wallets(user_id, balance) VALUES (v_user, 0)
    RETURNING * INTO v_wallet;
  END IF;

  IF v_wallet.balance < v_amt THEN
    RAISE EXCEPTION 'insufficient_balance';
  END IF;

  -- Debit
  UPDATE public.wallets
    SET balance = balance - v_amt, updated_at = now()
    WHERE user_id = v_user
    RETURNING * INTO v_wallet;

  -- Create pan search row (status pending_debit -> pending until API resolves)
  INSERT INTO public.pan_searches(
    user_id, aadhaar_last4, status, client_txn_id, amount, txn_ref
  ) VALUES (
    v_user, right(p_aadhaar, 4), 'pending', p_client_txn_id, v_amt, p_txn_ref
  ) RETURNING id INTO v_new_search_id;

  -- Audit log: debit
  INSERT INTO public.wallet_transactions(
    user_id, amount, type, note, search_id, ref_txn_id, status
  ) VALUES (
    v_user, v_amt, 'debit', 'PAN Finder Charge', v_new_search_id, p_txn_ref, 'completed'
  );

  RETURN QUERY SELECT v_new_search_id, p_txn_ref, v_wallet.balance::numeric, false;
END;
$$;

-- Atomic refund (idempotent — only one refund per search)
CREATE OR REPLACE FUNCTION public.pan_search_refund(
  p_search_id uuid,
  p_reason text
)
RETURNS TABLE(balance numeric, already_refunded boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_search public.pan_searches%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_refund_ref text;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;

  SELECT * INTO v_search FROM public.pan_searches
    WHERE id = p_search_id AND user_id = v_user
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'search_not_found'; END IF;

  IF v_search.refund_status = 'refunded' THEN
    SELECT * INTO v_wallet FROM public.wallets WHERE user_id = v_user;
    RETURN QUERY SELECT COALESCE(v_wallet.balance, 0)::numeric, true;
    RETURN;
  END IF;

  v_refund_ref := COALESCE(v_search.txn_ref, v_search.id::text) || ':REFUND';

  -- Idempotent guard against duplicate refund txn row
  IF EXISTS (SELECT 1 FROM public.wallet_transactions
              WHERE user_id = v_user AND ref_txn_id = v_refund_ref) THEN
    UPDATE public.pan_searches
      SET refund_status='refunded', refund_reason=COALESCE(refund_reason, p_reason),
          refunded_at=COALESCE(refunded_at, now())
      WHERE id = p_search_id;
    SELECT * INTO v_wallet FROM public.wallets WHERE user_id = v_user;
    RETURN QUERY SELECT COALESCE(v_wallet.balance, 0)::numeric, true;
    RETURN;
  END IF;

  SELECT * INTO v_wallet FROM public.wallets WHERE user_id = v_user FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.wallets(user_id, balance) VALUES (v_user, 0) RETURNING * INTO v_wallet;
  END IF;

  UPDATE public.wallets
    SET balance = balance + v_search.amount, updated_at = now()
    WHERE user_id = v_user
    RETURNING * INTO v_wallet;

  INSERT INTO public.wallet_transactions(
    user_id, amount, type, note, search_id, ref_txn_id, status
  ) VALUES (
    v_user, v_search.amount, 'credit', 'PAN Finder Refund: ' || COALESCE(p_reason, 'failed'),
    p_search_id, v_refund_ref, 'completed'
  );

  UPDATE public.pan_searches
    SET refund_status='refunded', refund_reason=p_reason, refunded_at=now(),
        status = CASE WHEN status = 'pending' THEN 'rejected' ELSE status END
    WHERE id = p_search_id;

  RETURN QUERY SELECT v_wallet.balance::numeric, false;
END;
$$;

-- Mark a search successful
CREATE OR REPLACE FUNCTION public.pan_search_complete(
  p_search_id uuid,
  p_pan text,
  p_tracking text,
  p_response jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'unauthenticated'; END IF;
  UPDATE public.pan_searches
    SET status='success', pan_number=p_pan, tracking_id=p_tracking,
        response_data=p_response, completed_at=now()
    WHERE id = p_search_id AND user_id = v_user;
END;
$$;

GRANT EXECUTE ON FUNCTION public.pan_search_debit(text, numeric, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pan_search_refund(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pan_search_complete(uuid, text, text, jsonb) TO authenticated;