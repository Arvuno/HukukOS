# Backup And Restore Runbook

## Backup

Run backups from a trusted operator host with access to PostgreSQL:

```bash
export BACKUP_FILE="backups/hukukos_$(date +%Y%m%d_%H%M%S).sql.gz"
pg_dump --clean --if-exists --no-owner --no-privileges "$DATABASE_URL" | gzip > "$BACKUP_FILE"
```

Verify the archive:

```bash
gzip -t "$BACKUP_FILE"
ls -lh "$BACKUP_FILE"
```

## Restore

1. Stop write traffic to `api` and `worker`.
2. Take a final pre-restore backup.
3. Restore into an empty database or a freshly recreated target:

```bash
gunzip -c backups/hukukos_YYYYMMDD_HHMMSS.sql.gz | psql "$DATABASE_URL"
```

4. Run smoke checks:

```bash
curl -fsS http://127.0.0.1:8132/health/ready
curl -fsS http://127.0.0.1:8132/v1/docs.json >/dev/null
```

## Restore validation

- confirm expected row counts for core tables
- confirm auth and document creation flows still work
- confirm `worker` reconnects and processes a canary job
- confirm retrieval and source listing return expected data

## Scheduling guidance

- daily full logical backup minimum
- retain at least 7 daily, 4 weekly, and 3 monthly backups
- test restore at least once per quarter
