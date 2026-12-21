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
 if v_row.provider='bachs_connect' and p_status='rejected' then raise exception 'Bachs Connect failures must be reconciled through the verified payout webhook so funds are returned before earnings are released';end if;
 if p_status='paid' and v_row.status<>'processing' then raise exception 'Mark the request processing and complete the bank transfer before marking it paid';end if;
 update public.withdrawal_requests set status=p_status,reviewer_id=p_reviewer_id,reviewer_note=left(coalesce(p_note,''),2000),processed_at=case when p_status in('paid','rejected') then now() else null end where id=p_request_id;
 update public.earnings_ledger set status=case when p_status='paid' then 'paid' when p_status='rejected' then 'reversed' else 'pending' end where withdrawal_request_id=p_request_id;
 return jsonb_build_object('id',p_request_id,'status',p_status);
end;$$;
revoke all on function public.api_review_withdrawal(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.api_review_withdrawal(uuid,uuid,text,text) to service_role;