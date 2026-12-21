-- TASKBRIDGE AI product modules and Bachs credit purchase workflow
-- Applied to Supabase project fccsyohuwjwbuvyyysqz on 2026-12-21.

create table if not exists public.credit_purchase_orders (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete restrict,
 package_id uuid not null references public.credit_packages(id), coupon_id uuid references public.coupons(id),
 order_reference text not null unique, credits numeric(14,3) not null check(credits>0),
 amount_before_discount_kobo bigint not null check(amount_before_discount_kobo>=0),
 discount_amount_kobo bigint not null default 0 check(discount_amount_kobo>=0),
 amount_due_kobo bigint not null check(amount_due_kobo>=0), coupon_code text,
 provider text not null default 'bachs', provider_reference text,
 status text not null default 'pending' check(status in('pending','paid','failed','expired','cancelled')),
 metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), paid_at timestamptz,
 unique(provider,provider_reference)
);
create index if not exists credit_purchase_orders_user_created_idx on public.credit_purchase_orders(user_id,created_at desc);
create index if not exists credit_purchase_orders_coupon_status_idx on public.credit_purchase_orders(coupon_id,status,created_at);
create table if not exists public.bachs_webhook_events(
 id text primary key,event_type text not null,checkout_id text,received_at timestamptz not null default now(),
 processed_at timestamptz,payload jsonb not null default '{}'::jsonb
);
create table if not exists public.training_programs(
 id uuid primary key default gen_random_uuid(),title text not null,slug text unique,summary text not null default '',
 description text not null default '',category text,level text not null default 'beginner',cover_image_url text,
 status text not null default 'draft' check(status in('draft','published','archived')),created_by uuid references auth.users(id),
 published_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table if not exists public.training_lessons(
 id uuid primary key default gen_random_uuid(),program_id uuid not null references public.training_programs(id) on delete cascade,
 title text not null,content text not null default '',video_url text,sort_order integer not null default 0,
 is_preview boolean not null default false,created_at timestamptz not null default now()
);
create table if not exists public.training_enrollments(
 id uuid primary key default gen_random_uuid(),program_id uuid not null references public.training_programs(id) on delete cascade,
 student_id uuid not null references auth.users(id) on delete cascade,status text not null default 'active' check(status in('active','completed','cancelled')),
 progress_percent numeric(5,2) not null default 0 check(progress_percent between 0 and 100),
 enrolled_at timestamptz not null default now(),completed_at timestamptz,unique(program_id,student_id)
);
create table if not exists public.training_assessments(
 id uuid primary key default gen_random_uuid(),program_id uuid not null references public.training_programs(id) on delete cascade,
 title text not null,instructions text not null default '',questions jsonb not null default '[]'::jsonb,
 pass_mark numeric(5,2) not null default 70 check(pass_mark between 0 and 100),max_attempts integer not null default 3 check(max_attempts>0),
 is_published boolean not null default false,created_at timestamptz not null default now()
);
create table if not exists public.assessment_attempts(
 id uuid primary key default gen_random_uuid(),assessment_id uuid not null references public.training_assessments(id) on delete cascade,
 student_id uuid not null references auth.users(id) on delete cascade,answers jsonb not null default '{}'::jsonb,
 score numeric(5,2),passed boolean,submitted_at timestamptz,created_at timestamptz not null default now()
);
create table if not exists public.work_tasks(
 id uuid primary key default gen_random_uuid(),title text not null,description text not null default '',instructions text not null default '',
 category text,reward_kobo bigint not null default 0 check(reward_kobo>=0),slots integer not null default 1 check(slots>0),
 deadline timestamptz,status text not null default 'draft' check(status in('draft','published','paused','closed')),
 created_by uuid references auth.users(id),created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table if not exists public.task_assignments(
 id uuid primary key default gen_random_uuid(),task_id uuid not null references public.work_tasks(id) on delete cascade,
 student_id uuid not null references auth.users(id) on delete cascade,assigned_by uuid references auth.users(id),
 status text not null default 'assigned' check(status in('assigned','in_progress','submitted','approved','revision_requested','rejected','cancelled')),
 assigned_at timestamptz not null default now(),due_at timestamptz,unique(task_id,student_id)
);
create table if not exists public.task_submissions(
 id uuid primary key default gen_random_uuid(),assignment_id uuid not null references public.task_assignments(id) on delete cascade,
 student_id uuid not null references auth.users(id) on delete cascade,submission_text text not null default '',file_urls text[] not null default '{}',
 reviewer_id uuid references auth.users(id),reviewer_feedback text,status text not null default 'submitted' check(status in('submitted','approved','revision_requested','rejected')),
 submitted_at timestamptz not null default now(),reviewed_at timestamptz
);
create table if not exists public.student_verifications(
 id uuid primary key default gen_random_uuid(),student_id uuid not null references auth.users(id) on delete cascade,
 verification_type text not null default 'identity',amount_kobo bigint not null default 5000000 check(amount_kobo>=0),
 status text not null default 'pending_payment' check(status in('pending_payment','pending_review','approved','rejected')),
 provider_reference text,evidence_urls text[] not null default '{}',reviewer_id uuid references auth.users(id),reviewer_note text,
 created_at timestamptz not null default now(),reviewed_at timestamptz
);
create table if not exists public.earnings_ledger(
 id uuid primary key default gen_random_uuid(),student_id uuid not null references auth.users(id) on delete restrict,
 task_assignment_id uuid references public.task_assignments(id),amount_kobo bigint not null check(amount_kobo>0),
 entry_type text not null check(entry_type in('earning','adjustment','withdrawal','reversal')),
 status text not null default 'available' check(status in('pending','available','paid','reversed')),
 description text not null default '',created_by uuid references auth.users(id),created_at timestamptz not null default now()
);
create table if not exists public.withdrawal_requests(
 id uuid primary key default gen_random_uuid(),student_id uuid not null references auth.users(id) on delete restrict,
 amount_kobo bigint not null check(amount_kobo>0),bank_name text not null,account_number text not null,account_name text not null,
 status text not null default 'pending' check(status in('pending','processing','paid','rejected')),
 provider_reference text,reviewer_id uuid references auth.users(id),reviewer_note text,created_at timestamptz not null default now(),processed_at timestamptz
);
create table if not exists public.platform_settings(
 key text primary key,value jsonb not null default '{}'::jsonb,updated_by uuid references auth.users(id),updated_at timestamptz not null default now()
);

create index if not exists training_programs_status_idx on public.training_programs(status,published_at desc);
create index if not exists training_lessons_program_order_idx on public.training_lessons(program_id,sort_order);
create index if not exists training_enrollments_student_idx on public.training_enrollments(student_id,enrolled_at desc);
create index if not exists task_assignments_student_idx on public.task_assignments(student_id,assigned_at desc);
create index if not exists task_submissions_assignment_idx on public.task_submissions(assignment_id,submitted_at desc);
create index if not exists earnings_ledger_student_status_idx on public.earnings_ledger(student_id,status,created_at desc);
create index if not exists withdrawal_requests_student_idx on public.withdrawal_requests(student_id,created_at desc);
create unique index if not exists transactions_provider_reference_uidx on public.transactions(provider,provider_reference) where provider_reference is not null;

alter table public.credit_purchase_orders enable row level security;
alter table public.bachs_webhook_events enable row level security;
alter table public.training_programs enable row level security;
alter table public.training_lessons enable row level security;
alter table public.training_enrollments enable row level security;
alter table public.training_assessments enable row level security;
alter table public.assessment_attempts enable row level security;
alter table public.work_tasks enable row level security;
alter table public.task_assignments enable row level security;
alter table public.task_submissions enable row level security;
alter table public.student_verifications enable row level security;
alter table public.earnings_ledger enable row level security;
alter table public.withdrawal_requests enable row level security;
alter table public.platform_settings enable row level security;

create policy "students read own credit purchase orders" on public.credit_purchase_orders for select to authenticated using(user_id=(select auth.uid()) or private.has_role(array['owner','admin','finance_manager']));
create policy "staff read webhook events" on public.bachs_webhook_events for select to authenticated using(private.has_role(array['owner','admin','finance_manager']));
create policy "published programs readable" on public.training_programs for select to authenticated using(status='published' or private.has_role(array['owner','admin','trainer']));
create policy "training staff manage programs" on public.training_programs for all to authenticated using(private.has_role(array['owner','admin','trainer'])) with check(private.has_role(array['owner','admin','trainer']));
create policy "published lessons readable" on public.training_lessons for select to authenticated using(exists(select 1 from public.training_programs p where p.id=program_id and p.status='published') or private.has_role(array['owner','admin','trainer']));
create policy "training staff manage lessons" on public.training_lessons for all to authenticated using(private.has_role(array['owner','admin','trainer'])) with check(private.has_role(array['owner','admin','trainer']));
create policy "students read own enrollments" on public.training_enrollments for select to authenticated using(student_id=(select auth.uid()) or private.has_role(array['owner','admin','trainer']));
create policy "students enroll themselves" on public.training_enrollments for insert to authenticated with check(student_id=(select auth.uid()) and exists(select 1 from public.training_programs p where p.id=program_id and p.status='published'));
create policy "students read published assessments" on public.training_assessments for select to authenticated using(is_published or private.has_role(array['owner','admin','trainer']));
create policy "training staff manage assessments" on public.training_assessments for all to authenticated using(private.has_role(array['owner','admin','trainer'])) with check(private.has_role(array['owner','admin','trainer']));
create policy "students read own assessment attempts" on public.assessment_attempts for select to authenticated using(student_id=(select auth.uid()) or private.has_role(array['owner','admin','trainer']));
create policy "students submit own assessment attempts" on public.assessment_attempts for insert to authenticated with check(student_id=(select auth.uid()) and exists(select 1 from public.training_assessments a where a.id=assessment_id and a.is_published));
create policy "published tasks readable" on public.work_tasks for select to authenticated using(status='published' or private.has_role(array['owner','admin','task_manager']));
create policy "task staff manage tasks" on public.work_tasks for all to authenticated using(private.has_role(array['owner','admin','task_manager'])) with check(private.has_role(array['owner','admin','task_manager']));
create policy "students read own assignments" on public.task_assignments for select to authenticated using(student_id=(select auth.uid()) or private.has_role(array['owner','admin','task_manager']));
create policy "task staff manage assignments" on public.task_assignments for all to authenticated using(private.has_role(array['owner','admin','task_manager'])) with check(private.has_role(array['owner','admin','task_manager']));
create policy "students read own submissions" on public.task_submissions for select to authenticated using(student_id=(select auth.uid()) or private.has_role(array['owner','admin','task_manager']));
create policy "students submit own work" on public.task_submissions for insert to authenticated with check(student_id=(select auth.uid()) and exists(select 1 from public.task_assignments a where a.id=assignment_id and a.student_id=(select auth.uid())));
create policy "task staff review submissions" on public.task_submissions for update to authenticated using(private.has_role(array['owner','admin','task_manager'])) with check(private.has_role(array['owner','admin','task_manager']));
create policy "students read own verifications" on public.student_verifications for select to authenticated using(student_id=(select auth.uid()) or private.has_role(array['owner','admin','finance_manager']));
create policy "verification staff manage" on public.student_verifications for all to authenticated using(private.has_role(array['owner','admin','finance_manager'])) with check(private.has_role(array['owner','admin','finance_manager']));
create policy "students read own earnings" on public.earnings_ledger for select to authenticated using(student_id=(select auth.uid()) or private.has_role(array['owner','admin','finance_manager']));
create policy "finance staff manage earnings" on public.earnings_ledger for all to authenticated using(private.has_role(array['owner','admin','finance_manager'])) with check(private.has_role(array['owner','admin','finance_manager']));
create policy "students read own withdrawals" on public.withdrawal_requests for select to authenticated using(student_id=(select auth.uid()) or private.has_role(array['owner','admin','finance_manager']));
create policy "students request own withdrawals" on public.withdrawal_requests for insert to authenticated with check(student_id=(select auth.uid()));
create policy "finance staff manage withdrawals" on public.withdrawal_requests for update to authenticated using(private.has_role(array['owner','admin','finance_manager'])) with check(private.has_role(array['owner','admin','finance_manager']));
create policy "staff read platform settings" on public.platform_settings for select to authenticated using(private.has_role(array['owner','admin']));
create policy "owner manages platform settings" on public.platform_settings for all to authenticated using(private.has_role(array['owner'])) with check(private.has_role(array['owner']));

create or replace function private.create_credit_purchase_order(p_user_id uuid,p_package_id uuid,p_coupon_code text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_package public.credit_packages%rowtype; v_coupon public.coupons%rowtype; v_order public.credit_purchase_orders%rowtype;
v_gross bigint;v_discount bigint:=0;v_net bigint;v_code text:=nullif(upper(trim(coalesce(p_coupon_code,''))),'');
v_reference text:='TB-'||replace(gen_random_uuid()::text,'-','');v_redemptions integer;v_pending integer;
begin
 select * into v_package from public.credit_packages where id=p_package_id and is_active=true;
 if not found then raise exception 'Credit package is unavailable';end if;
 if not exists(select 1 from public.profiles p where p.id=p_user_id and p.email_verified_at is not null and p.account_status='approved') then
  raise exception 'Your email must be verified and your account approved before purchasing credits';end if;
 v_gross:=v_package.price_kobo;
 if v_code is not null then
  select * into v_coupon from public.coupons where upper(code)=v_code for update;
  if not found or v_coupon.status<>'active' then raise exception 'Coupon is invalid or inactive';end if;
  if v_coupon.starts_at is not null and v_coupon.starts_at>now() then raise exception 'Coupon is not active yet';end if;
  if v_coupon.expires_at is not null and v_coupon.expires_at<=now() then raise exception 'Coupon has expired';end if;
  if v_gross<v_coupon.minimum_purchase_kobo then raise exception 'This package does not meet the coupon minimum purchase';end if;
  if cardinality(v_coupon.package_ids)>0 and not(p_package_id=any(v_coupon.package_ids)) then raise exception 'This coupon does not apply to this package';end if;
  select count(*) into v_redemptions from public.coupon_redemptions where coupon_id=v_coupon.id;
  select count(*) into v_pending from public.credit_purchase_orders where coupon_id=v_coupon.id and status='pending' and created_at>now()-interval '1 hour';
  if v_coupon.max_redemptions is not null and v_redemptions+v_pending>=v_coupon.max_redemptions then raise exception 'Coupon redemption limit reached';end if;
  if (select count(*) from public.coupon_redemptions where coupon_id=v_coupon.id and user_id=p_user_id)+
     (select count(*) from public.credit_purchase_orders where coupon_id=v_coupon.id and user_id=p_user_id and status='pending' and created_at>now()-interval '1 hour')>=v_coupon.per_student_limit then
   raise exception 'You have reached this coupon redemption limit';end if;
  v_discount:=floor(v_gross*v_coupon.discount_percent/100.0)::bigint;
 end if;
 v_net:=greatest(0,v_gross-v_discount);
 insert into public.credit_purchase_orders(user_id,package_id,coupon_id,order_reference,credits,amount_before_discount_kobo,discount_amount_kobo,amount_due_kobo,coupon_code)
 values(p_user_id,p_package_id,v_coupon.id,v_reference,v_package.credits,v_gross,v_discount,v_net,v_code) returning * into v_order;
 if v_net=0 then perform private.fulfill_credit_purchase(v_order.id,'coupon-zero-'||v_reference,null,0);select * into v_order from public.credit_purchase_orders where id=v_order.id;end if;
 return jsonb_build_object('id',v_order.id,'reference',v_order.order_reference,'credits',v_order.credits,'amount_due_kobo',v_order.amount_due_kobo,'status',v_order.status,'coupon_code',v_order.coupon_code);
end;$$;

create or replace function private.fulfill_credit_purchase(p_order_id uuid,p_event_id text,p_checkout_id text,p_paid_kobo bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_order public.credit_purchase_orders%rowtype;v_balance numeric(14,3);v_transaction_id uuid;
begin
 select * into v_order from public.credit_purchase_orders where id=p_order_id for update;
 if not found then raise exception 'Purchase order not found';end if;
 if v_order.status='paid' then return false;end if;
 if v_order.status<>'pending' then raise exception 'Purchase order is not payable';end if;
 if p_paid_kobo<>v_order.amount_due_kobo then raise exception 'Payment amount does not match order';end if;
 insert into public.bachs_webhook_events(id,event_type,checkout_id,payload,processed_at)
 values(p_event_id,'credit_purchase.fulfilled',p_checkout_id,jsonb_build_object('order_reference',v_order.order_reference),now()) on conflict(id) do nothing;
 if not found then return false;end if;
 insert into public.transactions(user_id,provider,provider_reference,transaction_type,amount_kobo,currency,status,metadata,verified_at)
 values(v_order.user_id,'bachs',coalesce(p_checkout_id,v_order.order_reference),'credit_purchase',p_paid_kobo,'NGN','succeeded',
 jsonb_build_object('order_reference',v_order.order_reference,'package_id',v_order.package_id,'credits',v_order.credits),now()) returning id into v_transaction_id;
 update public.credit_accounts set balance=balance+v_order.credits,updated_at=now() where user_id=v_order.user_id returning balance into v_balance;
 if v_balance is null then raise exception 'Credit account not found';end if;
 insert into public.credit_transactions(user_id,transaction_id,type,amount,balance_after,description,idempotency_key)
 values(v_order.user_id,v_transaction_id,'purchase',v_order.credits,v_balance,'Credit package purchase '||v_order.order_reference,'bachs:'||v_order.order_reference);
 if v_order.coupon_id is not null then
  insert into public.coupon_redemptions(coupon_id,user_id,package_id,transaction_id,original_amount_kobo,discount_amount_kobo,final_amount_kobo,discount_percent)
  select v_order.coupon_id,v_order.user_id,v_order.package_id,v_transaction_id,v_order.amount_before_discount_kobo,v_order.discount_amount_kobo,v_order.amount_due_kobo,c.discount_percent
  from public.coupons c where c.id=v_order.coupon_id;
 end if;
 update public.credit_purchase_orders set status='paid',provider_reference=coalesce(p_checkout_id,provider_reference),paid_at=now() where id=p_order_id;
 return true;
end;$$;
revoke all on function private.create_credit_purchase_order(uuid,uuid,text) from public,anon,authenticated;
revoke all on function private.fulfill_credit_purchase(uuid,text,text,bigint) from public,anon,authenticated;
grant execute on function private.create_credit_purchase_order(uuid,uuid,text) to service_role;
grant execute on function private.fulfill_credit_purchase(uuid,text,text,bigint) to service_role;
create or replace function public.api_create_credit_purchase_order(p_user_id uuid,p_package_id uuid,p_coupon_code text default null)
returns jsonb language sql security definer set search_path='' as $$select private.create_credit_purchase_order(p_user_id,p_package_id,p_coupon_code);$$;
create or replace function public.api_fulfill_credit_purchase(p_order_id uuid,p_event_id text,p_checkout_id text,p_paid_kobo bigint)
returns boolean language sql security definer set search_path='' as $$select private.fulfill_credit_purchase(p_order_id,p_event_id,p_checkout_id,p_paid_kobo);$$;
revoke all on function public.api_create_credit_purchase_order(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.api_fulfill_credit_purchase(uuid,text,text,bigint) from public,anon,authenticated;
grant execute on function public.api_create_credit_purchase_order(uuid,uuid,text) to service_role;
grant execute on function public.api_fulfill_credit_purchase(uuid,text,text,bigint) to service_role;
