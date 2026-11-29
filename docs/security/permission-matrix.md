# Roles & Permission Matrix

**Status:** `APPROVED` (Reconciled with `DEC-002`, `DEC-004`, `DEC-007`, `DEC-011`, `DEC-013`, `DEC-014`)  
**Related:** [Authentication & Security](./authentication-security.md) · [Tenant Isolation](./tenant-isolation.md) · [API Contracts](../api/api-contracts.md)

---

## 1. Role Separation & Hierarchy (`APPROVED`)

- **Platform Admin (`user.isPlatformAdmin === true`):** Platform-plane operator only. Separate from ordinary `BusinessMembership` roles. Holding `Owner` in a business grants zero platform authority; being `Platform Admin` does not bypass business membership for business-internal menu/feedback mutations.
- **Owner (`OWNER`):** Full authority over their assigned `Business` (subject to platform suspension and platform-level subscription rules).
- **Manager (`MANAGER`):** Restricted business management authority (cannot change slug, cannot invite/remove `MANAGER` or `OWNER`, cannot modify business-level subscription settings).
- **Staff (`STAFF`):** Restricted operational access (toggle item `isAvailable`, read-only menu/QR, read-only feedback, limited read-only analytics).
- **Global Invariants:**
  1. Only `OWNER` may remove a `MANAGER` or `OWNER`, or change member roles.
  2. **No role may remove or demote the last `OWNER` of a business.**
  3. Every `/dashboard/[businessId]/...` and `/api/dashboard/[businessId]/...` call verifies: authenticated user → business exists → active membership for `businessId` → membership role → required permission.

---

## 2. Detailed Operation-by-Operation Permission Matrix

### 2.1 Platform Management (`/admin`, `/api/admin/*`)

| Resource | Action | Allowed Role | Scope | Preconditions | Authz Requirements & Restrictions |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Business | List / Search all businesses | Platform Admin | Platform | Authenticated | `isPlatformAdmin === true`; owners/managers/staff receive `403` |
| Business | Provision / Onboard new business + initial Owner invite | Platform Admin | Platform | Valid unique non-reserved slug | `isPlatformAdmin === true`; no public self-signup (`DEC-011`) |
| Business | Activate / Suspend (`DRAFT \| ACTIVE \| SUSPENDED`) | Platform Admin | Platform | Business exists | `isPlatformAdmin === true`; logs to `AuditLog` (`DEC-014`) |
| Subscription | Update subscription status/plan/dates | Platform Admin | Platform | Business exists | `isPlatformAdmin === true`; `PAST_DUE` does not auto-suspend (`DEC-004`); logs to `AuditLog` |
| Audit Log | View platform/business sensitive audit events | Platform Admin | Platform | Authenticated | `isPlatformAdmin === true`; never exposes secrets/tokens |

### 2.2 Business Profile, Settings & Slugs (`/dashboard/[businessId]/settings`)

| Resource | Action | Allowed Role | Scope | Preconditions | Authz Requirements & Restrictions |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Business Profile | View full profile, operational status & subscription | `OWNER`, `MANAGER`, `STAFF` | Single `businessId` | Active membership; business exists | Server membership check; `STAFF` view excludes billing notes if any |
| Business Profile | Edit core settings (`nameEn`, `nameAm`, `defaultLocale`, logo) | `OWNER` | Single `businessId` | Active membership; business not `SUSPENDED` | Only `OWNER` edits core business identity settings |
| Business Profile | Edit restricted operational profile (descriptions, phone, address, opening hours) | `OWNER`, `MANAGER` | Single `businessId` | Active membership; business not `SUSPENDED` | `MANAGER` restricted from changing `nameEn`/`nameAm` identity, `slug`, or subscription fields (`DEC-007`) |
| Business Slug | Controlled slug change (with `BusinessSlugHistory` redirect) | `OWNER`, Platform Admin | Single `businessId` | Slug valid, unique, non-reserved | `MANAGER` & `STAFF` denied (`403`); writes `BusinessSlugHistory` + `AuditLog` (`DEC-010`, `DEC-014`) |
| Subscription | View business subscription status & plan info | `OWNER`, `MANAGER` | Single `businessId` | Active membership | `STAFF` denied (`403`) |
| Subscription | Business-level subscription preference / renewal request notes (subject to platform rules) | `OWNER` | Single `businessId` | Active membership; business not `SUSPENDED` | Cannot override Platform Admin status (`TRIAL`/`ACTIVE`/`PAST_DUE`) or self-unsuspend (`DEC-004`, `DEC-007`) |

### 2.3 Menu Categories, Items, Publishing & QR (`/dashboard/[businessId]/menu`, `/qr`)

| Resource | Action | Allowed Role | Scope | Preconditions | Authz Requirements & Restrictions |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Menu Category | List all categories (draft, hidden, published) | `OWNER`, `MANAGER`, `STAFF` | Single `businessId` | Active membership | Tenant-scoped `where: { businessId }` |
| Menu Category | Create / Edit / Reorder / Publish / Hide / Delete empty | `OWNER`, `MANAGER` | Single `businessId` | Business not `SUSPENDED`; delete requires 0 items | `STAFF` denied (`403`) |
| Menu Item | List all items (draft, hidden, published, unavailable) | `OWNER`, `MANAGER`, `STAFF` | Single `businessId` | Active membership | Tenant-scoped `where: { businessId }` |
| Menu Item | Create / Edit / Reorder / Publish / Hide / Delete | `OWNER`, `MANAGER` | Single `businessId` | `categoryId` belongs to same `businessId`; business not `SUSPENDED` | `STAFF` denied (`403`); cross-tenant `categoryId` returns `404` |
| Menu Item | Toggle `isAvailable` ("In Stock" / "Sold Out") | `OWNER`, `MANAGER`, `STAFF` | Single `businessId` | Item belongs to `businessId`; business not `SUSPENDED` | `STAFF` permitted **only** on dedicated availability endpoint/action (`DEC-007`, `DEC-013`) |
| QR Code | View, copy `/m/[slug]` link, download SVG/PNG, print | `OWNER`, `MANAGER`, `STAFF` | Single `businessId` | Active membership | Uses canonical `${APP_URL}/m/${slug}` |

### 2.4 Feedback & Analytics (`/dashboard/[businessId]/feedback`, `/analytics`)

| Resource | Action | Allowed Role | Scope | Preconditions | Authz Requirements & Restrictions |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Public Feedback | Submit anonymous feedback (`rating 1..5`, plain-text `comment`) | Public Diner | Resolved `slug` | `Business.status === ACTIVE`; within rate limit | No account required; never grants dashboard access |
| Feedback | View feedback list & filter by status/rating | `OWNER`, `MANAGER`, `STAFF` | Single `businessId` | Active membership | `STAFF` has **read-only** access (`DEC-007`) |
| Feedback | Update status (`NEW \| REVIEWED \| RESOLVED \| ARCHIVED`) & internal note | `OWNER`, `MANAGER` | Single `businessId` | Feedback belongs to `businessId`; business not `SUSPENDED` | `STAFF` denied (`403`); no unapproved auto-delete (`DEC-006`) |
| Analytics | View full MVP analytics (views, feedback totals, rating summaries, trends) | `OWNER`, `MANAGER` | Single `businessId` | Active membership | Daily aggregated metrics (`DEC-009`) |
| Analytics | View limited read-only analytics summary (headline counts/avg rating) | `STAFF` | Single `businessId` | Active membership | Limited read-only scope (`DEC-007`) |

### 2.5 Staff & Invitations (`/dashboard/[businessId]/staff`, `/invite/[token]`)

| Resource | Action | Allowed Role | Scope | Preconditions | Authz Requirements & Restrictions |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Staff / Invites | View staff list & pending invitations | `OWNER`, `MANAGER` | Single `businessId` | Active membership | `STAFF` denied (`403`) |
| Invitation | Invite `STAFF` (7-day expiry, copyable link) | `OWNER`, `MANAGER` | Single `businessId` | Valid email; not already an active member; business not `SUSPENDED` | `MANAGER` may invite **only `STAFF`** (`DEC-007`); cannot invite `MANAGER` or `OWNER` |
| Invitation | Invite `MANAGER` or `OWNER` | `OWNER` | Single `businessId` | Valid email; business not `SUSPENDED` | `MANAGER` & `STAFF` denied (`403`) |
| Invitation | Revoke pending invitation | `OWNER`, `MANAGER` (for `STAFF` invites) | Single `businessId` | Invitation is `PENDING` and belongs to `businessId` | `MANAGER` cannot revoke `MANAGER`/`OWNER` invites; logs to `AuditLog` (`DEC-014`) |
| Invitation | Accept invitation (`/invite/[token]`) | Authenticated User | Target `Invitation` | Valid non-expired `PENDING` token; `user.email === invitation.email` | Single-use; marks `ACCEPTED` & creates `BusinessMembership` atomically |
| Membership | Change member role | `OWNER` | Single `businessId` | Target membership belongs to `businessId` | Cannot demote last `OWNER` (`409`); logs to `AuditLog` (`DEC-014`) |
| Membership | Remove `STAFF` | `OWNER`, `MANAGER` *(restricted)* | Single `businessId` | Target membership is `STAFF` in `businessId` | Wait: per `DEC-007` "Only Owner may remove Managers or Owners" — `MANAGER` may only remove `STAFF` or if restricted further, `OWNER` only; logs to `AuditLog` |
| Membership | Remove `MANAGER` or `OWNER` | `OWNER` | Single `businessId` | Target belongs to `businessId` | **Only `OWNER`** may remove `MANAGER`/`OWNER`; **no role may remove the last `OWNER`** (`409`); logs to `AuditLog` |

### 2.6 Public Menu & Account Self-Service

| Resource | Action | Allowed Role | Scope | Preconditions | Authz Requirements & Restrictions |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Public Menu | View `/m/[slug]` & switch EN/AM | Public Diner | Resolved `slug` | `Business.status === ACTIVE` (or redirect via `BusinessSlugHistory`) | Only `isPublished === true` and `isVisible === true` categories/items returned (`DEC-013`) |
| Own Account | Sign in, sign out, switch between own businesses, change own password | Authenticated User | Self (`userId`) | Valid session (for password/switch) | Changing password revokes other sessions |
