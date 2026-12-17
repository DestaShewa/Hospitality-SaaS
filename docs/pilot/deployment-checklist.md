# Production Deployment & Pilot Readiness Checklist

**Status:** `REVIEW REQUIRED`  
**Related:** [Pilot Validation Plan](./pilot-validation-plan.md) · [Backup & Restore Runbook](./backup-restore-runbook.md) · [Prisma Workflow](../../prisma/README.md)

This checklist is an operational gate, not evidence that a deployment has already been tested or approved.

## 1. Environment and access

- [ ] Set `APP_URL` and `BETTER_AUTH_URL` to the canonical HTTPS origin; configure the same origin in the trusted-origin allowlist.
- [ ] Store `DATABASE_URL`, `BETTER_AUTH_SECRET`, platform-admin bootstrap credentials, and storage credentials in the deployment secret manager. Do not copy `.env` files into images or source control.
- [ ] Generate a unique `BETTER_AUTH_SECRET` with at least 32 random characters; never reuse development secrets.
- [ ] Use managed PostgreSQL with TLS, least-privilege application credentials, connection limits/pooling, and automated encrypted backups.
- [ ] Set the trusted reverse proxy to overwrite forwarded host/protocol/IP headers. Do not trust client-supplied forwarding headers.
- [ ] Configure the S3-compatible image bucket/CDN only if uploads are enabled; serve uploaded objects over HTTPS and restrict write access to the application role.
- [ ] Before running more than one app instance, replace the process-local public feedback/guest-request rate limiter with a shared store and verify sign-in throttling at the edge.

## 2. Database and deployment

- [ ] Take a recoverable database backup and record its checksum and retention location.
- [ ] Restore that backup to an isolated staging database and verify the restore before deploying migrations.
- [ ] Review all pending SQL migrations. Keep the existing business, outlet, menu, category, item, and QR data; do not use `prisma db push` or a database reset.
- [ ] Deploy migrations with `npm run db:migrate:deploy` from the release artifact, then run `npm run db:verify`.
- [ ] Run `npm run lint`, `npm test`, `npm run build`, and `npm run test:e2e` against the release candidate and staging services.
- [ ] Configure `/api/health` as a liveness probe and `/api/ready` as a readiness probe. A `503` from readiness means the database is unavailable; the response must not expose connection details.
- [ ] Confirm rollback procedure and restore point before enabling public traffic. Database rollback is not assumed to be safe for additive migrations; prefer a forward fix or restore to a separate database.

## 3. Pilot setup

- [ ] Select pilot venues and document the support contact, operating hours, language needs, and expected menu owner.
- [ ] In a non-production environment, optionally seed the synthetic café with `PILOT_SEED_CONFIRMATION=seed-pilot-demo-cafe npm run db:seed:pilot`. The script refuses production runtime and never creates user credentials.
- [ ] Create or invite each real pilot owner through the platform dashboard; do not reuse demo accounts or share administrator credentials.
- [ ] Confirm the business type, outlets, menu currencies, contact details, IANA time zone, schedules, and guest services with the venue.
- [ ] Publish a representative menu, validate prices/options/allergens in both configured languages, and mark sold-out items.
- [ ] Generate and test a QR code for each outlet/menu, including the legacy default URL and selected-menu copy/download behavior.
- [ ] Submit a guest assistance request and an order request in staging; verify the correct outlet, table/room context, price snapshot, idempotent retry, and dashboard status workflow.
- [ ] Explain to venues that guest orders are requests only: no payment, POS, inventory reservation, or fulfillment confirmation is integrated.

## 4. Operations and go/no-go

- [ ] Monitor application/database errors, readiness, failed logins, request throttling, and QR/menu availability without logging passwords, tokens, or guest message contents.
- [ ] Define a retention/deletion policy for guest names, room/table references, notes, feedback, and audit records before collecting real customer data.
- [ ] Identify incident ownership and a tested contact path for the venue and platform operator.
- [ ] Do not expand the pilot until restore verification, tenant-isolation checks, security smoke tests, and mobile menu checks pass.
- [ ] Record pilot observations separately from unvalidated pricing, conversion, and adoption assumptions.
