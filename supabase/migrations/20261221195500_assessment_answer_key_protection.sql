-- Students may read assessment metadata, but never the answer-key JSON.
revoke select on public.training_assessments from authenticated;
grant select(id,program_id,title,instructions,pass_mark,max_attempts,is_published,created_at)
 on public.training_assessments to authenticated;
drop policy if exists "enrolled students read training lessons" on public.training_lessons;
create policy "enrolled students read training lessons" on public.training_lessons
 for select to authenticated using(
  private.has_role(array['owner','admin','trainer'])
  or exists(select 1 from public.training_programs p where p.id=training_lessons.program_id and p.status='published'
   and (training_lessons.is_preview or exists(select 1 from public.training_enrollments e where e.program_id=p.id and e.student_id=(select auth.uid()) and e.status in('active','completed'))))
 );

create or replace function public.api_grade_assessment(p_student_id uuid,p_assessment_id uuid,p_answers jsonb)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_assessment public.training_assessments%rowtype;v_count integer;v_correct integer:=0;v_total integer;v_score numeric;v_passed boolean;v_answer integer;v_q jsonb;v_idx integer:=0;v_attempt public.assessment_attempts%rowtype;v_clean jsonb:='{}'::jsonb;
begin
 if p_student_id is null or jsonb_typeof(p_answers)<>'object' then raise exception 'Invalid assessment submission';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_student_id::text||p_assessment_id::text,0));
 select * into v_assessment from public.training_assessments where id=p_assessment_id and is_published=true;
 if not found then raise exception 'Published assessment not found';end if;
 if not exists(select 1 from public.profiles p where p.id=p_student_id and p.account_status='approved' and p.email_verified_at is not null) then raise exception 'Verified and approved account required';end if;
 if not exists(select 1 from public.training_enrollments e where e.student_id=p_student_id and e.program_id=v_assessment.program_id and e.status in('active','completed')) then raise exception 'Active training enrollment required';end if;
 select count(*) into v_count from public.assessment_attempts where student_id=p_student_id and assessment_id=p_assessment_id;
 if v_count>=v_assessment.max_attempts then raise exception 'You have used all attempts for this assessment';end if;
 v_total:=jsonb_array_length(v_assessment.questions);
 if v_total=0 then raise exception 'Assessment has no questions';end if;
 for v_q in select value from jsonb_array_elements(v_assessment.questions) loop
  v_answer:=nullif(p_answers->>(coalesce(v_q->>'id',v_idx::text)),'')::integer;
  if v_answer is not null and v_answer=(v_q->>'correctIndex')::integer then v_correct:=v_correct+1;end if;
  v_clean:=v_clean||jsonb_build_object(coalesce(v_q->>'id',v_idx::text),coalesce(v_answer,-1));
  v_idx:=v_idx+1;
 end loop;
 v_score:=round(v_correct::numeric*100/v_total,2);v_passed:=v_score>=v_assessment.pass_mark;
 insert into public.assessment_attempts(assessment_id,student_id,answers,score,passed,submitted_at)
 values(p_assessment_id,p_student_id,v_clean,v_score,v_passed,now()) returning * into v_attempt;
 return jsonb_build_object('id',v_attempt.id,'score',v_score,'passed',v_passed,'correct',v_correct,'total',v_total,'submittedAt',v_attempt.submitted_at);
end;$$;
revoke all on function public.api_grade_assessment(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.api_grade_assessment(uuid,uuid,jsonb) to service_role;