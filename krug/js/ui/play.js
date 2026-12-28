import { buzz } from "../haptic.js";
import { html, useEffect, useLayoutEffect, useRef, useState } from "../lib.js";
import { Icon } from "./icons.js";
import { Avatar } from "./kit.js";
import qrcode from "../../vendor/qrcode.mjs";

const MANY_LINES = 6;
const TONES = { good: "var(--good)", bad: "var(--bad)", odd: "var(--odd)", neutral: "var(--accent)" };

export const toneColor = (tone) => TONES[tone] ?? TONES.neutral;

function CardBody({ card }) {
  const long = (card.big ?? "").length > 22;
  return html`
    ${card.title && html`<div class="card-title">${card.title}</div>`}
    ${card.big && html`<div class=${`card-big ${long ? "long" : ""}`}>${card.big}</div>`}
    ${card.sub && html`<div class="card-sub">${card.sub}</div>`}
    ${card.meter && html`<div style=${{ width: "100%" }}><${Meter} ...${card.meter} /></div>`}
    ${card.lines?.length > 0 && html`<div class=${`card-lines ${card.lines.length > MANY_LINES ? "many" : ""}`}>${card.lines.map((l) => html`<div>${l}</div>`)}</div>`}
    ${card.role &&
    html`<div class="role-box" style=${{ "--rc": card.role.color }}>
      <b>${card.role.name}</b>
      <p>${card.role.desc}</p>
    </div>`}
  `;
}

export function CardFace({ card }) {
  return html`<div class="card-face fade-up" style=${{ "--tc": toneColor(card.tone) }}><${CardBody} card=${card} /></div>`;
}

const HIDE_MS = 170;
const FIT_STEP = 0.04;
const FIT_MIN = 0.56;

function overflows(face) {
  const { paddingTop, paddingBottom, rowGap } = getComputedStyle(face);
  const parts = [...face.children].map((el) => el.offsetHeight + parseFloat(getComputedStyle(el).marginTop));
  const need = parts.reduce((sum, h) => sum + h, 0) + parseFloat(rowGap || 0) * (parts.length - 1);
  return need > face.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom) + 1;
}

function fitFace(face) {
  face.style.zoom = "";
  for (let k = 1 - FIT_STEP; k >= FIT_MIN && overflows(face); k -= FIT_STEP) face.style.zoom = k.toFixed(2);
}

export function FlipCard({ card, onSeen }) {
  const [open, setOpen] = useState(false);
  const [filled, setFilled] = useState(false);
  const seen = useRef(false);
  const clear = useRef(0);
  const back = useRef(null);
  useLayoutEffect(() => {
    if (filled && back.current) fitFace(back.current);
  }, [filled]);
  const show = (e) => {
    e.preventDefault();
    clearTimeout(clear.current);
    setFilled(true);
    setOpen(true);
    buzz(12);
    if (!seen.current) {
      seen.current = true;
      setTimeout(() => onSeen?.(), 350);
    }
  };
  const hide = () => {
    setOpen(false);
    clearTimeout(clear.current);
    clear.current = setTimeout(() => setFilled(false), HIDE_MS);
  };
  useEffect(() => {
    const away = () => {
      if (!document.hidden) return;
      setOpen(false);
      setFilled(false);
    };
    document.addEventListener("visibilitychange", away);
    return () => {
      document.removeEventListener("visibilitychange", away);
      clearTimeout(clear.current);
    };
  }, []);
  return html`<div
    class=${`flip ${open ? "open" : ""} ${card.role ? "with-role" : ""}`}
    style=${{ "--tc": toneColor(card.tone) }}
    onPointerDown=${show}
    onPointerUp=${hide}
    onPointerLeave=${hide}
    onPointerCancel=${hide}
    onContextMenu=${(e) => e.preventDefault()}
    role="button"
    aria-label="Drži da vidiš kartu"
  >
    <div class="inner">
      <div class="face front">
        <div class="ring-big"><${Icon} name="eye" /></div>
        <div class="h-l">Drži da vidiš</div>
      </div>
      <div class="face back" ref=${back}>${filled ? html`<${CardBody} card=${card} />` : null}</div>
    </div>
  </div>`;
}

export function Meter({ left, right, target, marks = [], band = true, arc = false }) {
  if (arc) return html`<${Arc} left=${left} right=${right} target=${target} marks=${marks} />`;
  return html`<div class="meter">
    <div class="bar">
      ${target != null && band && html`<div class="band" style=${{ left: `${Math.max(0, target - 10)}%`, right: `${Math.max(0, 90 - target)}%` }}></div>`}
      ${target != null && html`<div class="target" style=${{ left: `${target}%` }}></div>`}
      ${marks.map(
        (m, i) => html`<div class="mark" key=${i} style=${{ left: `${m.value}%`, zIndex: 2 + i, "--i": i }}>
          <i style=${{ "--c": m.color ?? "#fff" }}>${(m.label ?? "")[0] ?? ""}</i>
        </div>`,
      )}
    </div>
    <div class="ends"><span>${left}</span><span>${right}</span></div>
  </div>`;
}

const AR = 84;
const clamp = (v) => Math.max(0, Math.min(100, v));
function polar(v, r) {
  const a = Math.PI * (1 - v / 100);
  return [100 + Math.cos(a) * r, 100 - Math.sin(a) * r];
}
function arcD(v0, v1, r = AR) {
  const [x0, y0] = polar(clamp(v0), r);
  const [x1, y1] = polar(clamp(v1), r);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
const ZONES = [
  [18, "2", 0.32],
  [10, "3", 0.5],
  [4, "4", 1],
];

export function Arc({ left, right, target, marks = [], value, onChange }) {
  const ref = useRef(null);
  const live = typeof onChange === "function";
  const set = (e) => {
    const r = ref.current.getBoundingClientRect();
    const sc = r.width / 228;
    const cx = r.left + (100 + 14) * sc;
    const cy = r.top + (100 + 14) * sc;
    const ang = Math.atan2(cy - e.clientY, e.clientX - cx);
    let deg = (ang * 180) / Math.PI;
    if (deg < -90) deg = 180;
    else if (deg < 0) deg = 0;
    onChange(Math.round(100 - (deg / 180) * 100));
  };
  const down = (e) => {
    if (!live) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    set(e);
  };
  const move = (e) => {
    if (live && (e.buttons || e.pointerType === "touch")) set(e);
  };
  const [nx, ny] = value != null ? polar(value, 64) : [0, 0];
  return html`<div class=${`arc ${live ? "live" : ""}`} ref=${ref} onPointerDown=${down} onPointerMove=${move}>
    <svg viewBox="-14 -14 228 128">
      <defs>
        <linearGradient id="arcg" x1="0" x2="1">
          <stop offset="0" stop-color="#4cc9f0" /><stop offset="0.5" stop-color="#9b5de5" /><stop offset="1" stop-color="#ff5a5f" />
        </linearGradient>
      </defs>
      <path d=${arcD(0, 100)} fill="none" stroke="url(#arcg)" stroke-width="20" stroke-linecap="round" />
      ${target != null &&
      ZONES.map(([w, , o]) => html`<path class="arc-zone" d=${arcD(target - w, target + w)} fill="none" stroke="#fff" stroke-opacity=${o} stroke-width="20" />`)}
      ${target != null &&
      ZONES.flatMap(([w, label]) => {
        const at = w === 4 ? [target] : [target - (w === 10 ? 7 : 14), target + (w === 10 ? 7 : 14)];
        return at
          .filter((v) => v >= 1 && v <= 99)
          .map((v) => {
            const [x, y] = polar(v, AR);
            return html`<text x=${x} y=${y} class=${`arc-n ${w === 4 ? "top" : ""}`} text-anchor="middle" dominant-baseline="central">${label}</text>`;
          });
      })}
      ${value != null &&
      html`<g class="arc-needle">
        <line x1="100" y1="100" x2=${nx} y2=${ny} stroke="#fff" stroke-width="6" stroke-linecap="round" />
        <circle cx=${nx} cy=${ny} r="10" fill="#fff" />
        <circle cx="100" cy="100" r="9" fill="var(--accent)" />
      </g>`}
      ${marks.map((m, i) => {
        const [x, y] = polar(m.value, AR);
        return html`<g key=${i} class="arc-dot" style=${{ "--i": i }}>
          <circle cx=${x} cy=${y} r="10.5" fill=${m.color ?? "#fff"} stroke="var(--bg)" stroke-width="3" />
          <text x=${x} y=${y} class="arc-mark" text-anchor="middle" dominant-baseline="central">${(m.label ?? "")[0] ?? ""}</text>
        </g>`;
      })}
    </svg>
    <div class="ends"><span>${left}</span><span>${right}</span></div>
  </div>`;
}

export function Timer({ seconds, left: given }) {
  const synced = given != null;
  const [running, setRunning] = useState(synced && given > 0);
  const [end, setEnd] = useState(() => (synced ? Date.now() + given : null));
  const [rest, setRest] = useState(seconds * 1000);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);
  const left = Math.max(0, Math.ceil((end ? end - now : rest) / 1000));
  useEffect(() => {
    if (running && left === 0) {
      setRunning(false);
      buzz([200, 100, 200]);
    }
  }, [left, running]);
  const toggle = () => {
    if (synced) return;
    if (left === 0) {
      setRest(seconds * 1000);
      setEnd(null);
      return;
    }
    if (running) {
      setRest(Math.max(1, end - Date.now()));
      setRunning(false);
      setEnd(null);
      return;
    }
    setEnd(Date.now() + rest);
    setNow(Date.now());
    setRunning(true);
  };
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return html`<button class=${`timer ${left === 0 ? "done" : running && left <= 10 ? "low" : ""}`} style=${{ "--p": left / seconds }} onClick=${toggle} aria-label="Tajmer">
    <div class="t">
      ${left === 0 ? "Kraj!" : `${mm}:${ss}`}
      ${!synced && html`<small key=${running ? "on" : "off"}><${Icon} name=${running ? "pause" : "play"} size="20" fill=${running ? "none" : "currentColor"} /></small>`}
    </div>
  </button>`;
}

export function Rows({ rows, players, award, delay = 0 }) {
  return html`<div class="list-rows">
    ${rows.map((r, i) => {
      const p = r.pid ? players?.find((x) => x.id === r.pid) : null;
      const color = r.color ?? p?.color;
      return html`<div class=${`lrow ${r.highlight ? "hi" : ""} ${r.out ? "out" : ""}`} key=${i} style=${{ animationDelay: `${delay + i * 55}ms` }}>
        ${color ? html`<${Avatar} name=${r.label} color=${color} />` : null}
        <div class="grow">
          <div class="nm-row">
            <span class="nm">${r.label}</span>
            ${r.tag && html`<span class="rtag" style=${{ "--tgc": r.tagColor ?? "var(--accent)" }}>${r.tag}</span>`}
          </div>
          ${r.text && html`<div class="tx">${r.text}</div>`}
        </div>
        ${award && Object.keys(award).length > 0 && html`<span class=${`aw ${award[r.pid] > 0 ? "" : "none"}`} style=${{ animationDelay: `${delay + 320 + i * 90}ms` }} aria-label=${award[r.pid] > 0 ? `${award[r.pid]} za tabelu` : null}>${award[r.pid] > 0 && html`<${Icon} name="trophy" size="14" />+${award[r.pid]}`}</span>`}
      </div>`;
    })}
  </div>`;
}

export function Qr({ text }) {
  const q = qrcode(0, "M");
  const alnum = /^[0-9A-Z $%*+\-./:]+$/.test(text);
  q.addData(text, alnum ? "Alphanumeric" : "Byte");
  q.make();
  const n = q.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return html`<div class="qr-box"><svg viewBox=${`0 0 ${n} ${n}`} shape-rendering="crispEdges"><path d=${d} fill="#0c0b16" /></svg></div>`;
}
