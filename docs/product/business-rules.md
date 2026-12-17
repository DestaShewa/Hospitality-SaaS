# Business Rules Specification

**Status:** `APPROVED` (Reconciled with `DEC-001`–`DEC-015`)  
**Related:** [PRD](./prd.md) · [Decisions](../architecture/decisions.md) · [Database Design](../database/database-design.md)

---

## 1. Business Onboarding & Status Rules (`DEC-004`, `DEC-011`)

- **Onboarding (`DEC-011`):** Platform Admin provisions each business (`Business` + initial `Subscription`) and assigns or directly creates its initial `OWNER` account. No public self-service business signup exists in MVP.
- **Business category and brand:** Each business has an editable industry/business category, logo URL, slogan, primary/secondary/accent colors, and a supported typography choice. Platform Admin configures these during onboarding and can update them in the platform business brand-management area. The public menu renders the configured brand. File upload is deferred; the logo is currently entered as an HTTP(S) URL.
- **Operational Status (`Business.status`):**
  - `DRAFT`: Configured internally; `/m/[slug]` and public feedback/request APIs are blocked.
  - `ACTIVE`: Public menu `/m/[slug]`, anonymous feedback, and guest requests are available (subject to item/category publishing); dashboard is accessible to active members.
  - `SUSPENDED`: Immediately disables `/m/[slug]`, rejects public feedback/request submissions, and blocks business dashboard mutations/access.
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
- **Menu Items:** Belong to one `Business` and one `MenuCategory` (verified same `businessId`). Price `>= 0` in the currency configured for its menu. Menu currencies use supported three-letter ISO 4217 codes; moving an item between menus or changing a menu's currency synchronizes item price currency metadata without converting numeric amounts.
- **Optional Images (`DEC-012`):** `imageUrl` is optional and never required to publish a menu item. Owners and Managers can upload JPEG, PNG, or WebP images up to 5 MB to configured S3-compatible storage, or continue to use an HTTP(S) image URL. Server-side file signatures are checked; SVG and other active content are not accepted. The storage provider and public CDN are deployment configuration.
- **Ingredients & allergen information:** Items support bilingual ingredient text, dietary labels, and explicit allergen declarations. An empty allergen list is presented to guests as “information not provided,” never as an allergen-free guarantee.
- **Customizations:** Item option groups support required/optional single or multiple choices and non-negative price deltas in the menu's currency. The public menu displays choices and prices; guest order requests revalidate the selections and calculate prices on the server.
- **Specials:** Chef recommendations and bilingual special labels can have an optional time window and discounted special price. A special price cannot exceed the regular item price; it is displayed only during its configured window. Times are stored as instants (UTC) from the manager's local datetime input.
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

## 6. Guest Orders & Assistance

- **Optional guest workflow:** Guests may submit an order request or ask staff for assistance from the public menu. Guests are not required to register or provide contact details; name, table/room reference, and notes are optional.
- **Outlet routing:** A request resolves its menu and outlet from active server-owned records. The dashboard inbox displays the destination outlet/menu and optional room/table context.
- **Price integrity:** The API accepts item IDs, quantities, and selected option IDs only. It rechecks active business/menu/outlet, category/item publication and availability, and option availability/selection bounds; the server snapshots current prices, selected option labels, currency, and line totals. Client-provided totals are rejected.
- **Idempotency and abuse controls:** A business-scoped UUID submission key prevents duplicate requests during retries. Same-origin validation, bounded JSON bodies, a honeypot, and per-business/IP throttling are enforced. The current throttle is process-local; a multi-instance production deployment must use a shared rate-limit store and trusted-proxy IP configuration.
- **Request lifecycle:** `NEW` can be acknowledged or cancelled; `ACKNOWLEDGED` can be completed or cancelled. `COMPLETED` and `CANCELLED` are terminal. Every status change is tenant-scoped, concurrency-checked, and audited.
- **Operational boundary:** A submitted order is an unconfirmed request, not a payment, tax receipt, inventory reservation, kitchen ticket, or POS order. Staff must confirm availability and fulfillment.
- **Data handling:** Guest details and free-text notes are visible only to members of the owning business. No automatic request-retention period is defined; the business must set a retention policy before production use.

## 7. Staff, Invitations & Owner Protection (`DEC-002`, `DEC-007`, `DEC-008`)

- **Multi-Business Membership:** Users may belong to multiple businesses with independent per-business roles (`OWNER`, `MANAGER`, `STAFF`).
- **Platform user administration:** Platform Admin directly creates and edits non-admin accounts, assigns/removes business memberships, filters users by their businesses' category, and activates/deactivates accounts. Activation, deactivation, role changes, membership changes, archive, and restore require explicit confirmation in the admin UI.
- **Recoverable account deletion:** Admin deletion archives the account (`deletedAt`), disables sign-in, revokes sessions, and retains memberships and audit history. Restore clears the archive marker but keeps the account deactivated until separately reactivated. Platform Admin accounts and a business's last active Owner cannot be archived/deactivated.
- **Owner Protection:** No role (`OWNER`, `MANAGER`, `STAFF`, or `Platform Admin` acting via standard member APIs) may remove or demote the **last remaining `OWNER`** of a business (`409 Conflict`). Only `OWNER` may remove `MANAGER` or `OWNER` memberships.
- **Invitations (`DEC-008`):**
  - Expiration: **7 days** from creation.
  - Single-use cryptographic token; only SHA-256 `tokenHash` stored in DB.
  - Bound to exact normalized `email` and `businessId`; acceptance requires email match.
  - `MANAGER` may invite/revoke `STAFF` invitations only; `OWNER` may invite/revoke `STAFF`, `MANAGER`, and `OWNER`.
  - Revocable before acceptance; shared via copyable `/invite/[token]` link (no SMTP in MVP).
  - Invitations remain available for business staff management. Platform Admin account onboarding and user management use direct account CRUD instead of platform-level invitations.

---

## 8. Lightweight Analytics (`DEC-009`)

- **Scope:** Minimal `MenuVisit` events associated with the active business, aggregated by UTC day for 7/30/90-day reporting, paired with tenant-scoped `Feedback` totals, average `1–5` ratings, rating distribution, and status counts. Visits are deduplicated by the client once per slug per UTC day in session storage; no persistent tracking cookie, raw IP, or identity data is stored.
- **Exclusion:** No per-visitor tracking IDs, cookies, or raw page-hit event warehouses.
