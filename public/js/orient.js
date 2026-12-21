import { html, useEffect, useRef, useState } from "./lib.js";
import { Button } from "./ui/kit.js";
import { onForehead, HOLD_MS, DROP_MS } from "./tilt.js";

const native = () => typeof window.KrugAndroid?.orientation === "function";
const mq = () => matchMedia("(orientation: landscape)");

export const isLandscape = () => mq().matches;

export function wantLandscape() {
  if (native()) {
    try {
      window.KrugAndroid.orientation("landscape");
    } catch {}
    return;
  }
  const lock = () => screen.orientation?.lock?.("landscape").catch(() => {});
  const el = document.documentElement;
  const standalone = matchMedia("(display-mode: standalone)").matches;
  if (!standalone && el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: "hide" }).then(lock, lock);
  else lock();
}

export function leaveLandscape() {
  if (native()) {
    try {
      window.KrugAndroid.orientation("portrait");
    } catch {}
    return;
  }
  try {
    screen.orientation?.unlock?.();
  } catch {}
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}

export function askMotion() {
  const ask = window.DeviceOrientationEvent?.requestPermission;
  if (typeof ask === "function") ask.call(DeviceOrientationEvent).catch(() => {});
}

export function useLandscape() {
  const [on, set] = useState(isLandscape);
  useEffect(() => {
    const m = mq();
    const upd = () => set(m.matches);
    m.addEventListener("change", upd);
    addEventListener("resize", upd);
    return () => {
      m.removeEventListener("change", upd);
      removeEventListener("resize", upd);
    };
  }, []);
  return on;
}

export function useTilt(enabled, onHit, onSkip) {
  const cb = useRef({ onHit, onSkip, enabled });
  cb.current = { onHit, onSkip, enabled };
  const [sensor, setSensor] = useState(null);
  const seen = useRef(false);
  useEffect(() => {
    if (!enabled || seen.current) return;
    const id = setTimeout(() => !seen.current && setSensor(false), 1500);
    return () => clearTimeout(id);
  }, [enabled]);
  useEffect(() => {
    let armed = false;
    const on = (e) => {
      if (e.beta == null || e.gamma == null) return;
      if (!seen.current) {
        seen.current = true;
        setSensor(true);
      }
      const up = Math.cos((e.beta * Math.PI) / 180) * Math.cos((e.gamma * Math.PI) / 180);
      if (Math.abs(up) < 0.35) armed = true;
      else if (armed && cb.current.enabled && up < -0.6) {
        armed = false;
        cb.current.onHit();
      } else if (armed && cb.current.enabled && up > 0.6) {
        armed = false;
        cb.current.onSkip();
      }
    };
    addEventListener("deviceorientation", on);
    return () => removeEventListener("deviceorientation", on);
  }, []);
  return sensor;
}

export function useForehead(enabled, landscape = true) {
  const [placed, setPlaced] = useState(false);
  const live = useRef({ raw: null, armed: false, placed: false, timer: 0 });
  useEffect(() => {
    const s = live.current;
    clearTimeout(s.timer);
    Object.assign(s, { raw: null, armed: false, placed: false });
    setPlaced(false);
    if (!enabled) return;
    const commit = (v) => {
      s.placed = v;
      setPlaced(v);
    };
    const on = (e) => {
      if (e.beta == null || e.gamma == null) return;
      const raw = onForehead(e.beta, e.gamma, landscape);
      if (!raw) s.armed = true;
      if (raw === s.raw) return;
      s.raw = raw;
      clearTimeout(s.timer);
      if (raw === s.placed || (raw && !s.armed)) return;
      s.timer = setTimeout(() => commit(raw), raw ? HOLD_MS : DROP_MS);
    };
    addEventListener("deviceorientation", on);
    return () => {
      removeEventListener("deviceorientation", on);
      clearTimeout(s.timer);
    };
  }, [enabled, landscape]);
  return placed;
}

export function RotateGate({ name, onSkip }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), 2500);
    return () => clearTimeout(id);
  }, []);
  return html`
    <div class="middle rot-gate">
      <div class="rot-ico" aria-hidden="true">
        <svg viewBox="0 0 120 120">
          <path class="rot-arc" d="M24 46a40 40 0 0 1 62-22" />
          <path class="rot-arc" d="M96 74a40 40 0 0 1-62 22" />
          <path class="rot-tip" d="M80 14l7 11-13 2" />
          <path class="rot-tip" d="M40 106l-7-11 13-2" />
          <g class="rot-phone"><rect x="42" y="26" width="36" height="68" rx="9" /><rect class="rot-screen" x="47" y="33" width="26" height="50" rx="4" /></g>
        </svg>
      </div>
      <h1 class="h-xl">Okreni telefon</h1>
    </div>
    <div class="dock"><div class="wrap">
      ${late && html`<${Button} kind="ghost" onClick=${onSkip}>Igraj uspravno</${Button}>`}
    </div></div>
  `;
}
