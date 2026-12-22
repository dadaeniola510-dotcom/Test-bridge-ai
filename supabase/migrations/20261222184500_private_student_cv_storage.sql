-- Private student CV storage. Each user can upload/read/replace/delete only files
-- inside their own UUID folder; authorised recruiting staff can read for review.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('student-cvs','student-cvs',false,5242880,ARRAY['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword'])
ON CONFLICT (id) DO UPDATE SET public=false,file_size_limit=5242880,allowed_mime_types=EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS "Students upload own CV" ON storage.objects;
CREATE POLICY "Students upload own CV" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='student-cvs' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);
DROP POLICY IF EXISTS "Students read own CV" ON storage.objects;
CREATE POLICY "Students read own CV" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='student-cvs' AND ((storage.foldername(name))[1]=(SELECT auth.uid())::text OR private.has_role(ARRAY['owner','admin','recruiter'])));
DROP POLICY IF EXISTS "Students update own CV" ON storage.objects;
CREATE POLICY "Students update own CV" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id='student-cvs' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text) WITH CHECK (bucket_id='student-cvs' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);
DROP POLICY IF EXISTS "Students delete own CV" ON storage.objects;
CREATE POLICY "Students delete own CV" ON storage.objects FOR DELETE TO authenticated USING (bucket_id='student-cvs' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);
