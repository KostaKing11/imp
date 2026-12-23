import { baseState, startPhase, nameOf, addPoints, enabledItems, makeRng, randInt, must } from "../kit.js";
import { inRoom, openTurn, freshLive, liveAct, liveResults, liveBase, liveBot, watchView, nextCan, nextUp } from "../uzivo.js";
import { makePool, takeDeck, spendDeck, readResults, makeTeams, teamsView, teamsAct, teamsReady, fixTeams, teamTurns, hitsText } from "../redom.js";

const COLOR = "#F15BB5";
const TEAMS = [
  { name: "Plavi", color: "#5B8CFF" },
  { name: "Crveni", color: "#FF5A5F" },
];

export default {
  id: "pantomima",
  name: "Pantomima",
  tagline: "Pokaži reč bez ijednog glasa.",
  players: { min: 4, max: 20 },
  color: COLOR,
  rules: [
    "Igra se u dva tima. Jedan igrač tajno vidi reč i pokazuje je svom timu, bez reči i bez zvukova.",
    "Tim pogađa naglas. Kad pogode, pokazivač dodirne Pogođeno i dobija novu reč.",
    "Tešku reč možeš da preskočiš, ali broj preskakanja je ograničen.",
    "Svaka pogođena reč je poen za tim. Posle poslednjeg kruga pobeđuje tim sa više poena.",
  ],
  roomRules: [
    "Igra se u dva tima. Kad si na redu, reč ti stiže na tvoj telefon i pokazuješ je svom timu, bez reči i bez zvukova.",
    "Tvoj tim pogađa naglas i na telefonima vidi samo vreme i broj pogođenih. Protivnici vide i reč.",
    "Kad pogode, dodirni Pogođeno i stiže nova reč. Broj preskakanja je ograničen.",
    "Svaka pogođena reč je poen za tim. Posle poslednjeg kruga pobeđuje tim sa više poena.",
  ],
  options: [
    { key: "cats", type: "categories", source: "pantomima", label: "Kategorije" },
    { key: "seconds", type: "choice", label: "Vreme", def: 60, choices: [[45, "45 s"], [60, "60 s"], [90, "90 s"]] },
    { key: "rounds", type: "choice", label: "Krugova", def: 1, choices: [[1, "1"], [2, "2"], [3, "3"]] },
    { key: "skips", type: "choice", label: "Preskakanja", def: 2, choices: [[1, "1"], [2, "2"], [3, "3"], [99, "∞"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng } = ctx;
    const items = [...new Set(enabledItems(ctx.content.pantomima ?? [], ctx.opts.cats))];
    must(items.length >= 5, "Uključi još kategorija.");
    s.seconds = ctx.opts.seconds ?? 60;
    s.rounds = ctx.opts.rounds ?? 1;
    s.skipLimit = ctx.opts.skips ?? 2;
    s.deckSize = Math.ceil(s.seconds / 4) + 8;
    s.pool = makePool(rng, items, ctx.memory);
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
    if (s.phase === "mime") {
      const team = s.teams[t.team];
      if (inRoom(s) && pid !== t.pid) {
        const rival = rivals(s, t, pid);
        const hits = t.marks.filter((m) => m.r === "hit").length;
        return { ...base, ...watchView(s, t, s.seconds, { card: rival ? { word: t.deck[t.at] } : null, score: liveScore(s, t, hits) }), team: { name: team.name, color: team.color }, rival };
      }
      return {
        ...base,
        ...(inRoom(s) ? liveBase(s, t, s.seconds) : {}),
        actor: t.pid,
        name: nameOf(s, t.pid),
        team: { name: team.name, color: team.color },
        deck: t.deck,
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
    if (s.phase === "mime" && inRoom(s)) {
      const t = s.turns[s.index];
      const done = liveAct(s, t, pid, a, { seconds: s.seconds, skipLimit: s.skipLimit });
      must(done);
      if (done === "done") this.advance(s);
      return;
    }
    if (s.phase === "mime" && a.type === "done") {
      must(host, "Samo domaćin.");
      const t = s.turns[s.index];
      spendDeck(s, t.deck, a.results);
      Object.assign(t, readResults(t.deck, a.results, s.skipLimit));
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
    if (s.phase === "mime") {
      const t = s.turns[s.index];
      if (inRoom(s)) {
        if (!t.go) return nextTurn(s);
        const results = liveResults(t);
        spendDeck(s, t.deck, results);
        Object.assign(t, readResults(t.deck, results, s.skipLimit));
      }
      addPoints(s, t.pid, t.hits.length);
      s.teams[t.team].score += t.hits.length;
      return startPhase(s, "recap");
    }
    if (s.phase === "recap") return nextTurn(s);
  },

  bot(view, rng) {
    if (view.phase !== "mime") return null;
    if (view.live) return liveBot(view, rng);
    const n = Math.floor(rng() * Math.min(10, view.deck.length + 1));
    return { type: "done", results: Array.from({ length: n }, (_, i) => ({ i, ok: rng() < 0.7 })) };
  },
};

function nextTurn(s) {
  s.index++;
  if (s.index >= s.turns.length) return conclude(s);
  return startTurn(s);
}

const rivals = (s, t, pid) => s.teams[1 - t.team].members.includes(pid);

const liveScore = (s, t, gain) => s.teams.map((x, i) => ({ name: x.name, color: x.color, score: x.score + (i === t.team ? gain : 0) }));

function startTurn(s) {
  const t = Object.assign(s.turns[s.index], { deck: takeDeck(s, s.deckSize), hits: [], skips: [] }, inRoom(s) ? freshLive() : {});
  openTurn(s, "mime", t.pid);
}

function recapView(s, t) {
  const team = s.teams[t.team];
  const next = inRoom(s) ? { pid: nextUp(s) } : s.turns[s.index + 1];
  return {
    phase: "info",
    title: `${team.name} · ${nameOf(s, t.pid)}`,
    big: `+${t.hits.length}`,
    sub: s.teams.map((x) => `${x.name} ${x.score}`).join("  ·  "),
    list: [
      ...t.hits.map((w) => ({ label: w, tag: "Pogođeno", tagColor: "var(--good)" })),
      ...t.skips.map((w) => ({ label: w, tag: "Preskočeno", tagColor: "var(--bad)" })),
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
        return { pid: p.id, label: p.name, color: p.color, text: hitsText(s.points[p.id] || 0), tag: team?.name, tagColor: team?.color, highlight: winners.includes(p.id) };
      }),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}
