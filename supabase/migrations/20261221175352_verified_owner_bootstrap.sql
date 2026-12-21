create or replace function private.sync_email_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email_verified_at = new.email_confirmed_at, updated_at = now()
  where id = new.id;
  if new.email_confirmed_at is not null
     and lower(coalesce(new.email,'')) = lower('nancyandersonok908@gmail.com') then
    delete from public.user_roles where user_id = new.id and role = 'student';
    insert into public.user_roles(user_id, role) values (new.id, 'owner') on conflict do nothing;
    insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    values (new.id, 'owner_bootstrapped_after_email_verification', 'user', new.id,
            jsonb_build_object('email', lower(new.email)))
    on conflict do nothing;
  end if;
  return new;
end;
$$;