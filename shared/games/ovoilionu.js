import { baseState, startPhase, finish, isWaiting, nameOf, addPoints, enabledItems, freshItem, pick, must } from "../kit.js";

const COLOR = "#F15BB5";
const SIDES = { a: "#4CC9F0", b: "#FF9F1C" };

export default {
  id: "ovoilionu",
  name: "Ovo ili ono",
  tagline: "Dve opcije, nema sredine. Ko misli kao većina?",
  players: { min: 2, max: 20 },
  color: COLOR,
  rules: [
    "Svako pitanje ima dve opcije i svako tajno izabere jednu.",
    "Uz svoj izbor pogodi i šta će izabrati većina. Pogođena većina donosi poen.",
    "Posle svakog pitanja vidi se kako ste se podelili i ko je šta izabrao.",
    "Na kraju saznajete ko misli najsličnije, a ko uvek ide protiv svih.",
  ],
  options: [
    { key: "cats", type: "categories", source: "ovoilionu", label: "Kategorije" },
    { key: "rounds", type: "choice", label: "Pitanja", def: 8, choices: [[5, "5"], [8, "8"], [12, "12"]] },
    { key: "guess", type: "toggle", label: "Pogađaj većinu", def: true },
    { key: "anon", type: "toggle", label: "Anonimno", def: false },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const items = enabledItems(ctx.content.ovoilionu, ctx.opts.cats).map(cleanItem).filter(Boolean);
    must(items.length, "Uključi bar jednu kategoriju.");
    const used = (ctx.memory.used ??= []);
    const keyOf = (x) => x.join("|");
    const count = Math.min(ctx.opts.rounds ?? 8, new Set(items.map(keyOf)).size);
    s.prompts = [];
    while (s.prompts.length < count) {
      const it = freshItem(ctx.rng, items, used, keyOf);
      if (!s.prompts.some((x) => keyOf(x) === keyOf(it))) s.prompts.push(ctx.rng() < 0.5 ? it : [it[1], it[0]]);
    }
    s.index = 0;
    s.choices = {};
    s.guesses = {};
    s.history = [];
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "choose", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "choose") return { ...base, ...chooseView(s) };
    if (s.phase === "reveal") return { ...base, ...revealView(s) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "choose" && a.type === "dilema") {
      must(isWaiting(s, pid));
      must(a.choice === "a" || a.choice === "b", "Izaberi jednu opciju.");
      if (s.opts.guess) must(a.guess === "a" || a.guess === "b", "Pogodi šta bira većina.");
      s.choices[pid] = a.choice;
      if (s.opts.guess) s.guesses[pid] = a.guess;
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
    if (s.phase === "choose") {
      scoreRound(s);
      return startPhase(s, "reveal");
    }
    if (s.phase === "reveal") {
      s.index++;
      if (s.index >= s.prompts.length) return conclude(s);
      s.choices = {};
      s.guesses = {};
      return startPhase(s, "choose", allIds(s));
    }
  },

  bot(view, rng) {
    if (view.phase !== "dilema") return null;
    const ids = view.options.map((o) => o.id);
    return { type: "dilema", choice: pick(rng, ids), guess: view.guess ? pick(rng, ids) : undefined };
  },
};

function cleanItem(x) {
  if (!Array.isArray(x) || x.length < 2) return null;
  const [a, b] = x.map((v) => (typeof v === "string" ? v.trim().slice(0, 120) : ""));
  return a && b && a !== b ? [a, b] : null;
}

function allIds(s) {
  return s.players.map((p) => p.id);
}

function roundLabel(s) {
  return `Pitanje ${s.index + 1} od ${s.prompts.length}`;
}

function chooseView(s) {
  const [a, b] = s.prompts[s.index];
  return {
    phase: "dilema",
    private: true,
    title: roundLabel(s),
    prompt: "Šta biraš?",
    options: [
      { id: "a", label: a, color: SIDES.a },
      { id: "b", label: b, color: SIDES.b },
    ],
    guess: s.opts.guess ? { prompt: "Šta bira većina?" } : null,
    button: "Potvrdi",
    waitText: "Čekamo ostale…",
  };
}

function scoreRound(s) {
  const pr = s.prompts[s.index];
  const ids = allIds(s).filter((p) => s.choices[p]);
  const count = { a: ids.filter((p) => s.choices[p] === "a").length, b: ids.filter((p) => s.choices[p] === "b").length };
  const majority = count.a > count.b ? "a" : count.b > count.a ? "b" : null;
  const scorers = s.opts.guess && majority ? allIds(s).filter((p) => s.guesses[p] === majority) : [];
  scorers.forEach((p) => addPoints(s, p, 1));
  s.history.push({ prompt: pr, choices: { ...s.choices }, count, majority, scorers });
}

function namesOf(s, r, side) {
  return s.players.filter((p) => r.choices[p.id] === side).map((p) => p.name);
}

function revealView(s) {
  const r = s.history[s.index];
  const [a, b] = r.prompt;
  const total = r.count.a + r.count.b;
  const last = s.index + 1 >= s.prompts.length;
  const row = (side, label) => {
    const n = r.count[side];
    const names = namesOf(s, r, side);
    return {
      label,
      text: s.opts.anon ? null : names.length ? names.join(", ") : "niko",
      tag: `${n} · ${percent(n, total)}%`,
      tagColor: SIDES[side],
      highlight: r.majority === side,
    };
  };
  const missing = s.players.filter((p) => !r.choices[p.id]).map((p) => p.name);
  const lines = [];
  if (s.opts.guess) lines.push(!r.majority ? "Nema većine, nema poena." : r.scorers.length ? `+1 za pogođenu većinu: ${joinNames(s, r.scorers)}` : "Niko nije pogodio većinu.");
  if (missing.length && !s.opts.anon) lines.push(`Bez izbora: ${missing.join(", ")}`);
  return {
    phase: "info",
    title: roundLabel(s),
    big: !total ? "Niko nije birao" : r.majority ? r.prompt[r.majority === "a" ? 0 : 1] : "Pola-pola",
    sub: !total || !r.majority ? null : r.count[r.majority] === total ? "Svi isto!" : "Većina bira ovo",
    list: [row("a", a), row("b", b)],
    lines,
    next: last ? "Kraj" : "Sledeće pitanje",
  };
}

function percent(n, total) {
  return total ? Math.round((n / total) * 100) : 0;
}

function conclude(s) {
  const ids = allIds(s);
  const minority = {};
  for (const h of s.history) for (const p of ids) if (h.majority && h.choices[p] && h.choices[p] !== h.majority) minority[p] = (minority[p] || 0) + 1;
  const maxMin = Math.max(0, ...Object.values(minority));
  const rebels = maxMin > 0 ? ids.filter((p) => minority[p] === maxMin) : [];
  const twins = bestPair(s);
  const split = mostSplit(s);
  const showStats = !s.opts.anon;
  const lines = [];
  if (showStats && twins) lines.push(`Najsličniji: ${nameOf(s, twins.p)} i ${nameOf(s, twins.q)} (${twins.same} od ${twins.total})`);
  if (split) lines.push(`Najviše ste se podelili oko: „${split[0]}“ ili „${split[1]}“`);
  const rows = [...s.players].sort((x, y) => (s.points[y.id] || 0) - (s.points[x.id] || 0) || (minority[x.id] || 0) - (minority[y.id] || 0));
  const tag = (p) => (showStats && rebels.includes(p.id) ? "Buntovnik" : null);
  if (s.opts.guess) {
    const best = s.points[rows[0].id] || 0;
    const winners = best > 0 ? rows.filter((p) => (s.points[p.id] || 0) === best).map((p) => p.id) : [];
    s.result = {
      title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : winners.length ? "Nerešeno na vrhu" : "Niko nije pogodio većinu",
      tone: winners.length ? "win" : "neutral",
      bigLabel: best > 0 ? "Najviše poena" : null,
      big: best > 0 ? String(best) : null,
      sub: winners.length > 1 ? joinNames(s, winners) : null,
      lines,
      list: rows.map((p) => ({ pid: p.id, label: p.name, color: p.color, text: pointsText(s.points[p.id] || 0), tag: tag(p), tagColor: COLOR, highlight: winners.includes(p.id) })),
      winners,
    };
  } else {
    s.result = {
      title: showStats && twins ? "Ko misli isto?" : "Kraj",
      tone: "neutral",
      lines,
      list: showStats
        ? rows.map((p) => ({ pid: p.id, label: p.name, color: p.color, text: minorityText(minority[p.id] || 0), tag: tag(p), tagColor: COLOR }))
        : [],
      winners: [],
    };
  }
  s.over = true;
  startPhase(s, "result");
}

function bestPair(s) {
  let best = null;
  const ids = allIds(s);
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      let same = 0;
      let total = 0;
      for (const h of s.history) {
        const x = h.choices[ids[i]];
        const y = h.choices[ids[j]];
        if (!x || !y) continue;
        total++;
        if (x === y) same++;
      }
      if (total && same && (!best || same / total > best.same / best.total || (same / total === best.same / best.total && same > best.same))) best = { p: ids[i], q: ids[j], same, total };
    }
  }
  return best;
}

function mostSplit(s) {
  let best = null;
  for (const h of s.history) {
    const total = h.count.a + h.count.b;
    if (total < 2) continue;
    const gap = Math.abs(h.count.a - h.count.b) / total;
    if (!best || gap < best.gap) best = { gap, prompt: h.prompt };
  }
  return best && best.gap < 0.5 ? best.prompt : null;
}

function joinNames(s, ids) {
  const names = ids.map((p) => nameOf(s, p));
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} i ${names[names.length - 1]}`;
}

function plural(n, one, few, many) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}

function pointsText(n) {
  return `${n} ${plural(n, "poen", "poena", "poena")}`;
}

function minorityText(n) {
  if (!n) return "uvek sa većinom";
  return `${n} ${plural(n, "put", "puta", "puta")} u manjini`;
}
