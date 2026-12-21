create or replace function private.enforce_task_assignment_slots()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_slots integer;v_assigned integer;
begin
 select slots into v_slots from public.work_tasks where id=new.task_id and status='published' for update;
 if v_slots is null then raise exception 'Task is not available for assignment';end if;
 select count(*) into v_assigned from public.task_assignments where task_id=new.task_id;
 if v_assigned>=v_slots then raise exception 'All task slots have been assigned';end if;
 return new;
end;$$;
drop trigger if exists enforce_task_assignment_slots on public.task_assignments;
create trigger enforce_task_assignment_slots before insert on public.task_assignments
for each row execute function private.enforce_task_assignment_slots();