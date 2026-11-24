import { useState } from "react";
import { motion } from "framer-motion";
import logoGold from "./assets/logo-gold.png";

const EASE = [0.22, 1, 0.36, 1];
const item = { hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } } };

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
    <div className="app">
      <motion.form className="auth" onSubmit={submit} initial="hidden" animate="visible"
        variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.06 } } }}>
        <motion.div className="auth-brand" variants={item}><img className="logo" src={logoGold} alt="Corazon" /></motion.div>
        <motion.div className="auth-heading" variants={item}>
          <h1>{mode === "login" ? "SIGN IN" : "CREATE ACCOUNT"}</h1>
          <p>{mode === "login" ? "Sign in to your training log." : "Pick a username and a password of at least 8 characters."}</p>
        </motion.div>

        {error && (
          <motion.p className="auth-error" role="alert" initial={{ opacity: 0, x: 0 }} animate={{ opacity: 1, x: [0, -6, 6, -5, 5, 0] }}
            transition={{ duration: 0.3 }}>{error}</motion.p>
        )}

        <motion.div className="auth-form" variants={item}>
          <label className="label" htmlFor="username">USERNAME</label>
          <input id="username" className="field" value={username} onChange={(e) => setUsername(e.target.value)}
            autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required />
          <label className="label" htmlFor="password">PASSWORD</label>
          <input id="password" className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "login" ? undefined : 8} required />
          <motion.button className="primary-button" disabled={busy} whileTap={{ scale: 0.97 }}>
            {busy ? "…" : mode === "login" ? "SIGN IN" : "CREATE ACCOUNT"}
          </motion.button>
          {signupOpen && (
            <button type="button" className="text-button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
              {mode === "login" ? "NEW HERE? CREATE AN ACCOUNT" : "HAVE AN ACCOUNT? SIGN IN"}
            </button>
          )}
        </motion.div>
      </motion.form>
    </div>
  );
}
