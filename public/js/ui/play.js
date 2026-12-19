import { html, useEffect, useRef, useState } from "../lib.js";
import { Icon } from "./icons.js";
import { Avatar } from "./kit.js";
import qrcode from "../../vendor/qrcode.mjs";

const TONES = { good: "var(--good)", bad: "var(--bad)", odd: "var(--odd)", neutral: "var(--accent)" };

export const toneColor = (tone) => TONES[tone] ?? TONES.neutral;

function CardBody({ card }) {
  const long = (card.big ?? "").length > 22;
  return html`
    ${card.title && html`<div class="card-title">${card.title}</div>`}
    ${card.big && html`<div class=${`card-big ${long ? "long" : ""}`}>${card.big}</div>`}
    ${card.sub && html`<div class="card-sub">${card.sub}</div>`}
    ${card.meter && html`<div style=${{ width: "100%" }}><${Meter} ...${card.meter} /></div>`}
    ${card.lines?.length > 0 && html`<div class="card-lines">${card.lines.map((l) => html`<div>${l}</div>`)}</div>`}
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

export function FlipCard({ card, onSeen }) {
  const [open, setOpen] = useState(false);
  const seen = useRef(false);
  const show = (e) => {
    e.preventDefault();
    setOpen(true);
    navigator.vibrate?.(12);
    if (!seen.current) {
      seen.current = true;
      setTimeout(() => onSeen?.(), 350);
    }
  };
  const hide = () => setOpen(false);
  return html`<div
    class=${`flip ${open ? "open" : ""}`}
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
      <div class="face back">${open ? html`<${CardBody} card=${card} />` : null}</div>
    </div>
  </div>`;
}

export function Meter({ left, right, target, marks = [], band = true }) {
  return html`<div class="meter">
    <div class="bar">
      ${target != null && band && html`<div class="band" style=${{ left: `${Math.max(0, target - 10)}%`, right: `${Math.max(0, 90 - target)}%` }}></div>`}
      ${target != null && html`<div class="target" style=${{ left: `${target}%` }}></div>`}
      ${marks.map(
        (m, i) => html`<div class="mark" key=${i} style=${{ left: `${m.value}%`, zIndex: 2 + i }}>
          <i style=${{ "--c": m.color ?? "#fff" }}>${(m.label ?? "")[0] ?? ""}</i>
        </div>`,
      )}
    </div>
    <div class="ends"><span>${left}</span><span>${right}</span></div>
  </div>`;
}

export function Dial({ left, right, value, onChange }) {
  const ref = useRef(null);
  const set = (e) => {
    const r = ref.current.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.width / 2;
    const ang = Math.atan2(cy - e.clientY, e.clientX - cx);
    const deg = Math.min(180, Math.max(0, (ang * 180) / Math.PI < -90 ? 180 : (ang * 180) / Math.PI));
    onChange(Math.round(100 - (deg / 180) * 100));
  };
  const down = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    set(e);
  };
  const move = (e) => {
    if (e.buttons || e.pointerType === "touch") set(e);
  };
  const a = Math.PI * (1 - value / 100);
  const nx = 100 + Math.cos(a) * 78;
  const ny = 100 - Math.sin(a) * 78;
  return html`<div class="dial" ref=${ref} onPointerDown=${down} onPointerMove=${move}>
    <svg viewBox="0 0 200 108">
      <defs>
        <linearGradient id="dialg" x1="0" x2="1">
          <stop offset="0" stop-color="#4cc9f0" /><stop offset="0.5" stop-color="#9b5de5" /><stop offset="1" stop-color="#ff5a5f" />
        </linearGradient>
      </defs>
      <path d="M12 100a88 88 0 0 1 176 0" fill="none" stroke="url(#dialg)" stroke-width="18" stroke-linecap="round" />
      <line x1="100" y1="100" x2=${nx} y2=${ny} stroke="#fff" stroke-width="6" stroke-linecap="round" />
      <circle cx=${nx} cy=${ny} r="11" fill="#fff" />
      <circle cx="100" cy="100" r="10" fill="var(--accent)" />
    </svg>
    <div class="ends"><span>← ${left}</span><span>${right} →</span></div>
  </div>`;
}

export function Timer({ seconds, startAt }) {
  const [running, setRunning] = useState(false);
  const [end, setEnd] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);
  const left = end ? Math.max(0, Math.ceil((end - now) / 1000)) : seconds;
  useEffect(() => {
    if (running && left === 0) {
      setRunning(false);
      navigator.vibrate?.([200, 100, 200]);
    }
  }, [left, running]);
  const toggle = () => {
    if (left === 0) {
      setEnd(null);
      return;
    }
    if (running) {
      setRunning(false);
      setEnd(null);
      return;
    }
    setEnd(Date.now() + left * 1000);
    setNow(Date.now());
    setRunning(true);
  };
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return html`<button class=${`timer ${left === 0 ? "done" : ""}`} style=${{ "--p": left / seconds }} onClick=${toggle} aria-label="Tajmer">
    <div class="t">
      ${left === 0 ? "Kraj!" : `${mm}:${ss}`}
      <small>${left === 0 ? "dodirni za ponovo" : running ? "dodirni za stop" : "dodirni za start"}</small>
    </div>
  </button>`;
}

export function Rows({ rows, players }) {
  return html`<div class="list-rows">
    ${rows.map((r, i) => {
      const p = r.pid ? players?.find((x) => x.id === r.pid) : null;
      const color = r.color ?? p?.color;
      return html`<div class=${`lrow ${r.highlight ? "hi" : ""}`} key=${i} style=${{ animationDelay: `${i * 55}ms` }}>
        ${color ? html`<${Avatar} name=${r.label} color=${color} />` : null}
        <div class="grow">
          <div class="nm">${r.label}</div>
          ${r.text && html`<div class="tx">${r.text}</div>`}
        </div>
        ${r.tag && html`<span class="tg" style=${{ "--tgc": r.tagColor ?? "var(--accent)" }}>${r.tag}</span>`}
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
