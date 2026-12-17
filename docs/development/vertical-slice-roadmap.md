# Vertical-Slice Roadmap (Slices 00.1 – 15)

**Status:** `APPROVED` (Foundation sequence & finalized `DEC-001`–`DEC-015` alignment)  
**Related:** [MVP Scope](../product/mvp-scope.md) · [AI Development Workflow](./ai-development-workflow.md) · [Decisions](../architecture/decisions.md)

---

## Infrastructure Separation Recommendation (Adopted)

To keep foundation slices small, auditable, and cleanly testable:
1. **Slice 00.6 — Database Foundation** focuses solely on local Linux Docker PostgreSQL (`docker-compose.yml`), Prisma + `@prisma/client` setup, `src/lib/db/prisma.ts`, validated env configuration (`zod`), and DB-aware `/api/health` readiness without creating domain tables prematurely.
2. **Slice 00.7 — Test Infrastructure** sets up Vitest, React Testing Library, Playwright, test utilities, and baseline smoke tests independently of Prisma tooling.
3. **`shadcn/ui` Primitives** are introduced **when needed by the first UI slice (Slice 01)** rather than pre-installing unused UI components during Slice 00.6/00.7.

---

## Phase 0 — Foundation & Baseline

### Slice 00.1 – 00.5 (Completed)
- **00.1:** Project Inspection & Foundation Planning
- **00.2:** Runtime Verification & Architecture Preparation
- **00.3:** Git Baseline & Next.js App Router + Tailwind v4 + `/api/health` Smoke Verification
- **00.4:** Initial Documentation Baseline
- **00.5:** Specification Creation, Decision Finalization & Architecture Baseline Commit

### Slice 00.6 — Database Foundation
- **Scope:** Add `docker-compose.yml` for local Linux PostgreSQL, install `prisma`, `@prisma/client`, and `zod`, initialize minimal `prisma/schema.prisma` datasource/generator (no domain tables yet), add `src/lib/db/prisma.ts` & `src/lib/env.ts`, update `.env.example`, and create `src/modules/` directory skeletons.
- **Prerequisites:** Slice 00.5 committed.
- **Security & Verification:** `.env` stays gitignored; `npm run lint` and `npm run build` pass; Prisma client generates cleanly (`npx prisma generate`).

### Slice 00.7 — Test Infrastructure
- **Scope:** Install & configure Vitest + React Testing Library (`vitest.config.ts`) and Playwright (`playwright.config.ts`), add baseline unit test (e.g., slug/env helper) and Playwright smoke test against `/` & `/api/health`.
- **Prerequisites:** Slice 00.6 complete.
- **Verification:** `npm run test` (Vitest) and E2E smoke pass; `npm run lint` & `npm run build` remain green.

---

## Phase 1 — Identity, Multi-Tenancy & Platform Governance

### Slice 01 — Authentication Compatibility Spike, `shadcn/ui` Core & Sessions (`DEC-001`, `DEC-015`)
- **Scope:** Verify Better Auth + Next.js 16 + Prisma compatibility first; install `shadcn/ui` core primitives needed for login (`Button`, `Input`, `Label`, `Card`); implement `User` & `Session` models, email/password sign-in/out, PostgreSQL-backed sessions, CSRF/Origin validation, and `HttpOnly; Secure; SameSite=Lax` cookies.
- **Prerequisites:** Slice 00.7 + Better Auth compatibility check.
- **Tests:** Password hashing/session revocation Vitest tests + Playwright `/login` E2E (run in standalone browser/local env per `DEC-015`).

### Slice 02 — Platform Admin Onboarding, Status & Manual Subscriptions (`DEC-004`, `DEC-011`, `DEC-014`)
- **Scope:** `Business`, `Subscription`, `BusinessSlugHistory`, `AuditLog`, initial `Invitation` support for Admin provisioning; `/admin` UI & `/api/admin/*` routes (`requirePlatformAdmin()`); manual subscription updates (`PAST_DUE` never auto-suspends); `ACTIVE`/`SUSPENDED` toggles logged to `AuditLog`.
- **Tests:** Non-admin `403` tests, duplicate/reserved slug tests, `AuditLog` redaction & creation tests, Playwright admin onboarding E2E.

### Slice 03 — Multi-Business Membership & Route-Based Dashboard Context (`DEC-002`, `DEC-003`, `DEC-007`)
- **Scope:** `BusinessMembership` (`OWNER | MANAGER | STAFF`), `/dashboard` resolver + `/dashboard/[businessId]/...` layout with Business Switcher, 5-step `requireBusinessContext(businessId, permission)` guard, and RBAC helpers.
- **Tests:** Cross-tenant `/dashboard/[otherBusinessId]` `403`/`404` tests, suspended business denial, immediate access loss after membership removal.

---

## Phase 2 — Business Profile, Menu & Public QR Experience

### Slice 04 — Business Profile, Settings & Controlled Slug Changes (`DEC-005`, `DEC-007`, `DEC-010`)
- **Scope:** `/dashboard/[businessId]/settings` bilingual profile management (`OWNER` full vs `MANAGER` restricted operational fields), controlled `slug` updates (`OWNER` only) writing `BusinessSlugHistory` + `AuditLog`.
- **Tests:** Manager blocked from core identity/slug changes (`403`); Staff read-only enforcement; slug history recorded.

### Slice 05 — Menu Category Management (`DEC-005`, `DEC-013`)
- **Scope:** `MenuCategory` schema + `/dashboard/[businessId]/menu` category CRUD, `sortOrder`, `isPublished` (`DRAFT`/`PUBLISHED`), `isVisible`, non-empty delete guard (`409`).
- **Tests:** Cross-tenant category IDOR (`404`), Staff write denial (`403`).

### Slice 06 — Menu Item Management & Availability (`DEC-007`, `DEC-012`, `DEC-013`)
- **Scope:** `MenuItem` schema (`imageUrl` optional) + CRUD, `isPublished`/`isVisible` controls (`OWNER`/`MANAGER`), dedicated availability toggle (`OWNER`/`MANAGER`/`STAFF`).
- **Tests:** Cross-tenant `categoryId` injection blocked (`404`), Staff limited strictly to `isAvailable` toggle (`403` on edits).

### Slice 07 — Public Bilingual Digital Menu (`/m/[slug]`) (`DEC-005`, `DEC-010`, `DEC-013`)
- **Scope:** SSR `/m/[slug]` & `GET /api/public/menus/[slug]` with `BusinessSlugHistory` redirects, server-side draft/hidden/suspended filtering, EN/አማ language toggle + English fallback, "Unavailable" item badges.
- **Tests:** Draft/hidden/suspended content never leaks; old slug redirects cleanly; Playwright mobile viewport + EN/አማ E2E.

### Slice 08 — Business-Level QR Generation & Export
- **Scope:** `/dashboard/[businessId]/qr-code` generating `${APP_URL}/m/${slug}` QR with PNG download and print-ready output.
- **Tests:** QR URL accuracy unit test; RBAC/tenant check.

---

## Phase 3 — Feedback, Staff & Analytics

### Slice 09 — Anonymous Customer Feedback (`DEC-006`)
- **Scope:** Private `Feedback` model (required plain-text `message`, optional rating), `POST /api/public/menus/[slug]/feedback` with `zod`, request-size limits, idempotency and per-IP/slug rate limiting, and bilingual form on `/m/[slug]`.
- **Tests:** Anonymous submission, validation, active-business and tenant scoping, rate limits, idempotency, privacy, and English/Amharic UI.

### Slice 10 — Feedback Management Dashboard (`DEC-006`, `DEC-007`)
- **Scope:** `/dashboard/[businessId]/feedback` tenant-scoped list and counts, newest-first sorting, status filtering, `OPEN | IN_PROGRESS | RESOLVED` updates (`OWNER`/`MANAGER`; read-only for `STAFF`), and bounded pagination.
- **Tests:** Cross-tenant feedback IDOR prevention, invalid status rejection, status filtering/sorting, and Staff mutation denial (`403`).

### Slice 11 — Staff Management & Tokenized Invitations (`DEC-007`, `DEC-008`, `DEC-014`)
- **Scope:** `Invitation` model (7-day expiry, single-use SHA-256 `tokenHash`, email match, development-safe copyable link, no SMTP), `/dashboard/[businessId]/staff`, `/invite/[token]` acceptance, role updates, removals with last-`OWNER` protection, and `AuditLog`.
- **Tests:** Manager blocked from inviting/removing `MANAGER`/`OWNER`, expired/reused/wrong-email invite rejection, pending invitation revocation, duplicate/existing-member rejection, and last-owner `409` protection.

### Slice 12 — Lightweight Daily Analytics (`DEC-007`, `DEC-009`)
- **Scope:** `MenuVisit` records, privacy-conscious public-menu visit tracking, 7/30/90-day server aggregation, visit trends, feedback totals/status/rating summaries, and `/dashboard/[businessId]/analytics`.
- **Tests:** Active-slug visit tracking, period validation, zero-day trend aggregation, feedback/rating aggregation, tenant isolation, and RBAC.

---

## Phase 4 — Hardening & Pilot Readiness

### Slice 13 — Account Settings & Password Rotation
- **Scope:** Self-service account security page and current-password-verified rotation that revokes other sessions; manual `Subscription` lifecycle (`TRIAL | ACTIVE | PAST_DUE | CANCELED | EXPIRED`), platform-admin subscription and business suspension controls, and centralized active/public eligibility enforcement.
- **Tests:** Password-change validation and session revocation; date and plan validation; cancellation/renewal behavior; suspension/reactivation; PAST_DUE behavior; public/menu/feedback/request/tracking isolation; and platform-admin authorization.

### Slice 14 — Security Audit & Full E2E Regression
- **Scope:** Cross-tenant IDOR sweep, CSRF/Origin checks, readiness and rate-limit audit, and full Playwright E2E regression suite including account security and public guest-request flows.

### Slice 15 — Pilot Launch Preparation
- **Scope:** Production deployment checklist, guarded non-production pilot seed script, backup/restore runbook, and explicit pilot boundaries aligned with [Pilot Plan](../pilot/pilot-validation-plan.md).
