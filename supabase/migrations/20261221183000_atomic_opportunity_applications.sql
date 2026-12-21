create or replace function public.apply_for_opportunity(p_opportunity_id uuid,p_cover_note text default null)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_opportunity public.opportunities%rowtype;
  v_balance numeric(14,3);
  v_cost numeric(14,3);
  v_application_id uuid;
begin
  if v_user_id is null then raise exception 'Sign in to apply'; end if;
  select * into v_profile from public.profiles where id=v_user_id;
  if not found or v_profile.email_verified_at is null or v_profile.account_status<>'approved' then
    raise exception 'Your email must be verified and your account approved before applying';
  end if;
  select * into v_opportunity from public.opportunities where id=p_opportunity_id and status='published' for update;
  if not found then raise exception 'This opportunity is no longer available'; end if;
  if v_opportunity.deadline is not null and v_opportunity.deadline<=now() then raise exception 'The application deadline has passed'; end if;
  if exists(select 1 from public.applications where opportunity_id=p_opportunity_id and student_id=v_user_id) then
    raise exception 'You have already applied for this opportunity';
  end if;
  v_cost:=case when v_opportunity.pricing_mode='credits' then v_opportunity.credit_cost else 0 end;
  if v_cost>0 then
    select balance into v_balance from public.credit_accounts where user_id=v_user_id for update;
    if v_balance is null or v_balance<v_cost then raise exception 'Insufficient credits. Top up your wallet to apply'; end if;
    update public.credit_accounts set balance=balance-v_cost,updated_at=now() where user_id=v_user_id returning balance into v_balance;
    insert into public.credit_transactions(user_id,type,amount,balance_after,description,idempotency_key)
    values(v_user_id,'application_fee',-v_cost,v_balance,'Application fee: '||v_opportunity.title,
      'application:'||v_user_id::text||':'||p_opportunity_id::text);
  end if;
  insert into public.applications(opportunity_id,student_id,status,credits_charged,cover_note)
  values(p_opportunity_id,v_user_id,'submitted',v_cost,left(coalesce(p_cover_note,''),5000))
  returning id into v_application_id;
  return jsonb_build_object('application_id',v_application_id,'credits_charged',v_cost,'balance_after',coalesce(v_balance,0));
end;
$$;
revoke all on function public.apply_for_opportunity(uuid,text) from public,anon;
grant execute on function public.apply_for_opportunity(uuid,text) to authenticated;