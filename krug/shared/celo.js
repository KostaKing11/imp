import { baseState, startPhase, nameOf, addPoints, enabledItems, favoriteWeights, shuffle, makeRng, randInt, must } from "./kit.js";
import { inRoom, openTurn, freshLive, liveAct, liveResults, liveBase, liveBot, watchView, nextCan, nextUp } from "./uzivo.js";
import { makePool, takeDeck, spendDeck, readResults, makeTeams, teamsView, teamsAct, teamsReady, fixTeams, teamTurns, hitsText } from "./redom.js";

const TEAMS = [
  { name: "Zeleni", color: "#3DDC97" },
  { name: "Ljubičasti", color: "#B57BFF" },
];

export function headGame({ id, name, tagline, color, rules, roomRules, players = { min: 2, max: 20 }, teams = TEAMS, perCard = 2 }) {
  return {
    id,
    name,
    tagline,
    players,
    color,
    rules,
    roomRules,
    options: [
      { key: "cats", type: "categories", source: id, label: "Kategorije" },
      { key: "seconds", type: "choice", label: "Vreme", def: 60, choices: [[60, "60 s"], [90, "90 s"], [120, "120 s"]] },
      { key: "rounds", type: "choice", label: "Krugova", def: 1, choices: [[1, "1"], [2, "2"], [3, "3"]] },
      { key: "teams", type: "toggle", label: "Dva tima", def: false },
    ],

    setup(ctx) {
      const s = baseState(ctx);
      const { rng } = ctx;
      const cats = ctx.content[id] ?? [];
      const items = [...new Set(enabledItems(cats, ctx.opts.cats))];
      must(items.length >= 5, "Uključi još kategorija.");
      s.seconds = ctx.opts.seconds ?? 60;
      s.rounds = ctx.opts.rounds ?? 1;
      s.deckSize = Math.ceil(s.seconds / perCard) + 10;
      s.pool = makePool(rng, items, ctx.memory, favoriteWeights(cats, ctx.opts.cats));
      s.cursor = 0;
      s.seed = randInt(rng, 1e9) + 1;
      s.index = 0;
      s.turns = [];
      s.players.forEach((p) => addPoints(s, p.id, 0));
      if (ctx.opts.teams) {
        s.teamMin = 1;
        s.teams = makeTeams(rng, s.players, teams);
        startPhase(s, "timovi");
        return s;
      }
      s.teams = null;
      const order = shuffle(rng, s.players.map((p) => p.id));
      for (let r = 0; r < s.rounds; r++) order.forEach((pid) => s.turns.push({ pid, team: null, round: r + 1 }));
      startTurn(s);
      return s;
    },

    view(s, pid) {
      const base = { phase: s.phase, waiting: s.waiting };
      const t = s.turns[s.index];
      if (s.phase === "timovi") return { ...base, ...teamsView(s) };
      if (s.phase === "head") {
        const team = t.team != null ? s.teams[t.team] : null;
        if (inRoom(s) && pid !== t.pid) {
          const [word, sub] = (t.deck[t.at] ?? "").split(" – ");
          const score = s.teams?.map((x, i) => ({ name: x.name, color: x.color, score: x.score + (i === t.team ? t.marks.filter((m) => m.r === "hit").length : 0) }));
          return { ...base, ...watchView(s, t, s.seconds, { card: { word, sub }, score }), team: team ? { name: team.name, color: team.color } : null };
        }
        return {
          ...base,
          ...(inRoom(s) ? liveBase(s, t, s.seconds) : {}),
          guesser: t.pid,
          name: nameOf(s, t.pid),
          team: team ? { name: team.name, color: team.color } : null,
          deck: t.deck,
          seconds: s.seconds,
          turn: s.index + 1,
          turns: s.turns.length,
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
          must(teamsReady(s), "Svaki tim mora da ima igrača.");
          this.advance(s);
          return;
        }
      }
      if (s.phase === "recap" && a.type === "next") {
        must(host || nextCan(s, pid).can, "Samo domaćin nastavlja.");
        this.advance(s);
        return;
      }
      if (s.phase === "head" && inRoom(s)) {
        const done = liveAct(s, s.turns[s.index], pid, a, { seconds: s.seconds });
        must(done);
        if (done === "done") this.advance(s);
        return;
      }
      if (s.phase === "head" && a.type === "done") {
        must(host, "Samo domaćin.");
        const t = s.turns[s.index];
        spendDeck(s, t.deck, a.results);
        Object.assign(t, readResults(t.deck, a.results));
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
      if (s.phase === "head") {
        const t = s.turns[s.index];
        if (inRoom(s)) {
          if (!t.go) return nextTurn(s);
          const results = liveResults(t);
          spendDeck(s, t.deck, results);
          Object.assign(t, readResults(t.deck, results));
        }
        addPoints(s, t.pid, t.hits.length);
        if (t.team != null) s.teams[t.team].score += t.hits.length;
        return startPhase(s, "recap");
      }
      if (s.phase === "recap") return nextTurn(s);
    },

    bot(view, rng) {
      if (view.phase !== "head") return null;
      if (view.live) return liveBot(view, rng);
      const n = Math.floor(rng() * Math.min(12, view.deck.length + 1));
      return { type: "done", results: Array.from({ length: n }, (_, i) => ({ i, ok: rng() < 0.6 })) };
    },
  };
}

function nextTurn(s) {
  s.index++;
  if (s.index >= s.turns.length) return conclude(s);
  return startTurn(s);
}

function startTurn(s) {
  const t = Object.assign(s.turns[s.index], { deck: takeDeck(s, s.deckSize), hits: [], skips: [] }, inRoom(s) ? freshLive() : {});
  openTurn(s, "head", t.pid);
}

function recapView(s, t) {
  const next = inRoom(s) ? { pid: nextUp(s) } : s.turns[s.index + 1];
  const team = t.team != null ? s.teams[t.team] : null;
  return {
    phase: "info",
    title: team ? `${nameOf(s, t.pid)} · ${team.name}` : nameOf(s, t.pid),
    big: hitsText(t.hits.length),
    sub: s.teams ? s.teams.map((x) => `${x.name} ${x.score}`).join("  ·  ") : null,
    list: [
      ...t.hits.map((w) => ({ label: w, tag: "Pogođeno", tagColor: "var(--good)" })),
      ...t.skips.map((w) => ({ label: w, tag: "Dalje", tagColor: "var(--bad)" })),
    ],
    next: next?.pid ? `Sledeći: ${nameOf(s, next.pid)}` : "Rezultati",
  };
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  if (s.teams) {
    const top = Math.max(...s.teams.map((t) => t.score));
    const best = s.teams.filter((t) => t.score === top);
    const winners = best.length === 1 ? best[0].members : [];
    s.result = {
      title: best.length === 1 ? `Pobeda: ${best[0].name}` : "Nerešeno",
      tone: best.length === 1 ? "win" : "neutral",
      big: `${s.teams[0].name} ${s.teams[0].score} : ${s.teams[1].score} ${s.teams[1].name}`,
      list: rows.map((p) => {
        const team = s.teams.find((t) => t.members.includes(p.id));
        return { pid: p.id, label: p.name, color: p.color, text: hitsText(s.points[p.id] || 0), tag: team?.name, tagColor: team?.color, highlight: winners.includes(p.id) };
      }),
      winners,
    };
  } else {
    const top = s.points[rows[0].id] || 0;
    const winners = rows.filter((p) => (s.points[p.id] || 0) === top).map((p) => p.id);
    s.result = {
      title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : "Nerešeno na vrhu",
      tone: "win",
      list: rows.map((p) => ({ pid: p.id, label: p.name, color: p.color, text: hitsText(s.points[p.id] || 0), highlight: winners.includes(p.id) })),
      winners,
    };
  }
  s.over = true;
  startPhase(s, "result");
}
