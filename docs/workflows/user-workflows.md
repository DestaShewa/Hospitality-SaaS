# User Workflows Specification

**Status:** `APPROVED` (Aligned with `DEC-001`–`DEC-015`)  
**Related:** [Use Cases](./use-cases.md) · [Permission Matrix](../security/permission-matrix.md) · [API Contracts](../api/api-contracts.md)

---

## 1. Platform Admin Workflows (`DEC-004`, `DEC-011`, `DEC-014`)

### 1.1 Business Provisioning & Owner Invitation
1. Platform Admin signs into `/admin`.
2. Creates a new `Business` (`nameEn`, optional `nameAm`, unique validated `slug`, initial `status = DRAFT | ACTIVE`), initial `Subscription` (`TRIAL` / `ACTIVE`), and an initial `OWNER` `Invitation` (7-day expiry, hashed token).
3. System records audit event in `AuditLog` and returns a copyable `/invite/[token]` link for the Admin to share with the business Owner.

### 1.2 Operational Status & Subscription Management
1. Platform Admin opens `/admin/businesses/[businessId]`.
2. Updates manual `Subscription` status (`TRIAL | ACTIVE | PAST_DUE | CANCELED | EXPIRED`) or toggles `Business.status` (`ACTIVE` ↔ `SUSPENDED`).
3. Changes are recorded in `AuditLog`. Note: `PAST_DUE` does **not** auto-suspend the business.

---

## 2. Authentication & Route-Based Business Switching (`DEC-001`, `DEC-003`)

### 2.1 Sign In & Workspace Entry
1. User signs in at `/login` (Better Auth DB-backed session, `HttpOnly; Secure; SameSite=Lax`).
2. Navigating to `/dashboard`:
   - If `0` active memberships: shows empty state prompting user to open an invitation link.
   - If `1` membership: redirects to `/dashboard/[businessId]`.
   - If `>1` memberships: renders business selector or redirects to `/dashboard/[defaultBusinessId]`.

### 2.2 Business Switching (`/dashboard/[businessId]/...`)
1. User opens the Business Switcher in `/dashboard/[businessId]/...` and picks target business `B`.
2. Browser navigates directly to `/dashboard/[businessB]/...`.
3. Server executes the mandatory 5-step check (authenticated user → business exists → active membership → role → permission + status) before rendering.

---

## 3. Business Dashboard Workflows (`/dashboard/[businessId]/...`)

### 3.1 Profile, Controlled Slug Change & Settings
- **Owner** edits full profile or performs a controlled `slug` change (which inserts prior slug into `BusinessSlugHistory` + `AuditLog` so `/m/[oldSlug]` redirects to `/m/[newSlug]`).
- **Manager** edits restricted operational profile fields (descriptions, phone, address, opening hours) without modifying slug or business-level subscription settings.

### 3.2 Menu Categories, Items, Publishing & Availability (`DEC-012`, `DEC-013`)
- **Owner / Manager** creates/edits categories and items (`nameEn` required, `nameAm` optional, optional `imageUrl`), toggles `isPublished` (`DRAFT` ↔ `PUBLISHED`) and `isVisible`, and reorders via `sortOrder`.
- **Staff** (as well as Owner/Manager) toggles `isAvailable` ("In Stock" / "Sold Out") from `/dashboard/[businessId]/menu`.

### 3.3 QR Code Generation
- Any active business member views `/dashboard/[businessId]/qr-code`, copies `${APP_URL}/m/${business.slug}`, downloads the PNG, or opens the print view.

### 3.4 Feedback Management (`DEC-006`)
- **Staff** views `/dashboard/[businessId]/feedback` in read-only mode.
- **Owner / Manager** filters feedback by `OPEN | IN_PROGRESS | RESOLVED`, reviews details and ratings, and updates status. `STAFF` retains read-only access.

### 3.5 Staff & Invitations (`DEC-007`, `DEC-008`)
- **Owner** invites `STAFF`, `MANAGER`, or `OWNER`; copies `/invite/[token]` link; revokes pending invites; changes roles; removes `STAFF`/`MANAGER`/`OWNER` (blocked if target is the sole remaining `OWNER`).
- **Manager** invites `STAFF` only, copies `/invite/[token]` link, revokes pending `STAFF` invites, and cannot remove `MANAGER` or `OWNER`.
- **Invitee** opens `/invite/[token]`, signs in (or creates account with matching email), and accepts; server atomically verifies `tokenHash`, expiry (7 days), `PENDING` status, and email match, then creates `BusinessMembership`.

### 3.6 Lightweight Daily Analytics (`DEC-009`)
- **Owner / Manager** views daily menu view trends, feedback totals, rating summaries, and unreviewed counts at `/dashboard/[businessId]/analytics`.
- **Staff** views limited read-only headline summary.

---

## 4. Public Diner Flows (`/m/[slug]`)

1. Diner scans QR code → `/m/[slug]` (if `slug` is in `BusinessSlugHistory`, redirects to current `/m/[newSlug]`).
2. If `Business.status !== 'ACTIVE'`, shows unavailable page without leaking menu drafts or business internals.
3. Otherwise records a privacy-conscious menu visit for the active business and renders published, visible categories/items with `EN` / `አማ` toggle (English fallback for missing Amharic) and "Unavailable" badges where `isAvailable === false`.
4. Diner submits an anonymous required plain-text message and optional `1–5` rating via `POST /api/public/menus/[slug]/feedback` (rate-limited, `zod`-validated).
