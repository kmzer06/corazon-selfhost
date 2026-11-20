// Shared database + auth helpers for server.js and create-user.js.
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";

const {
  MYSQL_URL,
  MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, MYSQLDATABASE,
  MYSQL_CA_PATH,
  MYSQL_SSL = "true", // "false" for the local MySQL container
} = process.env;

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const sslConfig = MYSQL_SSL === "false"
  ? undefined
  : MYSQL_CA_PATH
    ? { ca: fs.readFileSync(MYSQL_CA_PATH, "utf8") }
    : { rejectUnauthorized: false };

export const pool = MYSQL_URL
  ? mysql.createPool({ uri: MYSQL_URL, ssl: sslConfig, waitForConnections: true, connectionLimit: 5 })
  : mysql.createPool({
      host: MYSQLHOST, port: MYSQLPORT, user: MYSQLUSER,
      password: MYSQLPASSWORD, database: MYSQLDATABASE,
      ssl: sslConfig,
      waitForConnections: true, connectionLimit: 5,
    });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function waitForDb(tries = 30) {
  for (let i = 1; ; i++) {
    try {
      await pool.query("SELECT 1");
      return;
    } catch (err) {
      if (i >= tries) throw err;
      console.log(`Waiting for database (${i}/${tries})...`);
      await sleep(2000);
    }
  }
}

// Applies api/migrations/*.sql in filename order, once each.
// Add new tables as new numbered files (002_xxx.sql, 003_xxx.sql...);
// never edit a migration that has already run on the Book 3.
export async function runMigrations() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const dir = path.join(__dirname, "migrations");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const [rows] = await pool.query("SELECT name FROM schema_migrations");
  const applied = new Set(rows.map((r) => r.name));

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), "utf8").replace(/^\s*--.*$/gm, "");
    const statements = sql.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean);
    for (const stmt of statements) await pool.query(stmt);
    await pool.query("INSERT INTO schema_migrations (name) VALUES (?)", [file]);
    console.log(`Applied migration ${file}`);
  }
}

// ---- Passwords (scrypt, built into Node — no native deps) ----
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const scrypt = (pw, salt) =>
  new Promise((resolve, reject) =>
    crypto.scrypt(pw, salt, 64, SCRYPT, (err, key) => (err ? reject(err) : resolve(key))));

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function verifyPassword(password, stored) {
  const [alg, saltHex, keyHex] = String(stored).split("$");
  if (alg !== "scrypt" || !saltHex || !keyHex) return false;
  const key = await scrypt(password, Buffer.from(saltHex, "hex"));
  const expected = Buffer.from(keyHex, "hex");
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}

// ---- Users ----
export const USERNAME_RE = /^[a-z0-9_.-]{3,32}$/;
export const normaliseUsername = (u) => String(u ?? "").trim().toLowerCase();

export function validateCredentials(username, password) {
  if (!USERNAME_RE.test(username)) return "Username must be 3–32 characters: letters, numbers, . _ -";
  if (typeof password !== "string" || password.length < 8) return "Password must be at least 8 characters";
  if (password.length > 200) return "Password is too long";
  return null;
}

// Creates a user. The very first account also takes over the data saved
// before login existed (the old shared kv_store table, which is left as-is).
export async function createUser(username, password) {
  const [[{ n }]] = await pool.query("SELECT COUNT(*) AS n FROM users");
  const passwordHash = await hashPassword(password);
  const [result] = await pool.query(
    "INSERT INTO users (username, password_hash) VALUES (?, ?)",
    [username, passwordHash],
  );
  const id = result.insertId;
  let claimed = 0;
  if (Number(n) === 0) {
    const [copy] = await pool.query(
      "INSERT IGNORE INTO user_kv (user_id, store_key, value) SELECT ?, store_key, value FROM kv_store",
      [id],
    );
    claimed = copy.affectedRows;
  }
  return { id, username, claimed };
}
