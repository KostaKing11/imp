import { baseState, startPhase, finish, isWaiting, nameOf, tally, addPoints, playerOptions, enabledItems, freshItem, must } from "../kit.js";

const COLOR = "#7C7CFF";

export default {
  id: "kobipre",
  name: "Ko bi pre?",
  tagline: "Tajno uperi prst. Pogodi koga će uperiti svi.",
  players: { min: 3, max: 20 },
  color: COLOR,
  rules: [
    "Svako pitanje počinje sa „Ko bi pre…?“ i svako tajno izabere jednog igrača. Može i sebe.",
    "Kad svi glasaju, otkriva se ko je dobio najviše glasova.",
    "Ako tvoj glas pogodi izbor grupe, dobijaš poen. Za to što grupa izabere tebe ne dobijaš ništa.",
    "Ko najbolje čita grupu, pobeđuje.",
  ],
  options: [
    { key: "cats", type: "categories", source: "kobipre", label: "Kategorije" },
    { key: "rounds", type: "choice", label: "Pitanja", def: 8, choices: [[5, "5"], [8, "8"], [12, "12"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const items = enabledItems(ctx.content.kobipre, ctx.opts.cats);
    must(items.length, "Uključi bar jednu kategoriju.");
    const count = Math.min(ctx.opts.rounds ?? 8, new Set(items).size);
    const used = (ctx.memory.used ??= []);
    s.prompts = Array.from({ length: count }, () => freshItem(ctx.rng, items, used, (x) => x));
    s.index = 0;
    s.votes = {};
    s.history = [];
    s.chosen = {};
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "vote", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "vote") return { ...base, ...voteView(s) };
    if (s.phase === "reveal") return { ...base, ...revealView(s) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "vote" && a.type === "pick") {
      must(isWaiting(s, pid));
      must(s.players.some((p) => p.id === a.choice), "Izaberi igrača.");
      s.votes[pid] = a.choice;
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
    if (s.phase === "vote") {
      scoreRound(s);
      return startPhase(s, "reveal");
    }
    if (s.phase === "reveal") {
      s.index++;
      if (s.index >= s.prompts.length) return conclude(s);
      s.votes = {};
      return startPhase(s, "vote", allIds(s));
    }
  },
};

function allIds(s) {
  return s.players.map((p) => p.id);
}

function roundLabel(s) {
  return `Pitanje ${s.index + 1} od ${s.prompts.length}`;
}

function voteView(s) {
  return {
    phase: "pick",
    private: true,
    prompt: s.prompts[s.index],
    sub: `${roundLabel(s)} · Glas je tajan. Možeš da izabereš i sebe.`,
    options: playerOptions(s),
    button: "Glasaj",
    waitText: "Čekamo ostale glasove…",
  };
}

function scoreRound(s) {
  const { counts, top } = tally(s.votes);
  const scorers = s.players.map((p) => p.id).filter((voter) => top.includes(s.votes[voter]));
  scorers.forEach((p) => addPoints(s, p, 1));
  for (const [pid, n] of Object.entries(counts)) s.chosen[pid] = (s.chosen[pid] || 0) + n;
  s.history.push({ prompt: s.prompts[s.index], counts, top, scorers });
}

function revealView(s) {
  const r = s.history[s.index];
  const last = s.index + 1 >= s.prompts.length;
  const rows = s.players
    .filter((p) => r.counts[p.id])
    .sort((a, b) => r.counts[b.id] - r.counts[a.id])
    .map((p) => ({ pid: p.id, label: p.name, color: p.color, text: votesText(r.counts[p.id]), highlight: r.top.includes(p.id) }));
  return {
    phase: "info",
    title: roundLabel(s),
    big: r.prompt,
    sub: topText(s, r.top),
    list: rows,
    lines: [r.scorers.length ? `+1 za pogođen izbor grupe: ${joinNames(s, r.scorers)}` : "Ovog puta bez poena."],
    next: last ? "Kraj" : "Sledeće pitanje",
  };
}

function topText(s, top) {
  if (!top.length) return "Nema glasova.";
  if (top.length === 1) return `Izbor grupe: ${nameOf(s, top[0])}`;
  return `Izjednačeno: ${joinNames(s, top)}`;
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  const best = s.points[rows[0].id] || 0;
  const winners = rows.filter((p) => (s.points[p.id] || 0) === best).map((p) => p.id);
  const favorites = mostChosen(s);
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : "Nerešeno na vrhu",
    tone: "win",
    bigLabel: "Najviše poena",
    big: String(best),
    sub: favoriteText(s, favorites),
    list: rows.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      text: pointsText(s.points[p.id] || 0),
      tag: favorites.includes(p.id) ? "Najčešći izbor" : null,
      tagColor: COLOR,
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function mostChosen(s) {
  const max = Math.max(0, ...Object.values(s.chosen));
  if (!max) return [];
  return s.players.filter((p) => s.chosen[p.id] === max).map((p) => p.id);
}

function favoriteText(s, favorites) {
  if (!favorites.length) return null;
  const n = s.chosen[favorites[0]];
  if (favorites.length === 1) return `Najčešći izbor: ${nameOf(s, favorites[0])} (${timesText(n)})`;
  return `Najčešći izbor: ${joinNames(s, favorites)} (po ${timesText(n)})`;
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

function votesText(n) {
  return `${n} ${plural(n, "glas", "glasa", "glasova")}`;
}

function timesText(n) {
  return `${n} ${plural(n, "put", "puta", "puta")}`;
}

function pointsText(n) {
  return `${n} ${plural(n, "poen", "poena", "poena")}`;
}
