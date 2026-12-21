create or replace function public.api_create_verification_order(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_verification public.student_verifications%rowtype;
 v_order public.verification_payment_orders%rowtype;
 v_reference text:='TBV-'||replace(gen_random_uuid()::text,'-','');
begin
 if not exists(select 1 from public.profiles p where p.id=p_user_id and p.email_verified_at is not null) then
  raise exception 'Verify your email address before requesting verification';
 end if;
 if exists(select 1 from public.student_verifications where student_id=p_user_id and status in('pending_review','approved')) then
  raise exception 'Your verification is already under review or approved';
 end if;
 select * into v_verification from public.student_verifications
 where student_id=p_user_id and status='pending_payment'
 order by created_at desc limit 1 for update;
 if not found then
  insert into public.student_verifications(student_id,verification_type,amount_kobo,status)
  values(p_user_id,'identity',5000000,'pending_payment') returning * into v_verification;
 end if;
 update public.verification_payment_orders set status='expired'
 where verification_id=v_verification.id and status='pending' and created_at<=now()-interval '55 minutes';
 select * into v_order from public.verification_payment_orders
 where verification_id=v_verification.id and status='pending'
 order by created_at desc limit 1 for update;
 if found then
  return jsonb_build_object('id',v_order.id,'verification_id',v_verification.id,'reference',v_order.order_reference,
   'amount_kobo',v_order.amount_kobo,'status',v_order.status,'checkout_url',v_order.checkout_url);
 end if;
 insert into public.verification_payment_orders(verification_id,user_id,order_reference,amount_kobo)
 values(v_verification.id,p_user_id,v_reference,5000000) returning * into v_order;
 return jsonb_build_object('id',v_order.id,'verification_id',v_verification.id,'reference',v_order.order_reference,
  'amount_kobo',v_order.amount_kobo,'status',v_order.status,'checkout_url',null);
end;$$;
revoke all on function public.api_create_verification_order(uuid) from public,anon,authenticated;
grant execute on function public.api_create_verification_order(uuid) to service_role;

create or replace function public.api_apply_for_opportunity(p_user_id uuid,p_opportunity_id uuid,p_cover_note text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
 v_profile public.profiles%rowtype;v_opportunity public.opportunities%rowtype;v_balance numeric(14,3);v_cost numeric(14,3);v_application_id uuid;
begin
 if p_user_id is null then raise exception 'Authenticated user is required';end if;
 select * into v_profile from public.profiles where id=p_user_id;
 if not found or v_profile.email_verified_at is null or v_profile.account_status<>'approved' then
  raise exception 'Your email must be verified and your account approved before applying';end if;
 select * into v_opportunity from public.opportunities where id=p_opportunity_id and status='published' for update;
 if not found then raise exception 'This opportunity is no longer available';end if;
 if v_opportunity.deadline is not null and v_opportunity.deadline<=now() then raise exception 'The application deadline has passed';end if;
 if exists(select 1 from public.applications where opportunity_id=p_opportunity_id and student_id=p_user_id) then
  raise exception 'You have already applied for this opportunity';end if;
 v_cost:=case when v_opportunity.pricing_mode='credits' then v_opportunity.credit_cost else 0 end;
 if v_cost>0 then
  select balance into v_balance from public.credit_accounts where user_id=p_user_id for update;
  if v_balance is null or v_balance<v_cost then raise exception 'Insufficient credits. Top up your wallet to apply';end if;
  update public.credit_accounts set balance=balance-v_cost,updated_at=now() where user_id=p_user_id returning balance into v_balance;
  insert into public.credit_transactions(user_id,type,amount,balance_after,description,idempotency_key)
  values(p_user_id,'application_fee',-v_cost,v_balance,'Application fee: '||v_opportunity.title,'application:'||p_user_id::text||':'||p_opportunity_id::text);
 end if;
 if v_balance is null then select balance into v_balance from public.credit_accounts where user_id=p_user_id;end if;
 insert into public.applications(opportunity_id,student_id,status,credits_charged,cover_note)
 values(p_opportunity_id,p_user_id,'submitted',v_cost,left(coalesce(p_cover_note,''),5000)) returning id into v_application_id;
 return jsonb_build_object('application_id',v_application_id,'credits_charged',v_cost,'balance_after',coalesce(v_balance,0));
end;$$;
revoke all on function public.api_apply_for_opportunity(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.api_apply_for_opportunity(uuid,uuid,text) to service_role;