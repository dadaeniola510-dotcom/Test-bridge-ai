drop policy if exists "enrolled students read training lessons" on public.training_lessons;
create policy "enrolled students read training lessons" on public.training_lessons
for select to authenticated
using(
 private.has_role(array['owner','admin','trainer'])
 or exists(
   select 1 from public.training_programs p
   where p.id=training_lessons.program_id and p.status='published'
     and (
       training_lessons.is_preview
       or exists(select 1 from public.training_enrollments e where e.program_id=p.id and e.student_id=(select auth.uid()) and e.status='active')
     )
 )
);