create or replace function public.institutional_portal_major_results(p_tenant_id uuid,p_attempt_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 if not exists(select 1 from public.assessment_attempts a join public.institution_student_assignments s on s.user_id=a.user_id and s.tenant_institution_id=p_tenant_id where a.id=p_attempt_id and a.status='completed' and (public.is_compassu_master_admin() or exists(select 1 from public.institution_assessment_affiliations f join public.institution_assessment_authorizations z on z.attempt_id=f.attempt_id and z.tenant_institution_id=f.tenant_institution_id where f.attempt_id=a.id and f.tenant_institution_id=p_tenant_id and z.approved and z.approved_at is not null and z.approved_at<=now() and z.revoked_at is null))) then raise exception 'Assessment results not authorized' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by r.rank) from (select m.name,m.cip_code,x.match_score,x.rank,m.career_cluster from public.major_matches x join public.majors m on m.id=x.major_id join public.assessment_attempts a on a.id=x.attempt_id and a.user_id=x.user_id where x.attempt_id=p_attempt_id order by x.rank limit 20) r),'[]'::jsonb);
end $$;
revoke all on function public.institutional_portal_major_results(uuid,uuid) from public,anon;
grant execute on function public.institutional_portal_major_results(uuid,uuid) to authenticated;
create or replace function public.institutional_portal_catalog_matches(p_tenant_id uuid,p_attempt_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 if not exists(select 1 from public.assessment_attempts a join public.institution_student_assignments s on s.user_id=a.user_id and s.tenant_institution_id=p_tenant_id where a.id=p_attempt_id and a.status='completed' and (public.is_compassu_master_admin() or exists(select 1 from public.institution_assessment_affiliations f join public.institution_assessment_authorizations z on z.attempt_id=f.attempt_id and z.tenant_institution_id=f.tenant_institution_id where f.attempt_id=a.id and f.tenant_institution_id=p_tenant_id and z.approved and z.approved_at is not null and z.approved_at<=now() and z.revoked_at is null))) then raise exception 'Assessment results not authorized' using errcode='42501'; end if;
 return (
 with selected as (
 select m.id,m.name,m.cip_code from public.major_matches x join public.majors m on m.id=x.major_id join public.assessment_attempts a on a.id=x.attempt_id and a.user_id=x.user_id where x.attempt_id=p_attempt_id order by x.rank limit 1
 ), offered as (
 select m.id as major_id,m.name,m.cip_code,m.career_cluster,im.completions_total,im.award_levels from public.institution_majors im join public.tenant_institutions t on t.catalog_institution_id=im.institution_id join public.majors m on m.id=im.major_id where t.id=p_tenant_id
 ), scored as (
 select o.*,s.name as selected_major,case when o.major_id=s.id then 1::numeric else coalesce((select sum(a.weight*b.weight) from public.major_trait_weights a join public.major_trait_weights b on a.trait_code=b.trait_code where a.major_id=s.id and b.major_id=o.major_id)/nullif(sqrt((select sum(weight*weight) from public.major_trait_weights where major_id=s.id)*(select sum(weight*weight) from public.major_trait_weights where major_id=o.major_id)),0),0) end as alignment_score,
 case when o.major_id=s.id then 'Exact Match' when left(o.cip_code,5)=left(s.cip_code,5) then 'Related Academic Program' else 'Aligned Home Program' end as alignment_label
 from offered o cross join selected s
 ), ranked as (
 select *,round(alignment_score::numeric*100,1) as match_score,null::text as transfer_target from scored where alignment_score>=0.45 or alignment_label<>'Aligned Home Program' order by alignment_score desc,completions_total desc nulls last,major_id limit 5
 ), fallback as (
 select o.*,s.name as selected_major,null::numeric as alignment_score,'General Transfer Option'::text as alignment_label,null::numeric as match_score,s.name as transfer_target from offered o cross join selected s where o.cip_code like '24.01%' and o.award_levels @> '[3]'::jsonb and s.cip_code not like '24.%' and not exists(select 1 from ranked r where r.major_id=o.major_id) and (select count(*) from ranked)<5 order by o.completions_total desc nulls last,o.major_id limit 1
 ), combined as (select * from ranked union all select * from fallback)
 select coalesce(jsonb_agg(to_jsonb(combined) order by alignment_score desc nulls last,completions_total desc nulls last,major_id),'[]'::jsonb) from combined
 );
end $$;
revoke all on function public.institutional_portal_catalog_matches(uuid,uuid) from public,anon;
grant execute on function public.institutional_portal_catalog_matches(uuid,uuid) to authenticated;
