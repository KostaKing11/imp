import { useLayoutEffect, useRef } from "./lib.js";
import { buzz } from "./haptic.js";

export const GLASS = "cubic-bezier(0.22, 1, 0.36, 1)";
export const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
export const LEAVE = "cubic-bezier(0.4, 0, 1, 1)";
export const INOUT = "cubic-bezier(0.65, 0, 0.35, 1)";

const PUSH_MS = 460;
const AXIS_MS = 260;
const COVER_MS = 380;
const HOLD_MS = 230;
const OPEN_MS = 300;
const CLOSE_MS = 420;

const mq = matchMedia("(prefers-reduced-motion: reduce)");
export const reduced = () => mq.matches || !Element.prototype.animate;

const touch = { x: 0, y: 0, at: -1e9 };
addEventListener(
  "pointerdown",
  (e) => {
    touch.x = e.clientX;
    touch.y = e.clientY;
    touch.at = performance.now();
  },
  { capture: true, passive: true },
);

const touchPoint = () =>
  performance.now() - touch.at < 1200 ? { x: touch.x, y: touch.y } : { x: innerWidth / 2, y: innerHeight * 0.55 };

const reach = (x, y) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 8;

addEventListener(
  "scroll",
  (e) => {
    const el = e.target;
    if (el.classList && (el.classList.contains("scroll") || el.classList.contains("play")) && !isLeaving(el)) el._top = el.scrollTop;
  },
  { capture: true, passive: true },
);

export const isLeaving = (el) => !el.isConnected || !!el.closest?.(".exit");

let running = null;

function stopRunning() {
  if (!running) return;
  const r = running;
  running = null;
  clearTimeout(r.timer);
  r.undo.forEach((f) => f());
}

function track(ms, undo) {
  const r = { undo, timer: 0 };
  r.timer = setTimeout(() => running === r && stopRunning(), ms);
  running = r;
}

function attachOld(layer, old, over) {
  layer.className = over ? "exit over" : "exit";
  old.inert = true;
  layer.append(old);
  for (const el of old.querySelectorAll(".scroll, .play")) if (el._top) el.scrollTop = el._top;
  return () => {
    old.remove();
    layer.className = "exit";
  };
}

const visible = (r) => r.width > 0 && r.bottom > 40 && r.top < innerHeight - 40;

function still(root, read) {
  root.classList.add("still");
  const out = read();
  root.classList.remove("still");
  return out;
}

function flyIcon(next, fromEl, toEl) {
  const art = toEl?.querySelector("svg");
  const src = fromEl?.querySelector("svg");
  if (!art || !src) return null;
  const [a, b] = still(next, () => [src.getBoundingClientRect(), art.getBoundingClientRect()]);
  if (!visible(a) || !visible(b)) return null;
  const big = a.width > b.width ? a : b;
  const el = document.createElement("div");
  el.className = "fly-icon";
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, { width: `${big.width}px`, height: `${big.height}px` });
  el.append(art.cloneNode(true));
  document.body.append(el);
  toEl.classList.add("flying");
  fromEl.classList.add("flying");
  const at = (r, extra = "") => `translate3d(${r.left}px, ${r.top}px, 0) scale(${r.width / big.width})${extra}`;
  el.animate([{ transform: at(a) }, { transform: at(b) }], { duration: PUSH_MS, easing: GLASS, fill: "both" });
  return () => {
    el.remove();
    toEl.classList.remove("flying");
    fromEl.classList.remove("flying");
  };
}

const iconOf = (root, id) => root.querySelector(`.game-card[data-id="${CSS.escape(id)}"] .gc-ico`);

function push(layer, old, next, id) {
  const undo = [attachOld(layer, old, false)];
  next.dataset.enter = "push";
  const land = flyIcon(next, iconOf(old, id), next.querySelector(".gh-ico"));
  if (land) {
    undo.push(land);
    next.classList.add("landed");
  }
  old.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(0.94)" }], { duration: AXIS_MS, easing: "ease-out", fill: "both" });
  track(PUSH_MS, undo);
}

function pull(layer, old, next, id) {
  const undo = [attachOld(layer, old, true)];
  next.dataset.enter = "pull";
  const land = flyIcon(next, old.querySelector(".gh-ico"), iconOf(next, id));
  if (land) undo.push(land);
  old.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translate3d(0, 5%, 0)" }], { duration: 220, easing: "ease-in", fill: "both" });
  track(PUSH_MS, undo);
}

function axis(layer, old, next, back) {
  const undo = [attachOld(layer, old, back)];
  next.dataset.enter = back ? "axis-back" : "axis";
  old.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translate3d(${back ? 48 : -36}px, 0, 0)` }], { duration: 150, easing: "ease-in", fill: "both" });
  track(AXIS_MS, undo);
}

function iris(layer, old, next, color, art) {
  const { x, y } = touchPoint();
  const r = reach(x, y);
  const undo = [attachOld(layer, old, true)];
  next.dataset.enter = "iris";
  const disc = document.createElement("div");
  disc.className = "iris";
  disc.setAttribute("aria-hidden", "true");
  disc.style.setProperty("--c", color);
  const plate = document.createElement("i");
  Object.assign(plate.style, { width: `${2 * r}px`, height: `${2 * r}px`, left: `${x - r}px`, top: `${y - r}px` });
  disc.append(plate);
  let mark = null;
  if (art) {
    mark = document.createElement("b");
    mark.append(art.cloneNode(true));
    disc.append(mark);
  }
  document.body.append(disc);
  undo.push(() => disc.remove());
  plate.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: COVER_MS, easing: INOUT, fill: "both" });
  mark?.animate(
    [
      { opacity: 0, transform: "scale(0.3) rotate(-28deg)", easing: SPRING },
      { opacity: 1, transform: "none", offset: 0.46 },
      { opacity: 1, transform: "none", offset: 0.58, easing: LEAVE },
      { opacity: 0, transform: "scale(1.5)", offset: 0.86 },
      { opacity: 0, transform: "scale(1.5)" },
    ],
    { duration: HOLD_MS + OPEN_MS + COVER_MS - 160, delay: 160, fill: "both" },
  );
  disc.animate([{ opacity: 1 }, { opacity: 0 }], { duration: OPEN_MS, delay: COVER_MS + HOLD_MS, easing: "ease-in", fill: "forwards" });
  const drop = setTimeout(() => old.remove(), COVER_MS);
  undo.push(() => clearTimeout(drop));
  track(COVER_MS + HOLD_MS + OPEN_MS, undo);
}

function unIris(layer, old, next) {
  const { x, y } = touchPoint();
  const undo = [attachOld(layer, old, true)];
  layer.classList.add("solid");
  next.dataset.enter = "unveil";
  old.animate([{ clipPath: `circle(${reach(x, y)}px at ${x}px ${y}px)` }, { clipPath: `circle(0px at ${x}px ${y}px)` }], { duration: CLOSE_MS, easing: INOUT, fill: "both" });
  track(CLOSE_MS, undo);
}

const isPlay = (el) => !!el.querySelector(":scope > .play");
const isGame = (el) => !!el.querySelector(".gh-ico");

export function useScreenMotion(layer, { dir, color, art }) {
  const last = useRef(null);
  useLayoutEffect(() => {
    const next = document.querySelector(".screen-host > .screen");
    const old = last.current;
    last.current = next;
    if (!next || !old || old === next || old.isConnected || !layer.current) return;
    stopRunning();
    if (reduced()) {
      next.dataset.enter = "fade";
      return;
    }
    const back = dir === "back";
    if (isPlay(next) && !isPlay(old)) iris(layer.current, old, next, color ?? "#ffcf3f", art?.(old));
    else if (isPlay(old) && !isPlay(next)) unIris(layer.current, old, next);
    else if (isGame(next) && !back) push(layer.current, old, next, next.dataset.game);
    else if (isGame(old) && back) pull(layer.current, old, next, old.dataset.game);
    else axis(layer.current, old, next, back);
  });
}

const box = (el, host) => {
  const same = el.offsetParent === host.offsetParent;
  return { x: el.offsetLeft - (same ? host.offsetLeft : 0), y: el.offsetTop - (same ? host.offsetTop : 0), w: el.offsetWidth, h: el.offsetHeight };
};

const moving = (el) => {
  if (!el._move || el._move.playState !== "running") return [0, 0];
  const m = new DOMMatrix(getComputedStyle(el).transform);
  return [m.m41, m.m42];
};

function sendOff(host, el, at) {
  el._gone = true;
  el.classList.add("leaving-item");
  el.inert = true;
  Object.assign(el.style, { position: "absolute", left: `${at.x}px`, top: `${at.y}px`, width: `${at.w}px`, height: `${at.h}px`, margin: "0" });
  host.append(el);
  el.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translate3d(-28px, 0, 0) scale(0.96)" }], { duration: 200, easing: LEAVE, fill: "both" });
  setTimeout(() => el.remove(), 210);
}

export function useAuto({ enter = true, size = false, leave = true } = {}) {
  const ref = useRef(null);
  const mem = useRef(null);
  const skip = useRef(false);
  useLayoutEffect(() => {
    const host = ref.current;
    if (!host) {
      mem.current = null;
      return;
    }
    const items = new Map();
    for (const el of host.children) if (!el._gone) items.set(el, box(el, host));
    const prev = mem.current;
    const h = host.offsetHeight;
    mem.current = { host, items, h };
    const quiet = skip.current;
    skip.current = false;
    if (!prev || prev.host !== host || quiet || reduced()) return;
    for (const [el, b] of items) {
      const a = prev.items.get(el);
      if (!a) {
        if (enter) el.animate([{ opacity: 0, transform: "translate3d(0, 10px, 0) scale(0.92)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(0.2, 0.9, 0.25, 1.15)" });
        continue;
      }
      if (a.x === b.x && a.y === b.y) continue;
      const [mx, my] = moving(el);
      const dx = a.x - b.x + mx;
      const dy = a.y - b.y + my;
      if (Math.abs(dy) > innerHeight * 1.5) continue;
      el._move?.cancel();
      el._move = el.animate([{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: "none" }], { duration: 340, easing: GLASS });
    }
    if (leave) for (const [el, a] of prev.items) if (!el.isConnected && !el._gone && a.w) sendOff(host, el, a);
    if (size && prev.h !== h && prev.h > 0 && h > 0) host.animate([{ height: `${prev.h}px` }, { height: `${h}px` }], { duration: 300, easing: GLASS });
  });
  return [ref, skip];
}

export function useFollow(ref, selector) {
  const tops = useRef(null);
  useLayoutEffect(() => {
    const host = ref.current;
    if (!host) return;
    const now = [...host.querySelectorAll(selector)].map((el) => [el, el.offsetTop]);
    const prev = tops.current;
    tops.current = new Map(now);
    if (!prev || reduced()) return;
    for (const [el, y] of now) {
      const was = prev.get(el);
      if (was == null || was === y) continue;
      const dy = was - y + moving(el)[1];
      el._move?.cancel();
      el._move = el.animate([{ transform: `translate3d(0, ${dy}px, 0)` }, { transform: "none" }], { duration: 380, easing: GLASS });
    }
  });
}

const EDGE = 70;

export function useReorder(count, onDrop) {
  const list = useRef(null);
  const grab = (index) => (e) => {
    if (count < 2 || (e.button ?? 0) > 0) return;
    e.preventDefault();
    const host = list.current;
    const rows = [...host.children].filter((x) => !x._gone);
    const row = rows[index];
    if (!row) return;
    const handle = e.currentTarget;
    const scroller = host.closest(".sheet, .scroll");
    const tops = rows.map((r) => r.offsetTop);
    const step = row.offsetHeight;
    const s = { y0: e.clientY, y: e.clientY, scroll0: scroller?.scrollTop ?? 0, to: index, raf: 0 };
    handle.setPointerCapture?.(e.pointerId);
    host.classList.add("sorting");
    row.classList.add("lifted");
    buzz(12);
    const place = () => {
      const lo = tops[0] - tops[index];
      const hi = tops[rows.length - 1] - tops[index];
      const dy = Math.max(lo - 8, Math.min(hi + 8, s.y - s.y0 + (scroller?.scrollTop ?? 0) - s.scroll0));
      const to = Math.max(0, Math.min(rows.length - 1, Math.round(index + dy / step)));
      row.style.transform = `translate3d(0, ${dy}px, 0) scale(1.03)`;
      if (to === s.to) return;
      s.to = to;
      buzz(6);
      rows.forEach((r, i) => {
        if (i === index) return;
        const shift = i > index && i <= to ? -step : i < index && i >= to ? step : 0;
        r.style.transform = shift ? `translate3d(0, ${shift}px, 0)` : "";
      });
    };
    const drift = () => {
      s.raf = requestAnimationFrame(drift);
      if (!scroller) return;
      const r = scroller.getBoundingClientRect();
      const up = r.top + EDGE - s.y;
      const down = s.y - (r.bottom - EDGE);
      const v = up > 0 ? -Math.min(12, up / 5) : down > 0 ? Math.min(12, down / 5) : 0;
      if (!v) return;
      const was = scroller.scrollTop;
      scroller.scrollTop += v;
      if (scroller.scrollTop !== was) place();
    };
    s.raf = requestAnimationFrame(drift);
    const move = (ev) => {
      s.y = ev.clientY;
      place();
    };
    const done = (keep) => {
      cancelAnimationFrame(s.raf);
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", cancel);
      const from = row.getBoundingClientRect().top;
      host.classList.remove("sorting");
      row.classList.remove("lifted");
      rows.forEach((r) => (r.style.transform = ""));
      if (keep && s.to !== index) onDrop(index, s.to);
      requestAnimationFrame(() => {
        const dy = from - row.getBoundingClientRect().top;
        if (!reduced() && Math.abs(dy) > 1) row.animate([{ transform: `translate3d(0, ${dy}px, 0) scale(1.03)` }, { transform: "none" }], { duration: 260, easing: GLASS });
      });
    };
    const up = () => done(true);
    const cancel = () => done(false);
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", cancel);
  };
  return [list, grab];
}

export function wipeTheme(apply) {
  if (reduced() || typeof document.startViewTransition !== "function") return apply();
  const { x, y } = touchPoint();
  const t = document.startViewTransition(apply);
  t.ready
    .then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${reach(x, y)}px at ${x}px ${y}px)`] },
        { duration: 560, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
      ),
    )
    .catch(() => {});
}
