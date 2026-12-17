# API Contracts Specification

**Status:** `APPROVED` (Contract baseline reconciled with `DEC-001`–`DEC-015`; Slice 07 public menu endpoint implemented)
**Related:** [Permission Matrix](../security/permission-matrix.md) · [Tenant Isolation](../security/tenant-isolation.md) · [Database Design](../database/database-design.md)

---

## 1. Conventions (`APPROVED`)

- **Base Path:** `/api/*`
- **Validation:** `zod` on params, query strings, and JSON request bodies.
- **Response Envelopes:**
  - Success: `{ "data": ..., "meta"?: { "page": 1, "pageSize": 20, "total": 42 } }`
  - Error: `{ "error": { "code": "...", "message": "...", "details"?: ... } }`
- **CSRF / Origin Enforcement:** Mutating endpoints validate `Origin`/`Referer` against host (`403` on mismatch).

---

## 2. System, Auth & User Endpoints

| Method & Path | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Health check (`IMPLEMENTED` in Slice 00.3) |
| `GET /api/ready` | Public | Database readiness probe; returns `503` without database connectivity and never includes connection details |
| `POST/GET /api/auth/*` | Public / Session | Better Auth endpoints (`DEC-001` pending compatibility verification) |
| `GET /api/me` | Authenticated | Current user + list of active `BusinessMembership`s (`businessId`, `nameEn`, `slug`, `role`, `status`) |
| `POST /api/account/password` | Authenticated, same-origin | Verifies current password, validates the new password, and revokes other active sessions |

### `POST /api/account/password`
- **Body:** `{ currentPassword, newPassword, confirmPassword }`; current password is required, new password is 8–128 characters, must match confirmation, and cannot equal the current password.
- **Behavior:** Uses Better Auth's credential password change, verifies the current session, and requests revocation of other sessions. Password values are never logged or returned. Invalid current passwords receive a generic error.
- **Abuse controls:** Same-origin validation, bounded JSON body, and Better Auth password/session protections are applied.

---

## 3. Public Endpoints (`/api/public/*`)

### `GET /api/public/menus/[slug]`
- **Auth:** Public (no login; slug never grants dashboard access).
- **Behavior:**
  - Resolves `Business` by `slug`; if not found, checks `BusinessSlugHistory` (`DEC-010`) and returns `308`/redirect payload or canonical slug hint.
  - Verifies `Business.status === 'ACTIVE'` (returns `404` / unavailable if `DRAFT` or `SUSPENDED`).
  - Filters server-side (`DEC-013`): active, published, visible, non-archived categories and published, visible, non-archived items belonging to the resolved business.
  - Returns public profile/menu content and the item/option identifiers needed to submit a guest request; membership, authentication, and administrative data are excluded.
  - Preserves unavailable items with `isAvailable: false`. This read-only endpoint does not update analytics or menu data.
  - Success response uses `{ "data": { "business": ..., "categories": [...] } }`; unavailable/unknown slugs return `404`.

### `POST /api/public/menus/[slug]/feedback`
- **Auth:** Public, same-origin JSON only; no customer identity or session required.
- **Body (`zod`):** `{ message: z.string().trim().min(1).max(1000), rating?: z.number().int().min(1).max(5), locale?: z.enum(['EN', 'AM']), submissionKey: z.string().uuid(), website?: z.string() }` (`website` is a honeypot and must be empty).
- **Behavior:** Resolves only an `ACTIVE` business by validated slug, stores private plain-text feedback, applies request-size limits and per-IP/per-slug rate limiting (`429`), and returns `{ "data": { "accepted": true } }` without record identifiers. Repeated idempotency keys do not create duplicate records.
- **Errors:** Invalid or unavailable slugs return `404`; invalid bodies `400`; oversized requests `413`; rate limits `429`. No endpoint for public feedback retrieval is provided.

### `POST /api/public/menus/[slug]/requests`
- **Auth:** Public, same-origin JSON only; no customer account or payment credentials are collected.
- **Body:** `{ menuSlug, submissionKey, type: 'ORDER' | 'ASSISTANCE', guestName?, tableReference?, roomReference?, notes?, items?, website? }`. Order lines contain `{ menuItemId, quantity, selectedOptionIds? }`; client-supplied prices/totals are not accepted. The `website` honeypot must be empty.
- **Behavior:** Resolves the active business, menu, and outlet from server-owned slugs; verifies item/category/menu ownership, publication and availability, validates option selections, and calculates current prices on the server. Creates an outlet-routed request with item/option/price snapshots. A business-scoped submission key prevents duplicate requests on retries.
- **Response:** `{ "data": { "accepted": true, "status": "NEW" } }`. Request identifiers and guest details are not returned publicly. Order requests are not payments or confirmed POS orders; staff must acknowledge them.
- **Abuse controls:** Request bodies are bounded to 16 KB, same-origin is required, and per-IP/per-business throttling is applied. The current rate limiter is process-local; production deployments with multiple app instances should replace it with a shared rate-limit store.
- **Errors:** Invalid bodies/selections `400`; unavailable business/menu `404`; untrusted origins `403`; oversized bodies `413`; throttled requests `429`.

---

## 4. Business-Scoped Endpoints (`/api/dashboard/[businessId]/*`, `DEC-003`)

*(Every endpoint below executes the 5-step server guard: authenticated session → business exists → active membership → role → permission + non-suspended check. URL `[businessId]` is never trusted alone.)*

### 4.1 Business Profile, Slug & Subscription
- `GET /api/dashboard/[businessId]/business` — Roles: `OWNER | MANAGER | STAFF` → Business profile, status, and subscription summary (billing notes omitted for `STAFF`).
- `PATCH /api/dashboard/[businessId]/business` — Roles:
  - `OWNER`: may update all profile fields (`nameEn`, `nameAm`, descriptions, phone, address, hours, `defaultLocale`, `logoUrl`).
  - `MANAGER`: restricted to operational profile fields (`descriptionEn`, `descriptionAm`, `phone`, `addressEn`, `addressAm`, `openingHoursText`); attempting core identity/subscription fields returns `403`.
- `PATCH /api/dashboard/[businessId]/slug` — Role: `OWNER` → Controlled slug update (`DEC-010`); validates uniqueness/reserved words, writes old slug to `BusinessSlugHistory`, writes `AuditLog`.

### 4.2 Menu Categories & Items (`DEC-013`)
- `GET /api/dashboard/[businessId]/categories` — Roles: `OWNER | MANAGER | STAFF`
- `POST /api/dashboard/[businessId]/categories` — Roles: `OWNER | MANAGER`
- `PATCH /api/dashboard/[businessId]/categories/[categoryId]` — Roles: `OWNER | MANAGER` (update fields, `sortOrder`, `isPublished`, `isVisible`)
- `DELETE /api/dashboard/[businessId]/categories/[categoryId]` — Roles: `OWNER | MANAGER` (`409` if non-empty)
- `GET /api/dashboard/[businessId]/items` — Roles: `OWNER | MANAGER | STAFF`
- `POST /api/dashboard/[businessId]/items` — Roles: `OWNER | MANAGER` (verifies `categoryId` belongs to `[businessId]`)
- `PATCH /api/dashboard/[businessId]/items/[itemId]` — Roles: `OWNER | MANAGER` (full item edit, `isPublished`, `isVisible`, `isAvailable`)
- Menu item payloads also support bilingual ingredients and special labels, dietary/allergen codes, chef recommendations, time-bounded discounted prices, and nested option groups with price deltas. Option groups are replaced atomically when supplied during edit.
- `POST /api/dashboard/[businessId]/menu/images` — Roles: `OWNER | MANAGER` → Same-origin multipart upload for JPEG/PNG/WebP (max 5 MB) to configured S3-compatible storage; returns a public image URL. Returns `503` when image storage is not configured. Existing image URL entry remains available.
- `PATCH /api/dashboard/[businessId]/items/[itemId]/availability` — Roles: `OWNER | MANAGER | STAFF` (`{ isAvailable: boolean }` only, `DEC-007`, `DEC-013`)
- `DELETE /api/dashboard/[businessId]/items/[itemId]` — Roles: `OWNER | MANAGER`
- Public menus include only active, published, visible, non-archived categories and published, visible, non-archived items. Owners and Managers publish or unpublish each category and item in the dashboard; Staff cannot publish.

### 4.3 QR Code
- `GET /api/dashboard/[businessId]/qr` — Roles: `OWNER | MANAGER | STAFF` → Returns the authorized business menu QR as a PNG; `?download=1` sets an attachment filename. The canonical URL `${APP_URL}/m/${business.slug}` is displayed and copied from `/dashboard/[businessId]/qr-code`. Supplying a tenant-owned active `menuId` generates that outlet/menu's URL; the default menu keeps the legacy URL.

### 4.4 Hospitality outlets, menus, and guest services
- `GET /api/dashboard/[businessId]/outlets` — Roles: `OWNER | MANAGER | STAFF` → Lists tenant-scoped outlets with schedules, menus, and active associated guest services.
- `POST /api/dashboard/[businessId]/outlets` — Roles: `OWNER | MANAGER` → Creates an outlet and its initial menu atomically, with optional weekly outlet hours.
- `PATCH /api/dashboard/[businessId]/outlets/[outletId]` — Roles: `OWNER | MANAGER` → Updates tenant-scoped outlet details and, when supplied, replaces its complete weekly schedule.
- `GET /api/dashboard/[businessId]/menus` — Roles: `OWNER | MANAGER | STAFF` → Lists active tenant menus and their outlet and availability.
- `POST /api/dashboard/[businessId]/menus` — Roles: `OWNER | MANAGER` → Creates a menu for an active outlet in the same business, with its currency and optional weekly availability.
- `PATCH /api/dashboard/[businessId]/menus/[menuId]` — Roles: `OWNER | MANAGER` → Updates menu name/type/currency and, when supplied, replaces its complete weekly availability. Currency changes update item currency metadata without converting prices.
- `GET /api/dashboard/[businessId]/services` — Roles: `OWNER | MANAGER | STAFF` → Lists active guest services.
- `POST /api/dashboard/[businessId]/services` — Roles: `OWNER | MANAGER` → Creates a tenant-scoped business-wide or outlet-associated guest service.
- `PATCH /api/dashboard/[businessId]/services/[serviceId]` — Roles: `OWNER | MANAGER` → Updates a guest service or changes its active status.
- Every mutation writes an audit event. Staff can view but cannot create or modify outlets, menus, or services.

### 4.5 Feedback Management (`DEC-006`)
- `GET /api/dashboard/[businessId]/feedback` — Roles: `OWNER | MANAGER | STAFF` (paginated, filterable by `status`, `rating`; `STAFF` is read-only).
- `PATCH /api/dashboard/[businessId]/feedback/[feedbackId]` — Roles: `OWNER | MANAGER` (`{ status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' }`). Feedback and mutation are tenant-scoped; `STAFF` receives `403`.

### 4.6 Guest Request Operations
- `/dashboard/[businessId]/requests` — Roles: `OWNER | MANAGER | STAFF` → Tenant-scoped, paginated order/assistance inbox showing the outlet, room/table context, item snapshots, and captured prices.
- `PATCH /api/dashboard/[businessId]/requests/[requestId]` — Authenticated business members → Moves `NEW` to `ACKNOWLEDGED` or `CANCELLED`, then `ACKNOWLEDGED` to `COMPLETED` or `CANCELLED`. Updates are tenant-scoped, concurrency-checked, and audited. Completed and cancelled requests are terminal.
- The feature collects guest requests only. It does not charge a payment method, create a POS order, or guarantee fulfillment.

### 4.7 Staff & Invitations (`DEC-007`, `DEC-008`)
- `GET /api/dashboard/[businessId]/staff` — Roles: `OWNER | MANAGER` → Tenant-scoped memberships and invitations, filtered to roles each caller may manage; no Platform Admin identities or token hashes.
- `POST /api/dashboard/[businessId]/staff` — Roles: `OWNER` (Manager/Staff) | `MANAGER` (Staff only). Creates a 7-day hashed-token invite and returns its copyable one-time URL to the authorized inviter.
- `POST /api/dashboard/[businessId]/staff/invitations/[invitationId]` — Owner (Manager/Staff invites) | Manager (Staff invites only) → Revokes a pending invite and writes `AuditLog`.
- `PATCH /api/dashboard/[businessId]/staff/[membershipId]` — Owner may change a Manager/Staff role or scoped display name; Manager may change a Staff scoped display name only. The global account identity is not edited by business roles.
- `DELETE /api/dashboard/[businessId]/staff/[membershipId]` — Owner removes Manager/Staff membership; Manager removes Staff membership only. Staff receives `403`; removal does not delete the global account.
- `POST /api/invite/[token]/register` — Public with a valid invitation token → New invitee supplies name/password; creates credential account, verifies the invited address through the bearer token, accepts the invite, and creates the membership atomically.
- `POST /api/invite/[token]` — Authenticated non-admin account with the matching invited email → Accepts a pending, non-expired invitation. The token can verify an existing unverified account; membership creation is single-use.

### 4.8 Analytics (`DEC-009`)
- `GET /api/dashboard/[businessId]/analytics` — Roles: `OWNER | MANAGER` (daily views trend, feedback totals, rating summaries, unreviewed count) | `STAFF` (limited headline summary only).

---

## 5. Platform Admin Endpoints (`/api/admin/*`, `/api/platform/*`)

*(Requires `Session` + `user.isPlatformAdmin === true`. All mutations write to `AuditLog`.)*

- `GET /api/admin/businesses` — Paginated directory of businesses + status + subscription.
- `POST /api/admin/businesses` — Provisions `Business`, initial `Subscription`, and initial `OWNER` `Invitation` (`DEC-011`); returns copyable invite URL.
- `GET /api/admin/businesses/[businessId]` — Business metadata, subscription, member count, slug history.
- `PATCH /api/admin/businesses/[businessId]/status` — Sets `DRAFT | ACTIVE | SUSPENDED` + `AuditLog`.
- `PATCH /api/admin/businesses/[businessId]/subscription` — Updates manual `Subscription` (`TRIAL | ACTIVE | PAST_DUE | CANCELED | EXPIRED`, `planName`, `startsAt`, `endsAt`, `notes`) + `AuditLog` (`DEC-004`).
- `GET /api/admin/audit-logs` — Paginated redacted `AuditLog` viewer (`DEC-014`).
- `GET /api/platform/users` — Lists non-admin user accounts, their business memberships, and non-suspended businesses for assignment.
- `POST /api/platform/users` — Creates a non-admin credential account with an admin-set initial password and a business membership.
- `PATCH /api/platform/users/[userId]` — Updates non-admin account name/email or reactivates/deactivates the account. Email changes clear verification and revoke sessions. Deactivation revokes sessions and cannot target the current Admin or a sole business Owner.
- `DELETE /api/platform/users/[userId]` — Soft-archives a non-admin account, revokes sessions, preserves memberships/audit history, and blocks archiving the last active business Owner.
- `POST /api/platform/users/[userId]/restore` — Restores an archived account as deactivated; an Admin must separately confirm reactivation.
- `POST /api/platform/users/[userId]/memberships` — Adds a non-admin user to an available business with an explicit business role.
- `PATCH /api/platform/users/[userId]/memberships/[membershipId]` — Changes the selected non-admin membership role.
- `DELETE /api/platform/users/[userId]/memberships/[membershipId]` — Removes only that business membership; blocks removal of the last Owner. Account and audit history are retained.
- `PATCH /api/platform/businesses/[businessId]/branding` — Updates business category, logo URL, slogan, color palette, and typography. Platform Admin only; changes are audited.
