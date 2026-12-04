CREATE OR REPLACE FUNCTION public.admin_wallet_adjust(p_user_id uuid, p_amount numeric, p_type text, p_note text)
 RETURNS TABLE(balance numeric)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_admin uuid := auth.uid();
  v_wallet public.wallets%ROWTYPE;
  v_amt numeric := ROUND(COALESCE(p_amount,0)::numeric, 2);
  v_ref text;
  v_note text;
BEGIN
  IF NOT public.has_role(v_admin, 'admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'invalid_user'; END IF;
  IF v_amt <= 0 THEN RAISE EXCEPTION 'invalid_amount'; END IF;
  IF p_type NOT IN ('credit','debit') THEN RAISE EXCEPTION 'invalid_type'; END IF;

  SELECT * INTO v_wallet FROM public.wallets w WHERE w.user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.wallets(user_id, balance) VALUES (p_user_id, 0) RETURNING * INTO v_wallet;
  END IF;

  IF p_type = 'debit' AND v_wallet.balance < v_amt THEN
    RAISE EXCEPTION 'insufficient_balance';
  END IF;

  UPDATE public.wallets w
    SET balance = w.balance + CASE WHEN p_type='credit' THEN v_amt ELSE -v_amt END,
        updated_at = now()
    WHERE w.user_id = p_user_id
    RETURNING * INTO v_wallet;

  v_ref := 'ADMIN:' || gen_random_uuid()::text;
  v_note := COALESCE(NULLIF(btrim(p_note),''), CASE WHEN p_type='credit' THEN 'Wallet credited by admin' ELSE 'Wallet debited by admin' END);

  INSERT INTO public.wallet_transactions(user_id, amount, type, note, ref_txn_id, status)
  VALUES (p_user_id, v_amt, p_type, v_note, v_ref, 'completed');

  balance := v_wallet.balance::numeric;
  RETURN NEXT;
END $function$;