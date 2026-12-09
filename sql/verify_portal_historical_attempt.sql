create or replace function public.verify_portal_historical_attempt(p_attempt_id uuid,p_tenant_id uuid,p_evidence text)
returns text language plpgsql security definer set search_path='' as $$
declare v_user uuid;
begin
 if not public.is_compassu_master_admin() then raise exception 'Master administrator required' using errcode='42501'; end if;
 if length(trim(coalesce(p_evidence,''))) not between 8 and 200 then raise exception 'Verification reference required'; end if;
 select a.user_id into v_user from public.assessment_attempts a
 join public.institution_student_assignments s on s.user_id=a.user_id
 join public.tenant_institutions t on t.id=s.tenant_institution_id
 join public.institutions i on i.id=t.catalog_institution_id
 where a.id=p_attempt_id and s.tenant_institution_id=p_tenant_id and t.active and i.sector between 1 and 6;
 if v_user is null then raise exception 'Attempt and verified institution do not match'; end if;
 insert into public.institution_assessment_affiliations(attempt_id,tenant_institution_id,evidence_reference,recorded_by)
 values(p_attempt_id,p_tenant_id,trim(p_evidence),auth.uid()) on conflict(attempt_id) do nothing;
 if not found then raise exception 'Assessment already affiliated; review existing record'; end if;
 insert into public.admin_audit_log(id,admin_user_id,action,target_user_id,details)
 values(gen_random_uuid(),auth.uid(),'verify_historical_attempt_affiliation',v_user,jsonb_build_object('attempt_id',p_attempt_id,'tenant_id',p_tenant_id));
 return 'Historical assessment affiliation verified';
end $$;
revoke all on function public.verify_portal_historical_attempt(uuid,uuid,text) from public,anon;
grant execute on function public.verify_portal_historical_attempt(uuid,uuid,text) to authenticated;