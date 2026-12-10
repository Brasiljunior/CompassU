create or replace function public.record_portal_attempt_affiliation()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.institution_assessment_affiliations(attempt_id,tenant_institution_id,evidence_reference,recorded_by)
 select new.id,s.tenant_institution_id,'verified assignment at assessment creation',s.assigned_by
 from public.institution_student_assignments s
 join public.tenant_institutions t on t.id=s.tenant_institution_id
 join public.institutions i on i.id=t.catalog_institution_id
 where s.user_id=new.user_id and s.verified_at<=new.started_at and t.active and i.sector between 1 and 6
 on conflict(attempt_id) do nothing;
 return new;
end $$;
revoke all on function public.record_portal_attempt_affiliation() from public,anon,authenticated;
drop trigger if exists portal_record_attempt_affiliation on public.assessment_attempts;
create trigger portal_record_attempt_affiliation after insert on public.assessment_attempts for each row execute function public.record_portal_attempt_affiliation();