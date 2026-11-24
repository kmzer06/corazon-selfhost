import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/oswald";
import "@fontsource-variable/jetbrains-mono";
import "./index.css";
import "./storage.js";
import App from "./App.jsx";
import Login from "./Login.jsx";
import Splash from "./Splash.jsx";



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
  if (state.status === "loading") return <div className="center-screen" />;
  if (state.status === "error") {
    return (
      <div className="center-screen">
        <span className="label">CAN'T REACH CORAZON</span>
        <button className="secondary-button" onClick={check}>RETRY</button>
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

// Replay the splash when coming back to the app after this long away. Shorter trips
// (checking a message mid-set, switching music) go straight back to the app.
const SPLASH_REPLAY_AFTER_MS = 5 * 60 * 1000;

// The app (and sign-in check) loads underneath while the splash plays on top.
// It plays on every launch, and again when you return after 5+ minutes away.
function Root() {
  const [splashKey, setSplashKey] = useState(1); // 0 = hidden
  const hiddenAt = useRef(null);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt.current = Date.now();
      } else if (hiddenAt.current && Date.now() - hiddenAt.current > SPLASH_REPLAY_AFTER_MS) {
        setSplashKey((k) => Math.abs(k) + 1);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return (
    <>
      <AuthGate />
      {splashKey > 0 && <Splash key={splashKey} onDone={() => setSplashKey(0)} />}
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
