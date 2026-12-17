# PostgreSQL Backup & Restore Runbook

**Status:** `REVIEW REQUIRED`  
**Related:** [Deployment Checklist](./deployment-checklist.md) · [Prisma Workflow](../../prisma/README.md)

This runbook describes a logical PostgreSQL backup and an isolated restore rehearsal. Confirm the hosting provider's snapshot/PITR procedure and target-specific retention requirements before production use.

## Backup

1. Confirm the target database, maintenance owner, backup window, and available storage.
2. Obtain a preconfigured PostgreSQL service profile and its protected credential file from the approved secret manager in a restricted operator session. Keep the password in a permission-restricted `.pgpass`/secret file (mode `0600`), never in a command argument, chat, ticket, shell history, or committed script.
3. Use the provider's managed encrypted backup/PITR feature where available. For a logical backup, use a protected temporary directory and a custom-format dump:

   ```bash
   umask 077
   pg_dump --format=custom --no-owner --file="$BACKUP_FILE" --dbname="$PGSERVICE"
   ```

4. Compute and store a checksum beside the backup. Encrypt the backup at rest before transferring it to its approved off-site location.
5. Record the backup identifier, timestamp, database version, checksum, retention expiry, and operator. Do not record credentials or guest data in the log.
6. Remove local temporary copies after transfer and checksum verification.

## Isolated restore rehearsal

1. Create a new, empty, access-restricted PostgreSQL database. Never rehearse by restoring over the live database.
2. Retrieve and decrypt the selected backup only in the approved environment; verify its checksum before restore.
3. Restore the custom-format dump into the isolated target:

   ```bash
   pg_restore --no-owner --dbname="$RESTORE_PGSERVICE" "$BACKUP_FILE"
   ```

4. Point a staging application at the restored database and run `npm run db:verify`, the readiness check, and representative sign-in, menu, QR, outlet, and guest-request workflows.
5. Record restore duration, validation results, errors, and the achieved recovery point/time. Remove the isolated database and temporary files after the rehearsal.

## Incident restore

- Obtain incident-lead approval, stop or isolate writes, and select the recovery point before changing production routing.
- Prefer restoring to a new database and validating it before cutover. Do not use `pg_restore --clean`, `prisma migrate reset`, or destructive database commands on a live/shared database without explicit incident approval and a second verified recovery copy.
- Preserve the failed database and logs for investigation until retention and legal requirements are reviewed.
- After cutover, verify `/api/ready`, sign-in, public menus, QR URLs, tenant isolation, and request inbox access; monitor for duplicate or missing writes.
- Communicate the recovery point and any data loss window to affected pilot venues.

## Decisions required before launch

- Provider-managed snapshot/PITR owner and configuration.
- Backup frequency, retention, encryption/key custody, and off-site location.
- Target recovery point objective (RPO) and recovery time objective (RTO).
- Named incident lead and approval path for production cutover.
