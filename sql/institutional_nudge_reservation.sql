create or replace function public.institutional_nudge_reserve(p_tenant_id uuid,p_student_ids uuid[]) returns table(nudge_id uuid,student_id uuid,assessment_status text) language plpgsql security definer set search_path='' as $$
declare sid uuid; st text; nid uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.institution_memberships m join public.tenant_institutions t on t.id=m.tenant_institution_id join public.institutions i on i.id=t.catalog_institution_id where m.user_id=auth.uid() and m.tenant_institution_id=p_tenant_id and m.active and m.role='institution_admin' and t.active and i.sector between 1 and 6) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 if coalesce(cardinality(p_student_ids),0) not between 1 and 100 then raise exception 'Select 1 to 100 students'; end if;
 for sid in select distinct x from unnest(p_student_ids) x where x is not null order by x loop
 perform pg_advisory_xact_lock(hashtextextended(p_tenant_id::text||sid::text,0));
 if not exists(select 1 from public.institution_student_assignments s join auth.users u on u.id=s.user_id where s.tenant_institution_id=p_tenant_id and s.user_id=sid and u.email is not null) then continue; end if;
 if exists(select 1 from public.assessment_attempts a where a.user_id=sid and a.status='completed') then continue; end if;
 if exists(select 1 from public.institution_student_nudges n where n.tenant_institution_id=p_tenant_id and n.student_id=sid and n.created_at>now()-interval '48 hours' and n.delivery_status in ('pending','accepted','delivered','bounced')) then continue; end if;
 st:=case when exists(select 1 from public.assessment_attempts a join public.institution_assessment_affiliations f on f.attempt_id=a.id where a.user_id=sid and f.tenant_institution_id=p_tenant_id) then 'Started' else 'Not started' end;
 insert into public.institution_student_nudges(tenant_institution_id,student_id,administrator_id,assessment_status) values(p_tenant_id,sid,auth.uid(),st) returning id into nid;
 return query select nid,sid,st;
 end loop;
end $$;
revoke all on function public.institutional_nudge_reserve(uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.institutional_nudge_reserve(uuid,uuid[]) to service_role;