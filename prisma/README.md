# Prisma Database Workflow (Local Linux Docker Development)

## Local Setup

1. Copy `.env.example` to `.env` and set strong local development values for `POSTGRES_PASSWORD` and `DATABASE_URL` (never commit `.env`).
2. Start PostgreSQL on localhost (`127.0.0.1:5432`):
   ```bash
   docker compose up -d
   ```
3. Apply existing migrations to the fresh database:
   ```bash
   npm run db:migrate:deploy
   ```
4. Generate Prisma Client and verify connectivity + relational persistence:
   ```bash
   npm run db:generate
   npm run db:verify
   ```

## Creating Future Migrations

When modifying `prisma/schema.prisma` in subsequent slices:
```bash
npm run db:migrate:dev -- --name <descriptive_migration_name>
```
Always inspect the generated SQL under `prisma/migrations/` before applying or committing. Never use `prisma db push` as a replacement for the project's migration workflow.

## Resetting the Local Development Database (DESTRUCTIVE)

**WARNING: Resetting a database permanently destroys ALL tables and data in the target database. Never run this against shared, staging, or production databases.**

Only on your dedicated local development PostgreSQL container:
```bash
npx prisma migrate reset
```
