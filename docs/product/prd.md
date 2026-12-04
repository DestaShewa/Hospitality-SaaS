# Product Requirements Document (PRD) — Hospitality SaaS

**Status:** `APPROVED` (Baseline MVP scope & finalized decisions)  
**Related:** [MVP Scope](./mvp-scope.md) · [Business Rules](./business-rules.md) · [User Workflows](../workflows/user-workflows.md) · [Pilot Plan](../pilot/pilot-validation-plan.md)

---

## 1. Product Vision & Problem Statement

Hospitality businesses in Ethiopia—especially independent restaurants and cafés—often rely on printed menus that are costly to reprint when prices or availability change, lack consistent bilingual presentation (English and Amharic), and lack a private, frictionless channel for diners to share feedback.

**Product Value Proposition:**  
A multi-tenant Hospitality SaaS platform that enables restaurants and cafés to:
1. Manage and publish bilingual (**English & Amharic**) digital menus with explicit draft/published and availability controls.
2. Share menus via a **business-level QR code** resolving to `/m/[slug]` with QR continuity across controlled slug changes.
3. Collect **anonymous customer feedback** (required plain-text message + optional `1–5` rating) without diner accounts.
4. Manage feedback, staff memberships/invitations, business profiles, and lightweight daily analytics inside a route-scoped **business dashboard** (`/dashboard/[businessId]/...`).
5. Operate under Platform Admin-provisioned onboarding, manual subscription tracking, and operational status governance.

---

## 2. Target Market & Personas (`APPROVED`)

- **Initial Market:** Ethiopia (restaurants and cafés).
- **Platform Admin:** Platform operator who provisions businesses, issues initial Owner invitations, manages operational status (`DRAFT`, `ACTIVE`, `SUSPENDED`), and manages manual subscriptions.
- **Owner:** Full authority over their business (profile, slug, menu, QR, feedback, staff/managers, analytics, and business-level subscription visibility/controls subject to platform rules).
- **Manager:** Operational lead with restricted profile editing, `STAFF`-only invitations, category/item/publishing management, feedback management, and analytics access.
- **Staff:** Frontline team member able to toggle menu item availability (`isAvailable`), view read-only feedback, and view limited read-only analytics.
- **Guest / Diner (Unauthenticated):** Customer scanning the venue QR code to browse `/m/[slug]` in English or Amharic and submit anonymous feedback.

---

## 3. Confirmed MVP Capabilities (`APPROVED`)

1. Platform administration & Admin-provisioned business onboarding (`DEC-011`).
2. Authentication with Better Auth (pending compatibility spike) & PostgreSQL-backed sessions (`DEC-001`).
3. Multi-business membership & route-based switching (`/dashboard/[businessId]/...`, `DEC-003`).
4. Business profile & settings management + controlled slug changes with redirect support (`DEC-010`).
5. Menu category & menu item management with explicit publishing/visibility (`DEC-013`) and optional images (`DEC-012`).
6. Public bilingual digital menu (`/m/[slug]`) with English required, Amharic optional + English fallback (`DEC-005`).
7. Business-level QR code generation & export.
8. Anonymous customer feedback (required message, optional `1–5` rating) and private feedback triage (`OPEN | IN_PROGRESS | RESOLVED`, `DEC-006`).
9. Staff & Manager management with 7-day single-use hashed copyable invitations (`DEC-008`).
10. Lightweight 7/30/90-day menu visit and feedback analytics (`DEC-009`).
11. Manual subscription tracking & separate operational business status (`DEC-004`).
12. Lightweight `AuditLog` for sensitive operations (`DEC-014`).
