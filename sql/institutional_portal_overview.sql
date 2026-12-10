create or replace function public.institutional_portal_overview(p_tenant_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
 if auth.uid() is null or not exists (
 select 1 from public.institution_memberships m join public.tenant_institutions t on t.id=m.tenant_institution_id join public.institutions i on i.id=t.catalog_institution_id
 where m.user_id=auth.uid() and m.tenant_institution_id=p_tenant_id and m.active and m.role='institution_admin' and t.active and i.sector between 1 and 6
 ) then raise exception 'Institutional access denied' using errcode='42501'; end if;
 with cohort as (select s.user_id from public.institution_student_assignments s where s.tenant_institution_id=p_tenant_id),
 activity as (select c.user_id, bool_or(a.status='completed') as completed, count(a.id)>0 as started from cohort c left join public.assessment_attempts a on a.user_id=c.user_id and exists(select 1 from public.institution_assessment_affiliations f where f.attempt_id=a.id and f.tenant_institution_id=p_tenant_id) group by c.user_id)
 select jsonb_build_object('assigned_students',count(*),'started_students',count(*) filter(where started),'completed_students',count(*) filter(where completed),'outstanding_students',count(*) filter(where completed is not true),'completion_rate',round(100.0*count(*) filter(where completed)/nullif(count(*),0),1),'scope','verified_assignments_and_attempt_affiliations') into result from activity;
 return result;
end $$;
revoke all on function public.institutional_portal_overview(uuid) from public, anon;
grant execute on function public.institutional_portal_overview(uuid) to authenticated;