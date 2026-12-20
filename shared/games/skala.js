import { baseState, startPhase, finish, isWaiting, nameOf, addPoints, enabledItems, freshItems, randInt, shuffle, must } from "../kit.js";

const STEPS = [[4, 4], [10, 3], [18, 2], [28, 1]];

export default {
  id: "skala",
  name: "Skala",
  tagline: "Jedan zna gde je tačka. Ostali čitaju misli.",
  players: { min: 2, max: 20 },
  color: "#A3E635",
  rules: [
    "Svake runde jedan igrač je kazivač i jedini vidi tačku na skali između dve suprotnosti.",
    "Kazivač napiše JEDNU stvar koja stoji baš tu, ne na kraju skale.",
    "Ostali tajno pomere strelicu gde misle da je tačka. Što bliže, to više poena, do 4.",
    "Kazivač dobija prosek poena svojih pogađača. Svako kazuje jednom po krugu.",
  ],
  options: [
    { key: "cats", type: "categories", source: "spectrums", label: "Kategorije" },
    { key: "rounds", type: "choice", label: "Rundi", def: 1, choices: [[1, "1 krug"], [2, "2 kruga"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng } = ctx;
    const items = enabledItems(ctx.content.spectrums, ctx.opts.cats);
    must(items.length, "Uključi bar jednu kategoriju.");
    const used = (ctx.memory.used ??= []);
    const ids = shuffle(rng, s.players.map((p) => p.id));
    const order = Array.from({ length: ctx.opts.rounds === 2 ? 2 : 1 }, () => ids).flat();
    const scales = freshItems(rng, items, used, order.length, (x) => x.join("|"));
    s.rounds = order.map((giver, i) => {
      const [left, right] = scales[i];
      return { giver, left, right, target: 5 + randInt(rng, 91), clue: "", guesses: {}, gained: {} };
    });
    s.index = 0;
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "clue", [order[0]]);
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    const r = s.rounds[s.index];
    if (s.phase === "clue") return { ...base, ...clueView(s, r) };
    if (s.phase === "guess") {
      return {
        ...base,
        phase: "dial",
        private: true,
        prompt: `Trag daje ${nameOf(s, r.giver)}. Pomeri strelicu tamo gde misliš da trag stoji.`,
        left: r.left,
        right: r.right,
        clue: clueText(r),
        button: "Gotovo",
        waitText: "Čekamo ostale…",
      };
    }
    if (s.phase === "reveal") {
      return {
        ...base,
        phase: "info",
        title: `Runda ${s.index + 1} od ${s.rounds.length}`,
        big: clueText(r),
        sub: `Trag: ${nameOf(s, r.giver)}`,
        meter: meter(s, r),
        list: roundRows(s, r),
        next: s.index + 1 >= s.rounds.length ? "Konačni rezultat" : "Sledeća runda",
      };
    }
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    const r = s.rounds[s.index];
    if (s.phase === "clue" && a.type === "write") {
      must(isWaiting(s, pid));
      r.clue = String(a.values?.[0] ?? "").trim().slice(0, 40);
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "guess" && a.type === "dial") {
      must(isWaiting(s, pid));
      const value = Number(a.value);
      must(Number.isFinite(value), "Pomeri strelicu.");
      r.guesses[pid] = Math.max(0, Math.min(100, Math.round(value)));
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
    if (s.phase === "clue") return startPhase(s, "guess", s.players.map((p) => p.id).filter((p) => p !== r.giver));
    if (s.phase === "guess") {
      scoreRound(s, r);
      return startPhase(s, "reveal");
    }
    if (s.phase === "reveal") {
      s.index++;
      if (s.index >= s.rounds.length) return conclude(s);
      return startPhase(s, "clue", [s.rounds[s.index].giver]);
    }
  },
};

function clueText(r) {
  return r.clue || "(bez traga)";
}

function clueView(s, r) {
  return {
    phase: "write",
    private: true,
    card: {
      title: "Ti si kazivač",
      big: `${r.left} ↔ ${r.right}`,
      sub: "Samo ti vidiš gde je tačka.",
      tone: "neutral",
      meter: { left: r.left, right: r.right, target: r.target },
    },
    prompt: "Napiši JEDNU stvar koja stoji baš na toj tački skale.",
    fields: [{ placeholder: "Jedna reč ili kratak pojam…", max: 40 }],
    button: "Pošalji trag",
    waitText: `${nameOf(s, r.giver)} smišlja trag…`,
  };
}

function skalaPoints(guess, target) {
  const d = Math.abs(guess - target);
  return STEPS.find(([max]) => d <= max)?.[1] ?? 0;
}

function scoreRound(s, r) {
  const guessers = Object.keys(r.guesses);
  let total = 0;
  for (const pid of guessers) {
    r.gained[pid] = skalaPoints(r.guesses[pid], r.target);
    total += r.gained[pid];
  }
  r.gained[r.giver] = guessers.length ? Math.round(total / guessers.length) : 0;
  for (const [pid, n] of Object.entries(r.gained)) addPoints(s, pid, n);
}

function meter(s, r) {
  const marks = Object.entries(r.guesses).map(([pid, value]) => {
    const p = s.players.find((x) => x.id === pid);
    return { value, color: p?.color, label: p?.name ?? "?" };
  });
  return { left: r.left, right: r.right, target: r.target, marks };
}

function pointsText(n = 0) {
  return `+${totalText(n)}`;
}

function roundRows(s, r) {
  return s.players.map((p) => {
    const giver = p.id === r.giver;
    const guessed = p.id in r.guesses;
    return {
      pid: p.id,
      label: p.name,
      color: p.color,
      tag: giver ? "Kazivač" : null,
      tagColor: "#A3E635",
      text: giver || guessed ? pointsText(r.gained[p.id]) : "bez pogađanja",
      highlight: !giver && r.gained[p.id] === 4,
    };
  });
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  const best = s.points[rows[0].id] || 0;
  const winners = rows.filter((p) => (s.points[p.id] || 0) === best).map((p) => p.id);
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : "Nerešeno na vrhu",
    tone: "win",
    bigLabel: "Najviše poena",
    big: String(best),
    sub: winners.length > 1 ? winners.map((p) => nameOf(s, p)).join(", ") : null,
    list: rows.map((p) => ({ pid: p.id, label: p.name, color: p.color, text: totalText(s.points[p.id] || 0), highlight: winners.includes(p.id) })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function totalText(n) {
  if (n % 10 === 1 && n % 100 !== 11) return `${n} poen`;
  return `${n} poena`;
}
