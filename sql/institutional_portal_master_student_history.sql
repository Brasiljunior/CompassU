create or replace function public.institutional_portal_student_detail(p_tenant_id uuid,p_student_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 if not exists(select 1 from public.institution_student_assignments s where s.user_id=p_student_id and s.tenant_institution_id=p_tenant_id) then raise exception 'Student unavailable' using errcode='42501'; end if;
 select jsonb_build_object('first_name',coalesce(nullif(p.first_name,''),u.raw_user_meta_data->>'first_name'),'last_name',coalesce(nullif(p.last_name,''),u.raw_user_meta_data->>'last_name'),'attempts',coalesce((select jsonb_agg(to_jsonb(a) order by a.started_at desc) from (select x.id,x.status,x.started_at,x.completed_at from public.assessment_attempts x where x.user_id=p_student_id and (public.is_compassu_master_admin() or exists(select 1 from public.institution_assessment_affiliations f where f.attempt_id=x.id and f.tenant_institution_id=p_tenant_id)) order by x.started_at desc limit 100) a),'[]'::jsonb)) into result from (select p_student_id as id) s left join public.profiles p on p.id=s.id left join auth.users u on u.id=s.id;
 return result;
end $$;
revoke all on function public.institutional_portal_student_detail(uuid,uuid) from public,anon;
grant execute on function public.institutional_portal_student_detail(uuid,uuid) to authenticated;