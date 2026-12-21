create unique index if not exists earnings_ledger_one_earning_per_assignment_uidx
on public.earnings_ledger(task_assignment_id)
where task_assignment_id is not null and entry_type='earning';

create or replace function public.api_review_task_submission(p_reviewer_id uuid,p_submission_id uuid,p_status text,p_note text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_submission public.task_submissions%rowtype;
 v_assignment public.task_assignments%rowtype;
 v_task public.work_tasks%rowtype;
 v_earning_id uuid;
begin
 if p_reviewer_id is null or not exists(
  select 1 from public.user_roles where user_id=p_reviewer_id and role in('owner','admin','task_manager')
 ) then raise exception 'You do not have permission to review managed tasks';end if;
 if p_status not in('approved','revision_requested','rejected') then raise exception 'Invalid review decision';end if;
 select * into v_submission from public.task_submissions where id=p_submission_id for update;
 if not found then raise exception 'Submission not found';end if;
 if v_submission.status not in('submitted','revision_requested') then raise exception 'This submission has already been reviewed';end if;
 select * into v_assignment from public.task_assignments where id=v_submission.assignment_id for update;
 select * into v_task from public.work_tasks where id=v_assignment.task_id;
 update public.task_submissions set status=p_status,reviewer_id=p_reviewer_id,reviewer_feedback=left(coalesce(p_note,''),4000),reviewed_at=now()
 where id=p_submission_id;
 update public.task_assignments set status=p_status where id=v_assignment.id;
 if p_status='approved' and v_task.reward_kobo>0 then
  insert into public.earnings_ledger(student_id,task_assignment_id,amount_kobo,entry_type,status,description,created_by)
  values(v_assignment.student_id,v_assignment.id,v_task.reward_kobo,'earning','available',
   'Completed task: '||v_task.title,p_reviewer_id)
  on conflict(task_assignment_id) where task_assignment_id is not null and entry_type='earning' do nothing
  returning id into v_earning_id;
 end if;
 insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata)
 values(p_reviewer_id,'task_submission_'||p_status,'task_submission',p_submission_id,
  jsonb_build_object('assignment_id',v_assignment.id,'student_id',v_assignment.student_id,'earning_id',v_earning_id))
 on conflict do nothing;
 return jsonb_build_object('submission_id',p_submission_id,'status',p_status,'earning_created',v_earning_id is not null);
end;$$;
revoke all on function public.api_review_task_submission(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.api_review_task_submission(uuid,uuid,text,text) to service_role;