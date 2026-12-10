create or replace function public.institutional_portal_students(p_tenant_id uuid,p_limit integer default 50,p_offset integer default 0)
returns table(student_id uuid,first_name text,last_name text,assessment_status text,last_activity timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 return query select s.user_id,coalesce(nullif(p.first_name::text,''),nullif(u.raw_user_meta_data->>'first_name','')),coalesce(nullif(p.last_name::text,''),nullif(u.raw_user_meta_data->>'last_name','')),
 case when coalesce(a.completed,false) then 'Completed' when a.activity is not null then 'Started' else 'Not started' end,
 a.activity
 from public.institution_student_assignments s left join public.profiles p on p.id=s.user_id left join auth.users u on u.id=s.user_id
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
 return query select s.user_id,coalesce(nullif(p.first_name::text,''),nullif(u.raw_user_meta_data->>'first_name',''),nullif(u.raw_user_meta_data->>'full_name','')),coalesce(nullif(p.last_name::text,''),nullif(u.raw_user_meta_data->>'last_name','')),
 case when coalesce(a.completed,false) then 'Completed' when a.activity is not null then 'Started' else 'Not started' end,
 a.activity
 from public.institution_student_assignments s left join public.profiles p on p.id=s.user_id left join auth.users u on u.id=s.user_id
 left join lateral (select bool_or(x.status='completed') completed,max(coalesce(x.completed_at,x.started_at)) activity from public.assessment_attempts x where x.user_id=s.user_id) a on true
 where s.tenant_institution_id=p_tenant_id
 and (coalesce(trim(p_search),'')='' or strpos(lower(coalesce(nullif(trim(concat_ws(' ',coalesce(nullif(p.first_name,''),u.raw_user_meta_data->>'first_name'),coalesce(nullif(p.last_name,''),u.raw_user_meta_data->>'last_name'))),''),u.raw_user_meta_data->>'full_name','')),lower(trim(p_search)))>0)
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
return query select s.user_id,coalesce(nullif(trim(concat_ws(' ',coalesce(nullif(p.first_name,''),u.raw_user_meta_data->>'first_name'),coalesce(nullif(p.last_name,''),u.raw_user_meta_data->>'last_name'))),''),nullif(u.raw_user_meta_data->>'full_name',''),'Name unavailable'),u.email::text,case when a.activity is not null then 'Started' else 'Not started' end
from public.institution_student_assignments s join auth.users u on u.id=s.user_id left join public.profiles p on p.id=s.user_id
left join lateral (select bool_or(x.status='completed') completed,max(coalesce(x.completed_at,x.started_at)) activity from public.assessment_attempts x where x.user_id=s.user_id) a on true
where s.tenant_institution_id=p_tenant_id and not coalesce(a.completed,false)
order by 4,2,1;
end $function$;
revoke all on function public.institutional_portal_outreach(uuid) from public,anon;
grant execute on function public.institutional_portal_outreach(uuid) to authenticated;
