# Modular Monolith — Module Boundaries

**Status:** `APPROVED` (Baseline module structure)  
**Related:** [System Architecture](./system-architecture.md) · [Coding Standards](../development/coding-standards.md)

---

## 1. Domain Modules

| Module | Directory (`src/modules/`) | Core Responsibilities | Primary Exports |
| :--- | :--- | :--- | :--- |
| **auth** | `src/modules/auth/` | Better Auth config (pending compat check), session resolution, revocation | `getCurrentSession()`, `requireAuthenticatedUser()`, `revokeUserSessions()` |
| **tenancy** | `src/modules/tenancy/` | Route `[businessId]` verification, membership resolution, RBAC enforcement | `requireBusinessContext(businessId, permission)`, `requirePlatformAdmin()` |
| **businesses** | `src/modules/businesses/` | Profile management, slug validation, controlled slug changes + `BusinessSlugHistory`, public lookup | `getPublicBusinessBySlug()`, `getBusinessProfile()`, `updateBusinessProfile()`, `changeBusinessSlug()` |
| **menus** | `src/modules/menus/` | Categories, items, explicit draft/published & visibility flags, availability toggles, EN/AM fields | `getPublicMenuByBusinessId()`, category & item CRUD, `setItemAvailability()` |
| **qr** | `src/modules/qr/` | Canonical `${APP_URL}/m/${slug}` payload and SVG/PNG export | `getBusinessQrPayload()`, `generateQrAsset()` |
| **feedback** | `src/modules/feedback/` | Anonymous `1–5` submission, rate limiting, plain-text validation, status triage | `submitPublicFeedback()`, `listBusinessFeedback()`, `updateFeedbackStatus()` |
| **staff** | `src/modules/staff/` | Memberships, role updates, last-owner protection, hashed single-use 7-day invitations | `listStaff()`, `createInvitation()`, `acceptInvitation()`, `revokeInvitation()`, `removeMember()` |
| **subscriptions** | `src/modules/subscriptions/` | Manual subscription status tracking separate from operational status | `getSubscription()`, `updateSubscription()` |
| **analytics** | `src/modules/analytics/` | Lightweight `DailyBusinessMetric` view counters and MVP summary aggregations | `incrementDailyMenuView()`, `getBusinessAnalyticsSummary()` |
| **admin** | `src/modules/admin/` | Platform Admin business provisioning, owner invite creation, suspension/activation | `listBusinessesAsAdmin()`, `provisionBusinessAsAdmin()`, `setBusinessStatus()` |
| **audit** | `src/modules/audit/` | Lightweight `AuditLog` persistence for security-sensitive mutations | `recordAuditEvent()` |

---

## 2. Dependency Rules (`APPROVED`)

1. **Unidirectional Flow:** `src/app/` → `modules/tenancy | modules/auth` → `domain modules` → `src/lib/db (Prisma)`.
2. **No Direct Cross-Module Table Mutations:** Domain modules expose explicit service functions; cross-module writes (e.g., `admin` creating initial `Subscription` or `Owner` `Invitation`) invoke module services or execute inside an explicit coordinating service transaction while logging to `audit`.
3. **Server-Only Isolation:** `src/modules/` and `src/lib/db/` are strictly server-only (`import 'server-only'`) and never bundled into client components.
