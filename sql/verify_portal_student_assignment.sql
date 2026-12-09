create or replace function public.verify_portal_student_assignment(p_user_email text,p_tenant_id uuid,p_evidence text)
returns text language plpgsql security definer set search_path='' as $$
declare v_user uuid;
begin
 if not public.is_compassu_master_admin() then raise exception 'Master administrator required' using errcode='42501'; end if;
 if length(trim(coalesce(p_evidence,'')))<8 then raise exception 'Verification reference required'; end if;
 if not exists(select 1 from public.tenant_institutions t join public.institutions i on i.id=t.catalog_institution_id where t.id=p_tenant_id and t.active and i.sector between 1 and 6) then raise exception 'Eligible institution required'; end if;
 select id into v_user from auth.users where lower(email)=lower(trim(p_user_email));
 if v_user is null then raise exception 'Account not found'; end if;
 if not exists(select 1 from public.account_institutions a join public.tenant_institutions t on t.id=p_tenant_id where lower(a.email)=lower(trim(p_user_email)) and (a.tenant_institution_id=p_tenant_id or (a.tenant_institution_id is null and a.catalog_institution_id=t.catalog_institution_id))) then raise exception 'Existing home institution association does not match'; end if;
 insert into public.institution_student_assignments(user_id,tenant_institution_id,evidence_reference,verified_at,assigned_at,assigned_by) values(v_user,p_tenant_id,trim(p_evidence),now(),now(),auth.uid()) on conflict(user_id) do nothing;
 if not found then raise exception 'Student already assigned; review existing assignment'; end if;
 insert into public.admin_audit_log(id,admin_user_id,action,target_user_id,details) values(gen_random_uuid(),auth.uid(),'verify_institution_student_assignment',v_user,jsonb_build_object('tenant_id',p_tenant_id));
 return 'Student assignment verified';
end $$;
revoke all on function public.verify_portal_student_assignment(text,uuid,text) from public,anon;
grant execute on function public.verify_portal_student_assignment(text,uuid,text) to authenticated;