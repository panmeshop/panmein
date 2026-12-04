DROP POLICY IF EXISTS "authenticated can read notif settings" ON public.app_settings;
CREATE POLICY "authenticated can read notif settings"
ON public.app_settings
FOR SELECT
TO authenticated
USING (key = ANY (ARRAY[
  'notif_enabled','notif_banner','notif_version',
  'panfinder_enabled','panfinder_message','panfinder_version',
  'panfinder_visible','panfinder_visible_version',
  'api_route_active','api_route_version','api_route_auto',
  'support_number','support_number_version'
]));