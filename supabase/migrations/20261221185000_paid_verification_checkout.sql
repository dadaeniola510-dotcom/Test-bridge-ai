create table if not exists public.verification_payment_orders(
 id uuid primary key default gen_random_uuid(),
 verification_id uuid not null references public.student_verifications(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 order_reference text not null unique,
 checkout_id text unique,
 amount_kobo bigint not null default 5000000 check(amount_kobo=5000000),
 status text not null default 'pending' check(status in('pending','paid','failed','expired')),
 created_at timestamptz not null default now(),
 paid_at timestamptz
);
create index if not exists verification_payment_orders_user_created_idx on public.verification_payment_orders(user_id,created_at desc);
alter table public.verification_payment_orders enable row level security;
create policy "students read own verification payment orders" on public.verification_payment_orders
for select to authenticated using(user_id=(select auth.uid()) or private.has_role(array['owner','admin','finance_manager']));

create or replace function public.api_create_verification_order(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_verification public.student_verifications%rowtype;v_order public.verification_payment_orders%rowtype;v_reference text:='TBV-'||replace(gen_random_uuid()::text,'-','');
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
 select * into v_order from public.verification_payment_orders
 where verification_id=v_verification.id and status='pending'
 order by created_at desc limit 1;
 if found then
  return jsonb_build_object('id',v_order.id,'verification_id',v_verification.id,'reference',v_order.order_reference,'amount_kobo',v_order.amount_kobo,'status',v_order.status);
 end if;
 insert into public.verification_payment_orders(verification_id,user_id,order_reference,amount_kobo)
 values(v_verification.id,p_user_id,v_reference,5000000) returning * into v_order;
 return jsonb_build_object('id',v_order.id,'verification_id',v_verification.id,'reference',v_order.order_reference,'amount_kobo',v_order.amount_kobo,'status',v_order.status);
end;$$;

create or replace function public.api_fulfill_verification_payment(p_reference text,p_checkout_id text,p_event_id text,p_paid_kobo bigint)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_order public.verification_payment_orders%rowtype;v_tx uuid;
begin
 select * into v_order from public.verification_payment_orders
 where order_reference=p_reference or checkout_id=p_checkout_id
 order by created_at desc limit 1 for update;
 if not found then raise exception 'Verification payment order not found';end if;
 if v_order.status='paid' then return false;end if;
 if v_order.status<>'pending' then raise exception 'Verification payment is not payable';end if;
 if p_paid_kobo<>v_order.amount_kobo then raise exception 'Verification payment amount mismatch';end if;
 insert into public.bachs_webhook_events(id,event_type,checkout_id,payload,processed_at)
 values(p_event_id,'verification_payment.fulfilled',p_checkout_id,jsonb_build_object('reference',v_order.order_reference),now())
 on conflict(id) do nothing;
 if not found then return false;end if;
 insert into public.transactions(user_id,provider,provider_reference,transaction_type,amount_kobo,currency,status,metadata,verified_at)
 values(v_order.user_id,'bachs',p_checkout_id,'verification',p_paid_kobo,'NGN','success',
 jsonb_build_object('verification_id',v_order.verification_id,'order_reference',v_order.order_reference),now())
 returning id into v_tx;
 update public.verification_payment_orders set status='paid',checkout_id=p_checkout_id,paid_at=now() where id=v_order.id;
 update public.student_verifications set status='pending_review',provider_reference=p_checkout_id where id=v_order.verification_id;
 return true;
end;$$;
revoke all on function public.api_create_verification_order(uuid) from public,anon,authenticated;
revoke all on function public.api_fulfill_verification_payment(text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.api_create_verification_order(uuid) to service_role;
grant execute on function public.api_fulfill_verification_payment(text,text,text,bigint) to service_role;