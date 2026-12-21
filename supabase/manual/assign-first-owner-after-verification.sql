-- Run only after the configured mailbox has registered and Supabase shows email_confirmed_at.
-- This grants Owner only to the exact configured address after verified ownership.
do $$
declare
  v_owner_id uuid;
begin
  select id into v_owner_id
  from auth.users
  where lower(email)=lower('nancyandersonok908@gmail.com')
    and email_confirmed_at is not null
  limit 1;

  if v_owner_id is null then
    raise exception 'The configured Owner account is not registered and email-verified yet.';
  end if;

  delete from public.user_roles where user_id=v_owner_id and role='student';
  insert into public.user_roles(user_id,role) values(v_owner_id,'owner')
  on conflict do nothing;

  insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata)
  values(v_owner_id,'owner_bootstrapped_after_email_verification','user',v_owner_id,
         jsonb_build_object('email','nancyandersonok908@gmail.com'))
  on conflict do nothing;
end $$;
