import { useEffect, useLayoutEffect, useRef, useState } from "./lib.js";

export const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
export const EASE_IN = "cubic-bezier(0.5, 0, 0.75, 0)";
export const EASE_IO = "cubic-bezier(0.65, 0, 0.35, 1)";
export const EASE_SPRING = "cubic-bezier(0.34, 1.4, 0.5, 1)";

const root = document.documentElement;
const query = matchMedia("(prefers-reduced-motion: reduce)");

export const calm = () => query.matches;
export const canMorph = () => typeof document.startViewTransition === "function" && !calm() && !document.hidden;

const settle = () => new Promise((done) => setTimeout(done, 0));

let running = 0;

export function morph(kind, change, { before, after, vars = {} } = {}) {
  if (!canMorph()) {
    root.classList.remove("morphs");
    change();
    return;
  }
  root.classList.add("morphs");
  const id = ++running;
  root.dataset.vt = kind;
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  let clear = before?.() ?? null;
  const wipe = () => {
    clear?.();
    clear = null;
  };
  let changed = false;
  const run = async () => {
    changed = true;
    wipe();
    change();
    await settle();
    clear = after?.() ?? null;
  };
  const end = () => {
    wipe();
    if (running === id) delete root.dataset.vt;
  };
  try {
    const t = document.startViewTransition(run);
    t.ready.catch(() => {});
    t.updateCallbackDone.catch(() => {});
    t.finished.then(end, end);
  } catch {
    if (!changed) change();
    end();
  }
}

export function tag(el, name) {
  if (!el) return () => {};
  el.style.viewTransitionName = name;
  return () => {
    el.style.viewTransitionName = "";
  };
}

export function inView(el) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 40 && r.top < innerHeight - 40;
}

let flooding = false;

const centerOf = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

export function flood({ from, color, icon, change, still = () => true, must = false }) {
  if (flooding && !must) return;
  if (calm() || document.hidden || flooding || typeof Element.prototype.animate !== "function") return change();
  flooding = true;
  const start = from ? centerOf(from) : { x: innerWidth / 2, y: innerHeight };
  const goal = { x: innerWidth / 2, y: 30 };
  const reach = (p) => Math.hypot(Math.max(p.x, innerWidth - p.x), Math.max(p.y, innerHeight - p.y)) + 8;
  const ink = document.createElement("div");
  ink.className = "ink";
  ink.style.setProperty("--ink", color);
  ink.setAttribute("aria-hidden", "true");
  let badge = null;
  if (icon) {
    const art = icon.querySelector("svg") ?? icon;
    badge = art.cloneNode(true);
    badge.setAttribute("class", "ink-art");
    ink.append(badge);
  }
  document.body.append(ink);
  const grow = ink.animate({ clipPath: [`circle(0px at ${start.x}px ${start.y}px)`, `circle(${reach(start)}px at ${start.x}px ${start.y}px)`] }, { duration: 380, easing: EASE_IO, fill: "forwards" });
  if (badge) {
    const b = badge.getBoundingClientRect();
    const i = icon.getBoundingClientRect();
    const visible = i.width > 0 && i.bottom > 0 && i.top < innerHeight;
    const a = visible ? centerOf(i) : start;
    const c = centerOf(b);
    const s = visible ? i.width / b.width : 0.2;
    badge.animate(
      [
        { transform: `translate(${a.x - c.x}px, ${a.y - c.y}px) scale(${s})`, opacity: visible ? 1 : 0 },
        { transform: "translate(0, 0) scale(1)", opacity: 1 },
      ],
      { duration: 440, easing: EASE_SPRING, fill: "both" },
    );
  }
  const finish = () => {
    ink.remove();
    flooding = false;
  };
  setTimeout(async () => {
    grow.finish();
    if (still()) change();
    await settle();
    if (badge) badge.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.06)", opacity: 1, offset: 0.25 }, { transform: `translateY(${goal.y - innerHeight / 2}px) scale(0.12)`, opacity: 0 }], { duration: 400, easing: EASE_IO, fill: "forwards" });
    ink.style.pointerEvents = "none";
    const shrink = ink.animate({ clipPath: [`circle(${reach(goal)}px at ${goal.x}px ${goal.y}px)`, `circle(0px at ${goal.x}px ${goal.y}px)`] }, { duration: 480, easing: EASE_IO, fill: "forwards" });
    shrink.finished.then(finish, finish);
    setTimeout(() => ink.isConnected && finish(), 900);
  }, 520);
}

export function growIn(el) {
  if (calm() || !el?.animate) return;
  const h = el.offsetHeight;
  el.animate(
    [
      { height: "0px", minHeight: "0px", opacity: 0, transform: "translateX(-18px)", overflow: "hidden", paddingTop: 0, paddingBottom: 0 },
      { height: `${h}px`, minHeight: "0px", opacity: 1, transform: "none", overflow: "hidden" },
    ],
    { duration: 360, easing: EASE_OUT },
  );
}

function shrinkOut(el) {
  const h = el.offsetHeight;
  el.style.pointerEvents = "none";
  el.setAttribute("aria-hidden", "true");
  const a = el.animate(
    [
      { height: `${h}px`, minHeight: "0px", opacity: 1, transform: "none", overflow: "hidden" },
      { height: `${h}px`, minHeight: "0px", opacity: 0, transform: "translateX(28px)", overflow: "hidden", offset: 0.4 },
      { height: "0px", minHeight: "0px", opacity: 0, transform: "translateX(28px)", overflow: "hidden", paddingTop: 0, paddingBottom: 0 },
    ],
    { duration: 320, easing: "ease-in-out", fill: "forwards" },
  );
  const done = () => el.remove();
  a.finished.then(done, done);
}

const MANY = 3;

export function useRows(ref) {
  const known = useRef(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const now = new Map();
    for (const el of box.children) if (el.dataset.k && el.getAttribute("aria-hidden") !== "true") now.set(el.dataset.k, el);
    const old = known.current;
    known.current = now;
    if (!old || calm()) return;
    const order = [...old.keys()];
    const fresh = [...now].filter(([k]) => !old.has(k));
    if (fresh.length <= MANY) fresh.forEach(([, el]) => growIn(el));
    if (order.filter((k) => !now.has(k)).length > MANY) return;
    order.forEach((k, i) => {
      if (now.has(k)) return;
      const next = order.slice(i + 1).find((x) => now.has(x));
      const ghost = old.get(k).cloneNode(true);
      const typed = old.get(k).querySelectorAll("input");
      ghost.querySelectorAll("input").forEach((el, j) => (el.value = typed[j].value));
      box.insertBefore(ghost, next ? now.get(next) : null);
      shrinkOut(ghost);
    });
  });
}

const NEAR = 160;

export function useFlip(ref, order) {
  const last = useRef(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const spots = new Map();
    for (const el of box.children) if (el.dataset.k) spots.set(el.dataset.k, { el, x: el.offsetLeft, y: el.offsetTop });
    const old = last.current;
    last.current = { order, spots };
    if (!old || old.order === order || calm() || !box.animate) return;
    const top = box.getBoundingClientRect().top - box.offsetTop;
    const seen = (y, h) => top + y + h > -NEAR && top + y < innerHeight + NEAR;
    let i = 0;
    for (const [k, s] of spots) {
      const h = s.el.offsetHeight;
      if (!seen(s.y, h)) continue;
      const was = old.spots.get(k);
      if (was && seen(was.y, h)) {
        const dx = was.x - s.x;
        const dy = was.y - s.y;
        if (dx || dy) s.el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 440, easing: EASE_OUT });
      } else {
        s.el.animate([{ opacity: 0, transform: "scale(0.9)" }, { opacity: getComputedStyle(s.el).opacity, transform: "none" }], { duration: 340, delay: Math.min(i, 8) * 28, easing: EASE_OUT, fill: "backwards" });
      }
      i += 1;
    }
  });
}

export function useCount(value, { from = 0, ms = 800, delay = 0 } = {}) {
  const [shown, setShown] = useState(() => (calm() ? value : from));
  const now = useRef(shown);
  useEffect(() => {
    const a = now.current;
    if (calm() || a === value) {
      now.current = value;
      setShown(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now() + delay;
    const step = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / ms));
      const v = Math.round(a + (value - a) * (1 - (1 - p) ** 3));
      if (v !== now.current) {
        now.current = v;
        setShown(v);
      }
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

const FLY = { hit: { x: 120, r: 14 }, skip: { x: -120, r: -14 }, tabu: { x: 0, r: 0 } };

export function flyOut(el, kind) {
  if (calm() || !el?.animate) return;
  const r = el.getBoundingClientRect();
  const ghost = el.cloneNode(true);
  ghost.classList.add("fly", `fly-${kind}`);
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.append(ghost);
  const f = FLY[kind] ?? FLY.hit;
  const a = ghost.animate(
    f.x
      ? [
          { transform: "none", opacity: 1 },
          { transform: `translateX(${-f.x * 0.06}%) rotate(${-f.r * 0.1}deg)`, opacity: 1, offset: 0.18 },
          { transform: `translateX(${f.x}%) translateY(-4%) rotate(${f.r}deg)`, opacity: 0.9 },
        ]
      : [
          { transform: "none", opacity: 1 },
          { transform: "translateX(-3%)", offset: 0.15 },
          { transform: "translateX(3%)", offset: 0.3 },
          { transform: "translateX(-2%)", offset: 0.45 },
          { transform: "translateY(30%) scale(0.86)", opacity: 0 },
        ],
    { duration: f.x ? 380 : 460, easing: "cubic-bezier(0.4, 0, 0.7, 0.4)", fill: "forwards" },
  );
  const done = () => ghost.remove();
  a.finished.then(done, done);
}

const GRAVITY = 1500;

export function useBurst(ref, colors) {
  useEffect(() => {
    const cv = ref.current;
    if (!cv || calm()) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const w = innerWidth;
    const h = innerHeight;
    cv.width = w * dpr;
    cv.height = h * dpr;
    ctx.scale(dpr, dpr);
    const shot = (side, i) => {
      const lift = Math.sqrt(2 * GRAVITY * h) * (0.62 + Math.random() * 0.34);
      const lean = (0.12 + Math.random() * 0.42) * lift;
      return {
        x: side < 0 ? -10 : w + 10,
        y: h * 0.86,
        vx: -side * lean * Math.min(1, w / 520),
        vy: -lift,
        a: Math.random() * 6.3,
        va: (Math.random() - 0.5) * 14,
        f: Math.random() * 6.3,
        vf: 6 + Math.random() * 9,
        s: 6 + Math.random() * 6,
        round: i % 4 === 0,
        c: colors[i % colors.length],
        wait: Math.random() * 0.16 + (i % 3 === 2 ? 0.22 : 0),
      };
    };
    const bits = Array.from({ length: 96 }, (_, i) => shot(i % 2 ? 1 : -1, i));
    let raf = 0;
    let last = performance.now();
    const step = (t) => {
      const dt = Math.min(0.033, (t - last) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const b of bits) {
        if (b.wait > 0) {
          b.wait -= dt;
          alive += 1;
          continue;
        }
        const drag = b.vy > 0 ? 1.9 : 0.35;
        b.vx -= b.vx * 0.9 * dt;
        b.vy += (GRAVITY - b.vy * drag) * dt;
        b.x += b.vx * dt + Math.sin(b.f) * 18 * dt;
        b.y += b.vy * dt;
        b.a += b.va * dt;
        b.f += b.vf * dt;
        if (b.y > h + 20 && b.vy > 0) continue;
        alive += 1;
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.a);
        ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(b.f)));
        ctx.fillStyle = b.c;
        if (b.round) {
          ctx.beginPath();
          ctx.arc(0, 0, b.s * 0.5, 0, 6.3);
          ctx.fill();
        } else ctx.fillRect(-b.s / 2, -b.s * 0.7, b.s, b.s * 1.4);
        ctx.restore();
      }
      if (alive) raf = requestAnimationFrame(step);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);
}
