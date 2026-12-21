drop policy if exists "published tasks readable" on public.work_tasks;
create policy "published or assigned tasks readable" on public.work_tasks
for select to authenticated
using(
 status='published'
 or private.has_role(array['owner','admin','task_manager'])
 or exists(select 1 from public.task_assignments a where a.task_id=work_tasks.id and a.student_id=(select auth.uid()))
);