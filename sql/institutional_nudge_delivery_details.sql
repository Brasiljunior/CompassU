create or replace function public.institutional_nudge_delivery_details(p_nudge_id uuid) returns table(email text,first_name text,institution_name text,assessment_status text) language sql security definer set search_path='' as $$
select u.email::text,coalesce(nullif(p.first_name::text,''),nullif(split_part(u.raw_user_meta_data->>'full_name',' ',1),''),'Student'),t.name::text,n.assessment_status
from public.institution_student_nudges n join auth.users u on u.id=n.student_id join public.tenant_institutions t on t.id=n.tenant_institution_id join public.institution_student_assignments s on s.user_id=n.student_id and s.tenant_institution_id=t.id join public.institution_memberships m on m.user_id=n.administrator_id and m.tenant_institution_id=t.id and m.active and m.role='institution_admin' left join public.profiles p on p.id=u.id
where n.id=p_nudge_id and n.delivery_status='pending' and t.active and not exists(select 1 from public.assessment_attempts a where a.user_id=u.id and a.status='completed') limit 1
$$;
revoke all on function public.institutional_nudge_delivery_details(uuid) from public,anon,authenticated;
grant execute on function public.institutional_nudge_delivery_details(uuid) to service_role;
grant select,update on public.institution_student_nudges to service_role;