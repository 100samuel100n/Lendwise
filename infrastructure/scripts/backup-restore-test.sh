#!/usr/bin/env bash
# Verifies that backups are RESTORABLE (an untested backup is not a backup). Run on a schedule; record results in Governance → Continuity tests.
# Usage: DATABASE_URL=... VAULT_DATABASE_URL=... ./backup-restore-test.sh
set -euo pipefail
TS=$(date +%Y%m%d%H%M%S); DIR=${BACKUP_DIR:-/tmp/lending-backup-$TS}; mkdir -p "$DIR"
for NAME in main vault; do
  URL=$([ "$NAME" = main ] && echo "$DATABASE_URL" || echo "$VAULT_DATABASE_URL")
  pg_dump --format=custom --no-owner "$URL" -f "$DIR/$NAME.dump"
  SCRATCH="restore_check_${NAME}_$TS"
  psql "${URL%/*}/postgres" -c "CREATE DATABASE $SCRATCH" >/dev/null
  pg_restore --no-owner -d "${URL%/*}/$SCRATCH" "$DIR/$NAME.dump"
  ROWS=$(psql -At "${URL%/*}/$SCRATCH" -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public'")
  echo "[$NAME] restored OK — $ROWS tables"
  psql "${URL%/*}/postgres" -c "DROP DATABASE $SCRATCH" >/dev/null
done
# Audit-chain integrity after restore should be verified from the admin portal (Audit → Verify hash chain).
echo "Backups stored in $DIR — encrypt and ship to an off-site, access-separated location."
