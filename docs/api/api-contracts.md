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
| `POST/GET /api/auth/*` | Public / Session | Better Auth endpoints (`DEC-001` pending compatibility verification) |
| `GET /api/me` | Authenticated | Current user + list of active `BusinessMembership`s (`businessId`, `nameEn`, `slug`, `role`, `status`) |

---

## 3. Public Endpoints (`/api/public/*`)

### `GET /api/public/menus/[slug]`
- **Auth:** Public (no login; slug never grants dashboard access).
- **Behavior:**
  - Resolves `Business` by `slug`; if not found, checks `BusinessSlugHistory` (`DEC-010`) and returns `308`/redirect payload or canonical slug hint.
  - Verifies `Business.status === 'ACTIVE'` (returns `404` / unavailable if `DRAFT` or `SUSPENDED`).
  - Filters server-side (`DEC-013`): active, published, visible, non-archived categories and published, visible, non-archived items belonging to the resolved business.
  - Returns only public business profile fields and menu content; internal IDs, membership, authentication, and administrative data are excluded.
  - Preserves unavailable items with `isAvailable: false`. This read-only endpoint does not update analytics or menu data.
  - Success response uses `{ "data": { "business": ..., "categories": [...] } }`; unavailable/unknown slugs return `404`.

### `POST /api/public/menus/[slug]/feedback`
- **Auth:** Public, same-origin JSON only; no customer identity or session required.
- **Body (`zod`):** `{ message: z.string().trim().min(1).max(1000), rating?: z.number().int().min(1).max(5), locale?: z.enum(['EN', 'AM']), submissionKey: z.string().uuid(), website?: z.string() }` (`website` is a honeypot and must be empty).
- **Behavior:** Resolves only an `ACTIVE` business by validated slug, stores private plain-text feedback, applies request-size limits and per-IP/per-slug rate limiting (`429`), and returns `{ "data": { "accepted": true } }` without record identifiers. Repeated idempotency keys do not create duplicate records.
- **Errors:** Invalid or unavailable slugs return `404`; invalid bodies `400`; oversized requests `413`; rate limits `429`. No endpoint for public feedback retrieval is provided.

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
- `PATCH /api/dashboard/[businessId]/items/[itemId]/availability` — Roles: `OWNER | MANAGER | STAFF` (`{ isAvailable: boolean }` only, `DEC-007`, `DEC-013`)
- `DELETE /api/dashboard/[businessId]/items/[itemId]` — Roles: `OWNER | MANAGER`
- Public menus include only active, published, visible, non-archived categories and published, visible, non-archived items. Owners and Managers publish or unpublish each category and item in the dashboard; Staff cannot publish.

### 4.3 QR Code
- `GET /api/dashboard/[businessId]/qr` — Roles: `OWNER | MANAGER | STAFF` → Returns the authorized business menu QR as a PNG; `?download=1` sets an attachment filename. The canonical URL `${APP_URL}/m/${business.slug}` is displayed and copied from `/dashboard/[businessId]/qr-code`.

### 4.4 Feedback Management (`DEC-006`)
- `GET /api/dashboard/[businessId]/feedback` — Roles: `OWNER | MANAGER | STAFF` (paginated, filterable by `status`, `rating`; `STAFF` is read-only).
- `PATCH /api/dashboard/[businessId]/feedback/[feedbackId]` — Roles: `OWNER | MANAGER` (`{ status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' }`). Feedback and mutation are tenant-scoped; `STAFF` receives `403`.

### 4.5 Staff & Invitations (`DEC-007`, `DEC-008`)
- `GET /api/dashboard/[businessId]/staff` — Roles: `OWNER | MANAGER` → Tenant-scoped memberships and invitations, filtered to roles each caller may manage; no Platform Admin identities or token hashes.
- `POST /api/dashboard/[businessId]/staff` — Roles: `OWNER` (Manager/Staff) | `MANAGER` (Staff only). Creates a 7-day hashed-token invite and returns its copyable one-time URL to the authorized inviter.
- `POST /api/dashboard/[businessId]/staff/invitations/[invitationId]` — Owner (Manager/Staff invites) | Manager (Staff invites only) → Revokes a pending invite and writes `AuditLog`.
- `PATCH /api/dashboard/[businessId]/staff/[membershipId]` — Owner may change a Manager/Staff role or scoped display name; Manager may change a Staff scoped display name only. The global account identity is not edited by business roles.
- `DELETE /api/dashboard/[businessId]/staff/[membershipId]` — Owner removes Manager/Staff membership; Manager removes Staff membership only. Staff receives `403`; removal does not delete the global account.
- `POST /api/invite/[token]/register` — Public with a valid invitation token → New invitee supplies name/password; creates credential account, verifies the invited address through the bearer token, accepts the invite, and creates the membership atomically.
- `POST /api/invite/[token]` — Authenticated non-admin account with the matching invited email → Accepts a pending, non-expired invitation. The token can verify an existing unverified account; membership creation is single-use.

### 4.6 Analytics (`DEC-009`)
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
- `POST /api/platform/users` — Creates an invitation for an Owner, Manager, or Staff in the selected business; the invitee creates their own password.
- `POST /api/platform/invitations/[invitationId]` — Revokes any pending business invitation for Platform Admin.
- `PATCH /api/platform/users/[userId]` — Updates non-admin account name/email or reactivates/deactivates the account. Email changes clear verification and revoke sessions. Deactivation revokes sessions and cannot target the current Admin or a sole business Owner.
- `PATCH /api/platform/users/[userId]/memberships/[membershipId]` — Changes the selected non-admin membership role.
- `DELETE /api/platform/users/[userId]/memberships/[membershipId]` — Removes only that business membership; blocks removal of the last Owner. Account and audit history are retained.
