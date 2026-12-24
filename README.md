# Corazon — self-hosted on my homelab


    Phone/browser ──HTTPS──▶ Tailscale Funnel ──▶ web (nginx :8080)
                                                     ├─ /        React app
                                                     └─ /api/ ─▶ api (Express :3000) ─▶ db (MySQL 8.4)

All three run in Docker on my server. MySQL is not reachable from outside the machine.


