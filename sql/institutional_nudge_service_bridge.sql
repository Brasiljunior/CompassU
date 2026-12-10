create or replace function public.institutional_nudge_reserve_for_admin(p_admin_id uuid,p_tenant_id uuid,p_student_ids uuid[]) returns table(nudge_id uuid,student_id uuid,assessment_status text) language plpgsql security definer set search_path='' as $$
begin
 if p_admin_id is null then raise exception 'Administrator required' using errcode='42501'; end if;
 perform set_config('request.jwt.claim.sub',p_admin_id::text,true);
 return query select r.nudge_id,r.student_id,r.assessment_status from public.institutional_nudge_reserve(p_tenant_id,p_student_ids) r;
end $$;
revoke all on function public.institutional_nudge_reserve_for_admin(uuid,uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.institutional_nudge_reserve_for_admin(uuid,uuid,uuid[]) to service_role;