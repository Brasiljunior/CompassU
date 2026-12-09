create or replace function public.institutional_portal_student_detail(p_tenant_id uuid,p_student_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.institution_memberships m join public.tenant_institutions t on t.id=m.tenant_institution_id join public.institutions i on i.id=t.catalog_institution_id where m.user_id=auth.uid() and m.tenant_institution_id=p_tenant_id and m.active and m.role='institution_admin' and t.active and i.sector between 1 and 6) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 if not exists(select 1 from public.institution_student_assignments s where s.user_id=p_student_id and s.tenant_institution_id=p_tenant_id) then raise exception 'Student unavailable' using errcode='42501'; end if;
 select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'attempts',coalesce((select jsonb_agg(to_jsonb(a) order by a.started_at desc) from (select x.id,x.status,x.started_at,x.completed_at from public.assessment_attempts x join public.institution_assessment_affiliations f on f.attempt_id=x.id and f.tenant_institution_id=p_tenant_id where x.user_id=p_student_id order by x.started_at desc limit 100) a),'[]'::jsonb)) into result from (select p_student_id as id) s left join public.profiles p on p.id=s.id;
 return result;
end $$;
revoke all on function public.institutional_portal_student_detail(uuid,uuid) from public,anon;
grant execute on function public.institutional_portal_student_detail(uuid,uuid) to authenticated;