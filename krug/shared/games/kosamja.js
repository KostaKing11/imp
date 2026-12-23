import { baseState, startPhase, nameOf, addPoints, mixedOrder, markUsed, must } from "../kit.js";
import { inRoom, openTurn, freshLive, liveAct, liveBase, liveBot, watchView, nextCan, nextUp } from "../uzivo.js";

const COLOR = "#F72585";

export default {
  id: "kosamja",
  name: "Ko sam ja?",
  tagline: "Svi znaju ko si. Samo ti ne.",
  players: { min: 2, max: 16 },
  color: COLOR,
  rules: [
    "Kad si na redu, drži telefon na čelu. Svi vide lik na njemu, samo ti ne.",
    "Postavljaj pitanja na koja se odgovara sa da ili ne. Na primer: „Jesam li stvaran?“",
    "Pogodio? Nagni telefon napred. Hoćeš dalje? Nagni ga nazad.",
    "Pogodi što više likova pre isteka vremena, pa telefon ide sledećem.",
  ],
  roomRules: [
    "Kad si na redu, tvoj telefon ti ide na čelo. Svi znaju lik, samo ti ne.",
    "Postavljaj pitanja na koja se odgovara sa da ili ne. Na primer: „Jesam li stvaran?“",
    "Pogodio? Nagni telefon napred. Hoćeš dalje? Nagni ga nazad.",
    "Ostali na svojim telefonima uživo vide koliko si pogodio. Kad istekne vreme, na redu je sledeći.",
  ],
  options: [
    { key: "cats", type: "categories", source: "kosamja", label: "Kategorije" },
    { key: "seconds", type: "choice", label: "Vreme po igraču", def: 90, choices: [[60, "1 min"], [90, "1,5 min"], [120, "2 min"], [180, "3 min"]] },
    { key: "rounds", type: "choice", label: "Krugova", def: 1, choices: [[1, "1"], [2, "2"], [3, "3"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng, opts } = ctx;
    const cats = (ctx.content.kosamja ?? []).filter((c) => !opts.cats || opts.cats.includes(c.name));
    const taken = new Set();
    const groups = cats.map((c) => {
      const names = c.items.filter((t) => typeof t === "string" && t.trim()).map((t) => t.trim().slice(0, 60));
      return names.filter((t) => !taken.has(t) && taken.add(t)).map((t) => ({ t, c: c.name }));
    });
    must(taken.size >= 1, "Uključi još kategorija.");
    s.players.forEach((p) => addPoints(s, p.id, 0));
    const rounds = opts.rounds ?? 1;
    s.turns = [];
    for (let r = 0; r < rounds; r++) s.turns.push(...s.players.map((p) => p.id));
    s.seconds = opts.seconds ?? 90;
    s.deck = mixedOrder(rng, groups, (ctx.memory.used ??= []), (x) => x.t).slice(0, s.turns.length * cardsPerTurn(s.seconds));
    s.turn = 0;
    s.at = 0;
    s.log = [];
    if (inRoom(s)) startLive(s);
    else startPhase(s, "ready");
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "live") {
      const t = s.live;
      if (pid === t.pid) return { ...base, ...liveBase(s, t, s.seconds), phase: "forehead", who: t.pid, name: nameOf(s, t.pid), deck: t.deck };
      const card = t.deck[t.at];
      return { ...base, ...watchView(s, t, s.seconds, { card: card && { word: card.t, sub: card.c } }) };
    }
    if (s.phase === "recap") return { ...base, ...recapView(s), ...nextCan(s, pid) };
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
    if (s.phase === "live") {
      const done = liveAct(s, s.live, pid, a, { seconds: s.seconds });
      must(done);
      if (done === "done") this.advance(s);
      return;
    }
    if (s.phase === "recap" && a.type === "next") {
      must(host || nextCan(s, pid).can, "Samo domaćin nastavlja.");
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
      if (s.memory) markUsed((s.memory.used ??= []), [card]);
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
    if (s.phase === "live") {
      if (!s.live.go) return nextLive(s);
      closeLive(s);
      return startPhase(s, "recap");
    }
    if (s.phase === "recap") return nextLive(s);
    if (s.phase === "ready") {
      s.log[s.turn] = { pid: s.turns[s.turn], hits: [], skips: [] };
      return startPhase(s, "head");
    }
    if (s.phase === "head") {
      if (s.memory && s.deck.length) markUsed((s.memory.used ??= []), [s.deck[s.at % s.deck.length].t]);
      s.at++;
      s.turn++;
      if (s.turn >= s.turns.length) return concludeHead(s);
      return startPhase(s, "ready");
    }
  },

  bot(view, rng) {
    if (view.live) return liveBot(view, rng);
    if (view.phase === "forehead") {
      const r = rng();
      return r < 0.3 ? { type: "timeup" } : { type: r < 0.75 ? "hit" : "skip", card: view.card };
    }
    return null;
  },
};

const cardsPerTurn = (seconds) => Math.ceil(seconds / 2) + 10;

function startLive(s) {
  const pid = s.turns[s.turn];
  const size = Math.min(s.deck.length, cardsPerTurn(s.seconds));
  const deck = Array.from({ length: size }, (_, k) => s.deck[(s.at + k) % s.deck.length]);
  s.log[s.turn] = { pid, hits: [], skips: [] };
  s.live = { pid, deck, ...freshLive() };
  openTurn(s, "live", pid);
}

function closeLive(s) {
  const t = s.live;
  const entry = s.log[s.turn];
  for (const m of t.marks) (m.r === "hit" ? entry.hits : entry.skips).push(t.deck[m.i].t);
  addPoints(s, t.pid, entry.hits.length);
  const seen = Math.min(t.at + 1, t.deck.length);
  if (s.memory) markUsed((s.memory.used ??= []), t.deck.slice(0, seen).map((c) => c.t));
  s.at += seen;
}

function nextLive(s) {
  s.turn++;
  if (s.turn >= s.turns.length) return concludeHead(s);
  return startLive(s);
}

function recapView(s) {
  const e = s.log[s.turn];
  const next = nextUp(s);
  return {
    phase: "info",
    title: nameOf(s, e.pid),
    big: hitsText(e.hits.length),
    list: [
      ...e.hits.map((w) => ({ label: w, tag: "Pogođeno", tagColor: "var(--good)" })),
      ...e.skips.map((w) => ({ label: w, tag: "Dalje", tagColor: "var(--bad)" })),
    ],
    next: next ? `Sledeći: ${nameOf(s, next)}` : "Rezultati",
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
    lines: ["Stavi telefon na čelo, ekranom ka ostalima."],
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
