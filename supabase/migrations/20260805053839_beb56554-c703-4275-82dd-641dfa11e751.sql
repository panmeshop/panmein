INSERT INTO public.app_settings (key, value)
VALUES ('api_route_active', to_jsonb('B'::text))
ON CONFLICT (key) DO UPDATE SET value = to_jsonb('B'::text), updated_at = now();

INSERT INTO public.app_settings (key, value)
VALUES ('api_route_version', to_jsonb(1))
ON CONFLICT (key) DO UPDATE SET value = to_jsonb(COALESCE((public.app_settings.value)::text::int, 0) + 1), updated_at = now();