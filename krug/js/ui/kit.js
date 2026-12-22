import { buzz } from "../haptic.js";
import { html, useEffect, useLayoutEffect, useRef, useState } from "../lib.js";
import { Icon, Ring } from "./icons.js";
import { PALETTE } from "../../shared/palette.js";
import { useLayer } from "../nav.js";
import { reduced } from "../motion.js";

export function Avatar({ name = "?", color = "#888", size = "", off = false }) {
  return html`<div class=${`avatar ${size} ${off ? "off" : ""}`} style=${{ "--c": color }}>${[...name.trim()][0] ?? "?"}</div>`;
}

export function Faces({ players, max = 5 }) {
  const shown = players.slice(0, max);
  return html`<div class="faces">${shown.map((p) => html`<${Avatar} key=${p.id} name=${p.name} color=${p.color} />`)}</div>`;
}

export function Button({ kind = "primary", icon, children, onClick, disabled, busy, small, type = "button" }) {
  return html`<button type=${type} class=${`btn ${kind} ${small ? "small" : ""} ${busy ? "busy" : ""}`} disabled=${disabled} onClick=${onClick}>
    ${icon && html`<${Icon} name=${icon} />`}<span>${children}</span>
  </button>`;
}

export function IconButton({ icon, label, onClick }) {
  return html`<button class="icon-btn" aria-label=${label} onClick=${onClick}><${Icon} name=${icon} /></button>`;
}

export function Toggle({ on, onChange, label }) {
  const [squash, setSquash] = useState(false);
  return html`<button
    role="switch"
    aria-checked=${on}
    aria-label=${label}
    class=${`toggle ${on ? "on" : ""} ${squash ? "squash" : ""}`}
    onClick=${() => {
      setSquash(true);
      setTimeout(() => setSquash(false), 340);
      onChange(!on);
    }}
  ></button>`;
}

export function Odo({ value, roll = false, delay = 0 }) {
  const [shown, setShown] = useState(roll && !reduced() ? 0 : value);
  useEffect(() => {
    if (shown === value) return;
    const id = setTimeout(() => setShown(value), roll ? delay + 30 : 0);
    return () => clearTimeout(id);
  }, [value]);
  const digits = [...String(Math.abs(Math.round(Number(shown) || 0)))];
  const width = Math.max(digits.length, roll ? String(value).length : 0);
  while (digits.length < width) digits.unshift("0");
  return html`<span class="odo" role="text" aria-label=${value}>
    ${digits.map((d, i) => html`<span class="odo-col" key=${width - i} aria-hidden="true" style=${{ transform: `translateY(${-10 * Number(d)}%)`, transitionDelay: `${(width - i - 1) * 40}ms` }}>
      ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => html`<span key=${n}>${n}</span>`)}
    </span>`)}
  </span>`;
}

export function Loader({ label = "Učitavam" }) {
  return html`<div class="loader" role="status" aria-label=${label}><${Ring} size=${56} /></div>`;
}

export function Stepper({ value, min, max, onChange }) {
  return html`<div class="stepper">
    <button aria-label="Manje" disabled=${value <= min} onClick=${() => onChange(Math.max(min, value - 1))}>−</button>
    <div class="v"><${Odo} value=${value} /></div>
    <button aria-label="Više" disabled=${value >= max} onClick=${() => onChange(Math.min(max, value + 1))}>+</button>
  </div>`;
}

export function Segmented({ value, options, onChange }) {
  const idx = Math.max(0, options.findIndex(([v]) => v === value));
  const prev = useRef(idx);
  const toLeft = idx < prev.current;
  useEffect(() => {
    prev.current = idx;
  }, [idx]);
  const n = options.length;
  const left = `calc(${(idx / n) * 100}% + 4px)`;
  const right = `calc(${((n - idx - 1) / n) * 100}% + 4px)`;
  return html`<div class="seg" style=${{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
    <div class=${`pill ${toLeft ? "to-left" : ""}`} style=${{ left, right }}></div>
    ${options.map(([v, label]) => html`<button key=${v} class=${v === value ? "on" : ""} onClick=${() => onChange(v)}>${label}</button>`)}
  </div>`;
}

function ghostClose(wrap, from) {
  if (!wrap || !wrap.isConnected) return;
  const r = wrap.getBoundingClientRect();
  const g = wrap.cloneNode(true);
  const typed = wrap.querySelectorAll("input, textarea");
  g.querySelectorAll("input, textarea").forEach((el, i) => (el.value = typed[i].value));
  g.classList.add("sheet-ghost");
  Object.assign(g.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, right: "auto", bottom: "auto" });
  g.setAttribute("aria-hidden", "true");
  const sh = g.querySelector(".sheet");
  const src = wrap.querySelector(".sheet");
  if (sh) {
    sh.style.animation = "";
    sh.style.transform = "";
    sh.style.transition = "none";
    sh.style.setProperty("--from", `${from}px`);
  }
  const sc = g.querySelector(".scrim");
  if (sc) sc.style.transition = "none";
  document.body.appendChild(g);
  if (sh && src) sh.scrollTop = src.scrollTop;
  setTimeout(() => g.remove(), 320);
}

let openSheets = 0;

export function Sheet({ title, onClose, children, origin }) {
  const wrap = useRef(null);
  const box = useRef(null);
  const drag = useRef({ y: 0, dy: 0, t: 0, on: false, last: 0, v: 0 });
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useLayer(onClose);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onClose]);
  useLayoutEffect(() => {
    const w = wrap.current;
    openSheets += 1;
    document.getElementById("app").classList.add("sheet-open");
    return () => {
      openSheets -= 1;
      if (openSheets === 0) document.getElementById("app").classList.remove("sheet-open");
      ghostClose(w, drag.current.dy);
    };
  }, []);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const d = drag.current;
    const settled = (e) => {
      if (e.target !== el) return;
      el.style.animation = "none";
      el.removeEventListener("animationend", settled);
    };
    el.addEventListener("animationend", settled);
    const set = (y) => {
      el.style.transform = y ? `translateY(${y}px)` : "";
      const sc = wrap.current?.querySelector(".scrim");
      if (sc) sc.style.opacity = y ? String(Math.max(0.15, 1 - y / (el.offsetHeight || 400))) : "";
    };
    const start = (y, fromGrab) => {
      d.y = y;
      d.dy = 0;
      d.t = Date.now();
      d.last = y;
      d.v = 0;
      d.on = false;
      d.ready = fromGrab || el.scrollTop <= 0;
    };
    const move = (y, e) => {
      if (!d.ready) return;
      const dy = y - d.y;
      if (!d.on) {
        if (dy > 6 && el.scrollTop <= 0) {
          d.on = true;
          el.classList.add("dragging");
        } else if (dy < -4) {
          d.ready = false;
          return;
        } else return;
      }
      if (e.cancelable) e.preventDefault();
      const now = Date.now();
      d.v = (y - d.last) / Math.max(1, now - d.t);
      d.t = now;
      d.last = y;
      d.dy = Math.max(0, dy);
      set(d.dy);
    };
    const end = () => {
      if (!d.on) {
        d.ready = false;
        return;
      }
      d.on = false;
      d.ready = false;
      el.classList.remove("dragging");
      if (d.dy > Math.min(140, el.offsetHeight * 0.3) || (d.v > 0.6 && d.dy > 20)) {
        onCloseRef.current();
      } else {
        d.dy = 0;
        set(0);
      }
    };
    const ts = (e) => start(e.touches[0].clientY, !!e.target.closest?.(".grab, .h-l"));
    const tm = (e) => move(e.touches[0].clientY, e);
    const pd = (e) => {
      if (e.pointerType !== "mouse" || !e.target.closest?.(".grab, .h-l")) return;
      start(e.clientY, true);
      const pm = (ev) => move(ev.clientY, ev);
      const pu = () => {
        removeEventListener("pointermove", pm);
        removeEventListener("pointerup", pu);
        end();
      };
      addEventListener("pointermove", pm);
      addEventListener("pointerup", pu);
    };
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    el.addEventListener("pointerdown", pd);
    return () => {
      el.removeEventListener("touchstart", ts);
      el.removeEventListener("touchmove", tm);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
      el.removeEventListener("pointerdown", pd);
    };
  }, []);
  const style = origin ? { "--ox": `${origin.x}px`, "--oy": `${origin.y}px` } : {};
  return html`<div class="sheet-wrap" ref=${wrap}>
    <div class="scrim" onClick=${onClose}></div>
    <div class="sheet" ref=${box} style=${style} role="dialog" aria-label=${title}>
      <div class="grab"></div>
      ${title && html`<h2 class="h-l">${title}</h2>`}
      ${children}
    </div>
  </div>`;
}

export function HoldButton({ children, onDone, kind = "danger", ms = 900 }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(null);
  const start = (e) => {
    e.preventDefault();
    setHolding(true);
    timer.current = setTimeout(() => {
      setHolding(false);
      buzz(30);
      onDone();
    }, ms);
  };
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  return html`<button
    class=${`btn ${kind} hold ${holding ? "holding" : ""}`}
    onPointerDown=${start}
    onPointerUp=${stop}
    onPointerLeave=${stop}
    onPointerCancel=${stop}
    onContextMenu=${(e) => e.preventDefault()}
  ><div class="fill"></div><span>${children}</span></button>`;
}

export function Swatches({ value, onChange, taken = [] }) {
  const [shake, setShake] = useState(null);
  const owners = new Map(taken.map((t) => (typeof t === "string" ? [t, ""] : [t.color, t.name ?? ""])));
  const tap = (c, blocked) => {
    if (!blocked) return onChange(c);
    buzz(40);
    setShake({ c, at: Date.now() });
  };
  return html`<div class="swatches">
    ${PALETTE.map((c) => {
      const blocked = owners.has(c) && c !== value;
      const shaking = shake?.c === c;
      const owner = owners.get(c) ?? "";
      return html`<button
        key=${shaking ? `${c}-${shake.at}` : c}
        aria-label=${blocked ? `Boju ima ${owner || "neko drugi"}` : `Boja ${c}`}
        aria-disabled=${blocked}
        class=${`swatch ${c === value ? "on" : ""} ${blocked ? "taken" : ""} ${shaking ? "shake" : ""}`}
        style=${{ "--c": c }}
        onClick=${() => tap(c, blocked)}
      >${blocked && html`<span>${[...owner.trim()][0] ?? ""}</span>`}</button>`;
    })}
  </div>`;
}

let toastSet = null;
export function toast(msg) {
  toastSet?.({ msg, at: Date.now() });
}
export function ToastHost() {
  const [t, set] = useState(null);
  toastSet = set;
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => set(null), 2900);
    return () => clearTimeout(id);
  }, [t]);
  return t ? html`<div class="toast" key=${t.at} role="status">${t.msg}</div>` : null;
}

const CONFETTI_MS = 2600;

function burst(colors, w, h) {
  const n = Math.min(120, Math.round(w / 4) + 40);
  return Array.from({ length: n }, (_, i) => {
    const left = i % 2 === 0;
    const angle = ((left ? -68 : -112) + (Math.random() - 0.5) * 44) * (Math.PI / 180);
    const speed = h * (0.95 + Math.random() * 0.75);
    return {
      x: left ? -8 : w + 8,
      y: h * 0.72,
      vx: Math.cos(angle) * speed * 0.62,
      vy: Math.sin(angle) * speed,
      a: Math.random() * Math.PI * 2,
      va: (Math.random() - 0.5) * 14,
      tip: Math.random() * Math.PI * 2,
      s: 7 + Math.random() * 6,
      round: i % 5 === 0,
      wait: Math.random() * 0.22 + (i % 3 === 0 ? 0.28 : 0),
      c: colors[i % colors.length],
    };
  });
}

export function Confetti({ colors }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext("2d");
    if (!g || reduced()) return;
    const w = innerWidth;
    const h = innerHeight;
    const k = Math.min(2, devicePixelRatio || 1);
    cv.width = w * k;
    cv.height = h * k;
    g.scale(k, k);
    const bits = burst(colors, w, h);
    let raf = 0;
    let t0 = 0;
    let last = 0;
    const draw = (now) => {
      t0 ||= now;
      const t = (now - t0) / 1000;
      const dt = Math.min(0.034, last ? (now - last) / 1000 : 0.016);
      last = now;
      g.clearRect(0, 0, w, h);
      g.globalAlpha = Math.min(1, Math.max(0, (CONFETTI_MS / 1000 - t) / 0.5));
      for (const b of bits) {
        if (t < b.wait) continue;
        b.vy += h * 2.1 * dt;
        b.vx *= 1 - 1.5 * dt;
        b.vy *= 1 - 0.9 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.a += b.va * dt;
        b.tip += 9 * dt;
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.a);
        g.scale(1, Math.cos(b.tip));
        g.fillStyle = b.c;
        g.beginPath();
        if (b.round) g.arc(0, 0, b.s * 0.55, 0, 7);
        else g.rect(-b.s / 2, -b.s * 0.75, b.s, b.s * 1.5);
        g.fill();
        g.restore();
      }
      if (t * 1000 < CONFETTI_MS) raf = requestAnimationFrame(draw);
      else g.clearRect(0, 0, w, h);
    };
    const start = setTimeout(() => (raf = requestAnimationFrame(draw)), 420);
    return () => {
      clearTimeout(start);
      cancelAnimationFrame(raf);
    };
  }, []);
  return html`<div class="confetti" aria-hidden="true"><canvas ref=${ref}></canvas></div>`;
}

export function Topbar({ title, onBack, right }) {
  return html`<header class="topbar">
    ${onBack && html`<${IconButton} icon="back" label="Nazad" onClick=${onBack} />`}
    <div class="grow">${title && html`<div class="title-s">${title}</div>`}</div>
    ${right}
  </header>`;
}

export function originOf(e) {
  const r = e?.currentTarget?.getBoundingClientRect?.();
  if (!r) return null;
  const sheetLeft = Math.max(0, (innerWidth - 560) / 2);
  return { x: r.left + r.width / 2 - sheetLeft, y: 0 };
}

export function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export const playersWord = (n) => `${n} ${plural(n, "igrač", "igrača", "igrača")}`;
