#!/usr/bin/env bash
# eWebCity Edu — encrypted backup of the PostgreSQL database and uploaded media.
# Run from the deployment/ folder. Schedule daily, e.g. crontab:  15 2 * * * cd /opt/ewebcity/deployment && ./backup.sh
set -euo pipefail
cd "$(dirname "$0")"
set -a; source .env; set +a

BACKUP_DIR="${BACKUP_DIR:-/opt/ewebcity/backups}"
STAMP=$(date +"%Y%m%d_%H%M%S")
WORK=$(mktemp -d)
OUT="$BACKUP_DIR/ewebcity_edu_$STAMP.tar.gz.enc"
mkdir -p "$BACKUP_DIR"

echo "Dumping database..."
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom > "$WORK/db.dump"

echo "Archiving media..."
docker compose exec -T app tar czf - -C /app Media > "$WORK/media.tar.gz"

echo "Encrypting..."
tar czf - -C "$WORK" db.dump media.tar.gz | openssl enc -aes-256-cbc -salt -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY -out "$OUT"
rm -rf "$WORK"

# Copy off the server (recommended). Example with rclone:
# rclone copy "$OUT" remote:ewebcity-backups/

# Keep 14 days locally
find "$BACKUP_DIR" -name "ewebcity_edu_*.enc" -type f -mtime +14 -delete
echo "Backup written: $OUT"
