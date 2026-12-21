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