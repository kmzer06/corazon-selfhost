import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useDragControls } from "framer-motion";
import logoGold from "./assets/logo-gold.png";
import {
  REST_SECONDS, WEEKLY_TARGET, PROGRAM_VERSION,
  EX, EX_BY_ID, CATEGORIES, DEFAULT_PROGRAM, DAY_ORDER,
  STORAGE_KEY, DEFAULT_STATE, loadState, saveState,
  SESSION_STORAGE_KEY, loadSession, saveSession,
  loadFoodDay, saveFoodDay, loadFavorites, saveFavorites, listFoodLogDates,
  fmt1, todayISO, shortDate, mmss,
  incrementFor, repTargetFor, setsFor, isBodyweightPlus, latestBodyweight, effectiveWeight, formatLoad,
  computeWeeklyStreak, totalGymHours, computeTargets, bannerFor, weekSummaries, bestTopSet,
} from "./core.js";

/* ============================== Motion helpers ============================== */
const EASE = [0.22, 1, 0.36, 1];
const KCAL_GOAL = 3000;
const REST_OPTIONS = [60, 90, 120, 150, 180];
const HOLD_MS = 800;

const pageVariants = { hidden: {}, visible: { transition: { staggerChildren: 0.06 } } };
const blockVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

const buzz = (pattern) => { try { navigator.vibrate?.(pattern); } catch { /* not supported */ } };

// 62:47 reads as minutes:seconds; past an hour show H:MM:SS.
const dur = (sec) => sec >= 3600
  ? `${Math.floor(sec / 3600)}:${String(Math.floor((sec % 3600) / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`
  : mmss(sec);

function CountUp({ value, decimals = 0, prefix = "", suffix = "", duration = 0.8 }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const controls = animate(0, value, { duration, ease: EASE, onUpdate: setDisplay });
    return () => controls.stop();
  }, [value, duration]);
  const text = decimals ? display.toFixed(decimals) : Math.round(display).toLocaleString();
  return <>{prefix}{text}{suffix}</>;
}

function Page({ children, className = "" }) {
  return (
    <motion.div className={`page ${className}`} variants={pageVariants} initial="hidden" animate="visible">
      {children}
    </motion.div>
  );
}
function Reveal({ children, className = "" }) {
  return <motion.div className={className} variants={blockVariants}>{children}</motion.div>;
}
function Press({ children, className = "", ...props }) {
  return (
    <motion.button className={className} whileTap={{ scale: 0.97, filter: "brightness(0.88)" }}
      transition={{ duration: 0.1 }} type="button" {...props}>
      {children}
    </motion.button>
  );
}

/* ============================== Icons ============================== */
function Chevron({ direction = "right" }) {
  return (
    <svg className={`chevron chevron-${direction}`} aria-hidden="true" viewBox="0 0 16 16">
      <path d="m6 3.5 4.5 4.5L6 12.5" />
    </svg>
  );
}
function CheckMark({ delay = 0 }) {
  return (
    <motion.svg viewBox="0 0 18 18" initial="hidden" animate="visible" aria-hidden="true">
      <motion.path d="m4.5 9 3 3 6-7" variants={{ hidden: { pathLength: 0 }, visible: { pathLength: 1 } }}
        transition={{ duration: 0.35, delay, ease: EASE }} />
    </motion.svg>
  );
}
function NavIcon({ type }) {
  if (type === "home") return <svg viewBox="0 0 24 24"><path d="m4 10 8-6 8 6v9H8v-6h8v6" /></svg>;
  if (type === "train") return <svg viewBox="0 0 24 24"><path d="M4 9v6m3-8v10m10-10v10m3-8v6M7 12h10M2 11v2m20-2v2" /></svg>;
  if (type === "progress") return <svg viewBox="0 0 24 24"><path d="M5 19V9m7 10V4m7 15v-7" /></svg>;
  return (
    <svg viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
    </svg>
  );
}

/* ============================== Shared pieces ============================== */
function Header({ title, onBack, backLabel, right }) {
  return (
    <header className="screen-header">
      <div className="header-side">
        {onBack && (backLabel
          ? <Press className="header-link" onClick={onBack}>{backLabel}</Press>
          : <Press className="icon-button" onClick={onBack} aria-label="Go back"><Chevron direction="left" /></Press>)}
      </div>
      <h1>{title}</h1>
      <div className="header-side right">{right}</div>
    </header>
  );
}

function RingStat({ value, decimals = 0, prefix = "", suffix = "", text, label, progress, gold = false, onClick }) {
  const Tag = onClick ? motion.button : "div";
  return (
    <Tag className={`ring-stat ${gold ? "ring-stat-gold" : ""}`} onClick={onClick}
      {...(onClick ? { whileTap: { scale: 0.96 }, type: "button" } : {})}>
      <svg viewBox="0 0 88 88" aria-hidden="true">
        <circle className="ring-track" cx="44" cy="44" r="38" />
        <motion.circle className="ring-value" cx="44" cy="44" r="38" pathLength="1"
          initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(0, Math.min(1, progress / 100)) }}
          transition={{ duration: 0.8, ease: EASE }} />
      </svg>
      <strong>{text ?? <CountUp value={value} decimals={decimals} prefix={prefix} suffix={suffix} />}</strong>
      <span>{label}</span>
    </Tag>
  );
}

function ProgressLine({ value, over = false }) {
  return (
    <i className={`progress-track ${over ? "over" : ""}`}>
      <motion.b initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
        transition={{ duration: 0.8, ease: EASE }} />
    </i>
  );
}

// Exercise artwork (public/exercises/<id>.png) with a designed fallback.
function ExArt({ ex, className = "thumb" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [ex?.image]);
  if (!ex?.image || failed) return <div className={`${className} no-image`}>NO<br />IMAGE</div>;
  return <img className={className} src={ex.image} alt="" loading="lazy" onError={() => setFailed(true)} />;
}

// Day banner (public/hero/<day>.png). The art already says the day, so only a pill sits on top.
function Banner({ day, pill, onClick, ...rest }) {
  const [failed, setFailed] = useState(false);
  return (
    <motion.div className="banner" onClick={onClick} role={onClick ? "button" : undefined}
      initial={{ opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1 }}
      whileTap={onClick ? { scale: 0.98 } : undefined} transition={{ duration: 0.45, ease: EASE }} {...rest}>
      {!failed
        ? <img src={bannerFor(day)} alt={`${day} day`} draggable={false} onError={() => setFailed(true)} />
        : <div className="banner-fallback">{day.toUpperCase()}<b>DAY</b></div>}
      {pill && <span className="pill">{pill}</span>}
    </motion.div>
  );
}

function TabBar({ tab, setTab, sessionActive }) {
  const items = [["home", "home", "HOME"], ["train", "train", "TRAIN"], ["progress", "progress", "PROGRESS"], ["settings", "settings", "SETTINGS"]];
  return (
    <nav className="tab-bar" aria-label="Main navigation">
      {items.map(([id, icon, label]) => {
        const active = tab === id;
        return (
          <Press className={active ? "active" : ""} key={id} onClick={() => setTab(id)}>
            {active && <motion.i className="tab-indicator" layoutId="tab-indicator" transition={{ duration: 0.3, ease: EASE }} />}
            {id === "train" && sessionActive && !active && <i className="tab-dot" />}
            <motion.span animate={{ y: active ? -2 : 0 }} transition={{ duration: 0.2, ease: EASE }}>
              <NavIcon type={icon} />
            </motion.span>
            <small>{label}</small>
          </Press>
        );
      })}
    </nav>
  );
}

function Sheet({ open, onClose, title, children }) {
  const drag = useDragControls();
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="sheet-backdrop" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} />
          <motion.div className="sheet" role="dialog"
            initial={{ y: "100%", x: "-50%" }} animate={{ y: 0, x: "-50%" }} exit={{ y: "100%", x: "-50%" }}
            transition={{ duration: 0.4, ease: EASE }}
            drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.8 }}
            onDragEnd={(_, info) => { if (info.offset.y > 120 || info.velocity.y > 600) onClose(); }}>
            <div onPointerDown={(e) => drag.start(e)} style={{ touchAction: "none", paddingTop: 4 }}>
              <div className="sheet-grabber" />
              <div className="sheet-head">
                <h2>{title}</h2>
                <Press className="sheet-close" onClick={onClose}>CLOSE</Press>
              </div>
            </div>
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function ConfirmSheet({ confirm, onClose }) {
  return (
    <Sheet open={!!confirm} onClose={onClose} title={confirm?.title || ""}>
      {confirm && (
        <>
          <p className="body-text">{confirm.message}</p>
          <div className="confirm-actions">
            <Press className={`secondary-button ${confirm.danger ? "danger-button" : "gold-button"}`}
              onClick={() => { onClose(); confirm.onConfirm(); }}>{confirm.confirmLabel}</Press>
            <Press className="text-button" onClick={onClose}>{confirm.cancelLabel || "CANCEL"}</Press>
          </div>
        </>
      )}
    </Sheet>
  );
}

// Builds an SVG path for a small trend chart (viewBox 354 × 144).
function chartPath(values) {
  if (!values.length) return null;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = values.length === 1 ? 177 : 4 + (i / (values.length - 1)) * 346;
    const y = max === min ? 72 : 128 - ((v - min) / span) * 112;
    return [x, y];
  });
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"} ${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L ${pts[pts.length - 1][0].toFixed(1)} 144 L ${pts[0][0].toFixed(1)} 144 Z`;
  return { line, area };
}

function TrendChart({ values, id }) {
  const p = chartPath(values);
  if (!p || values.length < 2) return <div className="chart-empty">LOG MORE SESSIONS TO SEE A TREND</div>;
  return (
    <svg viewBox="0 0 354 144" role="img" aria-label="Trend">
      <defs>
        <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D4AF37" stopOpacity=".16" />
          <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path d={p.area} fill={`url(#area-${id})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.35 }} />
      <motion.path className="chart-line" d={p.line} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: EASE }} />
    </svg>
  );
}

const topWeight = (sets) => Math.max(...sets.map(s => s.weight || 0));
const greeting = (d) => (d.getHours() < 12 ? "GOOD MORNING" : d.getHours() < 18 ? "GOOD AFTERNOON" : "GOOD EVENING");
const dateLine = (d) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", " ·").toUpperCase();

/* ============================== HOME ============================== */
function HomeScreen({ user, state, session, foodKcal, onStart, onResume, onReview, openStreak, openFood }) {
  const now = new Date();
  const { streak, thisWeek, best } = computeWeeklyStreak(state.sessions);
  const bw = latestBodyweight(state);
  const prevBw = state.bodyweightLogs.length > 1 ? state.bodyweightLogs[state.bodyweightLogs.length - 2].weight : null;

  const weekAgo = Date.now() - 7 * 86400000;
  const vol = (from, to) => state.sessions.filter(s => { const t = new Date(s.date).getTime(); return t >= from && t < to; })
    .reduce((a, s) => a + (s.totalVolume || 0), 0);
  const thisVol = vol(weekAgo, Infinity), lastVol = vol(weekAgo - 7 * 86400000, weekAgo);
  const volPct = lastVol > 0 ? Math.round(((thisVol - lastVol) / lastVol) * 100) : null;

  const nextDay = DAY_ORDER[(state.lastDayIndex + 1) % DAY_ORDER.length];
  const lastSession = state.sessions[state.sessions.length - 1];
  const doneToday = !!lastSession && lastSession.date.slice(0, 10) === todayISO();
  const heroDay = session ? session.day : doneToday ? lastSession.day : nextDay;
  const count = state.program[heroDay]?.length || 0;
  const pill = session ? "IN PROGRESS" : doneToday ? `DONE · NEXT: ${nextDay.toUpperCase()}` : `${count} EXERCISES`;

  const hours = totalGymHours(state.sessions);
  const strength = ["incline-machine-press", "hack-squat", "deadlift"].map(id => {
    const h = state.history[id] || [];
    return { id, name: EX_BY_ID[id]?.name, first: h.length ? topWeight(h[0].sets) : null, last: h.length ? topWeight(h[h.length - 1].sets) : null };
  }).filter(s => s.name);

  return (
    <>
      <Header title="HOME" />
      <Page>
        <Reveal className="home-intro">
          <div>
            <span className="label">{dateLine(now)}</span>
            <h1>{greeting(now)}, {user?.username || "ATHLETE"}</h1>
          </div>
          <img className="logo" src={logoGold} alt="Corazon" />
        </Reveal>

        {session && (
          <Reveal>
            <Press className="resume-bar" onClick={onResume}>
              <span>WORKOUT IN PROGRESS · {session.day.toUpperCase()}</span>
              <Chevron />
            </Press>
          </Reveal>
        )}

        <Reveal className="rings-row">
          <RingStat value={Math.min(thisWeek, WEEKLY_TARGET)} suffix={`/${WEEKLY_TARGET}`} label="THIS WEEK"
            progress={(thisWeek / WEEKLY_TARGET) * 100} gold onClick={openStreak} />
          {volPct == null
            ? <RingStat text="—" label="VOLUME" progress={0} />
            : <RingStat value={Math.abs(volPct)} prefix={volPct >= 0 ? "+" : "−"} suffix="%" label="VOLUME"
              progress={lastVol ? (thisVol / lastVol) * 50 : 0} />}
          {bw
            ? <RingStat value={bw} decimals={1} label="BODYWEIGHT" progress={100} />
            : <RingStat text="—" label="BODYWEIGHT" progress={0} />}
        </Reveal>

        <Reveal className="today-block">
          <div className="section-label"><span>{session ? "CURRENT WORKOUT" : doneToday ? "TODAY · COMPLETE" : "TODAY"}</span></div>
          <Banner day={heroDay} pill={pill} onClick={() => session ? onResume() : doneToday ? onReview(lastSession) : onStart(nextDay)} />
          {session
            ? <Press className="primary-button" onClick={onResume}>RESUME WORKOUT</Press>
            : doneToday
              ? <Press className="secondary-button gold-button" onClick={() => onReview(lastSession)}>REVIEW SESSION</Press>
              : <Press className="primary-button" onClick={() => onStart(nextDay)}>START WORKOUT</Press>}
        </Reveal>

        <Reveal className="section">
          <div className="section-label"><span>SIGNALS</span></div>
          <button className="stat-row" type="button" onClick={openStreak}>
            <div><span>WEEKLY STREAK</span><strong><CountUp value={streak} /> WEEKS<small>BEST {best}</small></strong></div>
            <ProgressLine value={(thisWeek / WEEKLY_TARGET) * 100} />
          </button>
          <div className="stat-row">
            <div><span>TIME IN GYM</span><strong><CountUp value={hours} decimals={1} />H<small>{state.sessions.length} SESSIONS</small></strong></div>
            <ProgressLine value={Math.min(100, (state.sessions.length % 20) * 5)} />
          </div>
          <button className="stat-row" type="button" onClick={openFood}>
            <div><span>NUTRITION</span><strong><CountUp value={foodKcal} /><small>/ {KCAL_GOAL.toLocaleString()} KCAL</small></strong></div>
            <ProgressLine value={(foodKcal / KCAL_GOAL) * 100} over={foodKcal > KCAL_GOAL} />
          </button>
          {bw != null && prevBw != null && (
            <div className="stat-row">
              <div><span>BODYWEIGHT CHANGE</span><strong>{bw - prevBw >= 0 ? "+" : "−"}{fmt1(Math.abs(bw - prevBw))} KG<small>LAST ENTRY</small></strong></div>
              <ProgressLine value={50 + (bw - prevBw) * 20} />
            </div>
          )}
        </Reveal>

        <Reveal className="section list">
          <div className="section-label"><span>STRENGTH</span></div>
          {strength.map(s => (
            <div className="row" key={s.id}>
              <span className="row-title">{s.name}</span>
              <span className="row-value">
                {s.last == null ? <small>NO DATA</small> : <>{fmt1(s.first)} → <span className="gold">{fmt1(s.last)}</span><small>KG</small></>}
              </span>
            </div>
          ))}
        </Reveal>
      </Page>
    </>
  );
}

/* ============================== TRAIN ============================== */
function TrainPicker({ state, onStart }) {
  const nextDay = DAY_ORDER[(state.lastDayIndex + 1) % DAY_ORDER.length];
  const others = DAY_ORDER.filter(d => d !== nextDay);
  return (
    <>
      <Header title="TRAIN" />
      <Page>
        <Reveal>
          <div className="section-label"><span>NEXT UP</span></div>
          <Banner day={nextDay} pill={`${state.program[nextDay].length} EXERCISES`} onClick={() => onStart(nextDay)} />
          <Press className="primary-button" style={{ marginTop: 16 }} onClick={() => onStart(nextDay)}>START {nextDay.toUpperCase()}</Press>
        </Reveal>
        <Reveal className="section">
          <div className="section-label"><span>OR PICK A DAY</span></div>
          <div className="banner-list">
            {others.map(d => <Banner key={d} day={d} pill={`${state.program[d].length} EXERCISES`} onClick={() => onStart(d)} />)}
          </div>
        </Reveal>
      </Page>
    </>
  );
}

function Stepper({ value, unit, onMinus, onPlus }) {
  return (
    <div className="stepper">
      <button type="button" onClick={onMinus} aria-label={`Less ${unit}`}>−</button>
      <div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.strong key={value} initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}>{value}</motion.strong>
        </AnimatePresence>
        <small>{unit}</small>
      </div>
      <button type="button" onClick={onPlus} aria-label={`More ${unit}`}>+</button>
    </div>
  );
}

function HoldButton({ disabled, onComplete, label }) {
  const [progress, setProgress] = useState(0);
  const [pulse, setPulse] = useState(false);
  const raf = useRef(null);
  const start = useRef(0);

  const stop = () => { if (raf.current) cancelAnimationFrame(raf.current); raf.current = null; setProgress(0); };
  const tick = () => {
    const p = Math.min((performance.now() - start.current) / HOLD_MS, 1);
    setProgress(p);
    if (p >= 1) {
      raf.current = null;
      setProgress(0);
      setPulse(true);
      setTimeout(() => setPulse(false), 500);
      buzz([30, 40, 60]);
      onComplete();
      return;
    }
    raf.current = requestAnimationFrame(tick);
  };
  const begin = (e) => {
    if (disabled || raf.current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    buzz(10);
    start.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => raf.current && cancelAnimationFrame(raf.current), []);

  return (
    <motion.button type="button" className={`hold-button ${disabled ? "complete" : ""}`}
      animate={{ scale: progress > 0 ? 0.95 : 1 }} transition={{ duration: 0.2, ease: EASE }}
      onPointerDown={begin} onPointerUp={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}>
      <svg viewBox="0 0 184 184" aria-hidden="true">
        <circle className="hold-track" cx="92" cy="92" r="86" />
        <motion.circle className="hold-progress" cx="92" cy="92" r="86" pathLength="1"
          animate={{ pathLength: disabled ? 1 : progress }} transition={{ duration: progress === 0 ? 0.2 : 0 }} />
      </svg>
      <span>{label}</span>
      {pulse && <motion.i className="pulse-ring" initial={{ opacity: 0.7, scale: 0.8 }} animate={{ opacity: 0, scale: 1.3 }}
        transition={{ duration: 0.5, ease: EASE }} />}
    </motion.button>
  );
}

function RestRing({ rest, total, onAdd, onSkip }) {
  return (
    <motion.div className="rest-timer" key="rest" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: EASE }}>
      <svg viewBox="0 0 184 184" aria-hidden="true">
        <circle className="hold-track" cx="92" cy="92" r="86" />
        <motion.circle className="hold-progress" cx="92" cy="92" r="86" pathLength="1"
          animate={{ pathLength: rest / total }} transition={{ duration: 1, ease: "linear" }} />
      </svg>
      <span>REST</span>
      <div className={`rest-count ${rest <= 3 ? "urgent" : ""}`}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.strong key={rest} initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0, scale: rest <= 3 ? [1, 1.06, 1] : 1 }} exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.25, ease: EASE }}>{mmss(Math.max(rest, 0))}</motion.strong>
        </AnimatePresence>
      </div>
      <div className="rest-actions">
        <button type="button" onClick={onAdd}>+15S</button>
        <button type="button" onClick={onSkip}>SKIP</button>
      </div>
    </motion.div>
  );
}

function WorkoutScreen({ state, session, setSession, rest, restTotal, onStartRest, onAddRest, onSkipRest, onFinish, onHome, openDetail }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  const exercises = session.exercises;
  const firstOpen = exercises.findIndex(e => e.sets.some(s => !s.done));
  const idx = Math.min(session.current ?? (firstOpen >= 0 ? firstOpen : 0), exercises.length - 1);
  const item = exercises[idx];
  const ex = EX_BY_ID[item.exerciseId];
  const bw = isBodyweightPlus(ex);
  const targets = computeTargets(item.exerciseId, state.history);
  const activeSet = item.sets.findIndex(s => !s.done);
  const allDone = activeSet === -1;
  const next = exercises[idx + 1] ? EX_BY_ID[exercises[idx + 1].exerciseId] : null;

  const update = (changes) => setSession(s => ({
    ...s, exercises: s.exercises.map((e, i) => i === idx ? { ...e, ...changes } : e),
  }));
  const updateSet = (si, changes) => update({ sets: item.sets.map((s, i) => i === si ? { ...s, ...changes } : s) });
  const goTo = (i) => setSession(s => ({ ...s, current: Math.max(0, Math.min(s.exercises.length - 1, i)) }));

  const logSet = () => {
    if (allDone) return;
    const sets = item.sets.map((s, i) => i === activeSet ? { ...s, done: true } : s);
    const finishedExercise = sets.every(s => s.done);
    setSession(s => {
      const exs = s.exercises.map((e, i) => i === idx ? { ...e, sets } : e);
      let current = idx;
      if (finishedExercise) {
        const nextOpen = exs.findIndex((e, i) => i > idx && e.sets.some(x => !x.done));
        if (nextOpen >= 0) current = nextOpen;
      }
      return { ...s, exercises: exs, current };
    });
    onStartRest();
  };

  const step = (field, dir) => {
    if (allDone) return;
    const s = item.sets[activeSet];
    const value = field === "weight"
      ? Math.max(0, +(s.weight + dir * incrementFor(ex)).toFixed(2))
      : Math.max(0, s.reps + dir);
    // Change the active set and any later sets that still match it, so one tweak sets the rest.
    update({
      sets: item.sets.map((x, i) => (i === activeSet || (i > activeSet && !x.done && x[field] === s[field])) ? { ...x, [field]: value } : x),
    });
  };

  const addSet = () => {
    const last = item.sets[item.sets.length - 1];
    update({ sets: [...item.sets, { weight: last?.weight ?? targets.current ?? 0, reps: last?.reps ?? repTargetFor(ex), done: false }] });
  };
  const removeSet = () => {
    if (item.sets.length <= 1) return;
    const lastOpen = [...item.sets].map((s, i) => [s, i]).reverse().find(([s]) => !s.done);
    if (lastOpen) update({ sets: item.sets.filter((_, i) => i !== lastOpen[1]) });
  };

  const elapsed = Math.floor((now - session.startTime) / 1000);
  const doneCount = (e) => e.sets.filter(s => s.done).length;
  const loadText = (w) => formatLoad(ex, w).replace("kg", " KG");

  return (
    <>
      <Header title={session.day.toUpperCase()} onBack={onHome} backLabel="HOME"
        right={<Press className="header-link" onClick={onFinish}>FINISH</Press>} />
      <Page>
        <Reveal className="workout-top">
          <span className="label">ELAPSED · {idx + 1}/{exercises.length}</span>
          <strong>{mmss(elapsed)}</strong>
        </Reveal>
        <Reveal className="exercise-strip">
          {exercises.map((e, i) => (
            <button key={e.exerciseId} type="button" aria-label={EX_BY_ID[e.exerciseId]?.name} onClick={() => goTo(i)}
              className={i === idx ? "current" : doneCount(e) === e.sets.length ? "done" : ""} />
          ))}
        </Reveal>

        <Reveal>
          <AnimatePresence mode="wait">
            <motion.div key={item.exerciseId} className="exercise-head" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -18 }} transition={{ duration: 0.45, ease: EASE }}>
              <div onClick={() => openDetail(item.exerciseId)} role="button">
                <h1>{ex.name}</h1>
                <p>{targets.current != null ? loadText(targets.current) : "—"} × {repTargetFor(ex)}</p>
                <div className="hint">HIT {repTargetFor(ex)} REPS ON EVERY SET TO MOVE UP</div>
              </div>
              <div onClick={() => openDetail(item.exerciseId)} role="button"><ExArt ex={ex} className="exercise-art" /></div>
            </motion.div>
          </AnimatePresence>
        </Reveal>

        {!item.warmupDone && (
          <Reveal className="warmup">
            <div className="section-label"><span>WARM-UP · 10 REPS · HOW READY?</span>
              <button type="button" className="header-link" onClick={() => update({ warmupDone: true })}>SKIP</button>
            </div>
            <div className="warmup-scale">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => (
                <motion.button key={n} type="button" whileTap={{ scale: 0.9 }} className={item.warmupRating === n ? "on" : ""}
                  onClick={() => update({ warmupRating: n, warmupDone: true })}>{n}</motion.button>
              ))}
            </div>
          </Reveal>
        )}

        <Reveal className="sets-list">
          <div className="sets-heading"><span>SET</span><span /><span>{bw ? "ADDED KG" : "KG"}</span><span>REPS</span></div>
          {item.sets.map((s, i) => {
            const active = i === activeSet;
            return (
              <motion.div key={i} layout className={`set-row ${s.done ? "done" : ""} ${active ? "active" : ""}`}
                transition={{ duration: 0.3, ease: EASE }}>
                <button type="button" className="set-num" aria-label={s.done ? "Undo set" : `Set ${i + 1}`}
                  onClick={() => s.done && updateSet(i, { done: false })}>
                  {s.done ? <CheckMark /> : String(i + 1).padStart(2, "0")}
                </button>
                <span className="bw">{bw ? "BW +" : ""}</span>
                <input type="number" inputMode="decimal" value={s.weight} disabled={s.done}
                  onFocus={(e) => e.target.select()} onChange={(e) => updateSet(i, { weight: parseFloat(e.target.value) || 0 })} />
                <input type="number" inputMode="numeric" value={s.reps} disabled={s.done}
                  onFocus={(e) => e.target.select()} onChange={(e) => updateSet(i, { reps: parseInt(e.target.value, 10) || 0 })} />
              </motion.div>
            );
          })}
          <div className="set-tools">
            <button type="button" className="header-link" onClick={addSet}>+ ADD SET</button>
            <button type="button" className="header-link" style={{ color: "var(--dim)" }} onClick={removeSet}>− REMOVE SET</button>
          </div>
        </Reveal>

        {!allDone && (
          <Reveal className="stepper-row">
            <Stepper value={bw ? `+${fmt1(item.sets[activeSet].weight)}` : fmt1(item.sets[activeSet].weight)} unit={bw ? "ADDED KG" : "KG"}
              onMinus={() => step("weight", -1)} onPlus={() => step("weight", 1)} />
            <Stepper value={item.sets[activeSet].reps} unit="REPS" onMinus={() => step("reps", -1)} onPlus={() => step("reps", 1)} />
          </Reveal>
        )}

        <Reveal className="workout-action">
          <AnimatePresence mode="wait">
            {rest != null
              ? <RestRing key="rest" rest={rest} total={restTotal} onAdd={onAddRest} onSkip={onSkipRest} />
              : (
                <motion.div key="hold" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: EASE }}>
                  <HoldButton disabled={allDone} onComplete={logSet}
                    label={allDone ? <>EXERCISE<br />DONE</> : <>HOLD TO<br />LOG SET</>} />
                </motion.div>
              )}
          </AnimatePresence>
        </Reveal>

        <Reveal className="workout-footer">
          <Press className="icon-button" onClick={() => goTo(idx - 1)} disabled={idx === 0} aria-label="Previous exercise"
            style={{ opacity: idx === 0 ? 0.25 : 1 }}><Chevron direction="left" /></Press>
          <span />
          {next
            ? (
              <Press className="next-exercise" onClick={() => goTo(idx + 1)}>
                <span>NEXT</span>
                <AnimatePresence mode="wait">
                  <motion.strong key={next.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    {next.name}
                  </motion.strong>
                </AnimatePresence>
              </Press>
            )
            : <Press className="header-link" onClick={onFinish}>FINISH WORKOUT</Press>}
        </Reveal>
      </Page>
    </>
  );
}

/* ============================== COMPLETE / ACHIEVEMENT / STREAK ============================== */
function CompleteScreen({ summary, onContinue }) {
  const stats = [
    { label: "DURATION", text: dur(summary.durationSec) },
    { label: "VOLUME", value: summary.volume, suffix: " KG" },
    { label: "SETS", value: summary.sets, suffix: ` / ${summary.totalSets}` },
    { label: "PRS", value: summary.prs.length, suffix: " NEW", pr: summary.prs.length > 0 },
  ];
  return (
    <>
      <Header title="COMPLETE" />
      <Page>
        <Reveal className="complete-heading">
          {[summary.day, "COMPLETE"].map((line, i) => (
            <span className="heading-mask" key={line}>
              <motion.b initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: i * 0.12 }}>{line}</motion.b>
            </span>
          ))}
        </Reveal>
        <div className="summary-list">
          {stats.map((s, i) => (
            <motion.div key={s.label} className={s.pr ? "pr-row" : ""}
              initial={{ opacity: 0, y: 12, backgroundColor: "rgba(224,91,91,0)" }}
              animate={{ opacity: 1, y: 0, backgroundColor: s.pr ? ["rgba(224,91,91,0)", "rgba(224,91,91,0.15)", "rgba(224,91,91,0)"] : "rgba(224,91,91,0)" }}
              transition={{ duration: s.pr ? 0.6 : 0.35, delay: 0.2 + i * 0.06, ease: EASE }}>
              <span>{s.label}</span>
              <strong>{s.text ?? <CountUp value={s.value} suffix={s.suffix} />}</strong>
            </motion.div>
          ))}
        </div>
        {summary.prs.length > 0 && (
          <motion.div className="list" style={{ marginTop: 24 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
            {summary.prs.map(p => (
              <div className="row" key={p.id}>
                <span className="row-title">{p.name}</span>
                <span className="row-value red">{p.text}</span>
              </div>
            ))}
          </motion.div>
        )}
        <motion.div style={{ marginTop: 40 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
          <Press className="secondary-button gold-button" onClick={onContinue}>CONTINUE</Press>
        </motion.div>
      </Page>
    </>
  );
}

function AchievementScreen({ data, onContinue }) {
  useEffect(() => { buzz([40, 60, 40, 60, 120]); }, []);
  const line = data.isRecord
    ? (data.week > 1 ? "New personal best streak." : "First week down. Keep it going.")
    : data.week === data.best
      ? "That ties your best streak. One more week beats it."
      : `Your best is ${data.best} weeks — ${data.best - data.week + 1} more to beat it.`;
  return (
    <>
      <div style={{ height: 44 }} />
      <Page className="achievement-content">
        <div className="achievement-heading">
          <motion.div className="label" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>ACHIEVEMENT UNLOCKED</motion.div>
          <motion.h1 initial={{ opacity: 0, scale: 1.1 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease: EASE }}>
            WEEK {data.week}<br />COMPLETE
          </motion.h1>
        </div>
        <div className="achievement-dots">
          {[0, 1, 2, 3, 4].map(d => (
            <motion.i key={d} initial={{ backgroundColor: "#262626" }} animate={{ backgroundColor: "#D4AF37" }}
              transition={{ duration: 0.2, delay: 0.35 + d * 0.12 }} />
          ))}
        </div>
        <motion.p className="best-streak" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 1.05, ease: EASE }}>{line}</motion.p>
        <motion.div style={{ marginTop: 56 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}>
          <Press className="primary-button" onClick={onContinue}>CONTINUE</Press>
        </motion.div>
      </Page>
    </>
  );
}

function StreakScreen({ state, onBack }) {
  const { streak, thisWeek, best } = computeWeeklyStreak(state.sessions);
  const weeks = weekSummaries(state.sessions).slice(0, 26);
  const fmtRange = (start) => {
    const end = new Date(start); end.setDate(end.getDate() + 6);
    const f = (d) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).toUpperCase();
    return `${f(start)} — ${f(end)}`;
  };
  return (
    <>
      <Header title="STREAK" onBack={onBack} />
      <Page>
        <Reveal className="streak-stats">
          <div><span className="label">CURRENT STREAK</span><strong><CountUp value={streak} /> <small>WEEKS</small></strong></div>
          <div className="muted-line"><span className="label">BEST STREAK</span><strong><CountUp value={best} /> <small>WEEKS</small></strong></div>
        </Reveal>
        <Reveal className="section">
          <div className="section-label"><span>THIS WEEK</span><span className="gold">{Math.min(thisWeek, WEEKLY_TARGET)} / {WEEKLY_TARGET}</span></div>
          <div className="week-dots">
            {Array.from({ length: WEEKLY_TARGET }).map((_, i) => <i key={i} className={i < thisWeek ? "on" : ""} />)}
          </div>
        </Reveal>
        <Reveal className="section">
          <div className="section-label"><span>WEEKS</span><span>{WEEKLY_TARGET} DAYS = COMPLETE</span></div>
          {weeks.length === 0 && <div className="empty">NO SESSIONS YET</div>}
          {weeks.map((w, i) => (
            <motion.div key={w.start.getTime()} className={`week-row ${w.complete ? "" : "incomplete"}`}
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.15 + i * 0.05, ease: EASE }}>
              <svg viewBox="0 0 20 20">
                <circle cx="10" cy="10" r="9" />
                {w.complete && <motion.path d="m5.5 10 3 3 6-7" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                  transition={{ duration: 0.35, delay: 0.25 + i * 0.05, ease: EASE }} />}
              </svg>
              <div><strong>{w.complete ? "COMPLETE" : "INCOMPLETE"}</strong><span>{fmtRange(w.start)}</span></div>
              <p>{w.days} / {WEEKLY_TARGET}</p>
            </motion.div>
          ))}
        </Reveal>
      </Page>
    </>
  );
}

/* ============================== PROGRESS ============================== */
function Segmented({ options, value, onChange }) {
  return (
    <div className="segmented">
      {options.map(o => (
        <button key={o} type="button" className={value === o ? "active" : ""} onClick={() => onChange(o)}>
          {value === o && <motion.i className="seg-bg" layoutId="seg-bg" transition={{ duration: 0.3, ease: EASE }} />}
          <span>{o}</span>
        </button>
      ))}
    </div>
  );
}

function ExerciseProgress({ state }) {
  const options = EX.filter(e => state.history[e.id]?.length).sort((a, b) => a.name.localeCompare(b.name));
  const [id, setId] = useState(options[0]?.id);
  const selected = options.find(o => o.id === id) ? id : options[0]?.id;
  if (!selected) return <div className="empty">FINISH A WORKOUT TO SEE PROGRESS</div>;
  const ex = EX_BY_ID[selected];
  const hist = state.history[selected];
  const tops = hist.map(h => topWeight(h.sets));
  const last = hist[hist.length - 1];
  const lastTop = tops[tops.length - 1];
  const lastReps = Math.max(...last.sets.filter(s => (s.weight || 0) === lastTop).map(s => s.reps));
  const prIdx = tops.indexOf(Math.max(...tops));
  const prReps = Math.max(...hist[prIdx].sets.filter(s => (s.weight || 0) === tops[prIdx]).map(s => s.reps));
  const gain = lastTop - tops[0];
  const bw = isBodyweightPlus(ex);
  return (
    <>
      <Reveal className="section">
        <label className="exercise-picker">
          <span className="label">EXERCISE</span>
          <select value={selected} onChange={(e) => setId(e.target.value)}>
            {options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
      </Reveal>
      <AnimatePresence mode="wait">
        <motion.div key={selected} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          <div className="top-set">
            <span className="label">{bw ? "CURRENT ADDED LOAD" : "CURRENT TOP SET"}</span>
            <h1>{bw && "+"}<CountUp value={lastTop} decimals={lastTop % 1 ? 1 : 0} /><small>KG × {lastReps}</small></h1>
            <p>{gain >= 0 ? "+" : "−"}{fmt1(Math.abs(gain))} KG SINCE {shortDate(hist[0].date).toUpperCase()}</p>
          </div>
          <div className="chart-block">
            <div className="section-label"><span>TOP SET TREND</span><span>{hist.length} SESSIONS</span></div>
            <TrendChart values={tops} id={selected} />
          </div>
          <div className="record-row"><i>PR</i><span>PERSONAL RECORD</span><strong>{formatLoad(ex, tops[prIdx]).toUpperCase()} × {prReps}</strong></div>
          <div className="section list">
            <div className="section-label"><span>LAST 5 SESSIONS</span><span>TOP SET</span></div>
            {[...hist].reverse().slice(0, 5).map((h, i) => {
              const t = topWeight(h.sets);
              const r = Math.max(...h.sets.filter(s => (s.weight || 0) === t).map(s => s.reps));
              return (
                <div className="row" key={h.date + i}>
                  <span className="mono" style={{ fontSize: 12 }}>{shortDate(h.date).toUpperCase()}{hist.length - 1 - i === prIdx && <b className="pr-tag">PR</b>}</span>
                  <span className="row-value">{formatLoad(ex, t).toUpperCase()} × {r}</span>
                </div>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </>
  );
}

function SessionsList({ state, openSession, openManual }) {
  const sessions = [...state.sessions].reverse();
  return (
    <Reveal className="section list">
      <div className="section-label"><span>{sessions.length} SESSIONS</span>
        <button type="button" className="header-link" onClick={openManual}>+ LOG PAST</button>
      </div>
      {sessions.length === 0 && <div className="empty">NO SESSIONS YET</div>}
      {sessions.slice(0, 60).map((s, i) => (
        <motion.button key={s.id} type="button" className="row with-chevron" onClick={() => openSession(s.id)}
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: Math.min(i, 10) * 0.04, ease: EASE }}>
          <span><span className="row-title">{s.day.toUpperCase()}</span>
            <span className="row-sub">{new Date(s.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).toUpperCase()} · {dur(s.durationSec || 0)}</span></span>
          <span className="row-value">{(s.totalVolume || 0).toLocaleString()}<small>KG</small></span>
          <Chevron />
        </motion.button>
      ))}
    </Reveal>
  );
}

function BodyProgress({ state, onLog, onDelete }) {
  const [weight, setWeight] = useState("");
  const logs = state.bodyweightLogs;
  const current = logs.length ? logs[logs.length - 1].weight : null;
  const first = logs.length ? logs[0].weight : null;
  return (
    <>
      <Reveal className="top-set">
        <span className="label">BODYWEIGHT</span>
        <h1>{current != null ? <CountUp value={current} decimals={1} /> : "—"}<small>KG</small></h1>
        {current != null && logs.length > 1 && <p>{current - first >= 0 ? "+" : "−"}{fmt1(Math.abs(current - first))} KG SINCE {shortDate(logs[0].date).toUpperCase()}</p>}
      </Reveal>
      <Reveal className="chart-block">
        <div className="section-label"><span>TREND</span><span>{logs.length} ENTRIES</span></div>
        <TrendChart values={logs.map(l => l.weight)} id="body" />
      </Reveal>
      <Reveal className="section">
        <form className="log-input" onSubmit={(e) => { e.preventDefault(); const w = parseFloat(weight); if (w > 0) { onLog(w); setWeight(""); buzz(20); } }}>
          <input className="field mono" type="number" inputMode="decimal" step="0.1" placeholder="WEIGHT KG" value={weight} onChange={(e) => setWeight(e.target.value)} />
          <Press className="primary-button" type="submit" disabled={!weight}>LOG</Press>
        </form>
      </Reveal>
      <Reveal className="section list">
        <div className="section-label"><span>RECENT</span></div>
        {[...logs].map((l, i) => ({ ...l, i })).reverse().slice(0, 12).map(l => (
          <div className="row" key={l.date + l.i}>
            <span className="mono" style={{ fontSize: 12 }}>{shortDate(l.date).toUpperCase()}</span>
            <span className="row-actions"><span className="row-value">{fmt1(l.weight)}<small>KG</small></span>
              <button type="button" className="mini-action" aria-label="Delete entry" onClick={() => onDelete(l.i)}>×</button></span>
          </div>
        ))}
      </Reveal>
    </>
  );
}

function ProgressScreen({ state, openSession, openManual, onLogWeight, onDeleteWeight }) {
  const [view, setView] = useState("EXERCISE");
  return (
    <>
      <Header title="PROGRESS" />
      <Page>
        <Reveal><Segmented options={["EXERCISE", "SESSIONS", "BODY"]} value={view} onChange={setView} /></Reveal>
        {view === "EXERCISE" && <ExerciseProgress state={state} />}
        {view === "SESSIONS" && <SessionsList state={state} openSession={openSession} openManual={openManual} />}
        {view === "BODY" && <BodyProgress state={state} onLog={onLogWeight} onDelete={onDeleteWeight} />}
      </Page>
    </>
  );
}

function SessionScreen({ session, onBack, onDelete }) {
  if (!session) return <><Header title="SESSION" onBack={onBack} /><div className="empty">SESSION NOT FOUND</div></>;
  return (
    <>
      <Header title="SESSION" onBack={onBack} />
      <Page>
        <Reveal className="complete-heading" >
          <span className="heading-mask"><b>{session.day}</b></span>
          <span className="label">{new Date(session.date).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).toUpperCase()}</span>
        </Reveal>
        <Reveal className="summary-list">
          <div><span>DURATION</span><strong>{dur(session.durationSec || 0)}</strong></div>
          <div><span>VOLUME</span><strong>{(session.totalVolume || 0).toLocaleString()} KG</strong></div>
          <div><span>SETS</span><strong>{session.totalSets || 0}</strong></div>
        </Reveal>
        <Reveal className="section list">
          <div className="section-label"><span>EXERCISES</span></div>
          {(!session.loggedExercises || session.loggedExercises.length === 0) && <div className="empty">NO SETS LOGGED — ADDED MANUALLY</div>}
          {(session.loggedExercises || []).map((item, i) => {
            const ex = EX_BY_ID[item.exerciseId];
            if (!ex) return null;
            return (
              <div className="row with-thumb" key={i} style={{ gridTemplateColumns: "56px 1fr" }}>
                <ExArt ex={ex} />
                <span><span className="row-title">{ex.name}</span>
                  <span className="row-sub">{item.sets.map(s => `${formatLoad(ex, s.weight).toUpperCase()}×${s.reps}`).join("  ·  ")}</span>
                  {item.warmupRating != null && <span className="row-sub dim">WARM-UP {item.warmupRating}/9</span>}</span>
              </div>
            );
          })}
        </Reveal>
        <Reveal className="section">
          <Press className="text-button red" onClick={() => onDelete(session)}>DELETE SESSION</Press>
        </Reveal>
      </Page>
    </>
  );
}

/* ============================== SETTINGS / PLANS ============================== */
function SettingsScreen({ user, state, foodKcal, openPlans, openFood, openStreak, cycleRest, onLogout, onReset }) {
  const name = user?.username || "ATHLETE";
  const { streak } = computeWeeklyStreak(state.sessions);
  const rows = [
    ["PLANS", DAY_ORDER.join(" / "), openPlans],
    ["NUTRITION", `${foodKcal.toLocaleString()} / ${KCAL_GOAL.toLocaleString()} KCAL TODAY`, openFood],
    ["STREAK", `${streak} WEEKS`, openStreak],
    ["REST TIMER", `${mmss(state.restSeconds || REST_SECONDS)} · TAP TO CHANGE`, cycleRest],
  ];
  return (
    <>
      <Header title="SETTINGS" />
      <Page>
        <Reveal className="profile-block">
          <div className="avatar">{name.slice(0, 2).toUpperCase()}</div>
          <h1>{name}</h1>
          <p className="label">SIGNED IN · {state.sessions.length} SESSIONS</p>
        </Reveal>
        <Reveal className="list" >
          {rows.map(([title, sub, onClick]) => (
            <Press className="row with-chevron" key={title} onClick={onClick}>
              <span><span className="row-title">{title}</span><span className="row-sub">{sub}</span></span>
              <span />
              <Chevron />
            </Press>
          ))}
          <Press className="row with-chevron logout-row" onClick={onLogout}>
            <span><span className="row-title">LOG OUT</span><span className="row-sub">SIGN OUT ON THIS DEVICE</span></span>
            <span />
            <Chevron />
          </Press>
        </Reveal>
        <Reveal className="section">
          <Press className="text-button red" onClick={onReset}>RESET ALL DATA</Press>
        </Reveal>
      </Page>
    </>
  );
}

function PlansScreen({ state, onBack, openDay, onReset }) {
  return (
    <>
      <Header title="PLANS" onBack={onBack} />
      <Page>
        <Reveal className="banner-list">
          {DAY_ORDER.map(d => <Banner key={d} day={d} pill={`${state.program[d].length} EXERCISES`} onClick={() => openDay(d)} />)}
        </Reveal>
        <Reveal className="section">
          <Press className="text-button" onClick={onReset}>RESET TO DEFAULT</Press>
        </Reveal>
      </Page>
    </>
  );
}

function DayScreen({ day, state, onBack, openDetail, onMove, onRemove, openPicker }) {
  const [editing, setEditing] = useState(false);
  const ids = state.program[day].filter(id => EX_BY_ID[id]);
  return (
    <>
      <Header title={day.toUpperCase()} onBack={onBack}
        right={<Press className="header-link" onClick={() => setEditing(e => !e)}>{editing ? "DONE" : "EDIT"}</Press>} />
      <Page>
        <Reveal><Banner day={day} pill={`${ids.length} EXERCISES`} /></Reveal>
        <Reveal className="section list">
          <div className="section-label"><span>EXERCISES</span><span>SETS × REPS</span></div>
          {ids.length === 0 && <div className="empty">NO EXERCISES — TAP EDIT TO ADD</div>}
          {ids.map((id, i) => {
            const ex = EX_BY_ID[id];
            const sub = `${setsFor(ex)} × ${repTargetFor(ex)} · ${ex.primary.toUpperCase()}`;
            return editing ? (
              <motion.div layout key={id} className="row edit-row" transition={{ duration: 0.3, ease: EASE }}>
                <div className="reorder">
                  <button type="button" disabled={i === 0} onClick={() => onMove(day, i, -1)} aria-label="Move up">▲</button>
                  <button type="button" disabled={i === ids.length - 1} onClick={() => onMove(day, i, 1)} aria-label="Move down">▼</button>
                </div>
                <ExArt ex={ex} />
                <span><span className="row-title">{ex.name}</span><span className="row-sub">{sub}</span></span>
                <button type="button" className="mini-action" style={{ color: "var(--red)" }} onClick={() => onRemove(day, id)} aria-label="Remove">×</button>
              </motion.div>
            ) : (
              <motion.button layout key={id} type="button" className="row with-thumb" onClick={() => openDetail(id)} transition={{ duration: 0.3, ease: EASE }}>
                <ExArt ex={ex} />
                <span><span className="row-title">{ex.name}</span><span className="row-sub">{sub}</span></span>
                <Chevron />
              </motion.button>
            );
          })}
        </Reveal>
        {editing && (
          <Reveal className="section">
            <Press className="secondary-button gold-button" onClick={() => openPicker(day)}>+ ADD EXERCISE</Press>
          </Reveal>
        )}
      </Page>
    </>
  );
}

/* ============================== SHEETS ============================== */
function ExerciseDetailSheet({ id, history, onClose, onOpen }) {
  const ex = id ? EX_BY_ID[id] : null;
  const hist = ex ? history[id] || [] : [];
  const last = hist[hist.length - 1];
  return (
    <Sheet open={!!ex} onClose={onClose} title="EXERCISE">
      {ex && (
        <AnimatePresence mode="wait">
          <motion.div key={id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <ExArt ex={ex} className="detail-art" />
            <div className="detail-title">{ex.name}</div>
            <div className="row-sub">{[ex.primary, ...ex.secondary].join(" · ").toUpperCase()}</div>
            <div className="row-sub gold">{setsFor(ex)} SETS × {repTargetFor(ex)} REPS{isBodyweightPlus(ex) ? " · BODYWEIGHT + ADDED LOAD" : ""}</div>
            <div className="section">
              <div className="section-label"><span>FORM GUIDE</span></div>
              <p className="body-text" style={{ marginTop: 0 }}>{ex.form}</p>
            </div>
            {last && (
              <div className="section list">
                <div className="row">
                  <span className="label">RECENT TOP SET</span>
                  <span className="row-value">{formatLoad(ex, topWeight(last.sets)).toUpperCase()} × {Math.max(...last.sets.map(s => s.reps))}<small>{shortDate(last.date).toUpperCase()}</small></span>
                </div>
              </div>
            )}
            {ex.alts?.some(a => EX_BY_ID[a]) && (
              <div className="section list">
                <div className="section-label"><span>ALTERNATIVES</span></div>
                {ex.alts.filter(a => EX_BY_ID[a]).map(a => (
                  <button key={a} type="button" className="row with-thumb" onClick={() => onOpen(a)}>
                    <ExArt ex={EX_BY_ID[a]} />
                    <span className="row-title">{EX_BY_ID[a].name}</span>
                    <Chevron />
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      )}
    </Sheet>
  );
}

function ExercisePickerSheet({ day, program, onAdd, onClose }) {
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const existing = day ? program[day] : [];
  const list = EX.filter(e => (cat === "All" || e.category === cat) && e.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Sheet open={!!day} onClose={onClose} title="ADD EXERCISE">
      <input className="field" placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="chips">
        {["All", ...CATEGORIES].map(c => <button key={c} type="button" className={cat === c ? "active" : ""} onClick={() => setCat(c)}>{c.toUpperCase()}</button>)}
      </div>
      <div className="list" style={{ marginTop: 12 }}>
        {list.map(ex => {
          const added = existing.includes(ex.id);
          return (
            <div className="row with-thumb" key={ex.id} style={{ gridTemplateColumns: "56px 1fr auto" }}>
              <ExArt ex={ex} />
              <span><span className="row-title">{ex.name}</span><span className="row-sub">{ex.primary.toUpperCase()}</span></span>
              <motion.button type="button" whileTap={{ scale: 0.9 }} className={`mini-action ${added ? "on" : ""}`} disabled={added}
                onClick={() => { onAdd(day, ex.id); buzz(10); }} aria-label={added ? "Added" : "Add"}>{added ? "✓" : "+"}</motion.button>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

function shiftDateISO(iso, days) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function dayLabel(iso) {
  if (iso === todayISO()) return "TODAY";
  if (iso === shiftDateISO(todayISO(), -1)) return "YESTERDAY";
  return new Date(iso + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).toUpperCase();
}

function FoodSheet({ open, onClose, onChanged }) {
  const [date, setDate] = useState(todayISO());
  const [entries, setEntries] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [form, setForm] = useState({ name: "", kcal: "", protein: "", carbs: "", fat: "" });
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);

  useEffect(() => { if (open) loadFoodDay(date).then(setEntries); }, [date, open]);
  useEffect(() => { if (open) { loadFavorites().then(setFavorites); setDate(todayISO()); } }, [open]);

  const persist = async (d, list) => { await saveFoodDay(d, list); if (d === date) setEntries(list); onChanged(); };
  const add = async (e) => {
    e.preventDefault();
    const k = parseInt(form.kcal, 10);
    if (!form.name.trim() || !k) return;
    await persist(date, [...entries, {
      id: Date.now(), name: form.name.trim(), kcal: k, protein: parseFloat(form.protein) || 0,
      carbs: parseFloat(form.carbs) || 0, fat: parseFloat(form.fat) || 0, time: new Date().toISOString(),
    }]);
    setForm({ name: "", kcal: "", protein: "", carbs: "", fat: "" });
    buzz(15);
  };
  const isFav = (item) => favorites.some(f => f.name.toLowerCase() === item.name.toLowerCase());
  const toggleFav = async (item) => {
    const list = isFav(item) ? favorites.filter(f => f.name.toLowerCase() !== item.name.toLowerCase())
      : [...favorites, { id: Date.now(), name: item.name, kcal: item.kcal, protein: item.protein || 0, carbs: item.carbs || 0, fat: item.fat || 0 }];
    setFavorites(list);
    await saveFavorites(list);
  };
  const logAgain = async (item) => {
    const today = todayISO();
    const current = today === date ? entries : await loadFoodDay(today);
    await persist(today, [...current, { id: Date.now(), name: item.name, kcal: item.kcal, protein: item.protein || 0, carbs: item.carbs || 0, fat: item.fat || 0, time: new Date().toISOString() }]);
    buzz(15);
  };
  const search = async (q) => {
    setQuery(q);
    if (!q.trim()) { setResults(null); return; }
    const found = [];
    for (const d of await listFoodLogDates()) {
      (await loadFoodDay(d)).forEach(e => { if (e.name.toLowerCase().includes(q.trim().toLowerCase())) found.push({ ...e, date: d }); });
      if (found.length >= 30) break;
    }
    setResults(found.slice(0, 30));
  };

  const total = entries.reduce((a, e) => a + (e.kcal || 0), 0);
  const sum = (k) => Math.round(entries.reduce((a, e) => a + (e[k] || 0), 0));
  const isToday = date === todayISO();
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const Entry = ({ item, showDate, canDelete }) => (
    <div className="row">
      <span><span className="row-title" style={{ fontFamily: "Inter", fontSize: 15 }}>{item.name}</span>
        <span className="row-sub">{item.kcal} KCAL · P{Math.round(item.protein || 0)} C{Math.round(item.carbs || 0)} F{Math.round(item.fat || 0)}{showDate ? ` · ${shortDate(item.date).toUpperCase()}` : ""}</span></span>
      <span className="row-actions">
        <button type="button" className={`mini-action ${isFav(item) ? "on" : ""}`} onClick={() => toggleFav(item)} aria-label="Favourite">★</button>
        <button type="button" className="mini-action" onClick={() => logAgain(item)} aria-label="Log again today">↺</button>
        {canDelete && <button type="button" className="mini-action" onClick={() => persist(date, entries.filter(e => e.id !== item.id))} aria-label="Delete">×</button>}
      </span>
    </div>
  );

  return (
    <Sheet open={open} onClose={onClose} title="NUTRITION">
      <div className="day-nav">
        <button type="button" onClick={() => setDate(shiftDateISO(date, -1))} aria-label="Previous day"><Chevron direction="left" /></button>
        <span>{dayLabel(date)}</span>
        <button type="button" disabled={isToday} onClick={() => setDate(shiftDateISO(date, 1))} aria-label="Next day"><Chevron /></button>
      </div>
      <div className="section" style={{ marginTop: 16 }}>
        <div className="food-total"><strong>{total.toLocaleString()}<small>/ {KCAL_GOAL.toLocaleString()} KCAL</small></strong></div>
        <ProgressLine value={(total / KCAL_GOAL) * 100} over={total > KCAL_GOAL} />
        <div className="macro-line"><span>PROTEIN {sum("protein")}G</span><span>CARBS {sum("carbs")}G</span><span>FAT {sum("fat")}G</span></div>
      </div>
      <form className="section" onSubmit={add}>
        <div className="section-label"><span>ADD ENTRY</span></div>
        <input className="field" placeholder="Food name" value={form.name} onChange={set("name")} />
        <div className="field-grid">
          <input className="field mono" type="number" inputMode="numeric" placeholder="KCAL" value={form.kcal} onChange={set("kcal")} />
          <input className="field mono" type="number" inputMode="decimal" placeholder="PROTEIN G" value={form.protein} onChange={set("protein")} />
          <input className="field mono" type="number" inputMode="decimal" placeholder="CARBS G" value={form.carbs} onChange={set("carbs")} />
          <input className="field mono" type="number" inputMode="decimal" placeholder="FAT G" value={form.fat} onChange={set("fat")} />
        </div>
        <Press className="primary-button" type="submit" style={{ marginTop: 16 }} disabled={!form.name.trim() || !form.kcal}>ADD</Press>
      </form>
      <div className="section list">
        <div className="section-label"><span>ENTRIES</span><span>{entries.length}</span></div>
        {entries.length === 0 && <div className="empty">NOTHING LOGGED THIS DAY</div>}
        {entries.map(e => <Entry key={e.id} item={e} canDelete />)}
      </div>
      {favorites.length > 0 && (
        <div className="section list">
          <div className="section-label"><span>FAVOURITES</span></div>
          {favorites.map(f => <Entry key={f.id} item={f} />)}
        </div>
      )}
      <div className="section">
        <div className="section-label"><span>SEARCH PAST ENTRIES</span></div>
        <input className="field" placeholder="Search by food name" value={query} onChange={(e) => search(e.target.value)} />
        <div className="list">
          {results && results.length === 0 && <div className="empty">NO MATCHES</div>}
          {results && results.map((r, i) => <Entry key={r.id + "-" + i} item={r} showDate />)}
        </div>
      </div>
    </Sheet>
  );
}

function ManualSessionSheet({ open, onClose, onAdd }) {
  const [day, setDay] = useState(DAY_ORDER[0]);
  const [date, setDate] = useState(todayISO());
  const [minutes, setMinutes] = useState("60");
  const [volume, setVolume] = useState("");
  return (
    <Sheet open={open} onClose={onClose} title="LOG PAST WORKOUT">
      <p className="body-text" style={{ marginTop: 0 }}>For sessions you did before tracking them here. Counts toward streak, hours and volume, without individual sets.</p>
      <form onSubmit={(e) => { e.preventDefault(); onAdd(day, date, parseFloat(minutes) || 0, parseFloat(volume) || 0); setVolume(""); onClose(); }}>
        <div className="field-grid" style={{ marginTop: 8 }}>
          <select className="field" value={day} onChange={(e) => setDay(e.target.value)}>{DAY_ORDER.map(d => <option key={d}>{d}</option>)}</select>
          <input className="field mono" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />
          <input className="field mono" type="number" inputMode="numeric" placeholder="MINUTES" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          <input className="field mono" type="number" inputMode="numeric" placeholder="VOLUME KG" value={volume} onChange={(e) => setVolume(e.target.value)} />
        </div>
        <Press className="primary-button" type="submit" style={{ marginTop: 24 }}>ADD SESSION</Press>
      </form>
    </Sheet>
  );
}

/* ============================== ROOT ============================== */
export default function CorazonApp({ user, onLogout }) {
  const [state, setState] = useState(DEFAULT_STATE);
  const [loaded, setLoaded] = useState(false);
  const [session, setSession] = useState(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [tab, setTabState] = useState("home");
  const [stack, setStack] = useState([]);           // pushed screens on top of the current tab
  const [nav, setNav] = useState({ kind: "tab", dir: 1 });
  const [rest, setRest] = useState(null);
  const [restTotal, setRestTotal] = useState(REST_SECONDS);
  const [detailId, setDetailId] = useState(null);
  const [pickerDay, setPickerDay] = useState(null);
  const [foodOpen, setFoodOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [foodKcal, setFoodKcal] = useState(0);
  const [foodKey, setFoodKey] = useState(0);
  const wakeLock = useRef(null);

  useEffect(() => { loadState().then(s => { setState(s); setLoaded(true); }); }, []);
  useEffect(() => { if (loaded) saveState(state); }, [state, loaded]);
  useEffect(() => { loadSession().then(s => { if (s) setSession(s); setSessionLoaded(true); }); }, []);
  useEffect(() => { if (sessionLoaded) saveSession(session); }, [session, sessionLoaded]);
  useEffect(() => {
    let cancelled = false;
    loadFoodDay(todayISO()).then(list => { if (!cancelled) setFoodKcal(list.reduce((a, e) => a + (e.kcal || 0), 0)); });
    return () => { cancelled = true; };
  }, [foodKey]);

  // Keep the screen awake mid-workout (falls back silently where unsupported).
  useEffect(() => {
    const acquire = async () => { try { if (session && "wakeLock" in navigator) wakeLock.current = await navigator.wakeLock.request("screen"); } catch { /* unsupported */ } };
    if (session) acquire();
    else if (wakeLock.current) { wakeLock.current.release().catch(() => {}); wakeLock.current = null; }
    const onVisible = () => { if (document.visibilityState === "visible" && session) acquire(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [session]);

  // Rest countdown.
  useEffect(() => {
    if (rest == null) return;
    if (rest <= 0) {
      buzz([200, 100, 200]);
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator(); osc.frequency.value = 880; osc.connect(ctx.destination);
        osc.start(); osc.stop(ctx.currentTime + 0.2);
      } catch { /* no audio */ }
      setRest(null);
      return;
    }
    const t = setTimeout(() => setRest(r => (r == null ? null : r - 1)), 1000);
    return () => clearTimeout(t);
  }, [rest]);

  /* ---------- navigation ---------- */
  const setTab = (t) => { setNav({ kind: "tab", dir: 1 }); setStack([]); setTabState(t); window.scrollTo(0, 0); };
  const push = (route) => { setNav({ kind: "push", dir: 1 }); setStack(s => [...s, route]); window.scrollTo(0, 0); };
  const pop = () => { setNav({ kind: "push", dir: -1 }); setStack(s => s.slice(0, -1)); window.scrollTo(0, 0); };
  const resetTo = (t) => { setNav({ kind: "push", dir: -1 }); setStack([]); setTabState(t); window.scrollTo(0, 0); };

  /* ---------- workout ---------- */
  const restLength = state.restSeconds || REST_SECONDS;
  const startWorkout = (day) => {
    if (session) { setTab("train"); return; }
    const exercises = state.program[day].filter(id => EX_BY_ID[id]).map(id => {
      const ex = EX_BY_ID[id];
      const t = computeTargets(id, state.history);
      const w = t.current ?? (isBodyweightPlus(ex) ? 0 : ex.region === "lower" ? 40 : 20);
      return { exerciseId: id, warmupDone: false, warmupRating: null, sets: Array.from({ length: setsFor(ex) }, () => ({ weight: w, reps: t.suggestedReps, done: false })) };
    });
    if (!exercises.length) return;
    buzz(20);
    setSession({ day, startTime: Date.now(), exercises, current: 0 });
    setTab("train");
  };

  const finishSession = () => {
    const now = new Date();
    const sessionId = now.getTime();
    const durationSec = Math.round((now.getTime() - session.startTime) / 1000);
    const bodyweight = latestBodyweight(state);
    const logged = [];
    const prs = [];
    const newHistory = { ...state.history };
    session.exercises.forEach(item => {
      const done = item.sets.filter(s => s.done);
      if (!done.length) return;
      const ex = EX_BY_ID[item.exerciseId];
      const t = computeTargets(item.exerciseId, state.history);
      const top = topWeight(done);
      const allHit = done.every(s => s.reps >= repTargetFor(ex));
      const targetMet = t.current == null ? allHit : top >= t.current && allHit;
      const prevBest = bestTopSet(state.history, item.exerciseId);
      if (prevBest != null && top > prevBest) prs.push({ id: item.exerciseId, name: ex.name, text: `${formatLoad(ex, top).toUpperCase()}` });
      const sets = done.map(s => ({ weight: s.weight, reps: s.reps }));
      newHistory[item.exerciseId] = [...(newHistory[item.exerciseId] || []), { date: now.toISOString(), sets, targetMet, warmupRating: item.warmupRating, sessionId }];
      logged.push({ exerciseId: item.exerciseId, warmupRating: item.warmupRating, sets });
    });
    const totalSets = logged.reduce((a, e) => a + e.sets.length, 0);
    const volume = Math.round(logged.reduce((a, e) => a + e.sets.reduce((v, s) => v + effectiveWeight(EX_BY_ID[e.exerciseId], s.weight, bodyweight) * s.reps, 0), 0));
    const plannedSets = session.exercises.reduce((a, e) => a + e.sets.length, 0);

    const before = computeWeeklyStreak(state.sessions);
    const after = computeWeeklyStreak([...state.sessions, { date: now.toISOString() }]);
    const achievement = before.thisWeek < WEEKLY_TARGET && after.thisWeek >= WEEKLY_TARGET
      ? { week: after.streak, best: before.best, isRecord: after.streak > before.best } : null;

    const dayIdx = DAY_ORDER.indexOf(session.day);
    setState(s => ({
      ...s,
      history: newHistory,
      sessions: [...s.sessions, { id: sessionId, day: session.day, date: now.toISOString(), durationSec, totalVolume: volume, totalSets, loggedExercises: logged, prevDayIndex: s.lastDayIndex }],
      lastDayIndex: dayIdx >= 0 ? dayIdx : s.lastDayIndex,
    }));
    setSession(null);
    setRest(null);
    buzz([30, 50, 80]);
    setNav({ kind: "push", dir: 1 });
    setTabState("home");
    setStack([{ name: "complete", summary: { day: session.day, durationSec, volume, sets: totalSets, totalSets: plannedSets, prs }, achievement }]);
    window.scrollTo(0, 0);
  };

  const askFinish = () => {
    const open = session.exercises.some(e => e.sets.some(s => !s.done));
    const any = session.exercises.some(e => e.sets.some(s => s.done));
    if (!any) {
      setConfirm({
        title: "END WORKOUT?", message: "No sets have been logged yet. Ending now discards this workout.",
        confirmLabel: "DISCARD WORKOUT", danger: true, cancelLabel: "KEEP TRAINING",
        onConfirm: () => { setSession(null); setRest(null); resetTo("home"); },
      });
    } else if (open) {
      setConfirm({
        title: "UNFINISHED SETS", message: "Some sets aren't logged yet. Finish anyway? Only logged sets are saved.",
        confirmLabel: "FINISH WORKOUT", cancelLabel: "CONTINUE WORKOUT", onConfirm: finishSession,
      });
    } else finishSession();
  };

  /* ---------- data actions ---------- */
  const deleteSession = (target) => setConfirm({
    title: "DELETE SESSION?", message: `This removes the ${target.day} session from ${shortDate(target.date)} and any strength history it recorded.`,
    confirmLabel: "DELETE", danger: true,
    onConfirm: () => {
      setState(s => {
        const isLatest = s.sessions.length && s.sessions[s.sessions.length - 1].id === target.id;
        const history = {};
        for (const [k, list] of Object.entries(s.history)) { const f = list.filter(e => e.sessionId !== target.id); if (f.length) history[k] = f; }
        return { ...s, sessions: s.sessions.filter(x => x.id !== target.id), history,
          lastDayIndex: isLatest && target.prevDayIndex != null ? target.prevDayIndex : s.lastDayIndex };
      });
      pop();
    },
  });
  const addManualSession = (day, dateISO, minutes, volume) => setState(s => {
    const idx = DAY_ORDER.indexOf(day);
    return { ...s, sessions: [...s.sessions, { id: Date.now(), day, date: new Date(dateISO + "T12:00:00").toISOString(), durationSec: Math.round(minutes * 60), totalVolume: volume, totalSets: 0, loggedExercises: [], prevDayIndex: s.lastDayIndex }]
      .sort((a, b) => new Date(a.date) - new Date(b.date)), lastDayIndex: idx >= 0 ? idx : s.lastDayIndex };
  });
  const logWeight = (w) => setState(s => ({ ...s, bodyweightLogs: [...s.bodyweightLogs, { date: new Date().toISOString(), weight: w }] }));
  const deleteWeight = (i) => setState(s => ({ ...s, bodyweightLogs: s.bodyweightLogs.filter((_, x) => x !== i) }));
  const addExercise = (day, id) => setState(s => s.program[day].includes(id) ? s : { ...s, program: { ...s.program, [day]: [...s.program[day], id] } });
  const removeExercise = (day, id) => setState(s => ({ ...s, program: { ...s.program, [day]: s.program[day].filter(x => x !== id) } }));
  const moveExercise = (day, i, dir) => setState(s => {
    const list = [...s.program[day]]; const j = i + dir;
    if (j < 0 || j >= list.length) return s;
    [list[i], list[j]] = [list[j], list[i]];
    return { ...s, program: { ...s.program, [day]: list } };
  });
  const cycleRest = () => setState(s => {
    const cur = s.restSeconds || REST_SECONDS;
    const next = REST_OPTIONS[(REST_OPTIONS.indexOf(cur) + 1) % REST_OPTIONS.length] || REST_SECONDS;
    return { ...s, restSeconds: next };
  });

  const sessionById = useMemo(() => Object.fromEntries(state.sessions.map(s => [s.id, s])), [state.sessions]);

  if (!loaded) return <div className="app" />;

  /* ---------- which screen ---------- */
  const top = stack[stack.length - 1];
  let key, content, showTabs = true, extraClass = "";
  if (top?.name === "complete") {
    key = "complete"; showTabs = false;
    const toNext = () => {
      if (!top.achievement) { resetTo("home"); return; }
      setNav({ kind: "push", dir: 1 });
      setStack([{ name: "achievement", data: top.achievement }]);
    };
    content = <CompleteScreen summary={top.summary} onContinue={toNext} />;
  } else if (top?.name === "achievement") {
    key = "achievement"; showTabs = false; extraClass = "achievement-screen";
    content = <AchievementScreen data={top.data} onContinue={() => resetTo("home")} />;
  } else if (top?.name === "streak") {
    key = "streak"; content = <StreakScreen state={state} onBack={pop} />;
  } else if (top?.name === "session") {
    key = `session-${top.id}`;
    content = <SessionScreen session={sessionById[top.id]} onBack={pop} onDelete={deleteSession} />;
  } else if (top?.name === "plans") {
    key = "plans";
    content = <PlansScreen state={state} onBack={pop} openDay={(d) => push({ name: "day", day: d })}
      onReset={() => setConfirm({ title: "RESET PLANS?", message: "Every day goes back to the default split. Your history is kept.", confirmLabel: "RESET", danger: true,
        onConfirm: () => setState(s => ({ ...s, program: DEFAULT_PROGRAM, programVersion: PROGRAM_VERSION })) })} />;
  } else if (top?.name === "day") {
    key = `day-${top.day}`;
    content = <DayScreen day={top.day} state={state} onBack={pop} openDetail={setDetailId} onMove={moveExercise} onRemove={removeExercise} openPicker={setPickerDay} />;
  } else if (tab === "home") {
    key = "home";
    content = <HomeScreen user={user} state={state} session={session} foodKcal={foodKcal} onStart={startWorkout} onResume={() => setTab("train")}
      onReview={(s) => push({ name: "session", id: s.id })} openStreak={() => push({ name: "streak" })} openFood={() => setFoodOpen(true)} />;
  } else if (tab === "train") {
    if (session) {
      key = "workout"; showTabs = false;
      content = <WorkoutScreen state={state} session={session} setSession={setSession} rest={rest} restTotal={restTotal}
        onStartRest={() => { setRestTotal(restLength); setRest(restLength); }} onAddRest={() => { setRest(r => (r || 0) + 15); setRestTotal(t => t + 15); }}
        onSkipRest={() => setRest(null)} onFinish={askFinish} onHome={() => setTab("home")} openDetail={setDetailId} />;
    } else {
      key = "train";
      content = <TrainPicker state={state} onStart={startWorkout} />;
    }
  } else if (tab === "progress") {
    key = "progress";
    content = <ProgressScreen state={state} openSession={(id) => push({ name: "session", id })} openManual={() => setManualOpen(true)}
      onLogWeight={logWeight} onDeleteWeight={deleteWeight} />;
  } else {
    key = "settings";
    content = <SettingsScreen user={user} state={state} foodKcal={foodKcal} openPlans={() => push({ name: "plans" })} openFood={() => setFoodOpen(true)}
      openStreak={() => push({ name: "streak" })} cycleRest={cycleRest}
      onLogout={() => setConfirm({ title: "LOG OUT?", message: "You'll need to sign in again on this device.", confirmLabel: "LOG OUT", danger: true, onConfirm: onLogout })}
      onReset={() => setConfirm({ title: "RESET ALL DATA?", message: "Deletes every session, bodyweight entry and plan change. This can't be undone.", confirmLabel: "RESET EVERYTHING", danger: true,
        onConfirm: async () => {
          await window.storage.delete(STORAGE_KEY).catch(() => {});
          await window.storage.delete(SESSION_STORAGE_KEY).catch(() => {});
          setState(DEFAULT_STATE); setSession(null); setRest(null); resetTo("home");
        } })} />;
  }

  const variants = {
    enter: { opacity: 0, x: nav.kind === "tab" ? 0 : 24 * nav.dir },
    center: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: nav.kind === "tab" ? 0 : -24 * nav.dir },
  };

  return (
    <div className="app">
      <AnimatePresence mode="wait" initial={false}>
        <motion.main key={key} className={`screen ${showTabs ? "" : "no-tabs"} ${extraClass}`}
          variants={variants} initial="enter" animate="center" exit="exit"
          transition={{ duration: nav.kind === "tab" ? 0.2 : 0.35, ease: EASE }}>
          {content}
        </motion.main>
      </AnimatePresence>

      <AnimatePresence>
        {rest != null && key !== "workout" && (
          <motion.button type="button" className="rest-pill" onClick={() => setTab("train")}
            initial={{ opacity: 0, y: 12, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%" }} exit={{ opacity: 0, y: 12, x: "-50%" }}>
            REST {mmss(Math.max(rest, 0))}
          </motion.button>
        )}
      </AnimatePresence>

      {showTabs && <TabBar tab={tab} setTab={setTab} sessionActive={!!session} />}

      <ExerciseDetailSheet id={detailId} history={state.history} onClose={() => setDetailId(null)} onOpen={setDetailId} />
      <ExercisePickerSheet day={pickerDay} program={state.program} onAdd={addExercise} onClose={() => setPickerDay(null)} />
      <FoodSheet open={foodOpen} onClose={() => setFoodOpen(false)} onChanged={() => setFoodKey(k => k + 1)} />
      <ManualSessionSheet open={manualOpen} onClose={() => setManualOpen(false)} onAdd={addManualSession} />
      <ConfirmSheet confirm={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
