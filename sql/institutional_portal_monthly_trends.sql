create or replace function public.institutional_portal_monthly_trends(p_tenant_id uuid)
returns jsonb language plpgsql stable security definer set search_path to ''
AS $function$
declare result jsonb;
begin
 if auth.uid() is null or not exists (
 select 1 from public.institution_memberships m join public.tenant_institutions t on t.id=m.tenant_institution_id join public.institutions i on i.id=t.catalog_institution_id
 where m.user_id=auth.uid() and m.tenant_institution_id=p_tenant_id and m.active and m.role='institution_admin' and t.active and i.sector between 1 and 6
 ) then raise exception 'Institutional access denied' using errcode='42501'; end if;

 with first_completion as (
 select a.user_id,min(a.completed_at) as completed_at
 from public.assessment_attempts a
 where a.status='completed' and a.completed_at is not null and a.completed_at<=now()
 and exists(select 1 from public.institution_student_assignments s where s.user_id=a.user_id and s.tenant_institution_id=p_tenant_id)
 and exists(select 1 from public.institution_assessment_affiliations f where f.attempt_id=a.id and f.tenant_institution_id=p_tenant_id)
 group by a.user_id
 ), months as (
 select generate_series(date_trunc('month',now() at time zone 'UTC')-interval '11 months',date_trunc('month',now() at time zone 'UTC'),interval '1 month') as month
 ), counts as (
 select to_char(m.month,'YYYY-MM') as month,count(f.user_id) as n
 from months m left join first_completion f on date_trunc('month',f.completed_at at time zone 'UTC')=m.month group by m.month
 )
 select jsonb_agg(jsonb_build_object('month',month,'students',case when n between 1 and 4 then null else n end,'suppressed',n between 1 and 4) order by month) into result from counts;
 return result;
end $function$;
revoke all on function public.institutional_portal_monthly_trends(uuid) from public,anon;
grant execute on function public.institutional_portal_monthly_trends(uuid) to authenticated;
