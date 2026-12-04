UPDATE public.wallet_topups
SET status = 'failed',
    failed_at = now(),
    response_data = COALESCE(response_data, '{}'::jsonb) || jsonb_build_object('auto_expired', true, 'reason', 'stale_pending_cleanup')
WHERE status = 'pending'
  AND created_at < now() - interval '15 minutes';