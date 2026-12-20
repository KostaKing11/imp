import { baseState, startPhase, finish, isWaiting, nameOf, addPoints, shuffle, must } from "../kit.js";

const COLOR = "#F72585";

export default {
  id: "kosamja",
  name: "Ko sam ja?",
  tagline: "Svi znaju ko si. Samo ti ne.",
  players: { min: 2, max: 16 },
  color: COLOR,
  rules: [
    "Svako dobije poznatu ličnost ili lik. Svi vide tvoj, samo ti ne.",
    "Postavljaj pitanja na koja se odgovara sa da ili ne. Na primer: „Jesam li stvaran?“",
    "U sobi: kad pogodiš, stisni dugme. Ko pre pogodi, više poena.",
    "Na jednom telefonu: drži telefon na čelu i pogodi što više likova pre isteka vremena.",
  ],
  options: [
    { key: "cats", type: "categories", source: "kosamja", label: "Kategorije" },
    { key: "seconds", type: "choice", label: "Vreme po igraču", note: "Na jednom telefonu", def: 90, choices: [[60, "1 min"], [90, "1,5 min"], [120, "2 min"], [180, "3 min"]] },
    { key: "rounds", type: "choice", label: "Krugova", note: "Na jednom telefonu", def: 1, choices: [[1, "1"], [2, "2"], [3, "3"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng, opts } = ctx;
    const cats = (ctx.content.kosamja ?? []).filter((c) => !opts.cats || opts.cats.includes(c.name));
    const all = cats.flatMap((c) => c.items.filter((t) => typeof t === "string" && t.trim()).map((t) => ({ t: t.trim().slice(0, 60), c: c.name })));
    const unique = [...new Map(all.map((x) => [x.t, x])).values()];
    must(unique.length >= (ctx.mode === "multi" ? s.players.length : 1), "Uključi još kategorija.");
    const used = (ctx.memory.used ??= []);
    const fresh = shuffle(rng, unique.filter((x) => !used.includes(x.t)));
    const stale = shuffle(rng, unique.filter((x) => used.includes(x.t)));
    s.deck = [...fresh, ...stale];
    s.players.forEach((p) => addPoints(s, p.id, 0));
    if (ctx.mode === "multi") {
      s.chars = {};
      s.players.forEach((p, i) => (s.chars[p.id] = s.deck[i]));
      remember(used, s.deck.slice(0, s.players.length), unique.length);
      s.deck = [];
      s.order = [];
      startPhase(s, "guess", s.players.map((p) => p.id));
      return s;
    }
    const rounds = opts.rounds ?? 1;
    s.turns = [];
    for (let r = 0; r < rounds; r++) s.turns.push(...s.players.map((p) => p.id));
    s.turn = 0;
    s.at = 0;
    s.log = [];
    s.seconds = opts.seconds ?? 90;
    remember(used, s.deck.slice(0, Math.min(s.deck.length, s.turns.length * 4)), unique.length);
    startPhase(s, "ready");
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "guess") return { ...base, ...tableView(s, pid) };
    if (s.phase === "ready") return { ...base, ...readyView(s) };
    if (s.phase === "head") {
      const who = s.turns[s.turn];
      const card = s.deck[s.at % s.deck.length];
      return { ...base, phase: "forehead", who, name: nameOf(s, who), char: card.t, cat: card.c, card: s.at, hits: s.log[s.turn].hits.length, seconds: s.seconds };
    }
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "guess" && a.type === "got") {
      must(isWaiting(s, pid));
      s.order.push(pid);
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "guess" && a.type === "end") {
      must(host, "Samo domaćin završava rundu.");
      this.advance(s);
      return;
    }
    if (s.phase === "ready" && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    if (s.phase === "head" && (a.type === "hit" || a.type === "skip")) {
      must(host, "Samo domaćin.");
      must(a.card === s.at, "Ekran se promenio.");
      const card = s.deck[s.at % s.deck.length].t;
      const entry = s.log[s.turn];
      if (a.type === "hit") {
        entry.hits.push(card);
        addPoints(s, entry.pid, 1);
      } else entry.skips.push(card);
      s.at++;
      return;
    }
    if (s.phase === "head" && a.type === "timeup") {
      must(host, "Samo domaćin.");
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    if (s.phase === "guess") return concludeRoom(s);
    if (s.phase === "ready") {
      s.log[s.turn] = { pid: s.turns[s.turn], hits: [], skips: [] };
      return startPhase(s, "head");
    }
    if (s.phase === "head") {
      s.at++;
      s.turn++;
      if (s.turn >= s.turns.length) return concludeHead(s);
      return startPhase(s, "ready");
    }
  },

  bot(view, rng) {
    if (view.phase === "kosamja") return view.canGuess ? { type: "got" } : { type: "end" };
    if (view.phase === "forehead") {
      const r = rng();
      return r < 0.3 ? { type: "timeup" } : { type: r < 0.75 ? "hit" : "skip", card: view.card };
    }
    return null;
  },
};

function remember(used, items, total) {
  used.push(...items.map((x) => x.t));
  if (used.length > total * 0.8) used.splice(0, used.length - Math.floor(total / 2));
}

function tableView(s, pid) {
  const place = (id) => {
    const i = s.order.indexOf(id);
    return i < 0 ? null : i + 1;
  };
  const known = !isWaiting(s, pid);
  return {
    phase: "kosamja",
    me: pid,
    canGuess: isWaiting(s, pid),
    place: place(pid),
    mine: known && s.chars[pid] ? { char: s.chars[pid].t, cat: s.chars[pid].c } : null,
    cards: s.players
      .filter((p) => p.id !== pid)
      .map((p) => ({ pid: p.id, name: p.name, color: p.color, char: s.chars[p.id].t, cat: s.chars[p.id].c, place: place(p.id), out: !isWaiting(s, p.id) && place(p.id) == null })),
  };
}

function readyView(s) {
  const who = s.turns[s.turn];
  const n = s.players.length;
  const round = Math.floor(s.turn / n) + 1;
  const rounds = s.turns.length / n;
  const prev = s.log[s.turn - 1];
  return {
    phase: "info",
    title: rounds > 1 ? `Krug ${round} od ${rounds}` : `Igrač ${s.turn + 1} od ${n}`,
    big: nameOf(s, who),
    starter: who,
    sub: prev ? `${nameOf(s, prev.pid)}: ${hitsText(prev.hits.length)}` : null,
    lines: ["Stavi telefon na čelo, ekranom ka ostalima.", "Ostali odgovaraju samo sa da ili ne."],
    next: "Kreni",
  };
}

function hitsText(n) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} pogođen`;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return `${n} pogođena`;
  return `${n} pogođenih`;
}

function concludeRoom(s) {
  const n = s.players.length;
  s.order.forEach((pid, i) => addPoints(s, pid, n - i));
  const rest = s.players.filter((p) => !s.order.includes(p.id)).map((p) => p.id);
  const ranked = [...s.order, ...rest];
  const winners = s.order.length ? [s.order[0]] : [];
  s.result = {
    title: winners.length ? `Prvi pogodak: ${nameOf(s, winners[0])}` : "Niko nije pogodio",
    tone: winners.length ? "win" : "neutral",
    sub: rest.length && s.order.length ? `Nisu stigli: ${rest.map((p) => nameOf(s, p)).join(", ")}` : null,
    list: ranked.map((pid) => {
      const p = s.players.find((x) => x.id === pid);
      const i = s.order.indexOf(pid);
      return {
        pid,
        label: p.name,
        color: p.color,
        text: s.chars[pid].t,
        tag: i < 0 ? "—" : `${i + 1}. mesto`,
        tagColor: i < 0 ? "var(--muted)" : COLOR,
        highlight: winners.includes(pid),
      };
    }),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function concludeHead(s) {
  const totals = {};
  s.players.forEach((p) => (totals[p.id] = 0));
  const got = {};
  s.log.forEach((e) => {
    totals[e.pid] += e.hits.length;
    (got[e.pid] ??= []).push(...e.hits);
  });
  const rows = [...s.players].sort((a, b) => totals[b.id] - totals[a.id]);
  const top = totals[rows[0].id];
  const winners = top > 0 ? rows.filter((p) => totals[p.id] === top).map((p) => p.id) : [];
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : winners.length ? "Nerešeno na vrhu" : "Niko nije pogodio",
    tone: winners.length ? "win" : "neutral",
    list: rows.map((p) => {
      const list = got[p.id] ?? [];
      return {
        pid: p.id,
        label: p.name,
        color: p.color,
        text: list.length ? shortList(list) : "ništa ovog puta",
        tag: String(totals[p.id]),
        tagColor: COLOR,
        highlight: winners.includes(p.id),
      };
    }),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function shortList(list) {
  if (list.length <= 4) return list.join(", ");
  return `${list.slice(0, 4).join(", ")} i još ${list.length - 4}`;
}
