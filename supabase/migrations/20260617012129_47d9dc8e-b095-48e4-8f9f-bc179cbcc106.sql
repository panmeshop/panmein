
CREATE TABLE public.wallet_topups (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  merchant_order_id text NOT NULL UNIQUE,
  gateway_order_id text,
  amount numeric NOT NULL,
  payable_amount numeric,
  status text NOT NULL DEFAULT 'pending',
  payment_url text,
  paid_at timestamptz,
  failed_at timestamptz,
  response_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX wallet_topups_user_idx ON public.wallet_topups(user_id, created_at DESC);

GRANT SELECT ON public.wallet_topups TO authenticated;
GRANT ALL ON public.wallet_topups TO service_role;

ALTER TABLE public.wallet_topups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users read own topups" ON public.wallet_topups
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

ALTER PUBLICATION supabase_realtime ADD TABLE public.wallet_topups;

-- Atomic credit. Called by webhook handler using service_role (SECURITY DEFINER bypasses RLS but we validate inputs).
CREATE OR REPLACE FUNCTION public.wallet_topup_credit(
  p_merchant_order_id text,
  p_gateway_order_id text,
  p_amount numeric,
  p_paid_at timestamptz,
  p_response jsonb
) RETURNS TABLE(credited boolean, user_id uuid, balance numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_topup public.wallet_topups%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_ref text;
BEGIN
  SELECT * INTO v_topup FROM public.wallet_topups
    WHERE merchant_order_id = p_merchant_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'topup_not_found'; END IF;

  IF v_topup.status = 'paid' THEN
    SELECT * INTO v_wallet FROM public.wallets WHERE wallets.user_id = v_topup.user_id;
    RETURN QUERY SELECT false, v_topup.user_id, COALESCE(v_wallet.balance, 0)::numeric;
    RETURN;
  END IF;

  IF v_topup.status IN ('failed','expired') THEN
    SELECT * INTO v_wallet FROM public.wallets WHERE wallets.user_id = v_topup.user_id;
    RETURN QUERY SELECT false, v_topup.user_id, COALESCE(v_wallet.balance, 0)::numeric;
    RETURN;
  END IF;

  v_ref := 'AUTOUPI:' || COALESCE(p_gateway_order_id, p_merchant_order_id);

  IF EXISTS (SELECT 1 FROM public.wallet_transactions
              WHERE wallet_transactions.user_id = v_topup.user_id
                AND ref_txn_id = v_ref) THEN
    UPDATE public.wallet_topups
      SET status='paid', paid_at=COALESCE(paid_at, p_paid_at),
          gateway_order_id=COALESCE(gateway_order_id, p_gateway_order_id),
          response_data=p_response, updated_at=now()
      WHERE id = v_topup.id;
    SELECT * INTO v_wallet FROM public.wallets WHERE wallets.user_id = v_topup.user_id;
    RETURN QUERY SELECT false, v_topup.user_id, COALESCE(v_wallet.balance, 0)::numeric;
    RETURN;
  END IF;

  SELECT * INTO v_wallet FROM public.wallets WHERE wallets.user_id = v_topup.user_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.wallets(user_id, balance) VALUES (v_topup.user_id, 0) RETURNING * INTO v_wallet;
  END IF;

  UPDATE public.wallets
    SET balance = balance + v_topup.amount, updated_at = now()
    WHERE wallets.user_id = v_topup.user_id
    RETURNING * INTO v_wallet;

  INSERT INTO public.wallet_transactions(
    user_id, amount, type, note, ref_txn_id, status
  ) VALUES (
    v_topup.user_id, v_topup.amount, 'credit',
    'Wallet Top-up (AutoUPI)', v_ref, 'completed'
  );

  UPDATE public.wallet_topups
    SET status='paid', paid_at=p_paid_at,
        gateway_order_id=COALESCE(gateway_order_id, p_gateway_order_id),
        response_data=p_response, updated_at=now()
    WHERE id = v_topup.id;

  RETURN QUERY SELECT true, v_topup.user_id, v_wallet.balance::numeric;
END;
$$;

CREATE OR REPLACE FUNCTION public.wallet_topup_mark_status(
  p_merchant_order_id text,
  p_status text,
  p_response jsonb
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_status NOT IN ('failed','expired') THEN RAISE EXCEPTION 'invalid_status'; END IF;
  UPDATE public.wallet_topups
    SET status = CASE WHEN status = 'paid' THEN status ELSE p_status END,
        failed_at = COALESCE(failed_at, now()),
        response_data = p_response,
        updated_at = now()
    WHERE merchant_order_id = p_merchant_order_id;
END;
$$;
