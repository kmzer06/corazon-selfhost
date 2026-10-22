# Corazon — self-hosted on the Book 3

Same app, now running on your own server instead of Netlify + Render + Aiven.

    Phone/browser ──HTTPS──▶ Tailscale Funnel ──▶ web (nginx :8080)
                                                     ├─ /        React app
                                                     └─ /api/ ─▶ api (Express :3000) ─▶ db (MySQL 8.4)

All three run in Docker on the Book 3. MySQL is not reachable from outside the machine.

## Files
- `docker-compose.yml`: the three services
- `api/`: your Express server (one change: `MYSQL_SSL=false` support for the local database)
- `web/`: your React app plus `Dockerfile` and `nginx.conf` (the API is served on the same address under `/api`)
- `db/schema.sql`: runs automatically the first time the database starts
- `setup.sh`: creates `.env` with random secrets, then builds and starts everything
- `migrate.sh`: copies your data from Render/Aiven into the new database
- `backup.sh`: nightly database dump into `./backups`, keeping the last 14

## Commands
    docker compose ps              # status
    docker compose logs -f api     # API logs
    docker compose up -d --build   # rebuild after code changes
    docker compose down            # stop (data is kept in the db_data volume)
