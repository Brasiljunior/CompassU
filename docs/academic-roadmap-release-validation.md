# Academic roadmap release validation

Release preview only. Set NEXT_PUBLIC_ACADEMIC_ROADMAPS_ENABLED=true and the isolated test Supabase URL and public key. Never use production credentials for preview testing.

Before functional testing, verify server-only credentials and scheduled jobs are isolated or disabled. Verify student home-institution access, master administrator access, PDF branding, high-school regression, and invitation assignment. Production deployment requires explicit approval, migration verification and rollback preparation.

## Verified checkpoints

- Latest frontend safeguard build: workflow 48088031622 passed.
- Preview cron endpoints: all three returned HTTP 403 with explicit preview-disabled response.
- Recommendation scope: HTTP 401 without authentication after preview database guard.
- Homepage and invitation acceptance: HTTP 200 (HTML only).
- Test database: five institution assignments accessible; no cross-institution stored maps visible; anonymous reads denied; student updates affected zero rows; master administrator draft insertion, updates and branding upsert succeeded in rolled-back transactions.

## Outstanding blockers

Global preview service-role, Resend and cron credentials are sensitive and their origin cannot be verified from metadata. Do not perform authenticated preview testing that invokes privileged routes until isolation is established. Browser end-to-end and load testing remain outstanding.

## Release preview credential isolation

Branch-specific Vercel preview overrides now set SUPABASE_URL to the isolated test project and replace inherited SUPABASE_SERVICE_ROLE_KEY and RESEND_API_KEY with deliberately inactive values. Privileged finance, account update, and email functionality may be unavailable in this preview; do not use this configuration for production. Supabase-hosted edge functions retain their own separate configuration. Redeploy and verify before authenticated testing.

## Migration rehearsal (2026-12-08)
All four release SQL scripts executed in order in the isolated test database using renamed rehearsal tables and a rolled-back transaction. Both tables had RLS enabled. Existing four maps copied successfully; an additional published catalog-sample with HTTPS source and assumptions was accepted. Separate cross-institution fixture test: KCC authenticated role saw four eligible maps, zero Valencia maps, zero drafts, one eligible branding record and zero Valencia branding records. Rehearsal tables removed by rollback. No production writes. This is database-role simulation, not an authenticated browser test or load test.


## Final user acceptance — 2026-12-08
Owner confirmed all seven acceptance checks passed on preview compassu-test-pgjxzqimd-servnexa.vercel.app (release commit d2cdc519412b4c15a17489aea3aa210ae87a572d): existing institutional login, prior assessment results, recommended-major map, dual branding, PDF download, complete map and logos in PDF, and restored download button. This is owner-reported functional acceptance, not measured PDF latency or sustained load evidence. Production backup verification, expanded concurrency testing and explicit production authorization remain outstanding.
