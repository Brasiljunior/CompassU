create table public.academic_roadmap_branding (
 institution_id bigint primary key references public.institutions(id),
 primary_color text not null default '#07355b' check(primary_color ~ '^#[0-9a-fA-F]{6}$'),
 logo_data text not null default '' check(length(logo_data)<=700000 and (logo_data='' or logo_data ~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/=]+$')),
 updated_at timestamptz not null default now()
);
alter table public.academic_roadmap_branding enable row level security;
revoke all on public.academic_roadmap_branding from anon,authenticated;
grant select,insert,update on public.academic_roadmap_branding to authenticated;
create policy branding_master on public.academic_roadmap_branding for all to authenticated using ((select public.is_compassu_master_admin())) with check ((select public.is_compassu_master_admin()));
create policy branding_student on public.academic_roadmap_branding for select to authenticated using (exists(select 1 from public.account_institutions ai where lower(ai.email)=lower((select auth.jwt()->>'email')) and ai.catalog_institution_id=academic_roadmap_branding.institution_id and ai.institution_type in ('community_college','university')));