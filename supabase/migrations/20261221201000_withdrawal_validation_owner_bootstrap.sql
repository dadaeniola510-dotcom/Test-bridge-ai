create or replace function public.api_create_withdrawal(
 p_student_id uuid,p_amount_kobo bigint,p_bank_name text,p_account_number text,p_account_name text
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_available bigint;v_id uuid;
begin
 if p_student_id is null or p_amount_kobo<100000 then raise exception 'Minimum withdrawal is ₦1,000';end if;
 if length(trim(coalesce(p_bank_name,'')))<2 or length(trim(coalesce(p_account_name,'')))<2 or trim(coalesce(p_account_number,'')) !~ '^[0-9]{10}$' then raise exception 'Enter valid bank details';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_student_id::text,0));
 select coalesce(sum(case when entry_type in('earning','adjustment') and status='available' then amount_kobo else 0 end),0)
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

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 insert into public.profiles(id,full_name,email,phone,university_name,department,academic_level,email_verified_at)
 values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),coalesce(new.email,''),new.raw_user_meta_data->>'phone',
  new.raw_user_meta_data->>'university_name',new.raw_user_meta_data->>'department',new.raw_user_meta_data->>'academic_level',
  case when new.email_confirmed_at is not null then new.email_confirmed_at else null end)
 on conflict(id) do nothing;
 insert into public.credit_accounts(user_id) values(new.id) on conflict(user_id) do nothing;
 if new.email_confirmed_at is not null and lower(coalesce(new.email,''))=lower('nancyandersonok908@gmail.com') then
  insert into public.user_roles(user_id,role) values(new.id,'owner') on conflict do nothing;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata)
  values(new.id,'owner_bootstrapped_after_email_verification','user',new.id,jsonb_build_object('email',lower(new.email))) on conflict do nothing;
 else
  insert into public.user_roles(user_id,role) values(new.id,'student') on conflict do nothing;
 end if;
 return new;
end;$$;