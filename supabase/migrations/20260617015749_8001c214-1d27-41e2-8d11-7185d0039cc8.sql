CREATE OR REPLACE FUNCTION public.wallet_topup_credit(
  p_merchant_order_id text,
  p_gateway_order_id text,
  p_amount numeric,
  p_paid_at timestamp with time zone,
  p_response jsonb
)
RETURNS TABLE(credited boolean, user_id uuid, balance numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_topup public.wallet_topups%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_ref text;
  v_paid_amount numeric := ROUND(COALESCE(p_amount, 0)::numeric, 2);
BEGIN
  SELECT * INTO v_topup
  FROM public.wallet_topups wt
  WHERE wt.merchant_order_id = p_merchant_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'topup_not_found';
  END IF;

  IF v_topup.status = 'paid' THEN
    SELECT * INTO v_wallet
    FROM public.wallets w
    WHERE w.user_id = v_topup.user_id;
    RETURN QUERY SELECT false, v_topup.user_id, COALESCE(v_wallet.balance, 0)::numeric;
    RETURN;
  END IF;

  IF v_topup.status IN ('failed','expired') THEN
    SELECT * INTO v_wallet
    FROM public.wallets w
    WHERE w.user_id = v_topup.user_id;
    RETURN QUERY SELECT false, v_topup.user_id, COALESCE(v_wallet.balance, 0)::numeric;
    RETURN;
  END IF;

  IF v_paid_amount > 0 AND v_paid_amount < ROUND(v_topup.amount::numeric, 2) THEN
    RAISE EXCEPTION 'amount_mismatch';
  END IF;

  v_ref := 'AUTOUPI:' || COALESCE(NULLIF(p_gateway_order_id, ''), p_merchant_order_id);

  IF EXISTS (
    SELECT 1
    FROM public.wallet_transactions tx
    WHERE tx.user_id = v_topup.user_id
      AND tx.ref_txn_id = v_ref
  ) THEN
    UPDATE public.wallet_topups wt
      SET status = 'paid',
          paid_at = COALESCE(wt.paid_at, COALESCE(p_paid_at, now())),
          gateway_order_id = COALESCE(NULLIF(wt.gateway_order_id, ''), NULLIF(p_gateway_order_id, '')),
          response_data = p_response,
          updated_at = now()
      WHERE wt.id = v_topup.id;

    SELECT * INTO v_wallet
    FROM public.wallets w
    WHERE w.user_id = v_topup.user_id;
    RETURN QUERY SELECT false, v_topup.user_id, COALESCE(v_wallet.balance, 0)::numeric;
    RETURN;
  END IF;

  SELECT * INTO v_wallet
  FROM public.wallets w
  WHERE w.user_id = v_topup.user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.wallets(user_id, balance)
    VALUES (v_topup.user_id, 0)
    RETURNING * INTO v_wallet;
  END IF;

  UPDATE public.wallets w
    SET balance = w.balance + v_topup.amount,
        updated_at = now()
    WHERE w.user_id = v_topup.user_id
    RETURNING * INTO v_wallet;

  INSERT INTO public.wallet_transactions(
    user_id, amount, type, note, ref_txn_id, status
  ) VALUES (
    v_topup.user_id, v_topup.amount, 'credit',
    'Wallet Top-up (AutoUPI)', v_ref, 'completed'
  );

  UPDATE public.wallet_topups wt
    SET status = 'paid',
        paid_at = COALESCE(p_paid_at, now()),
        gateway_order_id = COALESCE(NULLIF(wt.gateway_order_id, ''), NULLIF(p_gateway_order_id, '')),
        response_data = p_response,
        updated_at = now()
    WHERE wt.id = v_topup.id;

  RETURN QUERY SELECT true, v_topup.user_id, v_wallet.balance::numeric;
END;
$function$;

REVOKE ALL ON FUNCTION public.wallet_topup_credit(text, text, numeric, timestamp with time zone, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_topup_credit(text, text, numeric, timestamp with time zone, jsonb) TO service_role;