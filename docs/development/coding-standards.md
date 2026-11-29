# Coding Standards & Engineering Conventions

**Status:** `PROPOSED`  
**Related:** [Module Boundaries](../architecture/module-boundaries.md) · [AI Development Workflow](./ai-development-workflow.md)

---

## 1. TypeScript & Next.js Standards

- **Strict TypeScript:** `"strict": true` in `tsconfig.json`; avoid `any` (use `unknown` + `zod` narrowing at boundaries).
- **Server-First Components:** Use React Server Components by default under `src/app/`. Add `'use client'` only at interactive leaf components.
- **Server-Only Guard:** Domain services and Prisma access under `src/modules/` and `src/lib/db/` must stay server-only and never be imported into Client Components.
- **No Raw HTML Injection:** Never use `dangerouslySetInnerHTML` for user/business-supplied content.

---

## 2. Validation, Errors & Data Access

- **Boundary Validation:** Every Route Handler and Server Action parses inputs with `zod` before passing data to domain services.
- **Tenant-Scoped Queries:** Domain functions accept a verified `TenantContext` (`{ userId, businessId, role }`) rather than raw unverified IDs.
- **Consistent Error Handling:** Throw typed domain errors (`NotFoundError`, `ForbiddenError`, `ConflictError`, `ValidationError`) mapped cleanly to standard API error JSON without leaking stack traces.

---

## 3. UI & Bilingual Conventions

- **Tailwind CSS v4 + `shadcn/ui`:** Use Tailwind utility classes and `shadcn/ui` primitives; avoid custom inline styles or ad-hoc CSS files.
- **Icons:** Import icons from `lucide-react`.
- **Bilingual Hygiene:** Never hardcode English strings directly in public menu components—pull UI labels from the i18n dictionary (`src/lib/i18n/`) and content via EN/AM fallback helpers.

---

## 4. Testing & Quality Gates

- **Before Finishing Any Slice:**
  - `npm run lint` (`eslint . && tsc --noEmit`) passes with 0 errors.
  - `npm run build` (`next build`) passes cleanly.
  - Vitest unit/integration tests pass (including negative authorization & cross-tenant tests for backend slices).
  - Playwright E2E tests pass for user-facing vertical slices.
