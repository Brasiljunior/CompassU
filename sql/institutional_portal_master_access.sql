create or replace function public.institutional_portal_can_access(p_tenant_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select auth.uid() is not null and exists(select 1 from public.tenant_institutions t join public.institutions i on i.id=t.catalog_institution_id where t.id=p_tenant_id and t.active and i.sector between 1 and 6 and (public.is_compassu_master_admin() or exists(select 1 from public.institution_memberships m where m.tenant_institution_id=t.id and m.user_id=auth.uid() and m.active and m.role='institution_admin'))) $$; revoke all on function public.institutional_portal_can_access(uuid) from public,anon; grant execute on function public.institutional_portal_can_access(uuid) to authenticated;
create or replace function public.institutional_portal_access_list() returns jsonb language sql stable security definer set search_path='' as $$ select coalesce(jsonb_agg(jsonb_build_object('tenant_institution_id',t.id,'role',case when public.is_compassu_master_admin() then 'master_admin' else 'institution_admin' end,'tenant_institutions',jsonb_build_object('name',t.name,'active',t.active,'catalog_institution_id',t.catalog_institution_id,'institutions',jsonb_build_object('sector',i.sector))) order by t.name,t.id),'[]'::jsonb) from public.tenant_institutions t join public.institutions i on i.id=t.catalog_institution_id where public.institutional_portal_can_access(t.id) $$; revoke all on function public.institutional_portal_access_list() from public,anon; grant execute on function public.institutional_portal_access_list() to authenticated;
create or replace function public.institutional_portal_overview(p_tenant_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institutional access denied' using errcode='42501'; end if;
 with cohort as (select s.user_id from public.institution_student_assignments s where s.tenant_institution_id=p_tenant_id),
 activity as (select c.user_id, bool_or(a.status='completed') as completed, count(a.id)>0 as started from cohort c left join public.assessment_attempts a on a.user_id=c.user_id and exists(select 1 from public.institution_assessment_affiliations f where f.attempt_id=a.id and f.tenant_institution_id=p_tenant_id) group by c.user_id)
 select jsonb_build_object('assigned_students',count(*),'started_students',count(*) filter(where started),'completed_students',count(*) filter(where completed),'outstanding_students',count(*) filter(where completed is not true),'completion_rate',round(100.0*count(*) filter(where completed)/nullif(count(*),0),1),'scope','verified_assignments_and_attempt_affiliations') into result from activity;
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
 left join lateral (select bool_or(x.status='completed') completed,max(coalesce(x.completed_at,x.started_at)) activity from public.assessment_attempts x join public.institution_assessment_affiliations f on f.attempt_id=x.id and f.tenant_institution_id=p_tenant_id where x.user_id=s.user_id) a on true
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
 left join lateral (select bool_or(x.status='completed') completed,max(coalesce(x.completed_at,x.started_at)) activity from public.assessment_attempts x join public.institution_assessment_affiliations f on f.attempt_id=x.id and f.tenant_institution_id=p_tenant_id where x.user_id=s.user_id) a on true
 where s.tenant_institution_id=p_tenant_id
 and (coalesce(trim(p_search),'')='' or strpos(lower(coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),u.raw_user_meta_data->>'full_name','')),lower(trim(p_search)))>0)
 and (coalesce(p_status,'')='' or p_status=case when coalesce(a.completed,false) then 'Completed' when a.activity is not null then 'Started' else 'Not started' end)
 order by p.last_name,p.first_name,s.user_id limit least(greatest(coalesce(p_limit,50),1),100) offset greatest(coalesce(p_offset,0),0);
end $$;
revoke all on function public.institutional_portal_students_filtered(uuid,integer,integer,text,text) from public,anon;
grant execute on function public.institutional_portal_students_filtered(uuid,integer,integer,text,text) to authenticated;
create or replace function public.institutional_portal_student_detail(p_tenant_id uuid,p_student_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 if not exists(select 1 from public.institution_student_assignments s where s.user_id=p_student_id and s.tenant_institution_id=p_tenant_id) then raise exception 'Student unavailable' using errcode='42501'; end if;
 select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'attempts',coalesce((select jsonb_agg(to_jsonb(a) order by a.started_at desc) from (select x.id,x.status,x.started_at,x.completed_at from public.assessment_attempts x join public.institution_assessment_affiliations f on f.attempt_id=x.id and f.tenant_institution_id=p_tenant_id where x.user_id=p_student_id order by x.started_at desc limit 100) a),'[]'::jsonb)) into result from (select p_student_id as id) s left join public.profiles p on p.id=s.id;
 return result;
end $$;
revoke all on function public.institutional_portal_student_detail(uuid,uuid) from public,anon;
grant execute on function public.institutional_portal_student_detail(uuid,uuid) to authenticated;
create or replace function public.institutional_portal_outreach(p_tenant_id uuid)
returns table(student_id uuid,student_name text,email text,assessment_status text)
language plpgsql stable security definer set search_path='' as $function$
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
return query select s.user_id,coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),nullif(u.raw_user_meta_data->>'full_name',''),'Name unavailable'),u.email::text,case when a.activity is not null then 'Started' else 'Not started' end
from public.institution_student_assignments s join auth.users u on u.id=s.user_id left join public.profiles p on p.id=s.user_id
left join lateral (select bool_or(x.status='completed') completed,max(coalesce(x.completed_at,x.started_at)) activity from public.assessment_attempts x join public.institution_assessment_affiliations f on f.attempt_id=x.id and f.tenant_institution_id=p_tenant_id where x.user_id=s.user_id) a on true
where s.tenant_institution_id=p_tenant_id and not coalesce(a.completed,false)
order by 4,2,1;
end $function$;
revoke all on function public.institutional_portal_outreach(uuid) from public,anon;
grant execute on function public.institutional_portal_outreach(uuid) to authenticated;
create or replace function public.institutional_portal_monthly_trends(p_tenant_id uuid)
returns jsonb language plpgsql stable security definer set search_path to ''
AS $function$
declare result jsonb;
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institutional access denied' using errcode='42501'; end if;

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

create or replace function public.institutional_portal_recommendation_analytics(p_tenant_id uuid)
returns jsonb language plpgsql stable security definer set search_path to ''
AS $function$
declare result jsonb;
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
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

create or replace function public.institutional_portal_major_results(p_tenant_id uuid,p_attempt_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 if not exists(select 1 from public.assessment_attempts a join public.institution_student_assignments s on s.user_id=a.user_id and s.tenant_institution_id=p_tenant_id join public.institution_assessment_affiliations f on f.attempt_id=a.id and f.tenant_institution_id=p_tenant_id join public.institution_assessment_authorizations z on z.attempt_id=a.id and z.tenant_institution_id=p_tenant_id where a.id=p_attempt_id and a.status='completed' and z.approved and z.approved_at is not null and z.approved_at<=now() and z.revoked_at is null) then raise exception 'Assessment results not authorized' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(to_jsonb(r) order by r.rank) from (select m.name,m.cip_code,x.match_score,x.rank,m.career_cluster from public.major_matches x join public.majors m on m.id=x.major_id join public.assessment_attempts a on a.id=x.attempt_id and a.user_id=x.user_id where x.attempt_id=p_attempt_id order by x.rank limit 20) r),'[]'::jsonb);
end $$;
revoke all on function public.institutional_portal_major_results(uuid,uuid) from public,anon;
grant execute on function public.institutional_portal_major_results(uuid,uuid) to authenticated;
create or replace function public.institutional_portal_catalog_matches(p_tenant_id uuid,p_attempt_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.institutional_portal_can_access(p_tenant_id) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 if not exists(select 1 from public.assessment_attempts a join public.institution_student_assignments s on s.user_id=a.user_id and s.tenant_institution_id=p_tenant_id join public.institution_assessment_affiliations f on f.attempt_id=a.id and f.tenant_institution_id=p_tenant_id join public.institution_assessment_authorizations z on z.attempt_id=a.id and z.tenant_institution_id=p_tenant_id where a.id=p_attempt_id and a.status='completed' and z.approved and z.approved_at is not null and z.approved_at<=now() and z.revoked_at is null) then raise exception 'Assessment results not authorized' using errcode='42501'; end if;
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
create policy roadmap_master_admin_portal_read on public.academic_roadmaps for select to authenticated using (publication_status='published' and public.is_compassu_master_admin()); create policy branding_master_admin_portal_read on public.academic_roadmap_branding for select to authenticated using (public.is_compassu_master_admin());