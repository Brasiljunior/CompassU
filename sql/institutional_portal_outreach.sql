create or replace function public.institutional_portal_outreach(p_tenant_id uuid)
returns table(student_id uuid,student_name text,email text,assessment_status text)
language plpgsql stable security definer set search_path='' as $function$
begin
 if auth.uid() is null or not exists(select 1 from public.institution_memberships m join public.tenant_institutions t on t.id=m.tenant_institution_id join public.institutions i on i.id=t.catalog_institution_id where m.user_id=auth.uid() and m.tenant_institution_id=p_tenant_id and m.active and m.role='institution_admin' and t.active and i.sector between 1 and 6) then raise exception 'Institution administrator required' using errcode='42501'; end if;
return query select s.user_id,coalesce(nullif(trim(concat_ws(' ',p.first_name,p.last_name)),''),nullif(u.raw_user_meta_data->>'full_name',''),'Name unavailable'),u.email::text,case when a.activity is not null then 'Started' else 'Not started' end
from public.institution_student_assignments s join auth.users u on u.id=s.user_id left join public.profiles p on p.id=s.user_id
left join lateral (select bool_or(x.status='completed') completed,max(coalesce(x.completed_at,x.started_at)) activity from public.assessment_attempts x join public.institution_assessment_affiliations f on f.attempt_id=x.id and f.tenant_institution_id=p_tenant_id where x.user_id=s.user_id) a on true
where s.tenant_institution_id=p_tenant_id and not coalesce(a.completed,false)
order by 4,2,1;
end $function$;
revoke all on function public.institutional_portal_outreach(uuid) from public,anon;
grant execute on function public.institutional_portal_outreach(uuid) to authenticated;