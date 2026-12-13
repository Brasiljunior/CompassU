# Institutional onboarding review

Status: design review only. No deployment or permission changes authorized by this document. Existing deployment restriction unresolved.

## Approved scope
Two-field master interface (email, institution); recipient-side name and password setup design; preserve student workflows. Existing recipient directory is eligibility evidence only, not authorization. Keep production login hidden pending release approval.

## Findings
Current main function requires names at invitation time; activates membership before delivery; partial failure may leave account or membership; fallback sender differs from established sender; wildcard CORS; duplicate check does not establish concurrency safety; recovery delivery incomplete. Review identity binding, audit records, least privilege, revocation and data disclosure independently. Do not enable delivery gate or change authentication safeguards.

## Synthetic acceptance criteria (not executed)
- Unauthenticated and non-master requests denied.
- Invalid or inactive institution rejected.
- Duplicate and concurrent requests cannot create conflicting memberships.
- Failed or ambiguous delivery does not grant access or cause automatic duplicate delivery.
- Unverified recipient cannot access institutional records.
- Verified identity alone does not establish authorization.
- Authorized synthetic representative sees only permitted synthetic institution data; other institution and unauthorized individual records denied.
- Revoked access denied on subsequent requests.
- Audit events contain no credentials or invitation tokens.
- Existing student workflow unchanged.

## Release gate
Resolve deployment restriction with supported guidance, complete independent security review and isolated end-to-end tests, obtain explicit production approval. No operational implementation or deployment included in this review.
