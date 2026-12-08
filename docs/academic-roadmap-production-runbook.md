# Academic mapping release and recovery runbook

Scope: academic mapping only; exclude High School College Planner. No production action until explicit approval.

## Preflight
- Verify main has not diverged from release base; review selective diff and green CI.
- Record current production Vercel deployment ID and feature flag configuration.
- Verify production Supabase backup availability and recovery point; obtain approved backup before migration. Record original admin-console deployed source/version securely, without secrets.
- Confirm production environment variables reference production, not preview placeholders. Confirm master-admin helper, institutions/majors keys and account association policies.
- Review index creation locking and schedule a low-traffic window; do not assume zero downtime.

## Deployment sequence
1. Apply four reviewed SQL scripts in order (storage, home-institution read/index, multiple pathways, branding) in an approved transaction. Verify tables, constraints, grants and RLS.
2. Deploy selective release with NEXT_PUBLIC_ACADEMIC_ROADMAPS_ENABLED=false; public Next.js flags require rebuild. Verify existing login, assessment, invitation and reporting paths.
3. Deploy reviewed production admin-console invitation patch separately; verify invitation and assignment with approved synthetic account. Do not migrate test users.
4. Import only approved curated catalog records if required. Enable flag with new build after checks; verify college/university map, PDF, branding and high-school regression.
5. Monitor errors, latency, database connections and email delivery. Stop on cross-institution disclosure, broken core workflows or unexpected error increases.

## Recovery
- Disable feature flag and rebuild or restore recorded known-good Vercel deployment. Verify actual production alias and core paths.
- If invitation regression occurs, redeploy recorded original admin-console source and verify. Do not blindly restore whole database for application-only failures.
- Preserve additive map/branding tables and student data unless a separately approved database recovery requires otherwise. Review dependencies before removing index or schema. Database restore may overwrite newer data; coordinate with owner.
- Record incident, checks and decision before resuming rollout.

## Outstanding evidence
Authenticated release browser checks, PDF timing and expanded concurrency remain pending. Offline 50,000-map benchmark and 1/5/10 parallel unauthorized smoke batches passed; these do not establish sustained authenticated capacity. No production backup or restore has been performed as part of this runbook.
