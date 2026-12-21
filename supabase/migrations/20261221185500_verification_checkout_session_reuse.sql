alter table public.verification_payment_orders add column if not exists checkout_url text;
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