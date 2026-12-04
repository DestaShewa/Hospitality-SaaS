# Database Design Specification (Conceptual & Logical)

**Status:** `APPROVED` (Conceptual model reconciled with `DEC-001`–`DEC-015`; `prisma/schema.prisma` deferred to Slice 00.6+)  
**Engine:** PostgreSQL + Prisma ORM (`APPROVED`)  
**Related:** [Tenant Isolation](../security/tenant-isolation.md) · [Business Rules](../product/business-rules.md) · [API Contracts](../api/api-contracts.md)

---

## 1. Finalized Entity Architecture

| Entity | Purpose | Included | Status |
| :--- | :--- | :---: | :---: |
| `User` | Better Auth identity, platform-admin flag, creator, and reversible deactivation state | Yes | `APPROVED` |
| `Session` | Better Auth compatible DB-backed session store | Yes | `APPROVED` |
| `Business` | Multi-tenant root + bilingual profile fields + operational `status` | Yes | `APPROVED` |
| `BusinessSlugHistory` | Preserves previous slugs for `/m/[oldSlug]` QR redirects (`DEC-010`) | Yes | `APPROVED` |
| `BusinessMembership` | User ↔ Business membership with scoped `OWNER \| MANAGER \| STAFF` role and display name | Yes | `APPROVED` |
| `MenuCategory` | Bilingual menu sections with explicit `isPublished` & `isVisible` | Yes | `APPROVED` |
| `MenuItem` | Bilingual items with `isPublished`, `isVisible`, `isAvailable`, optional `imageUrl` | Yes | `APPROVED` |
| `Feedback` | Private anonymous message + optional `1–5` rating, business-scoped | Yes | `APPROVED` |
| `Invitation` | 7-day single-use hashed-token staff invitations | Yes | `APPROVED` |
| `Subscription` | Manual subscription status separate from `Business.status` | Yes | `APPROVED` |
| `MenuVisit` | Minimal public menu visit event with business and UTC timestamp (`DEC-009`) | Yes | `APPROVED` |
| `AuditLog` | Lightweight audit trail for sensitive operations (`DEC-014`) | Yes | `APPROVED` |

*(Note: Separate `BusinessProfile` and raw `MenuViewEvent` tables were intentionally omitted in favor of `Business` profile columns and `DailyBusinessMetric`.)*

---

## 2. Detailed Entity Specifications

### 2.1 `User`
- **Purpose:** Core user identity (Platform Admins, Owners, Managers, Staff).
- **Attributes:** `id` (`UUID`, PK), `email` (`String`, unique lowercase), `emailVerified` (`Boolean`, default `false`), `name` (`String`), `isPlatformAdmin` (`Boolean`, default `false`), `disabledAt` (`DateTime?`), `createdById` (`UUID?`, self-FK), `createdAt`, `updatedAt`. Password hashes remain in Better Auth's credential `Account`, not in a second user-password column.
- **Constraints:** `UNIQUE(email)`, indexes on `createdById` and `disabledAt`.
- **Rules:** Platform Admin is a separate platform-plane flag, not a business role. Deactivation revokes sessions and retains account/audit history. Creator is nullable and set for Admin-created or invite-created accounts.
- **Retention:** Prefer reversible deactivation. Prevent deactivation or removal that would leave a business without an Owner.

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
  - `defaultLocale` (`Enum: EN | AM`, default `EN`)
  - `status` (`Enum: DRAFT | ACTIVE | SUSPENDED`, default `DRAFT`)
  - `createdAt`, `updatedAt`
- **Constraints:** `UNIQUE(slug)`, `INDEX(status)`.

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
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK), `nameEn` (`String`, required), `nameAm` (`String?`), `descriptionEn` (`String?`), `descriptionAm` (`String?`), `sortOrder` (`Int`, default `0`), `isPublished` (`Boolean`, default `false` — draft by default), `isVisible` (`Boolean`, default `true`), `createdAt`, `updatedAt`.
- **Constraints:** `INDEX(businessId, sortOrder)`, `INDEX(businessId, isPublished, isVisible)`.

### 2.7 `MenuItem` (`DEC-005`, `DEC-012`, `DEC-013`)
- **Purpose:** Individual dish/beverage item.
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK), `categoryId` (`UUID`, FK → `MenuCategory.id`), `nameEn` (`String`, required), `nameAm` (`String?`), `descriptionEn` (`String?`), `descriptionAm` (`String?`), `priceAmount` (`Decimal(10,2)`), `currency` (`String`, default `"ETB"`), `imageUrl` (`String?`, optional per `DEC-012`), `isPublished` (`Boolean`, default `false`), `isVisible` (`Boolean`, default `true`), `isAvailable` (`Boolean`, default `true`), `sortOrder` (`Int`, default `0`), `createdAt`, `updatedAt`.
- **Constraints:** `INDEX(businessId, categoryId, sortOrder)`, `INDEX(businessId, isPublished, isVisible, isAvailable)`.

### 2.8 `Feedback` (`DEC-006`)
- **Purpose:** Anonymous diner feedback scoped to a business.
- **Attributes:** `id` (`UUID`, PK), `businessId` (`UUID`, FK), `rating` (`Int?`, `CHECK 1..5`), `message` (`String`, required, max 1000 plain text), `locale` (`Enum: EN | AM`, nullable), `submissionKey` (`UUID`, per-business idempotency key), `createdAt`.
- **Constraints:** `UNIQUE(businessId, submissionKey)`, `INDEX(businessId, createdAt DESC)`.
- **Privacy:** Feedback is never included in public menu responses. Dashboard retrieval and triage are deferred to Slice 10.
- **Retention Policy:** Deliberate policy required (`FUT-002`); no automatic deletion rules are defined in this slice.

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
