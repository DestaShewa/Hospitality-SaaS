# AI Development Workflow & Governance

**Status:** `APPROVED` (Process baseline) / `PROPOSED` (Detailed gates)  
**Related:** [Vertical-Slice Roadmap](./vertical-slice-roadmap.md) · [Coding Standards](./coding-standards.md) · [Decisions](../architecture/decisions.md)

---

## 1. Mandatory 12-Step Slice Execution Workflow (`APPROVED`)

For every slice, the AI coding agent must follow this exact sequence:

1. **Review the approved slice** scope, restrictions, and definition of done.
2. **Review relevant documentation** under `docs/` (`decisions.md`, `permission-matrix.md`, `database-design.md`, `api-contracts.md`, `tenant-isolation.md`).
3. **Inspect the current repository** before proposing edits.
4. **Identify prerequisites** and verify whether any `NEEDS DECISION` items block implementation.
5. **Propose a task plan** (if scope is complex or non-trivial) and confirm alignment with approved architecture.
6. **Implement only the approved slice** — no scope creep, no unrequested refactoring of unrelated slices.
7. **Run tests** (`npm run lint`, `tsc --noEmit`, `npm run build`, Vitest, and Playwright where applicable).
8. **Verify functionality** against real runtime behavior (HTTP responses, UI rendering, DB behavior).
9. **Inspect security** (tenant isolation, server-side RBAC, CSRF/Origin, input validation, no exposed secrets).
10. **Report changed files** (created, modified, removed) and packages added/removed.
11. **Report results** honestly, distinguishing verified checks from environment limitations (e.g., local Docker Postgres steps deferred to owner's Linux host).
12. **Wait for owner approval** before advancing to the next slice.

---

## 2. Operational Governance Rules (`APPROVED` / `PROPOSED`)

- **Scope Discipline:** Never implement excluded MVP features (POS, online ordering, payments, microservices) or jump ahead to future slices.
- **Architecture Changes:** The AI agent must **never silently replace** Next.js, TypeScript, Tailwind CSS v4, `shadcn/ui`, PostgreSQL, Prisma, or the modular monolith architecture. Any proposed deviation requires an explicit ADR update and owner approval first.
- **Database Migrations:** Always inspect schema diffs before migrating; never run destructive resets (`prisma migrate reset`, `DROP DATABASE`) on non-disposable databases.
- **Git Operations:** Keep `main` stable; never run destructive Git commands (`reset --hard`, `push --force`, `clean -fd`) without explicit owner instruction.
- **Secrets Management:** Never print, log, hardcode, or commit `.env`, API keys, tokens, or database credentials. Keep `.env.example` updated with placeholder keys only.
- **Dependency Installation:** Install only minimal, slice-justified packages; verify compatibility (e.g., TypeScript/ESLint/Next.js peer constraints) before locking in.
- **Debugging:** Fix root causes rather than bypassing lint, TypeScript checks, or security controls.
- **Documentation Updates:** Whenever an open decision (`DEC-*`) or schema/API contract changes with owner approval, update `docs/` in the same slice.
- **Rollback Strategy:** Commit verified slices cleanly so any faulty slice can be reverted via standard non-destructive Git revert (`git revert`).
