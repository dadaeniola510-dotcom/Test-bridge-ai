-- Make platform-configured verification and withdrawal fees authoritative in the database.
-- The original verification order table fixed the amount at exactly ₦50,000; allow owner-configured amounts within the supported range.
ALTER TABLE public.verification_payment_orders DROP CONSTRAINT IF EXISTS verification_payment_orders_amount_kobo_check;
ALTER TABLE public.verification_payment_orders ADD CONSTRAINT verification_payment_orders_amount_kobo_check CHECK(amount_kobo BETWEEN 100 AND 5000000);
CREATE OR REPLACE FUNCTION public.api_create_verification_order(p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_verification public.student_verifications%rowtype;v_order public.verification_payment_orders%rowtype;v_reference text:='TBV-'||replace(gen_random_uuid()::text,'-','');v_fee_kobo bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=p_user_id AND p.email_verified_at IS NOT NULL) THEN RAISE EXCEPTION 'Verify your email address before requesting verification'; END IF;
 IF EXISTS(SELECT 1 FROM public.student_verifications WHERE student_id=p_user_id AND status IN('pending_review','approved')) THEN RAISE EXCEPTION 'Your verification is already under review or approved'; END IF;
 SELECT GREATEST(0,COALESCE((value #>> '{}')::bigint,5000000)) INTO v_fee_kobo FROM public.platform_settings WHERE key='verification_fee_kobo';
 v_fee_kobo:=COALESCE(v_fee_kobo,5000000);
 IF v_fee_kobo<100 OR v_fee_kobo>5000000 THEN RAISE EXCEPTION 'Verification fee must be between ₦1 and ₦50,000'; END IF;
 SELECT * INTO v_verification FROM public.student_verifications WHERE student_id=p_user_id AND status='pending_payment' ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF NOT FOUND THEN INSERT INTO public.student_verifications(student_id,verification_type,amount_kobo,status) VALUES(p_user_id,'identity',v_fee_kobo,'pending_payment') RETURNING * INTO v_verification;
 ELSE UPDATE public.student_verifications SET amount_kobo=v_fee_kobo WHERE id=v_verification.id RETURNING * INTO v_verification; END IF;
 UPDATE public.verification_payment_orders SET status='expired' WHERE verification_id=v_verification.id AND status='pending' AND created_at<=now()-interval '55 minutes';
 SELECT * INTO v_order FROM public.verification_payment_orders WHERE verification_id=v_verification.id AND status='pending' ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF FOUND THEN
  IF v_order.amount_kobo<>v_fee_kobo THEN UPDATE public.verification_payment_orders SET status='expired' WHERE id=v_order.id;
  ELSE RETURN jsonb_build_object('id',v_order.id,'verification_id',v_verification.id,'reference',v_order.order_reference,'amount_kobo',v_order.amount_kobo,'status',v_order.status,'checkout_url',v_order.checkout_url); END IF;
 END IF;
 INSERT INTO public.verification_payment_orders(verification_id,user_id,order_reference,amount_kobo) VALUES(v_verification.id,p_user_id,v_reference,v_fee_kobo) RETURNING * INTO v_order;
 RETURN jsonb_build_object('id',v_order.id,'verification_id',v_verification.id,'reference',v_order.order_reference,'amount_kobo',v_order.amount_kobo,'status',v_order.status,'checkout_url',null);
END; $$;

CREATE OR REPLACE FUNCTION public.api_create_withdrawal(p_student_id uuid,p_amount_kobo bigint,p_bank_name text,p_account_number text,p_account_name text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_available bigint;v_id uuid;v_minimum bigint;
BEGIN
 SELECT GREATEST(0,COALESCE((value #>> '{}')::bigint,100000)) INTO v_minimum FROM public.platform_settings WHERE key='minimum_withdrawal_kobo';
 v_minimum:=COALESCE(v_minimum,100000);
 IF p_student_id IS NULL OR p_amount_kobo<v_minimum THEN RAISE EXCEPTION 'Minimum withdrawal is ₦%',(v_minimum/100); END IF;
 IF length(trim(coalesce(p_bank_name,'')))<2 OR length(trim(coalesce(p_account_name,'')))<2 OR trim(coalesce(p_account_number,'')) !~ '^[0-9]{10}$' THEN RAISE EXCEPTION 'Enter valid bank details'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_student_id::text,0));
 SELECT COALESCE(SUM(CASE WHEN entry_type IN('earning','adjustment') AND status='available' THEN amount_kobo ELSE 0 END),0)-COALESCE(SUM(CASE WHEN entry_type='withdrawal' AND status IN('pending','paid') THEN amount_kobo ELSE 0 END),0) INTO v_available FROM public.earnings_ledger WHERE student_id=p_student_id;
 IF p_amount_kobo>v_available THEN RAISE EXCEPTION 'Your available earnings are not enough for this withdrawal'; END IF;
 INSERT INTO public.withdrawal_requests(student_id,amount_kobo,bank_name,account_number,account_name,status) VALUES(p_student_id,p_amount_kobo,left(trim(p_bank_name),100),trim(p_account_number),left(trim(p_account_name),150),'pending') RETURNING id INTO v_id;
 INSERT INTO public.earnings_ledger(student_id,withdrawal_request_id,amount_kobo,entry_type,status,description,created_by) VALUES(p_student_id,v_id,p_amount_kobo,'withdrawal','pending','Withdrawal request',p_student_id);
 RETURN jsonb_build_object('id',v_id,'status','pending','amount_kobo',p_amount_kobo);
END; $$;

CREATE OR REPLACE FUNCTION public.api_create_bachs_withdrawal(p_student_id uuid,p_amount_kobo bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_available bigint;v_id uuid;v_name text;v_minimum bigint;
BEGIN
 SELECT GREATEST(0,COALESCE((value #>> '{}')::bigint,100000)) INTO v_minimum FROM public.platform_settings WHERE key='minimum_withdrawal_kobo';
 v_minimum:=COALESCE(v_minimum,100000);
 IF p_student_id IS NULL OR p_amount_kobo<v_minimum THEN RAISE EXCEPTION 'Minimum withdrawal is ₦%',(v_minimum/100); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.student_payout_accounts a WHERE a.user_id=p_student_id AND a.payout_ready=true AND a.payout_destination_id IS NOT NULL) THEN RAISE EXCEPTION 'Connect and verify your Bachs payout bank first'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_student_id::text,0));
 SELECT COALESCE(SUM(CASE WHEN entry_type IN('earning','adjustment') AND status='available' THEN amount_kobo ELSE 0 END),0)-COALESCE(SUM(CASE WHEN entry_type='withdrawal' AND status IN('pending','paid') THEN amount_kobo ELSE 0 END),0) INTO v_available FROM public.earnings_ledger WHERE student_id=p_student_id;
 IF p_amount_kobo>v_available THEN RAISE EXCEPTION 'Your available earnings are not enough for this withdrawal'; END IF;
 SELECT full_name INTO v_name FROM public.profiles WHERE id=p_student_id;
 INSERT INTO public.withdrawal_requests(student_id,amount_kobo,bank_name,account_number,account_name,status,provider) VALUES(p_student_id,p_amount_kobo,'Bachs Connect','CONNECTED',COALESCE(v_name,'TaskBridge student'),'pending','bachs_connect') RETURNING id INTO v_id;
 INSERT INTO public.earnings_ledger(student_id,withdrawal_request_id,amount_kobo,entry_type,status,description,created_by) VALUES(p_student_id,v_id,p_amount_kobo,'withdrawal','pending','Bachs Connect withdrawal',p_student_id);
 RETURN jsonb_build_object('id',v_id,'status','pending','amount_kobo',p_amount_kobo);
END; $$;
UPDATE public.platform_settings SET value='100000'::jsonb,updated_at=now() WHERE key='minimum_withdrawal_kobo' AND value='500000'::jsonb;
