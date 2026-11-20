import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./storage.js";
import App from "./App.jsx";
import Login from "./Login.jsx";
import Splash from "./Splash.jsx";

const center = {
  minHeight: "100dvh", display: "flex", flexDirection: "column", gap: 12,
  alignItems: "center", justifyContent: "center",
  background: "#0b0b0f", color: "#9a9aa5", fontFamily: "system-ui, sans-serif",
};

// Only mounts <App/> once there's a signed-in user, so App's first
// storage reads always run with a valid session.
function AuthGate() {
  const [state, setState] = useState({ status: "loading" });

  const check = () => {
    setState({ status: "loading" });
    window.auth.me()
      .then(({ user, signupOpen }) =>
        setState(user ? { status: "in", user } : { status: "out", signupOpen }))
      .catch(() => setState({ status: "error" }));
  };

  useEffect(() => {
    check();
    const onSignedOut = () =>
      setState((s) => (s.status === "in" ? { status: "out", signupOpen: false, expired: true } : s));
    window.addEventListener("corazon:signed-out", onSignedOut);
    return () => window.removeEventListener("corazon:signed-out", onSignedOut);
  }, []);

  // The splash screen covers start-up, so the loading state is just a black screen.
  if (state.status === "loading") return <div style={{ ...center, background: "#0a0a0a" }} />;
  if (state.status === "error") {
    return (
      <div style={center}>
        <span>Can't reach Corazon.</span>
        <button onClick={check}>Retry</button>
      </div>
    );
  }
  if (state.status === "out") {
    return (
      <Login
        signupOpen={state.signupOpen}
        expired={state.expired}
        onSignedIn={(user) => setState({ status: "in", user })}
      />
    );
  }
  return <App key={state.user.id} user={state.user} onLogout={() => window.auth.logout()} />;
}

// The app (and sign-in check) loads underneath while the splash plays on top.
function Root() {
  const [showSplash, setShowSplash] = useState(true);
  return (
    <>
      <AuthGate />
      {showSplash && <Splash onDone={() => setShowSplash(false)} />}
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
