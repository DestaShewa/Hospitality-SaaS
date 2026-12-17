# Architecture Decision Record (ADR) Log

**Last Updated:** Slice 00.5 (Decision Finalization)  
**Labels:** `APPROVED` · `PROPOSED` · `NEEDS DECISION` · `DRAFT`

---

## 1. Approved Architecture & Product Decisions (`APPROVED`)

| ID | Topic | Decision | Status |
| :--- | :--- | :--- | :---: |
| ADR-001 | Web Framework | Next.js App Router | `APPROVED` |
| ADR-002 | Language | TypeScript (`5.9.x`) | `APPROVED` |
| ADR-003 | Styling & UI | Tailwind CSS v4 + `shadcn/ui` added when needed by the first UI slice | `APPROVED` |
| ADR-004 | Database & ORM | PostgreSQL + Prisma ORM | `APPROVED` |
| ADR-005 | System Architecture | Modular monolith (no microservices) | `APPROVED` |
| ADR-006 | Multi-Tenancy | Shared PostgreSQL database with strict server-enforced tenant isolation | `APPROVED` |
| ADR-007 | Public Menu Route | Business slug-based route `/m/[slug]` | `APPROVED` |
| ADR-008 | Membership Model | A user may belong to multiple businesses (`BusinessMembership`) | `APPROVED` |
| ADR-009 | Authorization | Server-side RBAC separate from authentication | `APPROVED` |
| ADR-010 | Source Control | Git & GitHub with `main` as the stable branch | `APPROVED` |
| ADR-011 | Dev Database | Docker PostgreSQL on owner's Linux workstation (no paid/hosted DB provisioned yet) | `APPROVED` |
| ADR-012 | Validation & Testing | `zod` + Vitest + Playwright | `APPROVED` |
| DEC-001 | Authentication | **Better Auth** (email/password, PostgreSQL DB-backed sessions, Prisma integration, revocation, multi-business membership) — *subject to compatibility verification before implementation* | `APPROVED` |
| DEC-002 | RBAC Roles | Roles: `Platform Admin`, `Owner`, `Manager`, `Staff`; Platform Admin separate from business memberships; no role may remove the last `Owner` | `APPROVED` |
| DEC-003 | Active Business Context | Route-based context `/dashboard/[businessId]/...` and `/api/dashboard/[businessId]/...`; URL ID is never authorization by itself | `APPROVED` |
| DEC-004 | Subscription | Manual subscription management by Platform Admin; separate from operational status; no payment gateway; no auto-suspension solely on `PAST_DUE` | `APPROVED` |
| DEC-005 | Bilingual Content | English content required, Amharic optional, English fallback for missing Amharic, public language toggle | `APPROVED` |
| DEC-006 | Feedback | Anonymous, required plain-text message, optional `1–5` rating, statuses `OPEN \| IN_PROGRESS \| RESOLVED`, private management, server validation, rate limiting, no diner accounts | `APPROVED` |
| DEC-007 | Manager & Staff | Manager: restricted profile edit, `STAFF` invites only, category/item/feedback/analytics management. Staff: toggle item availability, read-only feedback, limited read-only analytics. Only `Owner` removes Managers/Owners | `APPROVED` |
| DEC-008 | Invitations | 7-day expiry, single-use, cryptographic generation, store SHA-256 `tokenHash`, bound to email + business, email match on accept, revocation, copyable link, no SMTP in MVP | `APPROVED` |
| DEC-009 | Analytics | Privacy-conscious public menu visit events aggregated into 7/30/90-day trends, plus feedback totals, rating summaries, and current/period status counts | `APPROVED` |
| DEC-010 | Slugs | Unique, validated, reserved-word protected, controlled slug changes, redirect support (`BusinessSlugHistory`) where feasible, QR continuity required | `APPROVED` |
| DEC-011 | Onboarding | Platform Admin-provisioned businesses + Owner invitation; no public self-service business signup in MVP | `APPROVED` |
| DEC-012 | Menu Images | Optional menu images, never required for publishing | `APPROVED` |
| DEC-013 | Publishing & Visibility | Explicit publishing & visibility rules: draft content not publicly accessible; items can be hidden or unavailable; Staff can toggle availability; server-enforced public API filtering | `APPROVED` |
| DEC-014 | Audit Log | Lightweight `AuditLog` for sensitive operations (suspension/activation, role changes, staff removal, invite revocation, sensitive settings changes); never log secrets/tokens/passwords | `APPROVED` |
| DEC-015 | Preview Cookies | Strict production cookie security (`HttpOnly`, `Secure`, `SameSite=Lax`, CSRF + Origin checks); never weaken for AI Studio iframe; test auth in standalone tab/local env if iframe blocks cookies | `APPROVED` |

---

## 2. Deliberately Deferred / Future Decisions (`NEEDS DECISION` — Non-Blocking for Slice 00.6)

| ID | Topic | Scope & Timing | Status |
| :--- | :--- | :--- | :---: |
| FUT-001 | Image Storage Provider | Menu item uploads use an optional S3-compatible adapter configured per environment; existing external image URLs remain supported. Select a concrete provider/bucket and CDN per deployment. | `IMPLEMENTED (provider per environment)` |
| FUT-002 | Feedback Retention Policy | Deliberate retention & archival policy definition (do not invent automatic deletion rules) | `NEEDS DECISION` |
| FUT-003 | Better Auth Compatibility Spike | Empirical verification of Better Auth + Next.js 16 + Prisma adapter before Slice 01 implementation | `NEEDS DECISION` |
| FUT-004 | Starter Package Pruning | Confirm removal of unused template packages (`@google/genai`, `motion`, `esbuild`) during infrastructure cleanup | `PROPOSED` |
