create or replace function public.institutional_portal_recommendation_analytics(p_tenant_id uuid)
returns jsonb language plpgsql stable security definer set search_path to ''
AS $function$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.institution_memberships m join public.tenant_institutions t on t.id=m.tenant_institution_id join public.institutions i on i.id=t.catalog_institution_id where m.user_id=auth.uid() and m.tenant_institution_id=p_tenant_id and m.active and m.role='institution_admin' and t.active and i.sector between 1 and 6) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 with latest as (
 select distinct on (a.user_id) a.id,a.user_id
 from public.assessment_attempts a
 where a.status='completed'
 and exists(select 1 from public.institution_student_assignments s where s.user_id=a.user_id and s.tenant_institution_id=p_tenant_id)
 and exists(select 1 from public.institution_assessment_affiliations f where f.attempt_id=a.id and f.tenant_institution_id=p_tenant_id)
 and exists(select 1 from public.institution_assessment_authorizations z where z.attempt_id=a.id and z.tenant_institution_id=p_tenant_id and z.approved and z.approved_at is not null and z.approved_at<=now() and z.revoked_at is null)
 order by a.user_id,a.completed_at desc nulls last,a.id
 ), top_match as (
 select l.user_id,m.name,m.career_cluster
 from latest l join public.major_matches x on x.attempt_id=l.id and x.user_id=l.user_id join public.majors m on m.id=x.major_id
 where x.rank between 1 and 5
 ), majors as (
 select name,count(distinct user_id) as students from top_match where name is not null group by name having count(distinct user_id)>=5 order by students desc,name limit 5
 ), clusters as (
 select career_cluster as name,count(distinct user_id) as students from top_match where career_cluster is not null group by career_cluster having count(distinct user_id)>=5 order by students desc,name limit 5
 )
 select jsonb_build_object('majors',coalesce((select jsonb_agg(to_jsonb(majors) order by students desc,name) from majors),'[]'::jsonb),'clusters',coalesce((select jsonb_agg(to_jsonb(clusters) order by students desc,name) from clusters),'[]'::jsonb),'minimum_group_size',5,'basis','top five stored majors from latest authorized completed assessment') into result;
 return result;
end $function$;
revoke all on function public.institutional_portal_recommendation_analytics(uuid) from public,anon;
grant execute on function public.institutional_portal_recommendation_analytics(uuid) to authenticated;
