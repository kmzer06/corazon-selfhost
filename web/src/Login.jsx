import { useState } from "react";
import logo from "./assets/logo.png";

const s = {
  page: {
    minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center",
    padding: 24, background: "#0b0b0f", color: "#f2f2f5",
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  },
  card: { width: "100%", maxWidth: 360, display: "flex", flexDirection: "column", gap: 14 },
  logo: { width: 72, height: 72, objectFit: "contain", alignSelf: "center", marginBottom: 4 },
  title: { margin: 0, fontSize: 24, fontWeight: 700, textAlign: "center" },
  sub: { margin: 0, fontSize: 14, color: "#9a9aa5", textAlign: "center" },
  label: { display: "flex", flexDirection: "column", gap: 6, fontSize: 13, color: "#b5b5c0" },
  input: {
    fontSize: 16, padding: "12px 14px", borderRadius: 10, border: "1px solid #2a2a33",
    background: "#15151b", color: "#f2f2f5", outline: "none",
  },
  button: {
    fontSize: 16, fontWeight: 600, padding: "13px 14px", borderRadius: 10, border: "none",
    background: "#e5484d", color: "#fff", cursor: "pointer", marginTop: 4,
  },
  link: {
    background: "none", border: "none", color: "#9a9aa5", fontSize: 14,
    cursor: "pointer", padding: 4, textDecoration: "underline",
  },
  error: {
    margin: 0, fontSize: 14, color: "#ff8a8d", background: "#2a1416",
    padding: "10px 12px", borderRadius: 8,
  },
};

export default function Login({ signupOpen, expired, onSignedIn }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(expired ? "Your session ended — sign in again." : "");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const fn = mode === "login" ? window.auth.login : window.auth.register;
      const { user } = await fn(username, password);
      onSignedIn(user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div style={s.page}>
      <form style={s.card} onSubmit={submit}>
        <img src={logo} alt="" style={s.logo} />
        <h1 style={s.title}>Corazon</h1>
        <p style={s.sub}>{mode === "login" ? "Sign in to your training log" : "Create your account"}</p>

        {error && <p style={s.error} role="alert">{error}</p>}

        <label style={s.label}>
          Username
          <input
            style={s.input} value={username} onChange={(e) => setUsername(e.target.value)}
            autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required
          />
        </label>
        <label style={s.label}>
          Password
          <input
            style={s.input} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={mode === "login" ? undefined : 8} required
          />
        </label>

        <button style={{ ...s.button, opacity: busy ? 0.6 : 1 }} disabled={busy}>
          {busy ? "…" : mode === "login" ? "Sign in" : "Create account"}
        </button>

        {signupOpen && (
          <button
            type="button" style={s.link}
            onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}
          >
            {mode === "login" ? "New here? Create an account" : "Have an account? Sign in"}
          </button>
        )}
      </form>
    </div>
  );
}
