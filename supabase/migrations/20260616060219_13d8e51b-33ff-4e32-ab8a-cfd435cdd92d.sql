ALTER PUBLICATION supabase_realtime ADD TABLE public.pan_searches;
ALTER TABLE public.pan_searches REPLICA IDENTITY FULL;