create table if not exists public.institution_student_nudges (
 id uuid primary key default gen_random_uuid(), tenant_institution_id uuid not null references public.tenant_institutions(id), student_id uuid not null references auth.users(id), administrator_id uuid not null references auth.users(id), assessment_status text not null check (assessment_status in ('Started','Not started')), delivery_status text not null default 'pending' check (delivery_status in ('pending','accepted','failed','delivered','bounced','cancelled')), created_at timestamptz not null default now(), provider_message_id text
);
alter table public.institution_student_nudges enable row level security;
revoke all on public.institution_student_nudges from public,anon,authenticated;
create index if not exists institution_student_nudges_lookup on public.institution_student_nudges(tenant_institution_id,student_id,created_at desc);
create or replace function public.institutional_nudge_history(p_tenant_id uuid,p_student_ids uuid[]) returns table(student_id uuid,last_nudge timestamptz,nudge_count bigint) language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.institution_memberships m join public.tenant_institutions t on t.id=m.tenant_institution_id join public.institutions i on i.id=t.catalog_institution_id where m.user_id=auth.uid() and m.tenant_institution_id=p_tenant_id and m.active and m.role='institution_admin' and t.active and i.sector between 1 and 6) then raise exception 'Institution administrator required' using errcode='42501'; end if;
 if coalesce(cardinality(p_student_ids),0)>100 then raise exception 'Maximum 100 students'; end if;
 return query select n.student_id,max(n.created_at),count(*) from public.institution_student_nudges n join public.institution_student_assignments s on s.user_id=n.student_id and s.tenant_institution_id=n.tenant_institution_id where n.tenant_institution_id=p_tenant_id and n.student_id=any(p_student_ids) and n.delivery_status in ('accepted','delivered','bounced') group by n.student_id;
end $$;
revoke all on function public.institutional_nudge_history(uuid,uuid[]) from public,anon;
grant execute on function public.institutional_nudge_history(uuid,uuid[]) to authenticated;