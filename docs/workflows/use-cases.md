# Core Use Cases & Edge Cases

**Status:** `APPROVED` (Aligned with finalized `DEC-001`–`DEC-015`)  
**Related:** [User Workflows](./user-workflows.md) · [Permission Matrix](../security/permission-matrix.md) · [Business Rules](../product/business-rules.md)

---

## Use Case Index

| ID | Use Case | Primary Actor | Preconditions | Edge / Failure Cases |
| :--- | :--- | :--- | :--- | :--- |
| UC-01 | Provision Business & Invite Owner | Platform Admin | `isPlatformAdmin === true` | Duplicate/reserved slug (`409`/`400`), collision with `BusinessSlugHistory` (`409`) |
| UC-02 | Sign In & Resolve Route Workspace | Registered User | Valid email/password | Generic invalid-credentials error, 0 memberships empty state, redirect to `/dashboard/[businessId]` |
| UC-03 | Switch Business via Route Context | Multi-Business Member | Valid session + >=2 memberships | Target `/dashboard/[businessB]` fails 5-step guard if non-member or `SUSPENDED` (`403`/`404`) |
| UC-04 | Manage Categories, Items & Publishing | Owner / Manager | Active membership + role check | Draft/hidden items excluded from `/m/[slug]`; cross-tenant `categoryId` rejected (`404`); empty EN name rejected |
| UC-05 | Toggle Item Availability | Staff / Manager / Owner | Active membership | Staff attempting category/price edits rejected (`403`); availability-only endpoint succeeds |
| UC-06 | View Public Bilingual Menu | Diner (Public) | `Business.status === ACTIVE` | Old slug redirects via `BusinessSlugHistory`; suspended/draft returns unavailable; missing Amharic falls back to English |
| UC-07 | Generate & Export QR | Owner / Manager / Staff | Business has slug | Draft business warning before printing; QR points strictly to `${APP_URL}/m/${slug}` |
| UC-08 | Submit Anonymous Feedback | Diner (Public) | `Business.status === ACTIVE` | Rate limit exceeded (`429`); rating outside `1–5` (`400`); plain-text XSS escaping |
| UC-09 | Triage Feedback | Owner / Manager (triage) / Staff (read) | Active membership | Staff update attempt rejected (`403`); cross-tenant ID returns `404` |
| UC-10 | Invite & Accept Staff | Owner / Manager (`STAFF` only) | Valid membership & role | Manager inviting `MANAGER` blocked (`403`); expired (>7d), revoked, reused, or wrong-email invite rejected |
| UC-11 | Remove Member / Last-Owner Guard | Owner | Active `OWNER` membership | Manager removing Manager/Owner blocked (`403`); removing/demoting last `OWNER` blocked (`409`) |
| UC-12 | Controlled Slug Change | Owner / Platform Admin | Valid new slug | Manager/Staff denied (`403`); old slug saved to `BusinessSlugHistory` + `AuditLog` |
| UC-13 | Suspend Business & Manual Subscription | Platform Admin | `isPlatformAdmin === true` | `PAST_DUE` subscription does NOT auto-suspend; explicit `SUSPENDED` immediately blocks `/m/[slug]` & dashboard + logs `AuditLog` |
