# MVP Scope Specification

**Status:** `APPROVED`  
**Related:** [PRD](./prd.md) · [Business Rules](./business-rules.md) · [Vertical-Slice Roadmap](../development/vertical-slice-roadmap.md)

---

## 1. In-Scope MVP Capabilities (`APPROVED`)

| Area | Included in MVP | Reference |
| :--- | :--- | :--- |
| **Platform Admin Onboarding** | Admin-provisioned businesses + initial Owner invitation (no public self-signup) | [Workflows](../workflows/user-workflows.md) |
| **Auth & Sessions** | Better Auth (pending verification), email/password, DB sessions, strict `HttpOnly`/`Secure`/`SameSite=Lax` cookies | [Auth & Security](../security/authentication-security.md) |
| **Multi-Business Context** | Route-based `/dashboard/[businessId]/...` with 5-step server verification | [Tenant Isolation](../security/tenant-isolation.md) |
| **Business Profile & Slugs** | Bilingual profile, controlled slug changes + `BusinessSlugHistory` redirect support | [Business Rules](./business-rules.md) |
| **Menu Categories & Items** | EN/AM fields (EN required, AM optional), explicit draft/published/hidden/unavailable rules, optional image URL | [Database Design](../database/database-design.md) |
| **Public Menu (`/m/[slug]`)** | Mobile-first public menu with EN/አማ toggle, English fallback, server-side visibility enforcement | [UI/UX Spec](../ui/ui-ux-specification.md) |
| **QR Generation** | Business-level QR targeting `/m/[slug]` with SVG/PNG/print export | [UI/UX Spec](../ui/ui-ux-specification.md) |
| **Anonymous Feedback** | Required plain-text message + optional `1–5` rating without accounts; rate-limited; private storage | [Business Rules](./business-rules.md) |
| **Staff & Invitations** | `OWNER`, `MANAGER`, `STAFF` roles; 7-day single-use hashed copyable invite links (no SMTP) | [Permission Matrix](../security/permission-matrix.md) |
| **Basic Analytics** | Privacy-conscious menu visit events and 7/30/90-day menu, feedback, status, and rating summaries | [Business Rules](./business-rules.md) |
| **Subscriptions & Status** | Manual Platform Admin-managed `TRIAL \| ACTIVE \| PAST_DUE \| CANCELED \| EXPIRED` subscription state separate from operational `DRAFT \| ACTIVE \| SUSPENDED` status | [Business Rules](./business-rules.md) |
| **Audit Log** | Lightweight `AuditLog` for suspensions, role changes, removals, invite revocations, sensitive settings | [Auth & Security](../security/authentication-security.md) |

---

## 2. Explicit MVP Exclusions (`APPROVED`)

- Online ordering, carts, or checkout flows
- POS integration or inventory management
- Delivery dispatch or rider management
- Payment gateway integrations or automated subscription billing
- Customer loyalty systems or diner accounts
- Public self-service business signup (`DEC-011`)
- SMTP/automated email delivery (`DEC-008`)
- Complex marketing automation or AI recommendations
- Visitor-level tracking or advanced analytics infrastructure (`DEC-009`)
- Microservices or hotel PMS functionality
