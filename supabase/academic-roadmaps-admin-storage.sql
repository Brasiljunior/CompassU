create table public.academic_roadmaps (
 institution_id bigint not null references public.institutions(id),
 program_id integer not null references public.majors(id),
 catalog_year text not null check (catalog_year ~ '^[0-9]{4}(-[0-9]{4})?$'),
 curriculum jsonb not null check (jsonb_typeof(curriculum)='object'),
 publication_status text not null default 'draft' check(publication_status in ('draft','published','archived')),
 updated_at timestamptz not null default now(),
 primary key(institution_id,program_id,catalog_year),
 check (coalesce(curriculum->>'institutionId','')=institution_id::text and coalesce(curriculum->>'programId','')=program_id::text and coalesce(curriculum->>'catalogYear','')=catalog_year),
 check (publication_status <> 'published' or (coalesce(curriculum->>'status','')='verified' and coalesce(curriculum->>'sourceUrl','') like 'https://%'))
);
alter table public.academic_roadmaps enable row level security;
revoke all on public.academic_roadmaps from anon, authenticated;
grant select,insert,update on public.academic_roadmaps to authenticated;
create policy roadmap_master_read on public.academic_roadmaps for select to authenticated using ((select public.is_compassu_master_admin()));
create policy roadmap_master_insert on public.academic_roadmaps for insert to authenticated with check ((select public.is_compassu_master_admin()));
create policy roadmap_master_update on public.academic_roadmaps for update to authenticated using ((select public.is_compassu_master_admin())) with check ((select public.is_compassu_master_admin()));
