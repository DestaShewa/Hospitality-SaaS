# UI/UX Specification

**Status:** `APPROVED` (Aligned with `DEC-003`, `DEC-005`, `DEC-006`, `DEC-012`, `DEC-013`)  
**Related:** [Design System](./design-system.md) · [Bilingual Strategy](./bilingual-strategy.md) · [User Workflows](../workflows/user-workflows.md)

---

## 1. Surface Overview

| Surface | Route | Primary Device | Auth Required |
| :--- | :--- | :--- | :---: |
| **Public QR Menu & Feedback** | `/m/[slug]` | Mobile-first (360px+) | No |
| **Sign In & Invite Acceptance** | `/login`, `/invite/[token]` | Mobile & Desktop | No |
| **Workspace Entry** | `/dashboard` | Mobile & Desktop | Yes |
| **Business Dashboard** | `/dashboard/[businessId]/*` | Responsive Desktop + Mobile | Yes (Membership) |
| **Platform Admin** | `/admin/*` | Desktop-first Responsive | Yes (Platform Admin) |

---

## 2. Public Menu (`/m/[slug]`)

- Sticky header with venue name and `EN` / `አማ` language toggle.
- Displays only `ACTIVE` businesses and `isPublished && isVisible` categories/items (`DEC-013`).
- Unavailable published items (`isAvailable === false`) show a clear "Unavailable / Sold Out" badge.
- Optional item thumbnail (`DEC-012`); layout remains balanced without images.
- Anonymous feedback form with a required plain-text message, optional `1–5` rating, submission confirmation, and rate-limit error feedback (`DEC-006`).

---

## 3. Business Dashboard (`/dashboard/[businessId]/...`, `DEC-003`)

- **Business Switcher:** Displays active business and links directly to `/dashboard/[otherBusinessId]/...` across user's memberships.
- **Role-Aware Navigation:** Menu & QR visible to all roles; Staff & Invitations hidden/restricted for `STAFF`; Settings scoped appropriately for `OWNER` vs. `MANAGER`.
- **Menu Management (`/dashboard/[businessId]/menu`):**
  - Clear status badges: `Draft`, `Published`, `Hidden`, `Unavailable`.
  - Quick "Available / Sold Out" toggle accessible to `STAFF`, `MANAGER`, and `OWNER`.
  - Bilingual form tabs/fields (English required, Amharic optional).
- **Feedback (`/dashboard/[businessId]/feedback`):** Filter by `OPEN | IN_PROGRESS | RESOLVED`, show tenant counts and newest-first submissions, and provide detail/status controls. Read-only for `STAFF`; status updates for `OWNER`/`MANAGER`.
- **Staff (`/dashboard/[businessId]/staff`):** Active member list + pending invitations (7-day expiry, copyable `/invite/[token]` link, revoke button). Invite role options filtered by caller role (`MANAGER` sees `STAFF` only).
- **Analytics (`/dashboard/[businessId]/analytics`):** Daily menu views trend, feedback totals, average `1–5` rating, rating breakdown (`STAFF` sees limited summary).
- **Settings (`/dashboard/[businessId]/settings`):** Bilingual profile form, controlled slug change section (`OWNER` only with QR continuity notice), operational status & subscription badge.
- **QR Code (`/dashboard/[businessId]/qr-code`):** Live QR preview, copy URL, Download PNG, print-ready QR output.

---

## 4. Platform Admin (`/admin/*`)

- Searchable businesses directory, Admin onboarding form (provisioning business + subscription + initial copyable Owner invite link, `DEC-011`), status/subscription controls with confirmation dialogs, and redacted `AuditLog` viewer.
