
-- Fix REALTIME_SETTINGS_LEAK: remove app_settings from realtime publication.
-- Clients will fetch min_topup_amount on demand instead of via realtime subscription.
ALTER PUBLICATION supabase_realtime DROP TABLE public.app_settings;

-- Fix otp_codes_no_public_role_policy: make deny explicit for both anon and authenticated.
DROP POLICY IF EXISTS "deny client access otp" ON public.otp_codes;
DROP POLICY IF EXISTS "deny all otp" ON public.otp_codes;
CREATE POLICY "deny all otp client access"
ON public.otp_codes
AS RESTRICTIVE
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);
