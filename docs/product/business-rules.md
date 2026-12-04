# Business Rules Specification

**Status:** `APPROVED` (Reconciled with `DEC-001`–`DEC-015`)  
**Related:** [PRD](./prd.md) · [Decisions](../architecture/decisions.md) · [Database Design](../database/database-design.md)

---

## 1. Business Onboarding & Status Rules (`DEC-004`, `DEC-011`)

- **Onboarding (`DEC-011`):** Platform Admin provisions each business (`Business` + initial `Subscription`) and creates an initial `OWNER` invitation. No public self-service business signup exists in MVP.
- **Operational Status (`Business.status`):**
  - `DRAFT`: Configured internally; `/m/[slug]` and public feedback API are blocked.
  - `ACTIVE`: Public menu `/m/[slug]` and anonymous feedback are live (subject to item/category publishing); dashboard is accessible to active members.
  - `SUSPENDED`: Immediately disables `/m/[slug]`, rejects public feedback submissions, and blocks business dashboard mutations/access.
- **Subscription Status (`Subscription.status`, `DEC-004`):**
  - States: `TRIAL`, `ACTIVE`, `PAST_DUE`, `CANCELED`, `EXPIRED`.
  - Managed manually by Platform Admin (no payment gateway or automatic payment processing).
  - **No Automatic Suspension:** A `PAST_DUE` subscription does **not** automatically set `Business.status = SUSPENDED`. Any suspension is an explicit authorized action logged in `AuditLog`.

---

## 2. Slug & QR Continuity Rules (`DEC-010`)

- **Format:** Lowercase alphanumeric + single hyphens (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), length 3–64 characters.
- **Reserved Words Blocked:** `api`, `admin`, `dashboard`, `login`, `logout`, `register`, `invite`, `m`, `health`, `static`, `assets`, `auth`, `public`.
- **Uniqueness:** Enforced across both `Business.slug` and active entries in `BusinessSlugHistory`.
- **Controlled Slug Changes:** Only `OWNER` (within business settings) or `Platform Admin` may change a slug. Changing a slug records the prior slug in `BusinessSlugHistory`, logs an `AuditLog` event, and causes `/m/[oldSlug]` (and public APIs where feasible) to redirect (`301`/`308`) to `/m/[newSlug]` so printed QR codes remain usable.

---

## 3. Menu, Categories, Publishing, Visibility & Images (`DEC-012`, `DEC-013`)

- **Categories:** Belong to one `Business`, ordered by `sortOrder`, with `isPublished` (`DRAFT` vs `PUBLISHED`) and `isVisible` flags. Deleting a non-empty category is blocked (`409 Conflict`).
- **Menu Items:** Belong to one `Business` and one `MenuCategory` (verified same `businessId`). Price `>= 0` in ETB (`currency = "ETB"`).
- **Optional Images (`DEC-012`):** `imageUrl` is optional and never required to publish a menu item. Storage-provider selection (e.g., managed object storage vs. URL) is documented as a future technical decision (`FUT-001`).
- **Explicit Publishing & Visibility (`DEC-013`):**
  - **Draft Content Not Public:** Categories or items with `isPublished = false` are never returned by public endpoints or rendered on `/m/[slug]`.
  - **Hidden Content:** Published items/categories with `isVisible = false` are hidden from `/m/[slug]` without reverting to draft.
  - **Unavailable Items:** Published, visible items with `isAvailable = false` remain shown on `/m/[slug]` with a clear "Unavailable / Sold Out" badge.
  - **Staff Availability Toggle:** `STAFF` may toggle `isAvailable` only; `OWNER` and `MANAGER` control `isPublished`, `isVisible`, and item/category edits.

---

## 4. Bilingual Content Rules (`DEC-005`)

- **Required English:** `nameEn` is required on `Business`, `MenuCategory`, and `MenuItem`.
- **Optional Amharic:** `nameAm`, `descriptionAm`, and `addressAm` are optional in MVP.
- **English Fallback:** Whenever Amharic is selected on `/m/[slug]` and an Amharic field is null or blank, the UI/formatter falls back to the corresponding English field.
- **Public Language Toggle:** Diners can switch between English (`EN`) and Amharic (`አማ`) on `/m/[slug]`.

---

## 5. Anonymous Feedback & Retention Policy (`DEC-006`)

- **Submission Rules:**
  - Unauthenticated (no customer accounts required), scoped strictly to resolved `ACTIVE` business.
  - Required `message`: plain-text only, trimmed, max 1,000 characters, no HTML rendering.
  - Optional `rating`: integer `1–5`.
  - Server-side `zod` validation and per-IP + per-slug rate limiting.
- **Privacy:** Feedback is never published on `/m/[slug]`; business feedback retrieval is deferred to Slice 10.
- **Statuses:** `OPEN`, `IN_PROGRESS`, `RESOLVED`.
- **Retention Policy (`FUT-002` — Deliberate Policy Required):** Automatic deletion rules are **not** defined in MVP. Feedback is preserved; status changes do not delete records.

---

## 6. Staff, Invitations & Owner Protection (`DEC-002`, `DEC-007`, `DEC-008`)

- **Multi-Business Membership:** Users may belong to multiple businesses with independent per-business roles (`OWNER`, `MANAGER`, `STAFF`).
- **Owner Protection:** No role (`OWNER`, `MANAGER`, `STAFF`, or `Platform Admin` acting via standard member APIs) may remove or demote the **last remaining `OWNER`** of a business (`409 Conflict`). Only `OWNER` may remove `MANAGER` or `OWNER` memberships.
- **Invitations (`DEC-008`):**
  - Expiration: **7 days** from creation.
  - Single-use cryptographic token; only SHA-256 `tokenHash` stored in DB.
  - Bound to exact normalized `email` and `businessId`; acceptance requires email match.
  - `MANAGER` may invite/revoke `STAFF` invitations only; `OWNER` may invite/revoke `STAFF`, `MANAGER`, and `OWNER`.
  - Revocable before acceptance; shared via copyable `/invite/[token]` link (no SMTP in MVP).

---

## 7. Lightweight Analytics (`DEC-009`)

- **Scope:** Minimal `MenuVisit` events associated with the active business, aggregated by UTC day for 7/30/90-day reporting, paired with tenant-scoped `Feedback` totals, average `1–5` ratings, rating distribution, and status counts. Visits are deduplicated by the client once per slug per UTC day in session storage; no persistent tracking cookie, raw IP, or identity data is stored.
- **Exclusion:** No per-visitor tracking IDs, cookies, or raw page-hit event warehouses.
