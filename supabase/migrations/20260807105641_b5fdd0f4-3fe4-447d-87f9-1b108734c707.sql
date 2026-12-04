-- Replica identity FULL requires the realtime publication column list to include
-- every column; our restricted list broke all UPDATEs on pan_searches.
-- Primary key (id) based replica identity works with the restricted column list.
ALTER TABLE public.pan_searches REPLICA IDENTITY DEFAULT;