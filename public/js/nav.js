import { useEffect, useRef, useState } from "./lib.js";

const listeners = new Set();
let stack = [{ name: "home", params: {} }];
let lastDir = "fwd";
let entries = [];
let ignorePops = 0;
let afterIgnore = [];
let guard = null;
let nextLayer = 1;
let ignoreTimer = 0;
let mover = null;
let seen = stack[0];
let moves = 0;

export function setMover(fn) {
  mover = fn;
}

export const navMark = () => moves;

function ignoreNext() {
  ignorePops += 1;
  clearTimeout(ignoreTimer);
  ignoreTimer = setTimeout(() => {
    if (ignorePops === 0) return;
    ignorePops = 0;
    const fns = afterIgnore;
    afterIgnore = [];
    fns.forEach((f) => f());
  }, 700);
}

const tell = () => {
  for (const l of listeners) l([...stack]);
};

const emit = () => {
  const from = seen;
  const to = stack[stack.length - 1];
  seen = to;
  moves += 1;
  if (mover && from !== to) mover(tell, { dir: lastDir, from, to });
  else tell();
};

function push(entry) {
  entries.push(entry);
  const n = entries.length;
  const write = () => history.pushState({ krug: n }, "");
  if (ignorePops > 0) afterIgnore.push(write);
  else write();
}

function dropDead() {
  let k = 0;
  while (entries.length && entries[entries.length - 1].dead) {
    entries.pop();
    k += 1;
  }
  if (!k) return;
  ignoreNext();
  history.go(-k);
}

const same = (a, name, params) => a.name === name && JSON.stringify(a.params) === JSON.stringify(params);

export function go(name, params = {}) {
  if (same(stack[stack.length - 1], name, params)) return;
  stack.push({ name, params });
  lastDir = "fwd";
  push({ type: "screen" });
  emit();
}

export function reset(items, dir = "back") {
  stack = [stack[0], ...items.map(([name, params = {}]) => ({ name, params }))];
  lastDir = dir;
  emit();
  const drop = entries.length;
  entries = [];
  const pushAll = () => items.forEach(() => push({ type: "screen" }));
  if (drop > 0) {
    ignoreNext();
    history.go(-drop);
  }
  pushAll();
}

export function home() {
  reset([]);
}

export function back() {
  if (entries.length) history.back();
}

export function setBackGuard(fn) {
  guard = fn;
}

export function openLayer(close) {
  const id = nextLayer++;
  push({ type: "layer", id, close, dead: false });
  return id;
}

export function closeLayer(id) {
  const e = entries.find((x) => x.type === "layer" && x.id === id);
  if (!e || e.dead) return;
  e.dead = true;
  if (entries[entries.length - 1] === e) {
    entries.pop();
    ignoreNext();
    history.back();
  }
}

window.addEventListener("popstate", () => {
  if (ignorePops > 0) {
    ignorePops -= 1;
    if (ignorePops === 0) {
      const fns = afterIgnore;
      afterIgnore = [];
      fns.forEach((f) => f());
    }
    return;
  }
  const e = entries.pop();
  if (!e) return;
  if (e.type === "layer") {
    if (e.dead) {
      if (entries.length) history.back();
      return;
    }
    e.dead = true;
    e.close();
    return;
  }
  if (guard && guard() === false) {
    push(e);
    return;
  }
  if (stack.length > 1) {
    stack.pop();
    lastDir = "back";
    dropDead();
    emit();
  }
});

export function useNav() {
  const [s, set] = useState(stack);
  useEffect(() => {
    listeners.add(set);
    return () => listeners.delete(set);
  }, []);
  return { stack: s, top: s[s.length - 1], dir: lastDir, depth: s.length };
}

export function useLayer(onClose) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    const id = openLayer(() => ref.current());
    return () => closeLayer(id);
  }, []);
}
