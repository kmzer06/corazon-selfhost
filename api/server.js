import "dotenv/config";
import crypto from "crypto";
import express from "express";
import cors from "cors";
import {
  pool, waitForDb, runMigrations,
  verifyPassword, hashPassword,
  normaliseUsername, validateCredentials, createUser,
} from "./db.js";

const {
  PORT = 3000,
  ALLOWED_ORIGIN,
  ALLOW_SIGNUP = "false",   // "true" lets anyone with the URL create an account
  COOKIE_SECURE = "false",  // keep "false" while the tailnet IP (plain http) is still used
} = process.env;

const SESSION_COOKIE = "corazon_session";
const SESSION_DAYS = 90; // log in again every 3 months
const signupOpen = ALLOW_SIGNUP === "true";

const app = express();
app.set("trust proxy", "loopback, uniquelocal"); // nginx + Tailscale in front
app.use(express.json({ limit: "5mb" }));

// ALLOWED_ORIGIN can be a comma-separated list. The app is served same-origin
// through nginx, so this only matters for local dev (e.g. Vite on :5173).
const allowedOrigins = (ALLOWED_ORIGIN || "*")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(cors({
  credentials: true,
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error(`Origin ${origin} not allowed`));
  },
}));

const h = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

function readSessionToken(req) {
  for (const part of (req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    if (part.slice(0, i).trim() === SESSION_COOKIE) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return null; }
    }
  }
  return null;
}

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: COOKIE_SECURE === "true",
  path: "/",
};

async function startSession(res, userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  await pool.query(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))",
    [sha256(token), userId, SESSION_DAYS],
  );
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_DAYS * 86400 * 1000 });
}

async function currentUser(req) {
  const token = readSessionToken(req);
  if (!token) return null;
  const [rows] = await pool.query(
    `SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > NOW()`,
    [sha256(token)],
  );
  return rows[0] || null;
}

const requireUser = h(async (req, res, next) => {
  const user = await currentUser(req);
  if (!user) return res.status(401).json({ error: "not signed in" });
  req.user = user;
  next();
});

// Simple in-memory limiter for login/register: 20 attempts per IP per 15 min.
const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
function authLimiter(req, res, next) {
  const now = Date.now();
  let rec = attempts.get(req.ip);
  if (!rec || now - rec.start > WINDOW_MS) rec = { start: now, count: 0 };
  if (rec.count >= 20) return res.status(429).json({ error: "Too many attempts — try again in 15 minutes" });
  rec.count++;
  attempts.set(req.ip, rec);
  next();
}

// A real hash to compare against when the username doesn't exist,
// so response time doesn't reveal which usernames are taken.
const dummyHashPromise = hashPassword(crypto.randomBytes(16).toString("hex"));

// ---------------- Public routes ----------------
app.get("/health", (req, res) => res.json({ ok: true }));

app.get("/auth/me", h(async (req, res) => {
  res.json({ user: await currentUser(req), signupOpen });
}));

app.post("/auth/login", authLimiter, h(async (req, res) => {
  const username = normaliseUsername(req.body?.username);
  const password = String(req.body?.password ?? "");
  const [rows] = await pool.query("SELECT id, username, password_hash FROM users WHERE username = ?", [username]);
  const user = rows[0];
  const ok = await verifyPassword(password, user ? user.password_hash : await dummyHashPromise);
  if (!user || !ok) return res.status(401).json({ error: "Wrong username or password" });
  attempts.delete(req.ip);
  await startSession(res, user.id);
  res.json({ user: { id: user.id, username: user.username } });
}));

app.post("/auth/register", authLimiter, h(async (req, res) => {
  if (!signupOpen) return res.status(403).json({ error: "Sign-up is closed" });
  const username = normaliseUsername(req.body?.username);
  const password = req.body?.password;
  const problem = validateCredentials(username, password);
  if (problem) return res.status(400).json({ error: problem });
  try {
    const user = await createUser(username, password);
    await startSession(res, user.id);
    res.status(201).json({ user: { id: user.id, username: user.username } });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "That username is taken" });
    throw err;
  }
}));

app.post("/auth/logout", h(async (req, res) => {
  const token = readSessionToken(req);
  if (token) await pool.query("DELETE FROM sessions WHERE token_hash = ?", [sha256(token)]);
  res.clearCookie(SESSION_COOKIE, cookieOptions);
  res.json({ ok: true });
}));

// ---------------- Signed-in routes ----------------
app.post("/auth/password", requireUser, h(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const [[row]] = await pool.query("SELECT password_hash FROM users WHERE id = ?", [req.user.id]);
  if (!(await verifyPassword(String(currentPassword ?? ""), row.password_hash))) {
    return res.status(401).json({ error: "Current password is wrong" });
  }
  const problem = validateCredentials(req.user.username, newPassword);
  if (problem) return res.status(400).json({ error: problem });
  await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [await hashPassword(newPassword), req.user.id]);
  // Sign out every other device.
  await pool.query("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?", [req.user.id, sha256(readSessionToken(req))]);
  res.json({ ok: true });
}));

app.use("/storage", requireUser);

// GET /storage/:key -> { key, value } | 404
app.get("/storage/:key", h(async (req, res) => {
  const [rows] = await pool.query(
    "SELECT store_key, value FROM user_kv WHERE user_id = ? AND store_key = ?",
    [req.user.id, req.params.key],
  );
  if (rows.length === 0) return res.status(404).json({ error: "not found" });
  res.json({ key: rows[0].store_key, value: rows[0].value });
}));

// PUT /storage/:key  body: { value: string } -> upsert
app.put("/storage/:key", h(async (req, res) => {
  const { value } = req.body || {};
  if (typeof value !== "string") return res.status(400).json({ error: "value must be a string" });
  await pool.query(
    `INSERT INTO user_kv (user_id, store_key, value) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE value = VALUES(value)`,
    [req.user.id, req.params.key, value],
  );
  res.json({ key: req.params.key, value });
}));

// DELETE /storage/:key
app.delete("/storage/:key", h(async (req, res) => {
  await pool.query("DELETE FROM user_kv WHERE user_id = ? AND store_key = ?", [req.user.id, req.params.key]);
  res.json({ key: req.params.key, deleted: true });
}));

// GET /storage?prefix=xxx -> { keys: [...] }
app.get("/storage", h(async (req, res) => {
  const prefix = String(req.query.prefix || "");
  const like = prefix.replace(/[\\%_]/g, "\\$&") + "%";
  const [rows] = await pool.query(
    "SELECT store_key FROM user_kv WHERE user_id = ? AND store_key LIKE ?",
    [req.user.id, like],
  );
  res.json({ keys: rows.map((r) => r.store_key), prefix });
}));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "server error" });
});

async function start() {
  await waitForDb();
  await runMigrations();
  const cleanup = () => pool.query("DELETE FROM sessions WHERE expires_at < NOW()").catch(console.error);
  await cleanup();
  setInterval(cleanup, 60 * 60 * 1000).unref();
  app.listen(PORT, () => console.log(`Corazon server listening on ${PORT} (sign-up ${signupOpen ? "open" : "closed"})`));
}

start().catch((err) => {
  console.error("Startup failed:", err);
  process.exit(1);
});
