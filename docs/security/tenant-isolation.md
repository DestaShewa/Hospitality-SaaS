# Multi-Tenant Isolation Specification

**Status:** `APPROVED` (Reconciled with `DEC-003`, `DEC-010`, `DEC-013`)  
**Related:** [Authentication & Security](./authentication-security.md) · [Permission Matrix](./permission-matrix.md) · [Database Design](../database/database-design.md)

---

## 1. Multi-Tenancy Model (`APPROVED`)

- **Database:** Shared PostgreSQL database with strict server-enforced logical isolation via `businessId` foreign keys.
- **Dashboard Context (`DEC-003`):** Route-based business context `/dashboard/[businessId]/...` and `/api/dashboard/[businessId]/...`.
- **Public Context:** Slug-based resolution on `/m/[slug]` and `/api/public/menus/[slug]/*` (with controlled previous-slug redirect support via `BusinessSlugHistory` where feasible). **Public slug access never grants dashboard permissions.**

---

## 2. Mandatory 5-Step Server Verification Chain (`DEC-003`)

For every protected request targeting `/dashboard/[businessId]/...` or `/api/dashboard/[businessId]/...`, the server guard (`requireBusinessContext(businessId, requiredPermission)`) **must** verify:

1. **Authenticated User:** Valid server-managed `Session` resolves `user`.
2. **Business Existence:** `Business` exists for `businessId` (else `404`).
3. **Business Membership:** `BusinessMembership` exists for `(user.id, businessId)` (else `403`/`404`).
4. **Membership Role:** Active role (`OWNER`, `MANAGER`, or `STAFF`) resolved from PostgreSQL.
5. **Required Permission & Operational Status:** Role satisfies `requiredPermission`, and `Business.status !== 'SUSPENDED'` for operational/mutating requests.

**Rule:** The URL `[businessId]` is never authorization by itself.

---

## 3. Data-Access Isolation Rules (`APPROVED`)

1. **Tenant-Scoped `WHERE` Clauses:** All queries/updates/deletes on `MenuCategory`, `MenuItem`, `Feedback`, `Invitation`, `BusinessMembership`, `DailyBusinessMetric`, and `Subscription` must filter by `businessId: ctx.businessId`.
2. **Cross-Entity Ownership:** Creating/moving a `MenuItem` into `categoryId` must verify `MenuCategory` belongs to `ctx.businessId`.
3. **Public Visibility Enforcement (`DEC-013`):** Public menu endpoints must filter server-side for `Business.status === 'ACTIVE'`, `MenuCategory.isPublished === true && isVisible === true`, and `MenuItem.isPublished === true && isVisible === true`. Draft or hidden items must never be returned in public payloads.
4. **Uniform Error Responses:** Out-of-tenant resource IDs return `404 Not Found` (never leaking cross-tenant record existence).

---

## 4. Multi-Business Switching (`DEC-003`)

- Because context lives in `/dashboard/[businessId]/...`, multi-tab work across two businesses is naturally isolated per browser tab without session-cookie race conditions.
- Switching business navigates from `/dashboard/[businessA]/...` to `/dashboard/[businessB]/...`, which runs the full 5-step server check before rendering or returning data.

---

## 5. Required Isolation Tests

Every slice touching business-scoped data must include Vitest integration tests confirming:
- Member of Business A cannot read, create, update, or delete Business B resources (`403`/`404`).
- Removing a member immediately blocks subsequent requests to `/dashboard/[businessId]/...` and `/api/dashboard/[businessId]/...`.
- Suspending a business immediately blocks `/m/[slug]`, public feedback submission, and business dashboard mutations.
- Draft or hidden menu content never leaks through `GET /api/public/menus/[slug]`.
