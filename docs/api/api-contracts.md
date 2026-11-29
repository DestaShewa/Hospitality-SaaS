# API Contracts Specification

**Status:** `APPROVED` (Contract baseline reconciled with `DEC-001`–`DEC-015`; endpoints not yet implemented)  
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
  - Filters server-side (`DEC-013`): `MenuCategory.isPublished === true && isVisible === true` and `MenuItem.isPublished === true && isVisible === true`.
  - Atomically upserts `DailyBusinessMetric` (`menuViewsCount + 1` for today, `DEC-009`).

### `POST /api/public/menus/[slug]/feedback`
- **Auth:** Public + per-IP/per-slug rate limiting (`429` on excess).
- **Body (`zod`):** `{ rating: z.number().int().min(1).max(5), comment?: z.string().trim().max(1000), locale?: z.enum(['EN', 'AM']) }`
- **Behavior:** Verifies `Business` exists and `status === 'ACTIVE'`, stores plain-text `Feedback` with `status: 'NEW'`, returns `201`.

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

### 4.3 QR Code
- `GET /api/dashboard/[businessId]/qr` — Roles: `OWNER | MANAGER | STAFF` → Returns canonical URL `${APP_URL}/m/${business.slug}` and SVG/PNG QR output.

### 4.4 Feedback Management (`DEC-006`)
- `GET /api/dashboard/[businessId]/feedback` — Roles: `OWNER | MANAGER | STAFF` (paginated, filterable by `status`, `rating`; `STAFF` is read-only).
- `PATCH /api/dashboard/[businessId]/feedback/[feedbackId]` — Roles: `OWNER | MANAGER` (`{ status: 'NEW' | 'REVIEWED' | 'RESOLVED' | 'ARCHIVED', internalNote? }`).

### 4.5 Staff & Invitations (`DEC-007`, `DEC-008`)
- `GET /api/dashboard/[businessId]/staff` — Roles: `OWNER | MANAGER` → Active memberships + pending invitations (never returns `tokenHash`).
- `POST /api/dashboard/[businessId]/invitations` — Roles: `OWNER` (any role) | `MANAGER` (`role: 'STAFF'` only, `403` for `MANAGER`/`OWNER`). Generates 7-day single-use token, stores `tokenHash`, writes `AuditLog`, returns copyable `/invite/[token]` URL once.
- `DELETE /api/dashboard/[businessId]/invitations/[invitationId]` — Roles: `OWNER` (any) | `MANAGER` (`STAFF` invites only) → Revokes pending invite + writes `AuditLog`.
- `PATCH /api/dashboard/[businessId]/staff/[membershipId]` — Role: `OWNER` → Changes role; blocks last-`OWNER` demotion (`409`); writes `AuditLog`.
- `DELETE /api/dashboard/[businessId]/staff/[membershipId]` — Role: `OWNER` (or `MANAGER` for `STAFF` if explicitly permitted, never `MANAGER`/`OWNER` per `DEC-007`) → Blocks removing last `OWNER` (`409`); writes `AuditLog`.
- `POST /api/invitations/[token]/accept` — Authenticated User → Verifies `tokenHash`, `PENDING`, non-expired (7d), and `user.email === invitation.email`; creates membership atomically.

### 4.6 Analytics (`DEC-009`)
- `GET /api/dashboard/[businessId]/analytics` — Roles: `OWNER | MANAGER` (daily views trend, feedback totals, rating summaries, unreviewed count) | `STAFF` (limited headline summary only).

---

## 5. Platform Admin Endpoints (`/api/admin/*`)

*(Requires `Session` + `user.isPlatformAdmin === true`. All mutations write to `AuditLog`.)*

- `GET /api/admin/businesses` — Paginated directory of businesses + status + subscription.
- `POST /api/admin/businesses` — Provisions `Business`, initial `Subscription`, and initial `OWNER` `Invitation` (`DEC-011`); returns copyable invite URL.
- `GET /api/admin/businesses/[businessId]` — Business metadata, subscription, member count, slug history.
- `PATCH /api/admin/businesses/[businessId]/status` — Sets `DRAFT | ACTIVE | SUSPENDED` + `AuditLog`.
- `PATCH /api/admin/businesses/[businessId]/subscription` — Updates manual `Subscription` (`TRIAL | ACTIVE | PAST_DUE | CANCELED | EXPIRED`, `planName`, `startsAt`, `endsAt`, `notes`) + `AuditLog` (`DEC-004`).
- `GET /api/admin/audit-logs` — Paginated redacted `AuditLog` viewer (`DEC-014`).
