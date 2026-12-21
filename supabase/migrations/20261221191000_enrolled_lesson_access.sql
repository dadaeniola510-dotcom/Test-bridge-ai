drop policy if exists "published lessons readable" on public.training_lessons;
create policy "enrolled students read training lessons" on public.training_lessons
for select to authenticated
using(
 private.has_role(array['owner','admin','trainer'])
 or is_preview
 or exists(
   select 1 from public.training_programs p
   join public.training_enrollments e on e.program_id=p.id
   where p.id=training_lessons.program_id and p.status='published'
     and e.student_id=(select auth.uid()) and e.status='active'
 )
);