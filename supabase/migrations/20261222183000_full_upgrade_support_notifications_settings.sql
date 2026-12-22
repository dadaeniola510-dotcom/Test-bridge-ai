-- TASKBRIDGE AI full-upgrade foundation: support inbox, notifications, audit events and safe defaults.
CREATE TABLE IF NOT EXISTS public.support_tickets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 subject text NOT NULL CHECK (char_length(subject) BETWEEN 5 AND 160),
 category text NOT NULL DEFAULT 'general' CHECK (category IN ('general','account','payments','opportunities','training','tasks','verification','other')),
 priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high')),
 status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','waiting_on_student','resolved','closed')),
 message text NOT NULL CHECK (char_length(message) BETWEEN 10 AND 8000),
 staff_reply text,
 assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS support_tickets_user_created_idx ON public.support_tickets(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_status_created_idx ON public.support_tickets(status,created_at DESC);
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.support_tickets FROM anon;
GRANT SELECT,INSERT,UPDATE ON public.support_tickets TO authenticated;
DROP POLICY IF EXISTS "Students create own support tickets" ON public.support_tickets;
CREATE POLICY "Students create own support tickets" ON public.support_tickets FOR INSERT TO authenticated WITH CHECK (user_id=(SELECT auth.uid()));
DROP POLICY IF EXISTS "Users read own support tickets" ON public.support_tickets;
CREATE POLICY "Users read own support tickets" ON public.support_tickets FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()) OR private.has_role(ARRAY['owner','admin','finance_manager','recruiter','trainer','task_manager']));
DROP POLICY IF EXISTS "Staff update support tickets" ON public.support_tickets;
CREATE POLICY "Staff update support tickets" ON public.support_tickets FOR UPDATE TO authenticated USING (private.has_role(ARRAY['owner','admin','finance_manager','recruiter','trainer','task_manager'])) WITH CHECK (private.has_role(ARRAY['owner','admin','finance_manager','recruiter','trainer','task_manager']));

CREATE OR REPLACE FUNCTION private.write_platform_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE target_user uuid; event_title text; event_body text; event_category text; event_action text; entity uuid;
BEGIN
 IF TG_TABLE_NAME='profiles' THEN
  IF NEW.account_status IS DISTINCT FROM OLD.account_status THEN
   target_user:=NEW.id; entity:=NEW.id; event_category:='account';
   IF NEW.account_status::text='approved' THEN
    event_title:='Your account has been approved'; event_body:='Your TASKBRIDGE AI student account is approved. You can now access eligible opportunities and platform services.'; event_action:='student.account_approved';
   ELSIF NEW.account_status::text='rejected' THEN
    event_title:='Your account needs attention'; event_body:='Your account review was not approved. Please contact support for assistance.'; event_action:='student.account_rejected';
   ELSE RETURN NEW; END IF;
   INSERT INTO public.notifications(user_id,title,body,category) VALUES(target_user,event_title,event_body,event_category);
   INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(auth.uid(),event_action,'profile',entity,jsonb_build_object('account_status',NEW.account_status::text));
  END IF;
 ELSIF TG_TABLE_NAME='applications' THEN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
   target_user:=NEW.student_id; entity:=NEW.id; event_category:='application'; event_title:='Application status updated';
   event_body:='Your application status is now: '||replace(NEW.status::text,'_',' ')||'.';
   INSERT INTO public.notifications(user_id,title,body,category) VALUES(target_user,event_title,event_body,event_category);
   INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(auth.uid(),'application.status_changed','application',entity,jsonb_build_object('status',NEW.status::text));
  END IF;
 ELSIF TG_TABLE_NAME='support_tickets' THEN
  IF NEW.status IS DISTINCT FROM OLD.status OR NEW.staff_reply IS DISTINCT FROM OLD.staff_reply THEN
   INSERT INTO public.notifications(user_id,title,body,category) VALUES(NEW.user_id,'Support ticket updated',COALESCE(NULLIF(NEW.staff_reply,''),'Your support ticket status is now: '||replace(NEW.status,'_',' ')||'.'),'support');
   INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(auth.uid(),'support.ticket_updated','support_ticket',NEW.id,jsonb_build_object('status',NEW.status));
  END IF;
 END IF;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION private.write_platform_event() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS profiles_platform_event ON public.profiles;
CREATE TRIGGER profiles_platform_event AFTER UPDATE OF account_status ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.write_platform_event();
DROP TRIGGER IF EXISTS applications_platform_event ON public.applications;
CREATE TRIGGER applications_platform_event AFTER UPDATE OF status ON public.applications FOR EACH ROW EXECUTE FUNCTION private.write_platform_event();
DROP TRIGGER IF EXISTS support_tickets_platform_event ON public.support_tickets;
CREATE TRIGGER support_tickets_platform_event AFTER UPDATE OF status,staff_reply ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION private.write_platform_event();

INSERT INTO public.platform_settings(key,value) VALUES
 ('platform_name','"TASKBRIDGE AI"'::jsonb),('support_email','"support@taskbridge.ai"'::jsonb),
 ('verification_fee_kobo','5000000'::jsonb),('minimum_withdrawal_kobo','500000'::jsonb),
 ('maintenance_mode','false'::jsonb),('registration_enabled','true'::jsonb),('default_currency','"NGN"'::jsonb)
ON CONFLICT (key) DO NOTHING;
