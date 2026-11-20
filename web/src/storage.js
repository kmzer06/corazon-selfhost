// window.storage (get/set/delete/list) backed by the Corazon API, plus window.auth.
// Auth is an httpOnly session cookie set by /api/auth/login — nothing secret
// is baked into this bundle any more.

const API_URL = import.meta.env.VITE_API_URL || "/api";

let readFailed = false;

function call(path, options = {}) {
  return fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
}

async function request(path, options = {}) {
  const isRead = !options.method || options.method === "GET";
  if (!isRead && readFailed) throw new Error("Writes blocked: a load failed, reload the app");
  let res;
  try {
    res = await call(path, options);
  } catch (e) {
    if (isRead) readFailed = true;
    throw e;
  }
  if (res.status === 401) {
    if (isRead) readFailed = true;
    window.dispatchEvent(new Event("corazon:signed-out"));
    throw new Error("Signed out");
  }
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

async function authPost(path, body) {
  const res = await call(path, { method: "POST", body: JSON.stringify(body || {}) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`);
  return data;
}

window.auth = {
  async me() {
    const res = await call("/auth/me");
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.json(); // { user: {id, username} | null, signupOpen }
  },
  async login(username, password) {
    const data = await authPost("/auth/login", { username, password });
    readFailed = false; // the app remounts and reloads its data after sign-in
    return data;
  },
  async register(username, password) {
    const data = await authPost("/auth/register", { username, password });
    readFailed = false;
    return data;
  },
  async logout() {
    await authPost("/auth/logout").catch(() => {});
    window.location.reload();
  },
  changePassword(currentPassword, newPassword) {
    return authPost("/auth/password", { currentPassword, newPassword });
  },
};
