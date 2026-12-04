# Security Memory

## Architecture
- All mutating logic on `pan_searches`, `wallet_topups`, `wallet_transactions`, `wallets` runs through SECURITY DEFINER RPCs that validate `auth.uid()` internally.
- Client-facing RLS on these tables is SELECT-only (scoped to `auth.uid() = user_id`); UPDATE/DELETE/INSERT are explicitly denied to anon and authenticated.
- Webhook-only RPCs (`wallet_topup_credit`, `wallet_topup_mark_status`) have EXECUTE granted only to `service_role`.
- User-callable RPCs (`pan_search_debit`, `pan_search_complete`, `pan_search_refund`) have EXECUTE granted to `authenticated` + `service_role`. Linter warnings about authenticated-callable SECURITY DEFINER on these are by design — do not flag.

## Realtime
- `pan_searches` is subscribed via `postgres_changes`. Supabase Realtime enforces the table's SELECT RLS policy per subscriber, so cross-user leaks via Realtime are not possible while the SELECT policy stays `auth.uid() = user_id`. Do not flag as a Realtime leak.

## Open items requiring user action
- Leaked Password Protection (Supabase Auth setting) — must be enabled in the Supabase dashboard.
