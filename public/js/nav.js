import { useEffect, useState } from "./lib.js";

const listeners = new Set();
let stack = [{ name: "home", params: {} }];
let lastDir = "fwd";

const emit = () => {
  for (const l of listeners) l([...stack]);
};

export function go(name, params = {}) {
  stack.push({ name, params });
  lastDir = "fwd";
  history.pushState({ depth: stack.length }, "");
  emit();
}

export function replace(name, params = {}) {
  stack[stack.length - 1] = { name, params };
  lastDir = "fwd";
  emit();
}

export function reset(items, dir = "back") {
  const old = stack.length;
  stack = [stack[0], ...items.map(([name, params = {}]) => ({ name, params }))];
  lastDir = dir;
  emit();
  const diff = stack.length - old;
  if (diff < 0) {
    ignorePops += 1;
    history.go(diff);
  }
  for (let i = 0; i < diff; i++) history.pushState({ depth: old + i + 1 }, "");
}

export function home() {
  reset([]);
}

let ignorePops = 0;
let guard = null;
export function setBackGuard(fn) {
  guard = fn;
}

export function back() {
  history.back();
}

window.addEventListener("popstate", () => {
  if (ignorePops > 0) {
    ignorePops -= 1;
    return;
  }
  if (guard && guard() === false) {
    history.pushState({ depth: stack.length }, "");
    return;
  }
  if (stack.length > 1) {
    stack.pop();
    lastDir = "back";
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
