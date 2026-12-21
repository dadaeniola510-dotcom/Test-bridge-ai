create or replace function private.fulfill_credit_purchase(p_order_id uuid,p_event_id text,p_checkout_id text,p_paid_kobo bigint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.credit_purchase_orders%rowtype;
  v_balance numeric(14,3);
  v_transaction_id uuid;
begin
  select * into v_order from public.credit_purchase_orders where id=p_order_id for update;
  if not found then raise exception 'Purchase order not found'; end if;
  if v_order.status='paid' then return false; end if;
  if v_order.status <> 'pending' then raise exception 'Purchase order is not payable'; end if;
  if p_paid_kobo <> v_order.amount_due_kobo then raise exception 'Payment amount does not match order'; end if;

  insert into public.bachs_webhook_events(id,event_type,checkout_id,payload,processed_at)
  values(p_event_id,'credit_purchase.fulfilled',p_checkout_id,jsonb_build_object('order_reference',v_order.order_reference),now())
  on conflict(id) do nothing;
  if not found then return false; end if;

  insert into public.transactions(user_id,provider,provider_reference,transaction_type,amount_kobo,currency,status,metadata,verified_at)
  values(v_order.user_id,case when p_paid_kobo=0 then 'coupon' else 'bachs' end,
    coalesce(p_checkout_id,v_order.order_reference),'credit_purchase',p_paid_kobo,'NGN','success',
    jsonb_build_object('order_reference',v_order.order_reference,'package_id',v_order.package_id,'credits',v_order.credits),now())
  returning id into v_transaction_id;

  update public.credit_accounts set balance=balance+v_order.credits,updated_at=now()
  where user_id=v_order.user_id returning balance into v_balance;
  if v_balance is null then raise exception 'Credit account not found'; end if;

  insert into public.credit_transactions(user_id,transaction_id,type,amount,balance_after,description,idempotency_key)
  values(v_order.user_id,v_transaction_id,'purchase',v_order.credits,v_balance,
    'Credit package purchase '||v_order.order_reference,'bachs:'||v_order.order_reference);

  if v_order.coupon_id is not null then
    insert into public.coupon_redemptions(coupon_id,user_id,package_id,transaction_id,original_amount_kobo,discount_amount_kobo,final_amount_kobo,discount_percent)
    select v_order.coupon_id,v_order.user_id,v_order.package_id,v_transaction_id,v_order.amount_before_discount_kobo,
      v_order.discount_amount_kobo,v_order.amount_due_kobo,c.discount_percent
    from public.coupons c where c.id=v_order.coupon_id;
  end if;

  update public.credit_purchase_orders set status='paid',provider_reference=coalesce(p_checkout_id,provider_reference),paid_at=now()
  where id=p_order_id;
  return true;
end;
$$;
revoke all on function private.fulfill_credit_purchase(uuid,text,text,bigint) from public,anon,authenticated;
grant execute on function private.fulfill_credit_purchase(uuid,text,text,bigint) to service_role;