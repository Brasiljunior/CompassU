create or replace function public.institution_admin_invitation_results_status(p_tenant_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $function$
begin
  if auth.uid() is null or not public.is_compassu_master_admin() then
    raise exception 'Master Administrator required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.tenant_institutions t
    join public.institutions i on i.id = t.catalog_institution_id
    where t.id = p_tenant_id and t.active and i.sector between 1 and 6
  ) then
    raise exception 'Institution unavailable' using errcode = '22023';
  end if;

  return (
    with completed as (
      select a.id,
        exists (
          select 1 from public.institution_assessment_affiliations f
          where f.attempt_id = a.id and f.tenant_institution_id = p_tenant_id
        ) as affiliated,
        exists (
          select 1 from public.institution_assessment_authorizations z
          where z.attempt_id = a.id and z.tenant_institution_id = p_tenant_id
            and z.approved and z.approved_at <= now() and z.revoked_at is null
        ) as approved
      from public.institution_student_assignments s
      join public.assessment_attempts a on a.user_id = s.user_id
      where s.tenant_institution_id = p_tenant_id and a.status = 'completed'
    )
    select jsonb_build_object(
      'available', count(*) filter (where affiliated and approved),
      'needs_affiliation', count(*) filter (where not affiliated),
      'needs_approval', count(*) filter (where affiliated and not approved)
    ) from completed
  );
end
$function$;
revoke all on function public.institution_admin_invitation_results_status(uuid) from public, anon;
grant execute on function public.institution_admin_invitation_results_status(uuid) to authenticated;
