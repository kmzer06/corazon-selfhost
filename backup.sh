#!/usr/bin/env bash
# Dumps the Corazon database to ./backups/corazon-YYYY-MM-DD.sql.gz and keeps the last 14.
set -e
cd "$(dirname "$0")"
mkdir -p backups
ROOT=$(grep '^DB_ROOT_PASSWORD=' .env | cut -d= -f2-)
docker exec corazon-db mysqldump -uroot -p"$ROOT" --single-transaction corazon | gzip > "backups/corazon-$(date +%F).sql.gz"
ls -1t backups/*.sql.gz | tail -n +15 | xargs -r rm --
echo "Backup written."
