-- Lesson completion tracking with enrollment progress maintained by the database.
create table if not exists public.training_lesson_completions(
 id uuid primary key default gen_random_uuid(),
 lesson_id uuid not null references public.training_lessons(id) on delete cascade,
 student_id uuid not null references auth.users(id) on delete cascade,
 completed_at timestamptz not null default now(),
 unique(lesson_id,student_id)
);
alter table public.training_lesson_completions enable row level security;
drop policy if exists "students read own lesson completions" on public.training_lesson_completions;
create policy "students read own lesson completions" on public.training_lesson_completions
 for select to authenticated using(student_id=(select auth.uid()) or private.has_role(array['owner','admin','trainer']));
drop policy if exists "enrolled students complete own lessons" on public.training_lesson_completions;
create policy "enrolled students complete own lessons" on public.training_lesson_completions
 for insert to authenticated with check(
  student_id=(select auth.uid()) and exists(
   select 1 from public.training_lessons l join public.training_enrollments e on e.program_id=l.program_id
   where l.id=lesson_id and e.student_id=(select auth.uid()) and e.status='active'
  )
 );
create or replace function private.refresh_training_progress()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_student uuid;v_program uuid;v_total integer;v_done integer;
begin
 v_student:=coalesce(new.student_id,old.student_id);
 select program_id into v_program from public.training_lessons where id=coalesce(new.lesson_id,old.lesson_id);
 if v_program is null then return coalesce(new,old);end if;
 select count(*) into v_total from public.training_lessons where program_id=v_program;
 select count(*) into v_done from public.training_lesson_completions c join public.training_lessons l on l.id=c.lesson_id
 where c.student_id=v_student and l.program_id=v_program;
 update public.training_enrollments set progress_percent=case when v_total=0 then 0 else round(v_done::numeric*100/v_total,2) end,
 status=case when v_total>0 and v_done>=v_total then 'completed' else 'active' end,
 completed_at=case when v_total>0 and v_done>=v_total then now() else null end
 where student_id=v_student and program_id=v_program;
 return coalesce(new,old);
end;$$;
drop trigger if exists training_progress_after_completion on public.training_lesson_completions;
create trigger training_progress_after_completion after insert or delete on public.training_lesson_completions
 for each row execute function private.refresh_training_progress();

-- Prevent students from forging assessment scores; grading happens in a trusted Vercel API.
drop policy if exists "students submit own assessment attempts" on public.assessment_attempts;
create index if not exists assessment_attempts_student_assessment_idx on public.assessment_attempts(student_id,assessment_id,created_at desc);

-- Private identity evidence bucket. Only a student's own pending verification folder can be uploaded.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('verification-evidence','verification-evidence',false,10485760,array['image/jpeg','image/png','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','application/pdf'];
drop policy if exists "students upload own paid verification evidence" on storage.objects;
create policy "students upload own paid verification evidence" on storage.objects
 for insert to authenticated with check(
  bucket_id='verification-evidence'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists(select 1 from public.student_verifications v where v.student_id=(select auth.uid()) and v.status='pending_review')
);
drop policy if exists "students and reviewers read verification evidence" on storage.objects;
create policy "students and reviewers read verification evidence" on storage.objects
 for select to authenticated using(
  bucket_id='verification-evidence'
  and (
   (storage.foldername(name))[1]=(select auth.uid())::text
   or private.has_role(array['owner','admin','finance_manager'])
  )
);

-- A withdrawal ledger reservation prevents a student from requesting the same earnings twice.
alter table public.earnings_ledger add column if not exists withdrawal_request_id uuid references public.withdrawal_requests(id) on delete set null;
create unique index if not exists earnings_ledger_withdrawal_request_uidx on public.earnings_ledger(withdrawal_request_id) where withdrawal_request_id is not null;
drop policy if exists "students request own withdrawals" on public.withdrawal_requests;
create or replace function public.api_create_withdrawal(
 p_student_id uuid,p_amount_kobo bigint,p_bank_name text,p_account_number text,p_account_name text
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_available bigint;v_id uuid;
begin
 if p_student_id is null or p_amount_kobo<100000 then raise exception 'Minimum withdrawal is ₦1,000';end if;
 if length(trim(coalesce(p_bank_name,'')))<2 or length(trim(coalesce(p_account_name,'')))<2 or length(trim(coalesce(p_account_number,''))) not between 10 and 10 then raise exception 'Enter valid bank details';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_student_id::text,0));
 select coalesce(sum(case when entry_type='earning' and status='available' then amount_kobo else 0 end),0)
  -coalesce(sum(case when entry_type='withdrawal' and status in('pending','paid') then amount_kobo else 0 end),0)
 into v_available from public.earnings_ledger where student_id=p_student_id;
 if p_amount_kobo>v_available then raise exception 'Your available earnings are not enough for this withdrawal';end if;
 insert into public.withdrawal_requests(student_id,amount_kobo,bank_name,account_number,account_name,status)
 values(p_student_id,p_amount_kobo,left(trim(p_bank_name),100),trim(p_account_number),left(trim(p_account_name),150),'pending') returning id into v_id;
 insert into public.earnings_ledger(student_id,withdrawal_request_id,amount_kobo,entry_type,status,description,created_by)
 values(p_student_id,v_id,p_amount_kobo,'withdrawal','pending','Withdrawal request',p_student_id);
 return jsonb_build_object('id',v_id,'status','pending','amount_kobo',p_amount_kobo);
end;$$;
revoke all on function public.api_create_withdrawal(uuid,bigint,text,text,text) from public,anon,authenticated;
grant execute on function public.api_create_withdrawal(uuid,bigint,text,text,text) to service_role;

create or replace function public.api_review_withdrawal(p_reviewer_id uuid,p_request_id uuid,p_status text,p_note text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_row public.withdrawal_requests%rowtype;
begin
 if p_reviewer_id is null or not exists(select 1 from public.user_roles where user_id=p_reviewer_id and role in('owner','admin','finance_manager')) then raise exception 'Finance access required';end if;
 if p_status not in('paid','rejected','processing') then raise exception 'Invalid withdrawal decision';end if;
 select * into v_row from public.withdrawal_requests where id=p_request_id for update;
 if not found then raise exception 'Withdrawal request not found';end if;
 if v_row.status not in('pending','processing') then raise exception 'This withdrawal has already been processed';end if;
 if p_status='paid' and v_row.status<>'processing' then raise exception 'Mark the request processing and complete the bank transfer before marking it paid';end if;
 update public.withdrawal_requests set status=p_status,reviewer_id=p_reviewer_id,reviewer_note=left(coalesce(p_note,''),2000),processed_at=case when p_status in('paid','rejected') then now() else null end where id=p_request_id;
 update public.earnings_ledger set status=case when p_status='paid' then 'paid' when p_status='rejected' then 'reversed' else 'pending' end
 where withdrawal_request_id=p_request_id;
 return jsonb_build_object('id',p_request_id,'status',p_status);
end;$$;
revoke all on function public.api_review_withdrawal(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.api_review_withdrawal(uuid,uuid,text,text) to service_role;