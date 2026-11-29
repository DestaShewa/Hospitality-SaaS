# System Architecture Specification

**Status:** `APPROVED` (Baseline architecture)  
**Related:** [Module Boundaries](./module-boundaries.md) · [Decisions](./decisions.md) · [Tenant Isolation](../security/tenant-isolation.md)

---

## 1. High-Level Architecture (`APPROVED`)

The Hospitality SaaS platform is a **Modular Monolith** built on **Next.js App Router** with **TypeScript**, backed by a shared **PostgreSQL** database accessed exclusively via **Prisma**.

```text
  [ Diner Mobile Browser ]               [ Business / Admin Browser ]
             │                                        │
             ▼                                        ▼
   GET /m/[slug] & POST feedback       /dashboard/[businessId]/* , /admin/*
             │                                        │
             └──────────────────┬─────────────────────┘
                                ▼
            ┌───────────────────────────────────────┐
            │      Next.js App Router Layer         │  (RSC pages, Route Handlers, Zod validation)
            └───────────────────┬───────────────────┘
                                ▼
            ┌───────────────────────────────────────┐
            │     Security & Context Boundary       │  (Better Auth session, RBAC, Membership check, Rate limit)
            └───────────────────┬───────────────────┘
                                ▼
            ┌───────────────────────────────────────┐
            │       Domain Modules (Server)         │  (businesses, menus, qr, feedback, staff, analytics, admin, audit)
            └───────────────────┬───────────────────┘
                                ▼
            ┌───────────────────────────────────────┐
            │         Prisma Client / PG            │  (Shared multi-tenant PostgreSQL DB)
            └───────────────────────────────────────┘
```

---

## 2. Route & Layer Responsibilities (`APPROVED`)

### 2.1 Presentation & Route Layer (`src/app/`)
- `(public)/m/[slug]` — Public bilingual QR menu and anonymous feedback submission.
- `(auth)/login`, `(auth)/invite/[token]` — Email/password sign-in and invitation acceptance.
- `(dashboard)/dashboard` — Resolves authenticated user's memberships and routes to `/dashboard/[businessId]` or business selector.
- `(dashboard)/dashboard/[businessId]/*` — Route-based active business workspace (overview, menu, QR, feedback, staff, analytics, settings).
- `(admin)/admin/*` — Platform Admin governance workspace (business provisioning, status, manual subscriptions, audit overview).
- `api/*` — JSON route handlers (`/api/health`, `/api/auth/*`, `/api/public/menus/[slug]/*`, `/api/dashboard/[businessId]/*`, `/api/invitations/[token]/accept`, `/api/admin/*`).

### 2.2 Security & Tenant Context Layer (`src/lib/security/`)
Every protected business request to `/dashboard/[businessId]/...` or `/api/dashboard/[businessId]/...` executes a mandatory 5-part verification on the server:
1. Authenticated user (`Better Auth` DB-backed session).
2. Business existence (`Business` lookup by `[businessId]`).
3. Business membership (`BusinessMembership` for `(userId, businessId)`).
4. Membership role (`OWNER`, `MANAGER`, or `STAFF`).
5. Required RBAC permission + operational `Business.status` check.

The URL `businessId` is treated strictly as an input selector and is **never authorization by itself**.

### 2.3 Domain Module Layer (`src/modules/`)
Encapsulates domain logic, `zod` validation, audit recording, and tenant-scoped Prisma queries. See [Module Boundaries](./module-boundaries.md).

### 2.4 Data Access Layer (`src/lib/db/` + `prisma/`)
- Single Prisma Client singleton (`src/lib/db/prisma.ts`).
- Parameterized queries only; transactional writes (`prisma.$transaction`) for multi-step operations (business provisioning, invite acceptance, controlled slug updates + history, last-owner checks).

---

## 3. Runtime & Database Environment Constraints (Verified)
- **Host/Port:** `scripts/dev.mjs` and `scripts/start.mjs` bind `0.0.0.0:3000` (translating AI Studio `--host` / `--port` flags).
- **Development Database:** Docker PostgreSQL on the owner's Linux workstation (Docker and PostgreSQL are not available inside the AI Studio sandbox container).
