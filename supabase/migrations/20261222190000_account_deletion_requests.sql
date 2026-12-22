CREATE TABLE IF NOT EXISTS public.account_deletion_requests(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 10 AND 2000),
 status text NOT NULL DEFAULT 'pending_review' CHECK(status IN ('pending_review','approved','rejected','cancelled','processing','completed')),
 requested_at timestamptz NOT NULL DEFAULT now(),
 reviewed_at timestamptz,
 reviewer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 staff_note text
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_deletion_request_per_user ON public.account_deletion_requests(user_id) WHERE status IN ('pending_review','approved','processing');
CREATE INDEX IF NOT EXISTS deletion_requests_status_idx ON public.account_deletion_requests(status,requested_at DESC);
ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_deletion_requests FROM anon;
GRANT SELECT,INSERT,UPDATE ON public.account_deletion_requests TO authenticated;
DROP POLICY IF EXISTS "Users read own deletion requests" ON public.account_deletion_requests;
CREATE POLICY "Users read own deletion requests" ON public.account_deletion_requests FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()) OR private.has_role(ARRAY['owner','admin']));
DROP POLICY IF EXISTS "Users request own account deletion" ON public.account_deletion_requests;
CREATE POLICY "Users request own account deletion" ON public.account_deletion_requests FOR INSERT TO authenticated WITH CHECK(user_id=(SELECT auth.uid()) AND status='pending_review');
DROP POLICY IF EXISTS "Users cancel pending deletion request" ON public.account_deletion_requests;
DROP POLICY IF EXISTS "Staff manage deletion requests" ON public.account_deletion_requests;
CREATE POLICY "Users and staff update deletion requests" ON public.account_deletion_requests FOR UPDATE TO authenticated
USING ((user_id=(SELECT auth.uid()) AND status='pending_review') OR private.has_role(ARRAY['owner','admin']))
WITH CHECK ((user_id=(SELECT auth.uid()) AND status='cancelled') OR private.has_role(ARRAY['owner','admin']));
CREATE INDEX IF NOT EXISTS account_deletion_requests_reviewer_idx ON public.account_deletion_requests(reviewer_id);
CREATE INDEX IF NOT EXISTS support_tickets_assigned_to_idx ON public.support_tickets(assigned_to);
CREATE INDEX IF NOT EXISTS training_lesson_completions_student_idx ON public.training_lesson_completions(student_id);
CREATE OR REPLACE FUNCTION private.notify_deletion_request_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(auth.uid(),'account.deletion_requested','account_deletion_request',NEW.id,jsonb_build_object('user_id',NEW.user_id));
 ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.staff_note IS DISTINCT FROM OLD.staff_note THEN
  INSERT INTO public.notifications(user_id,title,body,category) VALUES(NEW.user_id,'Account deletion request updated',COALESCE(NULLIF(NEW.staff_note,''),'Your account deletion request status is now: '||replace(NEW.status,'_',' ')||'.'),'account');
  INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(auth.uid(),'account.deletion_request_updated','account_deletion_request',NEW.id,jsonb_build_object('status',NEW.status));
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION private.notify_deletion_request_change() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS account_deletion_request_event ON public.account_deletion_requests;
CREATE TRIGGER account_deletion_request_event AFTER INSERT OR UPDATE OF status,staff_note ON public.account_deletion_requests FOR EACH ROW EXECUTE FUNCTION private.notify_deletion_request_change();
