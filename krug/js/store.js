import { useEffect, useState } from "./lib.js";
import { PALETTE } from "../shared/palette.js";
import { GAMES } from "../shared/runner.js";
import { CONTENT, newCategories, addNewCategories } from "../shared/content/index.js";

const KEY = "krug.v1";
const listeners = new Set();

const randomToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return [...bytes].map((b) => b.toString(36).padStart(2, "0")).join("").slice(0, 28);
};

const DEFAULT = () => ({
  players: [],
  mode: "one",
  opts: {},
  theme: "noc",
  profile: { name: "", color: PALETTE[Math.floor(Math.random() * 8)], token: randomToken() },
  custom: {},
  scores: {},
  lastRoom: null,
  sound: true,
  plays: {},
  homeCat: "all",
  homeSort: "rec",
  fitOnly: false,
  favs: [],
  favOnly: false,
});

export function countPlay(id) {
  update((st) => {
    st.plays = st.plays ?? {};
    st.plays[id] = (st.plays[id] ?? 0) + 1;
  });
}

export function toggleFav(id) {
  update((st) => {
    const favs = st.favs ?? [];
    st.favs = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
  });
}

export function meetNewCategories(st) {
  const seen = st.seenCats ?? {};
  for (const g of GAMES) {
    for (const o of g.options ?? []) {
      const picked = o.type === "categories" && st.opts?.[g.id]?.[o.key];
      if (Array.isArray(picked)) st.opts[g.id][o.key] = addNewCategories(o.source, picked, seen[o.source]);
    }
  }
  st.seenCats = Object.fromEntries(Object.keys(CONTENT).filter((k) => Array.isArray(CONTENT[k])).map((k) => [k, newCategories(k)]).filter(([, list]) => list.length));
  return st;
}

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw && typeof raw === "object") {
      const base = DEFAULT();
      return meetNewCategories({ ...base, ...raw, profile: { ...base.profile, ...raw.profile }, favs: Array.isArray(raw.favs) ? raw.favs : [] });
    }
  } catch {}
  return meetNewCategories(DEFAULT());
}

export const store = { state: load() };

export function update(fn) {
  const next = structuredClone(store.state);
  fn(next);
  store.state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
  for (const l of listeners) l(next);
}

export function useStore() {
  const [s, set] = useState(store.state);
  useEffect(() => {
    listeners.add(set);
    set(store.state);
    return () => listeners.delete(set);
  }, []);
  return s;
}

let nextPlayerId = Date.now();
export const newPlayerId = () => `l${(nextPlayerId++).toString(36)}`;

export function nextFreeColor(players) {
  const taken = new Set(players.map((p) => p.color));
  return PALETTE.find((c) => !taken.has(c)) ?? PALETTE[players.length % PALETTE.length];
}

export function addScores(points, players) {
  update((s) => {
    for (const [pid, n] of Object.entries(points ?? {})) {
      const p = players.find((x) => x.id === pid);
      if (!p) continue;
      const key = p.name.trim().toLowerCase();
      const row = (s.scores[key] ??= { name: p.name, color: p.color, points: 0 });
      row.points += n;
      row.name = p.name;
      row.color = p.color;
    }
  });
}

export const onStore = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
