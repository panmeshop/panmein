CREATE TABLE IF NOT EXISTS public.email_unsubscribe_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  token text NOT NULL UNIQUE,
  used_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.email_unsubscribe_tokens TO service_role;

ALTER TABLE public.email_unsubscribe_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Service role can manage unsubscribe tokens" ON public.email_unsubscribe_tokens;
CREATE POLICY "Service role can manage unsubscribe tokens"
ON public.email_unsubscribe_tokens
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.set_email_unsubscribe_tokens_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_email_unsubscribe_tokens_updated_at ON public.email_unsubscribe_tokens;
CREATE TRIGGER set_email_unsubscribe_tokens_updated_at
BEFORE UPDATE ON public.email_unsubscribe_tokens
FOR EACH ROW
EXECUTE FUNCTION public.set_email_unsubscribe_tokens_updated_at();