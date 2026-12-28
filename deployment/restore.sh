#!/usr/bin/env bash
# eWebCity Edu — restore a backup made by backup.sh. This REPLACES the current database and media.
# Usage: ./restore.sh /opt/ewebcity/backups/ewebcity_edu_YYYYMMDD_HHMMSS.tar.gz.enc
set -euo pipefail
cd "$(dirname "$0")"
[ -z "${1:-}" ] && { echo "Usage: ./restore.sh <backup.tar.gz.enc>"; exit 1; }
set -a; source .env; set +a

read -r -p "This replaces ALL school data with the backup. Type RESTORE to continue: " ok
[ "$ok" = "RESTORE" ] || { echo "Cancelled."; exit 1; }

WORK=$(mktemp -d)
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY -in "$1" | tar xzf - -C "$WORK"

docker compose stop app
docker compose exec -T db psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE IF EXISTS $POSTGRES_DB;"
docker compose exec -T db psql -U "$POSTGRES_USER" -d postgres -c "CREATE DATABASE $POSTGRES_DB;"
docker compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner < "$WORK/db.dump"
docker compose start app
sleep 5
docker compose exec -T app sh -c "rm -rf /app/Media/* && tar xzf - -C /app" < "$WORK/media.tar.gz"
rm -rf "$WORK"
echo "Restore complete."
