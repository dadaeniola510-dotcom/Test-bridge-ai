create table if not exists public.student_payout_accounts(
 user_id uuid primary key references auth.users(id) on delete cascade,
 bachs_account_id text not null unique,
 status text not null default 'pending_bank' check(status in('pending_bank','ready','restricted','rejected')),
 payout_destination_id text,
 payout_ready boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.student_payout_accounts enable row level security;
drop policy if exists "students read own payout setup" on public.student_payout_accounts;
create policy "students read own payout setup" on public.student_payout_accounts
 for select to authenticated using(user_id=(select auth.uid()) or private.has_role(array['owner','admin','finance_manager']));
grant select on public.student_payout_accounts to authenticated;
revoke insert,update,delete on public.student_payout_accounts from authenticated,anon;

alter table public.withdrawal_requests add column if not exists provider text not null default 'manual';
alter table public.withdrawal_requests add column if not exists provider_transfer_id text;
create index if not exists withdrawal_requests_provider_reference_idx on public.withdrawal_requests(provider,provider_reference);

create or replace function public.api_create_bachs_withdrawal(p_student_id uuid,p_amount_kobo bigint)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_available bigint;v_id uuid;v_name text;
begin
 if p_student_id is null or p_amount_kobo<100000 then raise exception 'Minimum withdrawal is ₦1,000';end if;
 if not exists(select 1 from public.student_payout_accounts a where a.user_id=p_student_id and a.payout_ready=true and a.payout_destination_id is not null) then raise exception 'Connect and verify your Bachs payout bank first';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_student_id::text,0));
 select coalesce(sum(case when entry_type in('earning','adjustment') and status='available' then amount_kobo else 0 end),0)
  -coalesce(sum(case when entry_type='withdrawal' and status in('pending','paid') then amount_kobo else 0 end),0)
 into v_available from public.earnings_ledger where student_id=p_student_id;
 if p_amount_kobo>v_available then raise exception 'Your available earnings are not enough for this withdrawal';end if;
 select full_name into v_name from public.profiles where id=p_student_id;
 insert into public.withdrawal_requests(student_id,amount_kobo,bank_name,account_number,account_name,status,provider)
 values(p_student_id,p_amount_kobo,'Bachs Connect','CONNECTED',coalesce(v_name,'TaskBridge student'),'pending','bachs_connect') returning id into v_id;
 insert into public.earnings_ledger(student_id,withdrawal_request_id,amount_kobo,entry_type,status,description,created_by)
 values(p_student_id,v_id,p_amount_kobo,'withdrawal','pending','Bachs Connect withdrawal',p_student_id);
 return jsonb_build_object('id',v_id,'status','pending','amount_kobo',p_amount_kobo);
end;$$;
revoke all on function public.api_create_bachs_withdrawal(uuid,bigint) from public,anon,authenticated;
grant execute on function public.api_create_bachs_withdrawal(uuid,bigint) to service_role;

create or replace function public.api_fail_bachs_withdrawal(p_request_id uuid,p_note text default null)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_row public.withdrawal_requests%rowtype;
begin
 select * into v_row from public.withdrawal_requests where id=p_request_id for update;
 if not found then raise exception 'Withdrawal request not found';end if;
 if v_row.provider<>'bachs_connect' or v_row.status not in('pending','processing') then raise exception 'Withdrawal cannot be failed';end if;
 update public.withdrawal_requests set status='rejected',reviewer_note=left(coalesce(p_note,'Bachs payout failed.'),2000),processed_at=now() where id=p_request_id;
 update public.earnings_ledger set status='reversed' where withdrawal_request_id=p_request_id;
 return jsonb_build_object('id',p_request_id,'status','rejected');
end;$$;
revoke all on function public.api_fail_bachs_withdrawal(uuid,text) from public,anon,authenticated;
grant execute on function public.api_fail_bachs_withdrawal(uuid,text) to service_role;