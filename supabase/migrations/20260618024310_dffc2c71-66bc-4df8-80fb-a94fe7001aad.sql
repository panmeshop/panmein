
-- 1) wallets: remove client INSERT/UPDATE, add explicit deny
DROP POLICY IF EXISTS "users insert own wallet" ON public.wallets;
DROP POLICY IF EXISTS "users update own wallet" ON public.wallets;

CREATE POLICY "deny client insert wallets" ON public.wallets
  FOR INSERT TO anon, authenticated WITH CHECK (false);
CREATE POLICY "deny client update wallets" ON public.wallets
  FOR UPDATE TO anon, authenticated USING (false) WITH CHECK (false);

-- 2) wallet_transactions: remove client INSERT
DROP POLICY IF EXISTS "users insert own txn" ON public.wallet_transactions;

CREATE POLICY "deny client insert wallet_transactions" ON public.wallet_transactions
  FOR INSERT TO anon, authenticated WITH CHECK (false);

-- 3) profiles: explicit deny INSERT/DELETE (handled by handle_new_user_profile trigger)
DROP POLICY IF EXISTS "deny client insert profiles" ON public.profiles;
DROP POLICY IF EXISTS "deny client delete profiles" ON public.profiles;

CREATE POLICY "deny client insert profiles" ON public.profiles
  FOR INSERT TO anon, authenticated WITH CHECK (false);
CREATE POLICY "deny client delete profiles" ON public.profiles
  FOR DELETE TO anon, authenticated USING (false);

-- 4) Realtime channel authorization: enable RLS on realtime.messages
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated read own topic" ON realtime.messages;
DROP POLICY IF EXISTS "authenticated write own topic" ON realtime.messages;

-- Allow only when topic ends with the caller's user id (e.g. "pan-searches-<uuid>")
CREATE POLICY "authenticated read own topic" ON realtime.messages
  FOR SELECT TO authenticated
  USING (
    realtime.topic() IS NOT NULL
    AND auth.uid() IS NOT NULL
    AND right(realtime.topic(), 36) = auth.uid()::text
  );

CREATE POLICY "authenticated write own topic" ON realtime.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    realtime.topic() IS NOT NULL
    AND auth.uid() IS NOT NULL
    AND right(realtime.topic(), 36) = auth.uid()::text
  );
