import "dotenv/config";
import fs from "fs";
import express from "express";
import cors from "cors";
import mysql from "mysql2/promise";

const {
  PORT = 3000,
  API_TOKEN,
  MYSQL_URL,           // Railway provides this as a single connection string
  MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, MYSQLDATABASE, // ...or these separately
  MYSQL_CA_PATH,        // path to Aiven's CA cert, e.g. /etc/secrets/ca.pem
  ALLOWED_ORIGIN,       // your Netlify URL, e.g. https://gymapp.netlify.app
  MYSQL_SSL = "true",   // set to "false" for a local MySQL on the same machine (self-hosted)
} = process.env;

if (!API_TOKEN) {
  console.error("Missing API_TOKEN env var — refusing to start without it.");
  process.exit(1);
}

// Aiven (and most managed MySQL providers) require SSL. If a CA cert path
// is provided, use it for proper verification; otherwise fall back to
// requiring an encrypted connection without verifying the cert chain.
const sslConfig = MYSQL_SSL === "false"
  ? undefined
  : MYSQL_CA_PATH
    ? { ca: fs.readFileSync(MYSQL_CA_PATH, "utf8") }
    : { rejectUnauthorized: false };

const pool = MYSQL_URL
  ? mysql.createPool({ uri: MYSQL_URL, ssl: sslConfig })
  : mysql.createPool({
      host: MYSQLHOST, port: MYSQLPORT, user: MYSQLUSER,
      password: MYSQLPASSWORD, database: MYSQLDATABASE,
      ssl: sslConfig,
      waitForConnections: true, connectionLimit: 5,
    });

const app = express();
app.use(express.json({ limit: "5mb" }));

// ALLOWED_ORIGIN can be a comma-separated list, e.g.
// "http://localhost:5173,https://corazongym.netlify.app" — lets you test
// locally and run the live site with the same server. Trailing slashes are
// stripped since browsers never send them in the Origin header.
const allowedOrigins = (ALLOWED_ORIGIN || "*")
  .split(",")
  .map(o => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true); // non-browser requests (curl, health checks)
    if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error(`Origin ${origin} not allowed`));
  },
}));

app.get("/health", (req, res) => res.json({ ok: true }));

// Every other request must carry the personal access token. This is basic
// obscurity, not real auth — anyone with the token has full access, and
// since it ships inside the built frontend JS, treat it as "keeps randoms
// out," not "cryptographically secure."
app.use((req, res, next) => {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (token !== API_TOKEN) return res.status(401).json({ error: "unauthorized" });
  next();
});

// GET /storage/:key -> { key, value } | 404
app.get("/storage/:key", async (req, res) => {
  const [rows] = await pool.query("SELECT store_key, value FROM kv_store WHERE store_key = ?", [req.params.key]);
  if (rows.length === 0) return res.status(404).json({ error: "not found" });
  res.json({ key: rows[0].store_key, value: rows[0].value });
});

// PUT /storage/:key  body: { value: string } -> upsert
app.put("/storage/:key", async (req, res) => {
  const { value } = req.body;
  if (typeof value !== "string") return res.status(400).json({ error: "value must be a string" });
  await pool.query(
    "INSERT INTO kv_store (store_key, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)",
    [req.params.key, value]
  );
  res.json({ key: req.params.key, value });
});

// DELETE /storage/:key
app.delete("/storage/:key", async (req, res) => {
  await pool.query("DELETE FROM kv_store WHERE store_key = ?", [req.params.key]);
  res.json({ key: req.params.key, deleted: true });
});

// GET /storage?prefix=xxx -> { keys: [...] }
app.get("/storage", async (req, res) => {
  const prefix = req.query.prefix || "";
  const [rows] = await pool.query("SELECT store_key FROM kv_store WHERE store_key LIKE ?", [`${prefix}%`]);
  res.json({ keys: rows.map(r => r.store_key), prefix });
});

app.listen(PORT, () => console.log(`Corazon server listening on ${PORT}`));