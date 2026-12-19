import { baseState, startPhase, finish, isWaiting, nameOf, tally, addPoints, enabledItems, freshItem, shuffle, must } from "../kit.js";

const COLOR = "#FFE45C";
const BONUS = 2;

export default {
  id: "odgovori",
  name: "Najbolji odgovor",
  tagline: "Svi pišu, niko ne zna čije je čije. Najjači odgovor nosi.",
  players: { min: 3, max: 20 },
  color: COLOR,
  rules: [
    "Svi dobiju istu temu i tajno napišu kratak odgovor. Što smešnije, to bolje.",
    "Odgovori se pokažu bez imena i svako tajno glasa za najbolji. Za svoj ne može.",
    "Svaki glas je poen, a najbolji odgovor runde dobija još 2 poena.",
    "Posle poslednje runde pobeđuje ko ima najviše poena.",
  ],
  options: [
    { key: "cats", type: "categories", source: "odgovori", label: "Kategorije" },
    { key: "rounds", type: "choice", label: "Rundi", def: 5, choices: [[3, "3"], [5, "5"], [8, "8"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng } = ctx;
    const items = enabledItems(ctx.content.odgovori, ctx.opts.cats);
    must(items.length, "Uključi bar jednu kategoriju.");
    const count = Math.min(ctx.opts.rounds ?? 5, new Set(items).size);
    const used = (ctx.memory.used ??= []);
    s.rounds = Array.from({ length: count }, () => ({
      prompt: freshItem(rng, items, used, (x) => x),
      order: shuffle(rng, allIds(s)),
      answers: {},
      entries: [],
      votes: {},
      counts: {},
      winner: null,
    }));
    s.index = 0;
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "write", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    const r = s.rounds[s.index];
    if (s.phase === "write") return { ...base, ...writeView(s, r) };
    if (s.phase === "vote") return { ...base, ...voteView(s, r, pid) };
    if (s.phase === "reveal") return { ...base, ...revealView(s, r) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    const r = s.rounds[s.index];
    if (s.phase === "write" && a.type === "write") {
      must(isWaiting(s, pid));
      r.answers[pid] = String(a.values?.[0] ?? "").trim().slice(0, 60);
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "vote" && a.type === "pick") {
      must(isWaiting(s, pid));
      must(optionsFor(r, pid).some((e) => e.id === a.choice), "Izaberi odgovor.");
      r.votes[pid] = a.choice;
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "reveal" && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    const r = s.rounds[s.index];
    if (s.phase === "write") return startVote(s, r);
    if (s.phase === "vote") return closeRound(s, r);
    if (s.phase === "reveal") {
      s.index++;
      if (s.index >= s.rounds.length) return conclude(s);
      return startPhase(s, "write", allIds(s));
    }
  },
};

function allIds(s) {
  return s.players.map((p) => p.id);
}

function roundLabel(s) {
  return `Runda ${s.index + 1} od ${s.rounds.length}`;
}

function writeView(s, r) {
  return {
    phase: "write",
    private: true,
    card: { title: roundLabel(s), big: r.prompt, tone: "neutral" },
    prompt: "Napiši kratak odgovor. Glasa se bez imena, pa slobodno.",
    fields: [{ placeholder: "Tvoj odgovor…", max: 60 }],
    button: "Pošalji",
    waitText: "Čekamo ostale odgovore…",
  };
}

function startVote(s, r) {
  r.entries = r.order.filter((pid) => r.answers[pid]).map((pid, i) => ({ id: `a${i + 1}`, pid, text: r.answers[pid] }));
  const voters = allIds(s).filter((pid) => optionsFor(r, pid).length);
  if (!voters.length) return closeRound(s, r);
  startPhase(s, "vote", voters);
}

function optionsFor(r, pid) {
  return r.entries.filter((e) => e.pid !== pid);
}

function voteView(s, r, pid) {
  return {
    phase: "pick",
    private: true,
    prompt: "Koji odgovor je najbolji?",
    sub: r.prompt,
    options: optionsFor(r, pid).map((e) => ({ id: e.id, label: e.text })),
    button: "Glasaj",
    waitText: "Čekamo ostale glasove…",
  };
}

function closeRound(s, r) {
  const { counts, winner } = tally(r.votes);
  r.counts = counts;
  r.winner = winner;
  for (const e of r.entries) addPoints(s, e.pid, counts[e.id] || 0);
  if (winner) addPoints(s, entryById(r, winner).pid, BONUS);
  startPhase(s, "reveal");
}

function entryById(r, id) {
  return r.entries.find((e) => e.id === id);
}

function revealView(s, r) {
  const last = s.index + 1 >= s.rounds.length;
  const rows = [...r.entries]
    .sort((a, b) => (r.counts[b.id] || 0) - (r.counts[a.id] || 0))
    .map((e) => ({
      pid: e.pid,
      label: nameOf(s, e.pid),
      color: colorOf(s, e.pid),
      text: e.text,
      tag: votesText(r.counts[e.id] || 0),
      tagColor: COLOR,
      highlight: e.id === r.winner,
    }));
  return {
    phase: "info",
    title: roundLabel(s),
    big: r.prompt,
    list: rows,
    lines: [winnerLine(s, r)],
    next: last ? "Kraj" : "Sledeća runda",
  };
}

function winnerLine(s, r) {
  if (!r.entries.length) return "Nema odgovora u ovoj rundi.";
  if (r.winner) return `Najbolji odgovor: ${nameOf(s, entryById(r, r.winner).pid)} (+${BONUS} bonus)`;
  if (Object.keys(r.counts).length) return "Izjednačeno na vrhu, bez bonusa.";
  return "Bez glasova u ovoj rundi.";
}

function bestAnswer(s) {
  let best = null;
  for (const r of s.rounds) {
    for (const e of r.entries) {
      const n = r.counts[e.id] || 0;
      if (n && (!best || n > best.n)) best = { ...e, n };
    }
  }
  return best;
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  const top = s.points[rows[0].id] || 0;
  const winners = rows.filter((p) => (s.points[p.id] || 0) === top).map((p) => p.id);
  const best = bestAnswer(s);
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : "Nerešeno na vrhu",
    tone: "win",
    bigLabel: "Najviše poena",
    big: String(top),
    sub: best ? `Najjači odgovor: „${best.text}“ (${nameOf(s, best.pid)}, ${votesText(best.n)})` : null,
    list: rows.map((p) => ({ pid: p.id, label: p.name, color: p.color, text: pointsText(s.points[p.id] || 0), highlight: winners.includes(p.id) })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function colorOf(s, pid) {
  return s.players.find((p) => p.id === pid)?.color;
}

function plural(n, one, few, many) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}

function votesText(n) {
  return `${n} ${plural(n, "glas", "glasa", "glasova")}`;
}

function pointsText(n) {
  return `${n} ${plural(n, "poen", "poena", "poena")}`;
}
