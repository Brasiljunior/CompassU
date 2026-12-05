alter table public.academic_roadmaps add column pathway_key text not null default 'general' check(pathway_key ~ '^[a-z0-9][a-z0-9_-]{0,79}$');
alter table public.academic_roadmaps drop constraint academic_roadmaps_pkey;
alter table public.academic_roadmaps add primary key(institution_id,program_id,catalog_year,pathway_key);
alter table public.academic_roadmaps add constraint roadmap_pathway_matches check(coalesce(curriculum->>'pathwayKey','general')=pathway_key);