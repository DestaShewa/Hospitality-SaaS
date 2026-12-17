# Database Design Specification (Conceptual & Logical)

**Status:** `APPROVED` (Conceptual model reconciled with `DEC-001`–`DEC-015`; see the additive hospitality outlet implementation below)  
**Engine:** PostgreSQL + Prisma ORM (`APPROVED`)  
**Related:** [Tenant Isolation](../security/tenant-isolation.md) · [Business Rules](../product/business-rules.md) · [API Contracts](../api/api-contracts.md)

---

## 1. Finalized Entity Architecture

| Entity | Purpose | Included | Status |
| :--- | :--- | :---: | :---: |
| `User` | Better Auth identity, platform-admin flag, creator, deactivation, and recoverable archive state | Yes | `APPROVED` |
| `Session` | Better Auth compatible DB-backed session store | Yes | `APPROVED` |
| `Business` | Multi-tenant root + profile, business category, brand fields, and operational `status` | Yes | `APPROVED` |
| `Outlet` | Tenant-scoped dining or service location with contact details, timezone, and hours | Yes | `IMPLEMENTED` |
| `Menu` | Outlet-scoped, typed menu with its own currency and availability schedule | Yes | `IMPLEMENTED` |
| `OutletHours` / `MenuHours` | Weekly opening and menu availability schedules | Yes | `IMPLEMENTED` |
| `GuestService` | Hotel/resort services, optionally associated with an outlet | Yes | `IMPLEMENTED` |
| `MenuItemOptionGroup` / `MenuItemOption` | Customization choices, selection rules, and price deltas for a menu item | Yes | `IMPLEMENTED` |
| `BusinessSlugHistory` | Preserves previous slugs for `/m/[oldSlug]` QR redirects (`DEC-010`) | Yes | `APPROVED` |
| `BusinessMembership` | User ↔ Business membership with scoped `OWNER \| MANAGER \| STAFF` role and display name | Yes | `APPROVED` |
| `MenuCategory` | Bilingual menu sections with explicit `isPublished` & `isVisible` | Yes | `APPROVED` |
| `MenuItem` | Bilingual items with `isPublished`, `isVisible`, `isAvailable`, optional `imageUrl` | Yes | `APPROVED` |
| `Feedback` | Private anonymous message + optional `1–5` rating, business-scoped | Yes | `APPROVED` |
| `GuestRequest` / `GuestRequestItem` | Outlet-routed order or assistance request with durable item/price snapshots | Yes | `IMPLEMENTED` |
| `Invitation` | 7-day single-use hashed-token staff invitations | Yes | `APPROVED` |
| `Subscription` | Manual subscription status separate from `Business.status` | Yes | `APPROVED` |
| `MenuVisit` | Minimal public menu visit event with business and UTC timestamp (`DEC-009`) | Yes | `APPROVED` |
| `AuditLog` | Lightweight audit trail for sensitive operations (`DEC-014`) | Yes | `APPROVED` |

*(Note: Separate `BusinessProfile` and raw `MenuViewEvent` tables were intentionally omitted in favor of `Business` profile columns and `DailyBusinessMetric`.)*

---

## 2. Detailed Entity Specifications

### 2.1 `User`
- **Purpose:** Core user identity (Platform Admins, Owners, Managers, Staff).
- **Attributes:** `id` (`UUID`, PK), `email` (`String`, unique lowercase), `emailVerified` (`Boolean`, default `false`), `name` (`String`), `isPlatformAdmin` (`Boolean`, default `false`), `disabledAt` (`DateTime?`), `deletedAt` (`DateTime?`), `createdById` (`UUID?`, self-FK), `createdAt`, `updatedAt`. Password hashes remain in Better Auth's credential `Account`, not in a second user-password column.
- **Constraints:** `UNIQUE(email)`, indexes on `createdById`, `disabledAt`, and `deletedAt`.
- **Rules:** Platform Admin is a separate platform-plane flag, not a business role. Deactivation and recoverable archive revoke sessions and retain account/audit history. Creator is nullable and set for Admin-created or invite-created accounts.
- **Retention:** Deactivation and `deletedAt` archive are reversible. Prevent deactivation or archive that would leave a business without an active Owner.

### 2.2 `Session`
- **Purpose:** Server-managed PostgreSQL session backing `HttpOnly; Secure; SameSite=Lax` cookies (`DEC-001`, `DEC-015`).
- **Attributes:** `id` (`UUID`, PK), `userId` (`UUID`, FK → `User.id`), `token` (`String`, unique), `expiresAt` (`DateTime`), `ipAddress` (`String?`), `userAgent` (`String?`), `createdAt`, `updatedAt`. *(No `activeBusinessId` needed because active context is route-based `/dashboard/[businessId]/...` per `DEC-003`.)*
- **Constraints:** `UNIQUE(token)`, `INDEX(userId)`, `INDEX(expiresAt)`.

### 2.3 `Business`
- **Purpose:** Tenant root, bilingual profile, and operational gate.
- **Attributes:**
  - `id` (`UUID`, PK), `slug` (`String`, unique)
  - `nameEn` (`String`, required), `nameAm` (`String?`, optional per `DEC-005`)
  - `descriptionEn` (`String?`), `descriptionAm` (`String?`)
  - `phone` (`String?`), `addressEn` (`String?`), `addressAm` (`String?`), `openingHoursText` (`String?`)
  - `logoUrl` (`String?`, optional)
  - `businessType` (`String`, required, default `Other`)
  - `slogan` (`String?`)
  - `brandPrimaryColor`, `brandSecondaryColor`, `brandAccentColor` (six-digit hex `String`s with defaults)
  - `brandFont` (`Enum: SANS | SERIF | MONO`, default `SANS`)
  - `defaultLocale` (`Enum: EN | AM`, default `EN`)
  - `status` (`Enum: DRAFT | ACTIVE | SUSPENDED`, default `DRAFT`)
  - `createdAt`, `updatedAt`
- **Constraints:** `UNIQUE(slug)`, `INDEX(status)`.
- **Hospitality type:** `hospitalityType` is an additive enum (`RESTAURANT`, `HOTEL`, `RESORT`, `CAFE`, `OTHER`). The existing free-text `businessType` remains available for the business category or specialty.

### 2.3.1 Hospitality outlets and menus
- **`Outlet`:** Belongs to one business and carries a stable business-scoped slug, hospitality location type, bilingual name/description, contact/address details, IANA timezone, weekly hours, active/default flags, and ordering. One default outlet is maintained per business.
- **`Menu`:** Belongs to one outlet and the same tenant, with a stable business-scoped slug, bilingual name, type, ISO 4217-style three-letter currency, weekly availability, active/default flags, and ordering. Categories now belong to a menu; items remain attached to categories.
- **`OutletHours` / `MenuHours`:** Store one row per day of week, with closed days represented explicitly. Schedules are either not configured or complete for all seven days.
- **`GuestService`:** Represents services such as laundry, housekeeping, spa, wellness, or activities. It can be business-wide or associated with one outlet.
- **Tenant integrity:** Composite foreign keys ensure a menu, category, or guest service cannot reference another business's outlet/menu. Partial unique indexes enforce one default outlet and menu per business.
- **Compatibility migration:** `20261216110000_add_hospitality_outlets_and_menus` is additive. It retains existing business/category/item rows, maps existing business type labels, creates a default outlet and menu per business, and attaches existing categories to that default menu. The legacy public route `/m/{businessSlug}` remains the default menu URL; non-default menus use `/m/{businessSlug}/{menuSlug}`. Do not deploy by replacing this migration with a destructive reset or `db push`.

### 2.4 `BusinessSlugHistory` (`DEC-010`)
- **Purpose:** Supports QR continuity by mapping previous business slugs to current `Business.id`.
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK → `Business.id`), `slug` (`String`, unique), `createdAt`.
- **Constraints:** `UNIQUE(slug)`, `INDEX(businessId)`.
- **Rules:** When `Business.slug` changes, insert old slug here (and remove if a business reclaims its own historical slug). Reject new business slugs colliding with either `Business.slug` or `BusinessSlugHistory.slug`.

### 2.5 `BusinessMembership`
- **Purpose:** Associates a `User` with a `Business` and role (`DEC-002`, `DEC-007`).
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK), `userId` (`UUID`, FK), `role` (`Enum: OWNER | MANAGER | STAFF`), `displayName` (`String?`, max 120; scoped to this membership), `createdAt`, `updatedAt`.
- **Constraints:** `UNIQUE(businessId, userId)`, `INDEX(userId)`, `INDEX(businessId)`.

### 2.6 `MenuCategory` (`DEC-005`, `DEC-013`)
- **Purpose:** Bilingual menu section.
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK), `menuId` (`UUID`, FK → `Menu.id`), `nameEn` (`String`, required), `nameAm` (`String?`), `descriptionEn` (`String?`), `descriptionAm` (`String?`), `sortOrder` (`Int`, default `0`), `isPublished` (`Boolean`, default `false` — draft by default), `isVisible` (`Boolean`, default `true`), `createdAt`, `updatedAt`.
- **Constraints:** `INDEX(businessId, sortOrder)`, `INDEX(businessId, isPublished, isVisible)`.

### 2.7 `MenuItem` (`DEC-005`, `DEC-012`, `DEC-013`)
- **Purpose:** Individual dish/beverage item.
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK), `categoryId` (`UUID`, FK → `MenuCategory.id`), `nameEn` (`String`, required), `nameAm` (`String?`), `descriptionEn` (`String?`), `descriptionAm` (`String?`), `priceAmount` (`Decimal(10,2)`), `currency` (`String`, default `"ETB"`), `imageUrl` (`String?`, optional per `DEC-012`), `isPublished` (`Boolean`, default `false`), `isVisible` (`Boolean`, default `true`), `isAvailable` (`Boolean`, default `true`), `sortOrder` (`Int`, default `0`), `createdAt`, `updatedAt`.
- **Hospitality content:** `ingredientsEn`/`ingredientsAm`, `dietaryTags` and `allergens` arrays, `isChefRecommended`, bilingual special labels, optional discounted `specialPrice`, and optional `availableFrom`/`availableUntil` instants extend item presentation. Empty allergen declarations mean “not provided,” not “allergen free.”
- **`MenuItemOptionGroup` / `MenuItemOption`:** Groups belong to a menu item and define single or multiple selection, required/min/max bounds, and bilingual names. Options belong to one group and have bilingual names, availability, sort order, and a non-negative price delta in the owning menu currency. Deleting a menu item cascades to its option groups/options.
- **Constraints:** `INDEX(businessId, categoryId, sortOrder)`, `INDEX(businessId, isPublished, isVisible, isAvailable)`.

### 2.8 `Feedback` (`DEC-006`)
- **Purpose:** Anonymous diner feedback scoped to a business.
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK), `rating` (`Int?`, `CHECK 1..5`), `message` (`String`, required, max 1000 plain text), `locale` (`Enum: EN | AM`, nullable), `submissionKey` (`UUID`, per-business idempotency key), `createdAt`.
- **Constraints:** `UNIQUE(businessId, submissionKey)`, `INDEX(businessId, createdAt DESC)`.
- **Privacy:** Feedback is never included in public menu responses. Dashboard retrieval and triage are deferred to Slice 10.
- **Retention Policy:** Deliberate policy required (`FUT-002`); no automatic deletion rules are defined in this slice.

### 2.8.1 `GuestRequest` / `GuestRequestItem`
- **Purpose:** Capture optional QR-menu order and staff-assistance requests for the selected outlet/menu without creating a customer account or processing payment.
- **Request attributes:** UUID `id`, `businessId`, `menuId`, `outletId`, `type` (`ORDER | ASSISTANCE`), `status` (`NEW | ACKNOWLEDGED | COMPLETED | CANCELLED`), business-scoped UUID `submissionKey`, optional guest name/table/room/notes, request currency, optional captured total, and timestamps.
- **Item snapshot attributes:** UUID `id`, request ID, scalar menu-item ID for reference (not a foreign key), item name snapshot, quantity, selected option label snapshots, captured unit price, line total, and creation time. No guest-provided price is trusted.
- **Constraints:** Composite foreign keys keep menu and outlet within the same tenant; unique `(businessId, submissionKey)` makes retries idempotent; quantity and nonnegative amount checks protect stored records. Requests are indexed by tenant/outlet, status, and submission time for the operational inbox.
- **Lifecycle:** Status transitions are concurrency checked and audited. Completed and cancelled requests are terminal. Deleting the source menu/item does not rewrite historical snapshots; business deletion cascades.
- **Privacy/retention:** Guest references and notes are business-private. No automatic retention/deletion period is configured; production deployment requires an explicit retention policy.

### 2.9 `Invitation` (`DEC-008`)
- **Purpose:** 7-day single-use invitation for an Owner, Manager, or Staff business membership with a hashed token.
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK), `invitedByUserId` (`UUID`, FK → `User.id`), `email` (`String`, normalized lowercase), `role` (`Enum: OWNER | MANAGER | STAFF`), `tokenHash` (`String`, unique SHA-256), `status` (`Enum: PENDING | ACCEPTED | REVOKED | EXPIRED`, default `PENDING`), `expiresAt` (`DateTime`), `acceptedAt` (`DateTime?`), `createdAt`, `updatedAt`.
- **Constraints:** `UNIQUE(tokenHash)`, `INDEX(businessId, status)`, `INDEX(email, status)`.
- **Rules:** New invitees create their own password through the invitation link; account, membership, and acceptance are committed atomically. Link possession verifies the invited address. Existing users sign in and accept with the matching email. Deliver tokens only to the intended invitee.

### 2.10 `Subscription` (`DEC-004`)
- **Purpose:** Manual commercial subscription tracking decoupled from `Business.status`.
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK, unique), `planName` (`String`, default `"PILOT"`), `status` (`Enum: TRIAL | ACTIVE | PAST_DUE | CANCELED | EXPIRED`), `startsAt` (`DateTime`), `endsAt` (`DateTime?`), `notes` (`String?`), `createdAt`, `updatedAt`.
- **Constraints:** `UNIQUE(businessId)`, `INDEX(status, endsAt)`.

### 2.11 `DailyBusinessMetric` (`DEC-009`)
- **Purpose:** Lightweight daily aggregated view counter avoiding raw visitor tracking.
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK), `metricDate` (`Date` — UTC/business calendar day), `menuViewsCount` (`Int`, default `0`), `createdAt`, `updatedAt`.
- **Constraints:** `UNIQUE(businessId, metricDate)`.

### 2.12 `AuditLog` (`DEC-014`)
- **Purpose:** Lightweight security audit trail for sensitive operations.
- **Attributes:** `id` (`UUID`, PK), `actorUserId` (`UUID?`, FK → `User.id`), `businessId` (`UUID?`, FK → `Business.id`), `action` (`String`, e.g., `BUSINESS_SUSPENDED`, `ROLE_CHANGED`, `MEMBER_REMOVED`, `INVITATION_REVOKED`, `SLUG_CHANGED`, `SUBSCRIPTION_UPDATED`), `targetType` (`String`), `targetId` (`String`), `metadata` (`Json?` — strictly redacted, never passwords/tokens/secrets), `createdAt` (`DateTime`).
- **Constraints:** `INDEX(businessId, createdAt DESC)`, `INDEX(actorUserId, createdAt DESC)`.
