// Replaces the old localStorage-based shim. Same window.storage interface the
// app already expects (get/set/delete/list), just backed by the MySQL API on
// Railway now instead of the browser. Drop this in as src/storage.js.
//
// Requires two Vite env vars, set in a .env file at the project root (and as
// build-time environment variables in Netlify's site settings):
//   VITE_API_URL=https://your-corazon-server.up.railway.app
//   VITE_API_TOKEN=the-same-long-random-string-you-set-as-API_TOKEN-on-the-server
//
// Note: Vite bakes VITE_ variables into the shipped JS bundle at build time.
// Anyone who opens devtools on your deployed site can read this token — it
// keeps random strangers off your API, it is not real security. Fine for a
// personal project; don't reuse this token anywhere sensitive.

const API_URL = import.meta.env.VITE_API_URL;
const API_TOKEN = import.meta.env.VITE_API_TOKEN;

let readFailed = false;
async function request(path, options = {}) {
  const isRead = !options.method || options.method === "GET";
  if (!isRead && readFailed) throw new Error("Writes blocked: a load failed, reload the app");
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_TOKEN}`,
      ...(options.headers || {}),
    },
  });
  } catch (e) { if (isRead) readFailed = true; throw e; }
  if (res.status === 404) return null;
  if (!res.ok && isRead) readFailed = true;
  if (!res.ok) throw new Error(`Storage request failed: ${res.status}`);
  return res.json();
}

window.storage = {
  async get(key) {
    return request(`/storage/${encodeURIComponent(key)}`);
  },
  async set(key, value) {
    return request(`/storage/${encodeURIComponent(key)}`, {
      method: "PUT",
      body: JSON.stringify({ value }),
    });
  },
  async delete(key) {
    return request(`/storage/${encodeURIComponent(key)}`, { method: "DELETE" });
  },
  async list(prefix = "") {
    return request(`/storage?prefix=${encodeURIComponent(prefix)}`);
  },
};
