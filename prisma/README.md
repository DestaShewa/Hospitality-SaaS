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

The additive `20261218110000_add_guest_requests` migration adds an outlet-routed guest-request inbox and immutable item/price snapshots. It does not rewrite existing menu or QR data. Review and apply it through the normal backup/staging/`npm run db:migrate:deploy` process; do not run it against production without the target database backup and deployment sign-off.

## Hospitality Outlets and Menus

The migration `20261216110000_add_hospitality_outlets_and_menus` adds hospitality types, outlets, outlet-specific menus, weekly schedules, and guest services without deleting existing business, category, item, or slug-history data. It creates a default outlet and menu for each existing business and associates existing categories with that menu. Existing QR codes continue to resolve to `/m/{businessSlug}`; additional menus use `/m/{businessSlug}/{menuSlug}`.

Before deploying this migration, take the normal database backup for the target environment, review the SQL, and run `npm run db:migrate:deploy` in a staging environment first. Never apply it with `prisma db push` or a database reset.

## Menu Content and Image Storage

The additive `20261217100000_complete_menu_content` migration adds bilingual ingredients, dietary/allergen declarations, chef recommendations, time-limited special prices, outlet cover/social links, and relational item customization options. It does not remove existing menu item data.

Managed image uploads are optional and use an S3-compatible bucket. Configure `MENU_IMAGE_S3_BUCKET`, `MENU_IMAGE_S3_REGION`, `MENU_IMAGE_S3_ACCESS_KEY_ID`, `MENU_IMAGE_S3_SECRET_ACCESS_KEY`, and `MENU_IMAGE_S3_PUBLIC_BASE_URL`; set `MENU_IMAGE_S3_ENDPOINT` for providers with a custom S3 endpoint. Keep credentials in the deployment secret manager, not in source control. The bucket/CDN must serve uploaded objects publicly over HTTPS in production; the application rejects files beyond 5 MB or without a JPEG/PNG/WebP signature. When storage is unset, URL-based images continue to work and upload requests return `503`.

Guest requests are requests for staff confirmation, not paid orders or POS integrations. The current public request rate limiter is process-local; deploy a shared rate-limit backend and configure trusted proxy IP handling before running multiple app instances.

## Resetting the Local Development Database (DESTRUCTIVE)

**WARNING: Resetting a database permanently destroys ALL tables and data in the target database. Never run this against shared, staging, or production databases.**

Only on your dedicated local development PostgreSQL container:
```bash
npx prisma migrate reset
```
