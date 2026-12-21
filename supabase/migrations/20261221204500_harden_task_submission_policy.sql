drop policy if exists "students submit own work" on public.task_submissions;
create policy "approved students submit assigned work" on public.task_submissions
for insert to authenticated with check(
 student_id=(select auth.uid())
 and exists(
  select 1 from public.profiles p where p.id=(select auth.uid())
   and p.account_status='approved' and p.email_verified_at is not null
 )
 and exists(
  select 1 from public.task_assignments a
  where a.id=task_submissions.assignment_id
   and a.student_id=(select auth.uid())
   and a.status in('assigned','in_progress','revision_requested')
   and (a.due_at is null or a.due_at>=now())
 )
);
drop policy if exists "task staff review submissions" on public.task_submissions;