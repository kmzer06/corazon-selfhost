import { useEffect, useRef, useState } from "react";
import logo from "./assets/corazon-logo.png";
import "./Splash.css";

// Opening screen: black background, the logo starts dark and fills with gold
// from the bottom like liquid filling a cup, then fades into the app.
// Total ≈ 3.6s (0.3s in, 2.3s fill, 0.6s hold, 0.45s fade).
const IN_MS = 300;
const FILL_MS = 2300;
const HOLD_MS = 600;
const FADE_MS = 450;

export default function Splash({ onDone }) {
  const [leaving, setLeaving] = useState(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const visible = reduced ? 600 : IN_MS + FILL_MS + HOLD_MS;
    const t1 = setTimeout(() => setLeaving(true), visible);
    const t2 = setTimeout(() => onDoneRef.current?.(), visible + FADE_MS);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  // The logo PNG's transparency is used as a mask, so only the logo shape gets coloured.
  const mask = { WebkitMaskImage: `url(${logo})`, maskImage: `url(${logo})` };

  return (
    <div className={`cz-splash${leaving ? " cz-out" : ""}`} role="status" aria-label="Loading Corazon">
      <div className="cz-logo">
        <div className="cz-base" style={mask} />
        <div className="cz-fill" style={mask}>
          <div className="cz-liquid">
            <svg className="cz-wave" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 10 Q 25 0 50 10 T 100 10 T 150 10 T 200 10 T 250 10 T 300 10 T 350 10 T 400 10 V 20 H 0 Z" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
