create policy roadmap_student_read on public.academic_roadmaps for select to authenticated using (
 publication_status='published' and exists (
 select 1 from public.account_institutions ai
 where lower(ai.email)=lower((select auth.jwt()->>'email'))
 and ai.catalog_institution_id=academic_roadmaps.institution_id
 and ai.institution_type in ('community_college','university')
 )
);

-- Supports case-insensitive institutional authorization lookups.
create index if not exists account_institutions_lower_email_idx on public.account_institutions (lower(email));
