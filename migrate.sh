#!/usr/bin/env bash
# Copies every saved key from the old Render API (backed by Aiven) into the new self-hosted API.
# Usage: OLD_API_URL=https://your-app.onrender.com OLD_API_TOKEN=xxxx ./migrate.sh
set -e
cd "$(dirname "$0")"
: "${OLD_API_URL:?set OLD_API_URL (your Render server URL, no trailing slash)}"
: "${OLD_API_TOKEN:?set OLD_API_TOKEN (the API_TOKEN used on Render)}"
NEW_API_TOKEN=$(grep '^API_TOKEN=' .env | cut -d= -f2-)
NEW_API_URL=http://localhost:8080/api
command -v jq >/dev/null || sudo apt-get install -y jq

echo "Waking the Render server (free tier can take ~1 min)..."
keys=$(curl -fsS --max-time 120 -H "Authorization: Bearer $OLD_API_TOKEN" "$OLD_API_URL/storage?prefix=" | jq -r '.keys[]')
count=0
for key in $keys; do
  enc=$(jq -rn --arg k "$key" '$k|@uri')
  curl -fsS -H "Authorization: Bearer $OLD_API_TOKEN" "$OLD_API_URL/storage/$enc" \
    | jq '{value: .value}' \
    | curl -fsS -X PUT -H "Authorization: Bearer $NEW_API_TOKEN" -H "Content-Type: application/json" \
        --data-binary @- "$NEW_API_URL/storage/$enc" >/dev/null
  echo "  copied $key"; count=$((count+1))
done
echo "Done: $count keys migrated."
