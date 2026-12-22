import { shuffle, makeRng, randInt, must, markUsed, freshOrder } from "./kit.js";

export function makePool(rng, items, memory, weights = null) {
  const weightOf = weights?.size ? (x) => weights.get(x) ?? 1 : null;
  return freshOrder(rng, items, (memory.used ??= []), undefined, weightOf);
}

export function takeDeck(s, size) {
  const n = Math.min(size, s.pool.length);
  return Array.from({ length: n }, (_, k) => s.pool[(s.cursor + k) % s.pool.length]);
}

export function spendDeck(s, deck, results) {
  const shown = Array.isArray(results) ? results.reduce((m, r) => (Number.isInteger(r?.i) && r.i < deck.length ? Math.max(m, r.i + 2) : m), 1) : 1;
  const count = Math.min(shown, deck.length);
  if (s.memory) markUsed((s.memory.used ??= []), deck.slice(0, count));
  s.cursor = (s.cursor + count) % s.pool.length;
}

export function readResults(deck, results, skipLimit = Infinity) {
  const hits = [];
  const skips = [];
  const seen = new Set();
  for (const r of Array.isArray(results) ? results.slice(0, deck.length) : []) {
    if (!r || !Number.isInteger(r.i) || r.i < 0 || r.i >= deck.length || seen.has(r.i)) continue;
    if (!r.ok && skips.length >= skipLimit) continue;
    seen.add(r.i);
    (r.ok ? hits : skips).push(deck[r.i]);
  }
  return { hits, skips };
}

export function makeTeams(rng, players, defs) {
  const order = shuffle(rng, players.map((p) => p.id));
  return defs.map((t, i) => ({ ...t, members: order.filter((_, j) => j % 2 === i), score: 0 }));
}

export function teamsView(s) {
  return { phase: "timovi", teams: s.teams.map((t) => ({ name: t.name, color: t.color, members: t.members })), min: s.teamMin };
}

export function teamsAct(s, a, host) {
  if (a.type === "shuffle") {
    must(host, "Samo domaćin.");
    s.seed = (s.seed + 1) >>> 0;
    s.teams = makeTeams(makeRng(s.seed), s.players, s.teams).map((t) => ({ ...t, score: 0 }));
    return true;
  }
  if (a.type === "move") {
    must(host, "Samo domaćin.");
    const from = s.teams.findIndex((t) => t.members.includes(a.pid));
    must(from >= 0, "Nema tog igrača.");
    s.teams[from].members = s.teams[from].members.filter((p) => p !== a.pid);
    s.teams[1 - from].members.push(a.pid);
    return true;
  }
  return false;
}

export function teamsReady(s) {
  return s.teams.every((t) => t.members.length >= s.teamMin);
}

export function fixTeams(s) {
  for (let k = 0; k < s.players.length && !teamsReady(s); k++) {
    const [small, big] = s.teams[0].members.length < s.teams[1].members.length ? s.teams : [s.teams[1], s.teams[0]];
    small.members.push(big.members.pop());
  }
}

export function teamTurns(rng, teams, rounds) {
  const per = Math.max(...teams.map((t) => t.members.length));
  const first = randInt(rng, 2);
  const turns = [];
  for (let r = 0; r < rounds; r++) {
    for (let k = 0; k < per; k++) {
      for (let j = 0; j < 2; j++) {
        const ti = (first + j) % 2;
        const t = teams[ti];
        if (t.members.length) turns.push({ pid: t.members[(r * per + k) % t.members.length], team: ti, round: r + 1 });
      }
    }
  }
  return turns;
}

export function hitsText(n) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} pogođena`;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return `${n} pogođene`;
  return `${n} pogođenih`;
}
