DROP POLICY IF EXISTS "admins manage sweet audio" ON storage.objects;
CREATE POLICY "admins manage sweet audio"
ON storage.objects
FOR ALL
TO authenticated
USING (bucket_id = 'sweet-audio' AND public.has_role(auth.uid(), 'admin'))
WITH CHECK (bucket_id = 'sweet-audio' AND public.has_role(auth.uid(), 'admin'));