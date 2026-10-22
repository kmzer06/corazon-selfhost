#!/usr/bin/env bash
# Creates .env with random secrets (only if it doesn't exist yet), then builds and starts Corazon.
set -e
cd "$(dirname "$0")"
if [ ! -f .env ]; then
  rnd() { openssl rand -hex 24; }
  cat > .env <<ENV
DB_ROOT_PASSWORD=$(rnd)
DB_PASSWORD=$(rnd)
API_TOKEN=$(rnd)
ALLOWED_ORIGIN=*
ENV
  chmod 600 .env
  echo "Created .env with random secrets."
fi
docker compose up -d --build
echo "Waiting for the API..."
for i in $(seq 1 30); do
  if curl -fs http://localhost:8080/api/health >/dev/null; then
    echo "Corazon is up: http://localhost:8080"; exit 0
  fi
  sleep 3
done
echo "API not answering yet. Check: docker compose logs api"
