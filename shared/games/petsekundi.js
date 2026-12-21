import { baseState, startPhase, nameOf, addPoints, enabledItems, shuffle, freshOrder, markUsed, must } from "../kit.js";

const COLOR = "#FF4F64";

export default {
  id: "petsekundi",
  name: "5 sekundi",
  tagline: "Nabroj tri stvari. Imaš pet sekundi.",
  players: { min: 2, max: 20 },
  onePhoneOnly: true,
  color: COLOR,
  rules: [
    "Igrač na potezu dobije zadatak, na primer „Nabroj 3 marke automobila“.",
    "Ima samo 5 sekundi da naglas kaže tri stvari.",
    "Ostali odlučuju da li je uspeo. Uspeh je poen.",
    "Telefon ide sledećem. Posle poslednjeg kruga pobeđuje ko ima najviše poena.",
  ],
  options: [
    { key: "cats", type: "categories", source: "petsekundi", label: "Kategorije" },
    { key: "seconds", type: "choice", label: "Vreme", def: 5, choices: [[5, "5 s"], [7, "7 s"], [10, "10 s"]] },
    { key: "rounds", type: "choice", label: "Krugova", def: 3, choices: [[1, "1"], [2, "2"], [3, "3"], [5, "5"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng, opts } = ctx;
    const items = [...new Set(enabledItems(ctx.content.petsekundi ?? [], opts.cats))];
    must(items.length >= 3, "Uključi još kategorija.");
    const tasks = freshOrder(rng, items, (ctx.memory.used ??= []));
    const order = shuffle(rng, s.players.map((p) => p.id));
    s.seconds = opts.seconds ?? 5;
    s.rounds = opts.rounds ?? 3;
    s.turns = [];
    for (let r = 0; r < s.rounds; r++) order.forEach((pid) => s.turns.push({ pid, round: r + 1, task: tasks[s.turns.length % tasks.length], ok: null }));
    s.index = 0;
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "ready");
    return s;
  },

  view(s) {
    const base = { phase: s.phase, waiting: s.waiting };
    const t = s.turns[s.index];
    if (s.phase === "ready") return { ...base, ...readyView(s, t) };
    if (s.phase === "rush") {
      return { ...base, who: t.pid, name: nameOf(s, t.pid), task: t.task, seconds: s.seconds, turn: s.index + 1, turns: s.turns.length };
    }
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "ready" && a.type === "next") {
      must(host, "Samo domaćin.");
      this.advance(s);
      return;
    }
    if (s.phase === "rush" && a.type === "judge") {
      must(host, "Samo domaćin.");
      must(typeof a.ok === "boolean", "Izaberi.");
      s.turns[s.index].ok = a.ok;
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    if (s.phase === "ready") {
      if (s.memory) markUsed((s.memory.used ??= []), [s.turns[s.index].task]);
      return startPhase(s, "rush");
    }
    if (s.phase === "rush") {
      const t = s.turns[s.index];
      if (t.ok) addPoints(s, t.pid, 1);
      s.index++;
      if (s.index >= s.turns.length) return conclude(s);
      return startPhase(s, "ready");
    }
  },

  bot(view, rng) {
    return view.phase === "rush" ? { type: "judge", ok: rng() < 0.5 } : null;
  },
};

function readyView(s, t) {
  const n = s.players.length;
  const prev = s.turns[s.index - 1];
  return {
    phase: "info",
    title: s.rounds > 1 ? `Krug ${t.round} od ${s.rounds}` : `Igrač ${s.index + 1} od ${n}`,
    big: nameOf(s, t.pid),
    starter: t.pid,
    sub: prev ? `${nameOf(s, prev.pid)}: ${prev.ok ? "uspeh" : "nije uspeo/la"}` : null,
    next: "Kreni",
  };
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  const top = s.points[rows[0].id] || 0;
  const winners = top > 0 ? rows.filter((p) => (s.points[p.id] || 0) === top).map((p) => p.id) : [];
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : winners.length ? "Nerešeno na vrhu" : "Niko nije uspeo",
    tone: winners.length ? "win" : "neutral",
    list: rows.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      tag: String(s.points[p.id] || 0),
      tagColor: COLOR,
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}
