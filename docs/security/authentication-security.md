# Authentication & Security Specification

**Status:** `APPROVED` (Security architecture & finalized `DEC-001`, `DEC-008`, `DEC-014`, `DEC-015`)  
**Related:** [Permission Matrix](./permission-matrix.md) · [Tenant Isolation](./tenant-isolation.md) · [Decisions](../architecture/decisions.md)

---

## 1. Authentication Direction (`APPROVED` — `DEC-001`)

- **Library:** **Better Auth** is approved as the preferred authentication library, **subject to a compatibility verification spike** with Next.js 16 + Prisma before Slice 01 implementation.
- **Method:** Email and password authentication.
- **Separation of Concerns:** Authentication verifies identity (`User` + `Session`). Authorization independently resolves `BusinessMembership` role and `isPlatformAdmin` on the server.

---

## 2. Password Security (`APPROVED`)

- Memory-hard password hashing (Argon2id / scrypt). Never store plaintext passwords or unsalted/fast hashes.
- Minimum password length enforced server-side via `zod` (with upper bound to prevent hashing DoS).
- Generic login error responses (`"Invalid email or password"`) to prevent email enumeration.
- Rate limiting on sign-in endpoints by IP and normalized email.

---

## 3. Server-Managed Session Lifecycle (`APPROVED`)

- **Database-Backed Sessions:** Sessions live in PostgreSQL (`Session` table via Prisma), enabling immediate server-side revocation.
- **Expiration & Revocation:**
  - Explicit sign-out deletes the session row.
  - Password change revokes all other active sessions for that user.
  - Staff membership removal immediately revokes access to that business on the next server request (because authorization queries `BusinessMembership` live).
  - Business suspension immediately blocks business workspace and public menu access.

---

## 4. Production Cookie Security & AI Studio Iframe Policy (`APPROVED` — `DEC-015`)

- **Mandatory Cookie Attributes:**
  - `HttpOnly: true`
  - `Secure: true` (in HTTPS environments)
  - `SameSite: 'lax'`
  - `Path: '/'`
- **CSRF & Origin Validation:** All mutating route handlers and Server Actions verify `Origin`/`Referer` against expected host (`APP_URL` / request `Host`) and reject mismatches with `403`.
- **No Insecure Preview Compromises:** Production cookie security (`HttpOnly`, `Secure`, `SameSite=Lax`) **must never be weakened** to work around AI Studio's cross-origin preview iframe. When the preview iframe blocks `SameSite=Lax` cookies during auth testing, verify authentication in a standalone browser tab or local environment.

- **Staff Invitations (`DEC-008`):** Raw invitation tokens are generated only for copyable `/invite/[token]` links and are never stored. Only SHA-256 token hashes are persisted. Invitations expire after seven days, are single-use, require a matching verified authenticated email, and do not grant membership until accepted atomically.

---

## 5. Invitation Security (`APPROVED` — `DEC-008`)

- 7-day expiration (`expiresAt = createdAt + 7 days`).
- Cryptographically random single-use tokens (`>= 32` random bytes); store **only SHA-256 `tokenHash`** in PostgreSQL, never the raw token.
- Bound to exact `email` (normalized lowercase) and `businessId`.
- Acceptance requires authenticated `user.email === invitation.email`, single-use transaction, and supports prior revocation.
- Copyable invitation URLs in dashboard; **no SMTP/email integration in MVP**.

---

## 6. Input Validation, XSS, SQLi & Anonymous Feedback Abuse Prevention (`APPROVED`)

- **Validation:** `zod` schemas on every API route and Server Action.
- **XSS Prevention:** Plain-text only for profiles, menus, and feedback; no `dangerouslySetInnerHTML`.
- **SQL Injection Prevention:** Exclusive use of Prisma parameterized queries.
- **Feedback Abuse Protection (`DEC-006`):** Server-side optional `1–5` rating and required message validation, request-size limits, a honeypot, idempotency keys, and per-IP + per-slug rate limiting on `POST /api/public/menus/[slug]/feedback`. The in-memory limiter is best-effort per application process; IP values are hashed in memory and never stored with feedback.

---

## 7. Lightweight Audit Logging (`APPROVED` — `DEC-014`)

- Persist security-sensitive events in `AuditLog`:
  - Business provisioning, suspension, and activation
  - Subscription status updates
  - Controlled slug changes
  - Staff role changes and member removals
  - Invitation creation and revocation
  - Sensitive business settings changes
- **Strict Redaction Rule:** **Never log passwords, raw session/invitation tokens, API keys, or sensitive session payloads.**

---

## 8. Secrets & Security Testing

- Keep `DATABASE_URL`, `BETTER_AUTH_SECRET`, and `GEMINI_API_KEY` strictly server-side (`process.env`); never expose in `NEXT_PUBLIC_*` or commit `.env`.
- Every auth/tenant slice requires automated Vitest security tests (IDOR, privilege escalation, suspended business denial, expired/wrong-email invites, last-owner block, rate limit `429`) and Playwright E2E verification.
