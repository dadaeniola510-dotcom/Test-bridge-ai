drop policy if exists "staff update student profiles" on public.profiles;
create policy "staff update student profiles" on public.profiles for update to authenticated
using(private.has_role(array['owner','admin'])) with check(private.has_role(array['owner','admin']));
drop policy if exists "students request verification" on public.student_verifications;
create policy "students request verification" on public.student_verifications for insert to authenticated
with check(student_id=(select auth.uid()) and status='pending_payment');
drop policy if exists "approved students enroll" on public.training_enrollments;
create policy "approved students enroll" on public.training_enrollments for insert to authenticated
with check(student_id=(select auth.uid())
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.account_status='approved' and p.email_verified_at is not null)
 and exists(select 1 from public.training_programs p where p.id=program_id and p.status='published'));
insert into public.role_permissions(role,workspace,permission)
values ('job_poster','opportunities','read'),('job_poster','opportunities','create'),('job_poster','opportunities','update'),('job_poster','opportunities','publish')
on conflict(role,workspace,permission) do nothing;
drop policy if exists "Opportunities: published public read" on public.opportunities;
create policy "Opportunities: published public read" on public.opportunities for select to anon,authenticated
using(status='published' or created_by=(select auth.uid()) or private.has_role(array['owner','admin','recruiter','job_poster','trainer','task_manager']));
drop policy if exists "Opportunities: staff insert" on public.opportunities;
create policy "Opportunities: staff insert" on public.opportunities for insert to authenticated with check(private.has_role(array['owner','admin','recruiter','job_poster']));
drop policy if exists "Opportunities: staff update" on public.opportunities;
create policy "Opportunities: staff update" on public.opportunities for update to authenticated
using(private.has_role(array['owner','admin','recruiter','job_poster'])) with check(private.has_role(array['owner','admin','recruiter','job_poster']));
drop policy if exists "Opportunities: staff delete" on public.opportunities;
create policy "Opportunities: staff delete" on public.opportunities for delete to authenticated
using(private.has_role(array['owner','admin','recruiter']));
