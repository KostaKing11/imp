import { startPhase, must, nameOf } from "./kit.js";

export const KINDS = ["hit", "tabu", "skip"];
const GRACE_MS = 3500;

export const inRoom = (s) => s.mode === "multi";

export function openTurn(s, phase, pid) {
  startPhase(s, phase, inRoom(s) ? [pid] : []);
  if (inRoom(s)) s.turnOf = pid;
}

export const freshLive = () => ({ go: false, at: 0, marks: [] });

const countOf = (t, kind) => t.marks.filter((m) => m.r === kind).length;

export function liveAct(s, t, pid, a, { seconds, skipLimit = Infinity, mayFoul = () => false }) {
  if (a.type === "go") {
    must(pid === t.pid, "Nisi na redu.");
    if (!t.go) {
      t.go = true;
      s.deadline = Date.now() + seconds * 1000 + GRACE_MS;
    }
    return "ok";
  }
  if (a.type === "mark") {
    must(KINDS.includes(a.r) && Number.isInteger(a.i) && a.i >= 0 && a.i < t.deck.length);
    must(a.r === "tabu" ? mayFoul(pid) : pid === t.pid, "Nisi na redu.");
    must(t.go);
    if (a.i < t.at || (a.r === "skip" && countOf(t, "skip") >= skipLimit)) return "ok";
    t.marks.push({ i: a.i, r: a.r });
    t.at = a.i + 1;
    return "ok";
  }
  if (a.type === "done") {
    must(pid === t.pid, "Nisi na redu.");
    must(t.go);
    return "done";
  }
  return null;
}

export const liveResults = (t) => t.marks.map((m) => ({ i: m.i, ok: m.r === "hit", r: m.r }));

export function liveBase(s, t, seconds) {
  return {
    live: true,
    seconds,
    go: t.go,
    left: t.go ? Math.max(0, s.deadline - GRACE_MS - Date.now()) : null,
    at: t.at,
    hits: countOf(t, "hit"),
    skipped: countOf(t, "skip"),
    fouls: countOf(t, "tabu"),
  };
}

export function nextUp(s) {
  const gone = s.gone ?? [];
  const rest = s.turns.slice((s.index ?? s.turn) + 1).map((t) => t.pid ?? t);
  return rest.find((pid) => !gone.includes(pid)) ?? null;
}

export function watchView(s, t, seconds, { card = null, foul = false, score = null } = {}) {
  const last = t.marks[t.marks.length - 1];
  return {
    ...liveBase(s, t, seconds),
    phase: "watch",
    who: t.pid,
    name: nameOf(s, t.pid),
    card: t.go && t.at < t.deck.length ? card : null,
    foul,
    last: last ? { n: t.marks.length, r: last.r } : null,
    score,
    board: score ? null : s.players.map((p) => ({ pid: p.id, points: (s.points[p.id] || 0) + (p.id === t.pid ? countOf(t, "hit") : 0) })),
    nextUp: nextUp(s),
  };
}

export const nextCan = (s, pid) => (inRoom(s) ? { can: pid != null && nextUp(s) === pid } : {});

export function liveBot(view, rng, kinds = ["hit", "hit", "skip"]) {
  if (!view.go) return { type: "go" };
  if (view.at >= view.deck.length || rng() < 0.2) return { type: "done" };
  return { type: "mark", i: view.at, r: kinds[Math.floor(rng() * kinds.length)] };
}
