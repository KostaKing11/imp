import { buzz } from "../haptic.js";
import { html, useEffect, useLayoutEffect, useRef, useState } from "../lib.js";
import { Icon } from "./icons.js";
import { PALETTE } from "../../shared/palette.js";
import { useLayer } from "../nav.js";
import { useBurst, useCount } from "../motion.js";

export function Avatar({ name = "?", color = "#888", size = "", off = false }) {
  return html`<div class=${`avatar ${size} ${off ? "off" : ""}`} style=${{ "--c": color }}>${[...name.trim()][0] ?? "?"}</div>`;
}

export function Faces({ players, max = 5 }) {
  const shown = players.slice(0, max);
  return html`<div class="faces">${shown.map((p) => html`<${Avatar} key=${p.id} name=${p.name} color=${p.color} />`)}</div>`;
}

export function Button({ kind = "primary", icon, children, onClick, disabled, busy, small, type = "button" }) {
  const was = useRef({ off: !!disabled, woke: false });
  if (was.current.off !== !!disabled) was.current = { off: !!disabled, woke: !disabled };
  return html`<button type=${type} class=${`btn ${kind} ${small ? "small" : ""} ${busy ? "busy" : ""} ${was.current.woke ? "woke" : ""}`} disabled=${disabled} onClick=${onClick}>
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

export function Roll({ value }) {
  const seen = useRef({ value, dir: "" });
  if (seen.current.value !== value) seen.current = { value, dir: value > seen.current.value ? "up" : "down" };
  return html`<span class="roll"><span key=${value} class=${seen.current.dir}>${value}</span></span>`;
}

export function Count({ value, delay = 0, ms = 800 }) {
  return useCount(value, { delay, ms });
}

export function Stepper({ value, min, max, onChange }) {
  return html`<div class="stepper">
    <button aria-label="Manje" disabled=${value <= min} onClick=${() => onChange(Math.max(min, value - 1))}>−</button>
    <div class="v"><${Roll} value=${value} /></div>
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

let lastGhost = null;

function ghostClose(wrap, from) {
  if (!wrap || !wrap.isConnected) return;
  const typed = [...wrap.querySelectorAll("input, textarea")].map((el) => el.value);
  const r = wrap.getBoundingClientRect();
  const g = wrap.cloneNode(true);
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
  g.querySelectorAll("input, textarea").forEach((el, i) => (el.value = typed[i]));
  document.body.appendChild(g);
  lastGhost = { g, at: performance.now() };
  if (sh && src) sh.scrollTop = src.scrollTop;
  setTimeout(() => g.remove(), 340);
}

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
    if (lastGhost && lastGhost.g.isConnected && performance.now() - lastGhost.at < 60) {
      lastGhost.g.querySelector(".scrim")?.remove();
      w.classList.add("swap");
    }
    return () => ghostClose(w, drag.current.dy);
  }, []);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const d = drag.current;
    const landed = (e) => {
      if (e.target !== el) return;
      el.style.animation = "none";
      el.removeEventListener("animationend", landed);
    };
    el.addEventListener("animationend", landed);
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
      el.removeEventListener("animationend", landed);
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
  useEffect(() => () => clearTimeout(timer.current), []);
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
    style=${{ "--hold": `${ms}ms` }}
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

export function Confetti({ colors }) {
  const ref = useRef(null);
  useBurst(ref, colors);
  return html`<canvas class="confetti" ref=${ref} aria-hidden="true"></canvas>`;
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
