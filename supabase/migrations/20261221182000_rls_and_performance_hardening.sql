create index if not exists assessment_attempts_assessment_id_idx on public.assessment_attempts(assessment_id);
create index if not exists assessment_attempts_student_id_idx on public.assessment_attempts(student_id);
create index if not exists credit_purchase_orders_package_id_idx on public.credit_purchase_orders(package_id);
create index if not exists earnings_ledger_created_by_idx on public.earnings_ledger(created_by);
create index if not exists earnings_ledger_task_assignment_id_idx on public.earnings_ledger(task_assignment_id);
create index if not exists platform_settings_updated_by_idx on public.platform_settings(updated_by);
create index if not exists student_verifications_reviewer_id_idx on public.student_verifications(reviewer_id);
create index if not exists student_verifications_student_id_idx on public.student_verifications(student_id);
create index if not exists task_assignments_assigned_by_idx on public.task_assignments(assigned_by);
create index if not exists task_submissions_reviewer_id_idx on public.task_submissions(reviewer_id);
create index if not exists task_submissions_student_id_idx on public.task_submissions(student_id);
create index if not exists training_assessments_program_id_idx on public.training_assessments(program_id);
create index if not exists training_programs_created_by_idx on public.training_programs(created_by);
create index if not exists withdrawal_requests_reviewer_id_idx on public.withdrawal_requests(reviewer_id);
create index if not exists work_tasks_created_by_idx on public.work_tasks(created_by);

create or replace function private.guard_profile_privileged_fields()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if (select auth.uid()) is not null and not private.has_role(array['owner','admin']) then
  if new.email is distinct from old.email or new.account_status is distinct from old.account_status
     or new.email_verified_at is distinct from old.email_verified_at then
   raise exception 'Protected profile fields can only be changed by authorized staff or the authentication system';
  end if;
 end if;
 return new;
end;
$$;
drop trigger if exists guard_profile_privileged_fields on public.profiles;
create trigger guard_profile_privileged_fields before update on public.profiles for each row execute function private.guard_profile_privileged_fields();

drop policy if exists "Profiles: users update own profile" on public.profiles;
drop policy if exists "staff update student profiles" on public.profiles;
create policy "Profiles: users and authorized staff update" on public.profiles for update to authenticated
using(id=(select auth.uid()) or private.has_role(array['owner','admin']))
with check(id=(select auth.uid()) or private.has_role(array['owner','admin']));

drop policy if exists "finance staff manage earnings" on public.earnings_ledger;
create policy "finance staff insert earnings" on public.earnings_ledger for insert to authenticated with check(private.has_role(array['owner','admin','finance_manager']));
create policy "finance staff update earnings" on public.earnings_ledger for update to authenticated using(private.has_role(array['owner','admin','finance_manager'])) with check(private.has_role(array['owner','admin','finance_manager']));
create policy "finance staff delete earnings" on public.earnings_ledger for delete to authenticated using(private.has_role(array['owner','admin','finance_manager']));

drop policy if exists "owner manages platform settings" on public.platform_settings;
create policy "owner inserts platform settings" on public.platform_settings for insert to authenticated with check(private.has_role(array['owner']));
create policy "owner updates platform settings" on public.platform_settings for update to authenticated using(private.has_role(array['owner'])) with check(private.has_role(array['owner']));
create policy "owner deletes platform settings" on public.platform_settings for delete to authenticated using(private.has_role(array['owner']));

drop policy if exists "verification staff manage" on public.student_verifications;
drop policy if exists "students request verification" on public.student_verifications;
create policy "students and finance create verifications" on public.student_verifications for insert to authenticated
with check((student_id=(select auth.uid()) and status='pending_payment') or private.has_role(array['owner','admin','finance_manager']));
create policy "finance staff update verifications" on public.student_verifications for update to authenticated using(private.has_role(array['owner','admin','finance_manager'])) with check(private.has_role(array['owner','admin','finance_manager']));
create policy "finance staff delete verifications" on public.student_verifications for delete to authenticated using(private.has_role(array['owner','admin','finance_manager']));

drop policy if exists "task staff manage assignments" on public.task_assignments;
create policy "task staff create assignments" on public.task_assignments for insert to authenticated with check(private.has_role(array['owner','admin','task_manager']));
create policy "task staff update assignments" on public.task_assignments for update to authenticated using(private.has_role(array['owner','admin','task_manager'])) with check(private.has_role(array['owner','admin','task_manager']));
create policy "task staff delete assignments" on public.task_assignments for delete to authenticated using(private.has_role(array['owner','admin','task_manager']));

drop policy if exists "training staff manage assessments" on public.training_assessments;
create policy "training staff create assessments" on public.training_assessments for insert to authenticated with check(private.has_role(array['owner','admin','trainer']));
create policy "training staff update assessments" on public.training_assessments for update to authenticated using(private.has_role(array['owner','admin','trainer'])) with check(private.has_role(array['owner','admin','trainer']));
create policy "training staff delete assessments" on public.training_assessments for delete to authenticated using(private.has_role(array['owner','admin','trainer']));

drop policy if exists "training staff manage lessons" on public.training_lessons;
create policy "training staff create lessons" on public.training_lessons for insert to authenticated with check(private.has_role(array['owner','admin','trainer']));
create policy "training staff update lessons" on public.training_lessons for update to authenticated using(private.has_role(array['owner','admin','trainer'])) with check(private.has_role(array['owner','admin','trainer']));
create policy "training staff delete lessons" on public.training_lessons for delete to authenticated using(private.has_role(array['owner','admin','trainer']));

drop policy if exists "training staff manage programs" on public.training_programs;
create policy "training staff create programs" on public.training_programs for insert to authenticated with check(private.has_role(array['owner','admin','trainer']));
create policy "training staff update programs" on public.training_programs for update to authenticated using(private.has_role(array['owner','admin','trainer'])) with check(private.has_role(array['owner','admin','trainer']));
create policy "training staff delete programs" on public.training_programs for delete to authenticated using(private.has_role(array['owner','admin','trainer']));

drop policy if exists "task staff manage tasks" on public.work_tasks;
create policy "task staff create tasks" on public.work_tasks for insert to authenticated with check(private.has_role(array['owner','admin','task_manager']));
create policy "task staff update tasks" on public.work_tasks for update to authenticated using(private.has_role(array['owner','admin','task_manager'])) with check(private.has_role(array['owner','admin','task_manager']));
create policy "task staff delete tasks" on public.work_tasks for delete to authenticated using(private.has_role(array['owner','admin','task_manager']));

drop policy if exists "students enroll themselves" on public.training_enrollments;
drop policy if exists "approved students enroll" on public.training_enrollments;
create policy "approved students enroll" on public.training_enrollments for insert to authenticated
with check(student_id=(select auth.uid())
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_status='approved' and p.email_verified_at is not null)
 and exists(select 1 from public.training_programs p where p.id=program_id and p.status='published'));