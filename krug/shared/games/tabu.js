import { baseState, startPhase, nameOf, addPoints, enabledItems, makeRng, randInt, must } from "../kit.js";
import { KINDS, inRoom, openTurn, freshLive, liveAct, liveResults, liveBase, liveBot, watchView, nextCan, nextUp } from "../uzivo.js";
import { makePool, takeDeck, spendDeck, makeTeams, teamsView, teamsAct, teamsReady, fixTeams, teamTurns } from "../redom.js";

const COLOR = "#6BF24F";
const TEAMS = [
  { name: "Plavi", color: "#5B8CFF" },
  { name: "Žuti", color: "#FFD23F" },
];

export default {
  id: "tabu",
  name: "Tabu",
  tagline: "Objasni reč, ali ne smeš da kažeš ključne.",
  players: { min: 4, max: 20 },
  color: COLOR,
  rules: [
    "Igra se u dva tima. Jedan igrač vidi reč i objašnjava je svom timu.",
    "Ne sme da kaže tu reč ni pet zabranjenih reči ispod nje.",
    "Pogođena reč je poen za tim. Ako izleti zabranjena reč, tim gubi poen.",
    "Tešku reč možeš da preskočiš, ali broj preskakanja je ograničen.",
    "Posle poslednjeg kruga pobeđuje tim sa više poena.",
  ],
  roomRules: [
    "Igra se u dva tima. Kad si na redu, karta ti stiže na tvoj telefon i objašnjavaš reč svom timu.",
    "Ne smeš da kažeš tu reč ni pet zabranjenih reči ispod nje.",
    "Protivnici na svojim telefonima vide kartu. Kad izleti zabranjena reč, dodirnu Tabu i tvoj tim gubi poen.",
    "Pogođena reč je poen za tim. Broj preskakanja je ograničen.",
    "Posle poslednjeg kruga pobeđuje tim sa više poena.",
  ],
  options: [
    { key: "cats", type: "categories", source: "tabu", label: "Kategorije" },
    { key: "seconds", type: "choice", label: "Vreme", def: 60, choices: [[45, "45 s"], [60, "60 s"], [90, "90 s"]] },
    { key: "rounds", type: "choice", label: "Krugova", def: 1, choices: [[1, "1"], [2, "2"], [3, "3"]] },
    { key: "skips", type: "choice", label: "Preskakanja", def: 2, choices: [[1, "1"], [2, "2"], [3, "3"], [99, "∞"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng } = ctx;
    s.cards = {};
    for (const it of enabledItems(ctx.content.tabu ?? [], ctx.opts.cats)) {
      const card = cleanCard(it);
      if (card && !s.cards[card.word]) s.cards[card.word] = card.taboo;
    }
    const words = Object.keys(s.cards);
    must(words.length >= 5, "Uključi još kategorija.");
    s.seconds = ctx.opts.seconds ?? 60;
    s.rounds = ctx.opts.rounds ?? 1;
    s.skipLimit = ctx.opts.skips ?? 2;
    s.deckSize = Math.ceil(s.seconds / 4) + 8;
    s.pool = makePool(rng, words, ctx.memory);
    s.cursor = 0;
    s.seed = randInt(rng, 1e9) + 1;
    s.teamMin = 2;
    s.teams = makeTeams(rng, s.players, TEAMS);
    s.turns = [];
    s.index = 0;
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "timovi");
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    const t = s.turns[s.index];
    if (s.phase === "timovi") return { ...base, ...teamsView(s) };
    if (s.phase === "tabu") {
      const team = s.teams[t.team];
      if (inRoom(s) && pid !== t.pid) {
        const rival = rivals(s, t, pid);
        const hits = t.marks.filter((m) => m.r === "hit").length;
        const fouls = t.marks.filter((m) => m.r === "tabu").length;
        const word = t.deck[t.at];
        const card = rival ? { word, taboo: s.cards[word] ?? [] } : null;
        return { ...base, ...watchView(s, t, s.seconds, { card, foul: rival, score: liveScore(s, t, hits - fouls) }), team: { name: team.name, color: team.color }, rival };
      }
      return {
        ...base,
        ...(inRoom(s) ? liveBase(s, t, s.seconds) : {}),
        actor: t.pid,
        name: nameOf(s, t.pid),
        team: { name: team.name, color: team.color },
        deck: t.deck.map((word) => ({ word, taboo: s.cards[word] ?? [] })),
        seconds: s.seconds,
        skips: s.skipLimit,
        round: t.round,
        rounds: s.rounds,
        score: s.teams.map((x) => ({ name: x.name, color: x.color, score: x.score })),
      };
    }
    if (s.phase === "recap") return { ...base, ...recapView(s, t), ...nextCan(s, pid) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "timovi") {
      if (teamsAct(s, a, host)) return;
      if (a.type === "next") {
        must(host, "Samo domaćin.");
        must(teamsReady(s), "Svaki tim mora da ima bar dva igrača.");
        this.advance(s);
        return;
      }
    }
    if (s.phase === "recap" && a.type === "next") {
      must(host || nextCan(s, pid).can, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    if (s.phase === "tabu" && inRoom(s)) {
      const t = s.turns[s.index];
      const done = liveAct(s, t, pid, a, { seconds: s.seconds, skipLimit: s.skipLimit, mayFoul: (p) => p === t.pid || rivals(s, t, p) });
      must(done);
      if (done === "done") this.advance(s);
      return;
    }
    if (s.phase === "tabu" && a.type === "done") {
      must(host, "Samo domaćin.");
      const t = s.turns[s.index];
      spendDeck(s, t.deck, a.results);
      Object.assign(t, readTabu(t.deck, a.results, s.skipLimit));
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    if (s.phase === "timovi") {
      fixTeams(s);
      s.turns = teamTurns(makeRng(s.seed), s.teams, s.rounds);
      return startTurn(s);
    }
    if (s.phase === "tabu") {
      const t = s.turns[s.index];
      if (inRoom(s)) {
        if (!t.go) return nextTurn(s);
        const results = liveResults(t);
        spendDeck(s, t.deck, results);
        Object.assign(t, readTabu(t.deck, results, s.skipLimit));
      }
      const gain = turnGain(t);
      addPoints(s, t.pid, gain);
      s.teams[t.team].score += gain;
      return startPhase(s, "recap");
    }
    if (s.phase === "recap") return nextTurn(s);
  },

  bot(view, rng) {
    if (view.phase !== "tabu") return null;
    if (view.live) return liveBot(view, rng, KINDS);
    const n = Math.floor(rng() * Math.min(12, view.deck.length + 1));
    return { type: "done", results: Array.from({ length: n }, (_, i) => ({ i, r: KINDS[Math.floor(rng() * 3)] })) };
  },
};

export function cleanCard(it) {
  if (!it || typeof it !== "object" || typeof it.word !== "string") return null;
  const word = it.word.trim().slice(0, 40);
  if (!word) return null;
  const list = Array.isArray(it.taboo) ? it.taboo : Array.isArray(it.hints) ? it.hints : [];
  const taboo = list
    .filter((x) => typeof x === "string" && x.trim())
    .map((x) => x.trim().slice(0, 30))
    .slice(0, 5);
  return { word, taboo };
}

export function readTabu(deck, results, skipLimit = Infinity) {
  const hits = [];
  const tabus = [];
  const skips = [];
  const seen = new Set();
  for (const r of Array.isArray(results) ? results.slice(0, deck.length) : []) {
    if (!r || !Number.isInteger(r.i) || r.i < 0 || r.i >= deck.length || seen.has(r.i) || !KINDS.includes(r.r)) continue;
    if (r.r === "skip" && skips.length >= skipLimit) continue;
    seen.add(r.i);
    (r.r === "hit" ? hits : r.r === "tabu" ? tabus : skips).push(deck[r.i]);
  }
  return { hits, tabus, skips };
}

export function turnGain(t) {
  return (t.hits?.length ?? 0) - (t.tabus?.length ?? 0);
}

export function pointsText(n) {
  const a = Math.abs(n);
  const d = a % 10;
  const h = a % 100;
  if (d === 1 && h !== 11) return `${n} poen`;
  return `${n} poena`;
}

function signed(n) {
  return n > 0 ? `+${n}` : String(n);
}

function nextTurn(s) {
  s.index++;
  if (s.index >= s.turns.length) return conclude(s);
  return startTurn(s);
}

const rivals = (s, t, pid) => s.teams[1 - t.team].members.includes(pid);

const liveScore = (s, t, gain) => s.teams.map((x, i) => ({ name: x.name, color: x.color, score: x.score + (i === t.team ? gain : 0) }));

function startTurn(s) {
  const t = Object.assign(s.turns[s.index], { deck: takeDeck(s, s.deckSize), hits: [], tabus: [], skips: [] }, inRoom(s) ? freshLive() : {});
  openTurn(s, "tabu", t.pid);
}

function recapView(s, t) {
  const team = s.teams[t.team];
  const next = inRoom(s) ? { pid: nextUp(s) } : s.turns[s.index + 1];
  return {
    phase: "info",
    title: `${team.name} · ${nameOf(s, t.pid)}`,
    big: signed(turnGain(t)),
    sub: s.teams.map((x) => `${x.name} ${x.score}`).join("  ·  "),
    list: [
      ...t.hits.map((w) => ({ label: w, tag: "Pogođeno", tagColor: "var(--good)" })),
      ...t.tabus.map((w) => ({ label: w, tag: "Tabu", tagColor: "var(--bad)" })),
      ...t.skips.map((w) => ({ label: w, tag: "Preskočeno", tagColor: "var(--muted)" })),
    ],
    next: next?.pid ? `Sledeći: ${nameOf(s, next.pid)}` : "Rezultati",
  };
}

function conclude(s) {
  const top = Math.max(...s.teams.map((t) => t.score));
  const best = s.teams.filter((t) => t.score === top);
  const winners = best.length === 1 ? best[0].members : [];
  s.result = {
    title: best.length === 1 ? `Pobeda: ${best[0].name}` : "Nerešeno",
    tone: best.length === 1 ? "win" : "neutral",
    big: `${s.teams[0].name} ${s.teams[0].score} : ${s.teams[1].score} ${s.teams[1].name}`,
    list: [...s.players]
      .sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0))
      .map((p) => {
        const team = s.teams.find((t) => t.members.includes(p.id));
        return { pid: p.id, label: p.name, color: p.color, text: pointsText(s.points[p.id] || 0), tag: team?.name, tagColor: team?.color, highlight: winners.includes(p.id) };
      }),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}
