create or replace function public.institutional_portal_overview(p_tenant_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institutional access denied' using errcode='42501'; end if;
 with cohort as (select s.user_id from public.institution_student_assignments s where s.tenant_institution_id=p_tenant_id),
 activity as (select c.user_id, bool_or(a.status='completed') as completed, count(a.id)>0 as started from cohort c left join public.assessment_attempts a on a.user_id=c.user_id group by c.user_id)
 select jsonb_build_object('assigned_students',count(*),'started_students',count(*) filter(where started),'completed_students',count(*) filter(where completed),'outstanding_students',count(*) filter(where completed is not true),'completion_rate',round(100.0*count(*) filter(where completed)/nullif(count(*),0),1),'scope','current_verified_student_cohort_all_time_participation') into result from activity;
 return result;
end $$;
revoke all on function public.institutional_portal_overview(uuid) from public, anon;
grant execute on function public.institutional_portal_overview(uuid) to authenticated;
create or replace function public.institutional_portal_students(p_tenant_id uuid,p_limit integer default 50,p_offset integer default 0)
returns table(student_id uuid,first_name text,last_name text,assessment_status text,last_activity timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 return query select s.user_id,p.first_name::text,p.last_name::text,
 case when coalesce(a.completed,false) then 'Completed' when a.activity is not null then 'Started' else 'Not started' end,
 a.activity
 from public.institution_student_assignments s left join public.profiles p on p.id=s.user_id
 left join lateral (select bool_or(x.status='completed') completed,max(coalesce(x.completed_at,x.started_at)) activity from public.assessment_attempts x where x.user_id=s.user_id) a on true
 where s.tenant_institution_id=p_tenant_id
 order by p.last_name,p.first_name,s.user_id limit least(greatest(coalesce(p_limit,50),1),100) offset greatest(coalesce(p_offset,0),0);
end $$;
revoke all on function public.institutional_portal_students(uuid,integer,integer) from public,anon;
grant execute on function public.institutional_portal_students(uuid,integer,integer) to authenticated;
create or replace function public.institutional_portal_students_filtered(p_tenant_id uuid,p_limit integer default 50,p_offset integer default 0,p_search text default '',p_status text default '')
returns table(student_id uuid,first_name text,last_name text,assessment_status text,last_activity timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 return query select s.user_id,coalesce(nullif(p.first_name::text,''),nullif(u.raw_user_meta_data->>'full_name','')),p.last_name::text,
 case when coalesce(a.completed,false) then 'Completed' when a.activity is not null then 'Started' else 'Not started' end,
 a.activity
 from public.institution_student_assignments s left join public.profiles p on p.id=s.user_id left join auth.users u on u.id=s.user_id
 left join lateral (select bool_or(x.status='completed') completed,max(coalesce(x.completed_at,x.started_at)) activity from public.assessment_attempts x where x.user_id=s.user_id) a on true
 where s.tenant_institution_id=p_tenant_id
 and (coalesce(trim(p_search),'')='' or strpos(lower(coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),u.raw_user_meta_data->>'full_name','')),lower(trim(p_search)))>0)
 and (coalesce(p_status,'')='' or p_status=case when coalesce(a.completed,false) then 'Completed' when a.activity is not null then 'Started' else 'Not started' end)
 order by p.last_name,p.first_name,s.user_id limit least(greatest(coalesce(p_limit,50),1),100) offset greatest(coalesce(p_offset,0),0);
end $$;
revoke all on function public.institutional_portal_students_filtered(uuid,integer,integer,text,text) from public,anon;
grant execute on function public.institutional_portal_students_filtered(uuid,integer,integer,text,text) to authenticated;
create or replace function public.institutional_portal_outreach(p_tenant_id uuid)
returns table(student_id uuid,student_name text,email text,assessment_status text)
language plpgsql stable security definer set search_path='' as $function$
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
return query select s.user_id,coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),nullif(u.raw_user_meta_data->>'full_name',''),'Name unavailable'),u.email::text,case when a.activity is not null then 'Started' else 'Not started' end
from public.institution_student_assignments s join auth.users u on u.id=s.user_id left join public.profiles p on p.id=s.user_id
left join lateral (select bool_or(x.status='completed') completed,max(coalesce(x.completed_at,x.started_at)) activity from public.assessment_attempts x where x.user_id=s.user_id) a on true
where s.tenant_institution_id=p_tenant_id and not coalesce(a.completed,false)
order by 4,2,1;
end $function$;
revoke all on function public.institutional_portal_outreach(uuid) from public,anon;
grant execute on function public.institutional_portal_outreach(uuid) to authenticated;
