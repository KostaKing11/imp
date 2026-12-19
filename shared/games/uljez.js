import { baseState, startPhase, finish, isWaiting, nameOf, tally, addPoints, playerOptions, enabledItems, freshItem, pick, must } from "../kit.js";

const COLOR = "#FFB020";
const TIMERS = [[0, "Bez"], [60, "1 min"], [120, "2 min"], [180, "3 min"], [300, "5 min"]];

export default {
  id: "uljez",
  name: "Uljez",
  tagline: "Svi imate istu reč. Skoro svi.",
  players: { min: 3, max: 20 },
  color: COLOR,
  rules: [
    "Svako tajno vidi svoju reč. Jedan igrač ima malo drugačiju, ali ne zna to.",
    "Redom, svako kaže JEDAN trag o svojoj reči.",
    "Ne budite previše jasni, da uljez ne provali reč grupe.",
    "Raspravite i glasajte ko je uljez. Nerešeno znači da je pobegao.",
  ],
  options: [
    { key: "cats", type: "categories", source: "pairs", label: "Kategorije" },
    { key: "timer", type: "choice", label: "Vreme za priču", def: 120, choices: TIMERS },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng, opts } = ctx;
    const items = enabledItems(ctx.content.pairs, opts.cats);
    must(items.length, "Uključi bar jednu kategoriju.");
    const pair = freshItem(rng, items, (ctx.memory.used ??= []), (x) => [...x].sort().join("|"));
    const flip = rng() < 0.5;
    s.word = flip ? pair[1] : pair[0];
    s.oddWord = flip ? pair[0] : pair[1];
    s.odd = pick(rng, s.players).id;
    s.starter = pick(rng, s.players).id;
    s.votes = {};
    s.groupPick = null;
    s.ejected = null;
    startPhase(s, "card", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "card") return { ...base, private: true, card: wordCard(s, pid) };
    if (s.phase === "talk") {
      return {
        ...base,
        phase: "info",
        title: "Trag po trag",
        big: `${nameOf(s, s.starter)} počinje`,
        starter: s.starter,
        lines: ["Redom ukrug, svako kaže JEDAN trag o svojoj reči.", "Slušajte čiji trag malo štrči, pa raspravite."],
        timer: s.opts.timer || 0,
        next: "Glasanje",
      };
    }
    if (s.phase === "vote") return voteView(s, pid, base);
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "card" && a.type === "ready") {
      must(isWaiting(s, pid));
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "talk" && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    if (s.phase === "vote" && a.type === "pick") {
      if (castVote(s, pid, a.choice, host)) this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    if (s.phase === "card") return startPhase(s, "talk");
    if (s.phase === "talk") return startPhase(s, "vote", s.mode === "one" ? [] : allIds(s));
    if (s.phase === "vote") return conclude(s);
  },
};

function allIds(s) {
  return s.players.map((p) => p.id);
}

function wordCard(s, pid) {
  return {
    title: "Tvoja reč",
    big: pid === s.odd ? s.oddWord : s.word,
    tone: "neutral",
    lines: ["Jedan igrač ima malo drugačiju reč. Možda baš ti."],
  };
}

function voteView(s, pid, base) {
  if (s.mode === "one") {
    return { ...base, phase: "pick", group: true, prompt: "Koga ste izglasali?", sub: "Na tri, svi upiru prstom. Izaberite onoga sa najviše prstiju.", options: playerOptions(s), skip: "Niko, nerešeno", button: "Potvrdi" };
  }
  return { ...base, phase: "pick", private: true, prompt: "Ko je uljez?", options: playerOptions(s, [pid]), button: "Glasaj", waitText: "Čekamo ostale glasove…" };
}

function castVote(s, pid, choice, host) {
  const valid = s.players.some((p) => p.id === choice);
  if (s.mode === "one") {
    must(host, "Samo domaćin potvrđuje.");
    must(choice == null || valid, "Izaberi igrača.");
    s.groupPick = choice ?? null;
    return true;
  }
  must(isWaiting(s, pid));
  must(choice !== pid, "Ne možeš da glasaš za sebe.");
  must(valid, "Izaberi igrača.");
  s.votes[pid] = choice;
  return finish(s, pid);
}

function conclude(s) {
  s.ejected = s.mode === "one" ? s.groupPick : tally(s.votes).winner;
  const caught = s.ejected === s.odd;
  const winners = caught ? allIds(s).filter((p) => p !== s.odd) : [s.odd];
  winners.forEach((p) => addPoints(s, p, caught ? 1 : 2));
  const counts = tally(s.votes).counts;
  s.result = {
    title: caught ? "Uhvatili ste uljeza" : "Uljez je pobegao",
    tone: caught ? "win" : "lose",
    bigLabel: "Reč grupe",
    big: s.word,
    sub: [`Uljez: ${nameOf(s, s.odd)}, sa rečju „${s.oddWord}“.`, missNote(s)].filter(Boolean).join(" "),
    list: s.players.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      tag: p.id === s.odd ? "Uljez" : null,
      tagColor: COLOR,
      text: s.mode === "multi" ? votesText(counts[p.id]) : p.id === s.ejected ? "izbor grupe" : "",
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function missNote(s) {
  if (s.ejected === s.odd) return "";
  if (!s.ejected) return "Niko nije izglasan.";
  return `Izglasali ste: ${nameOf(s, s.ejected)}.`;
}

function votesText(n = 0) {
  if (!n) return "";
  return n === 1 ? "1 glas" : `${n} glasa`;
}
