-- Public university lookup and profile university foreign-key resolution.
alter table public.universities enable row level security;
grant select on public.universities to anon, authenticated;
drop policy if exists "public can view active universities" on public.universities;
create policy "public can view active universities" on public.universities
for select to anon, authenticated using (is_active = true);

insert into public.universities(name,state,is_active) values
('Abia State University, Uturu','Abia',true),('Ahmadu Bello University, Zaria','Kaduna',true),('Afe Babalola University, Ado-Ekiti','Ekiti',true),('African University of Science and Technology, Abuja','FCT',true),('Ajayi Crowther University, Oyo','Oyo',true),('Ambrose Alli University, Ekpoma','Edo',true),('American University of Nigeria, Yola','Adamawa',true),('Babcock University, Ilishan-Remo','Ogun',true),('Bayero University, Kano','Kano',true),('Bells University of Technology, Ota','Ogun',true),('Bowen University, Iwo','Osun',true),('Caleb University, Lagos','Lagos',true),('Covenant University, Ota','Ogun',true),('Delta State University, Abraka','Delta',true),('Ebonyi State University, Abakaliki','Ebonyi',true),('Ekiti State University, Ado-Ekiti','Ekiti',true),('Enugu State University of Science and Technology, Enugu','Enugu',true),('Federal University of Agriculture, Abeokuta','Ogun',true),('Federal University of Technology, Akure','Ondo',true),('Federal University of Technology, Minna','Niger',true),('Federal University of Technology, Owerri','Imo',true),('Federal University, Oye-Ekiti (FUOYE)','Ekiti',true),('Federal University, Lokoja','Kogi',true),('Federal University, Lafia','Nasarawa',true),('Federal University, Dutse','Jigawa',true),('Federal University, Kashere','Gombe',true),('Federal University, Wukari','Taraba',true),('Federal University, Dutsin-Ma','Katsina',true),('Federal University, Birnin-Kebbi','Kebbi',true),('Federal University, Gusau','Zamfara',true),('Federal University, Otuoke','Bayelsa',true),('Federal University of Health Sciences, Otukpo','Benue',true),('Imo State University, Owerri','Imo',true),('Kwara State University, Malete','Kwara',true),('Lagos State University, Ojo','Lagos',true),('Ladoke Akintola University of Technology, Ogbomoso','Oyo',true),('Landmark University, Omu-Aran','Kwara',true),('Nnamdi Azikiwe University, Awka','Anambra',true),('Obafemi Awolowo University, Ile-Ife','Osun',true),('Pan-Atlantic University, Lagos','Lagos',true),('Rivers State University, Port Harcourt','Rivers',true),('Tai Solarin University of Education, Ijagun','Ogun',true),('University of Abuja','FCT',true),('University of Benin, Benin City','Edo',true),('University of Calabar','Cross River',true),('University of Ibadan','Oyo',true),('University of Ilorin','Kwara',true),('University of Jos','Plateau',true),('University of Lagos (UNILAG)','Lagos',true),('University of Maiduguri','Borno',true),('University of Nigeria, Nsukka','Enugu',true),('University of Port Harcourt','Rivers',true),('Usmanu Danfodiyo University, Sokoto','Sokoto',true),('National Open University of Nigeria','FCT',true),('Bingham University, Karu','Nasarawa',true),('Caritas University, Enugu','Enugu',true),('Igbinedion University, Okada','Edo',true),('Madonna University, Nigeria','Anambra',true),('Redeemer’s University, Ede','Osun',true),('Veritas University, Abuja','FCT',true),('FUOYE','Ekiti',true)
on conflict(name) do update set state=excluded.state,is_active=true;

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_university_id uuid;
begin
 select id into v_university_id from public.universities
 where lower(name)=lower(coalesce(new.raw_user_meta_data->>'university_name',''))
 and is_active=true limit 1;
 insert into public.profiles(id,full_name,email,phone,university_id,university_name,department,academic_level,email_verified_at)
 values(new.id,coalesce(new.raw_user_meta_data->>'full_name',''),coalesce(new.email,''),
  new.raw_user_meta_data->>'phone',v_university_id,new.raw_user_meta_data->>'university_name',
  new.raw_user_meta_data->>'department',new.raw_user_meta_data->>'academic_level',
  case when new.email_confirmed_at is not null then new.email_confirmed_at else null end)
 on conflict(id) do nothing;
 insert into public.credit_accounts(user_id) values(new.id) on conflict(user_id) do nothing;
 if new.email_confirmed_at is not null and lower(coalesce(new.email,''))=lower('nancyandersonok908@gmail.com') then
  insert into public.user_roles(user_id,role) values(new.id,'owner') on conflict do nothing;
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,metadata)
  values(new.id,'owner_bootstrapped_after_email_verification','user',new.id,jsonb_build_object('email',lower(new.email))) on conflict do nothing;
 else
  insert into public.user_roles(user_id,role) values(new.id,'student') on conflict do nothing;
 end if;
 return new;
end;
$$;
