-- Enforce the Owner's registration switch inside the auth-user creation trigger.
CREATE OR REPLACE FUNCTION private.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_university_id uuid;v_registration_enabled boolean;
BEGIN
 IF lower(coalesce(NEW.email,''))<>lower('nancyandersonok908@gmail.com') THEN
  SELECT (value #>> '{}')::boolean INTO v_registration_enabled FROM public.platform_settings WHERE key='registration_enabled';
  IF COALESCE(v_registration_enabled,true)=false THEN RAISE EXCEPTION 'New registrations are temporarily closed. Please check back later.'; END IF;
 END IF;
 SELECT id INTO v_university_id FROM public.universities WHERE lower(name)=lower(coalesce(NEW.raw_user_meta_data->>'university_name','')) AND is_active=true LIMIT 1;
 INSERT INTO public.profiles(id,full_name,email,phone,university_id,university_name,department,academic_level,email_verified_at)
 VALUES(NEW.id,coalesce(NEW.raw_user_meta_data->>'full_name',''),coalesce(NEW.email,''),NEW.raw_user_meta_data->>'phone',v_university_id,NEW.raw_user_meta_data->>'university_name',NEW.raw_user_meta_data->>'department',NEW.raw_user_meta_data->>'academic_level',CASE WHEN NEW.email_confirmed_at IS NOT NULL THEN NEW.email_confirmed_at ELSE NULL END)
 ON CONFLICT(id) DO NOTHING;
 INSERT INTO public.credit_accounts(user_id) VALUES(NEW.id) ON CONFLICT(user_id) DO NOTHING;
 IF NEW.email_confirmed_at IS NOT NULL AND lower(coalesce(NEW.email,''))=lower('nancyandersonok908@gmail.com') THEN
  INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'owner') ON CONFLICT DO NOTHING;
  INSERT INTO public.audit_logs(actor_id,action,entity_type,entity_id,metadata) VALUES(NEW.id,'owner_bootstrapped_after_email_verification','user',NEW.id,jsonb_build_object('email',lower(NEW.email))) ON CONFLICT DO NOTHING;
 ELSE
  INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'student') ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END; $$;
