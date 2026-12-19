import { baseState, startPhase, finish, isWaiting, nameOf, addPoints, enabledItems, freshItem, pick, shuffle, must } from "../kit.js";

const LABELS = { word: "REČ", hint: "TRAG" };
const CLUES = ["", "jedan trag", "dva traga", "tri traga"];
const TIMERS = [[0, "Bez"], [60, "1 min"], [120, "2 min"], [180, "3 min"]];

export default {
  id: "blef",
  name: "Blef",
  tagline: "Dvoboj: imaš reč ili samo trag? A onaj drugi?",
  players: { min: 2, max: 2 },
  color: "#2EE6C5",
  rules: [
    "Svako tajno dobije ili pravu reč ili samo jedan trag za nju.",
    "Ne znaš šta je dobio onaj drugi: možda isto što i ti, možda ne.",
    "Naizmenično govorite tragove naglas. Ko ima samo trag, mora da blefira.",
    "Na kraju svako tajno pogađa: da li je drugi imao REČ ili TRAG.",
  ],
  options: [
    { key: "cats", type: "categories", source: "words", label: "Kategorije" },
    { key: "clues", type: "stepper", label: "Tragova po igraču", min: 1, max: 3, def: 2 },
    { key: "timer", type: "choice", label: "Vreme za tragove", def: 0, choices: TIMERS },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng, opts } = ctx;
    const items = enabledItems(ctx.content.words, opts.cats);
    must(items.length, "Uključi bar jednu kategoriju.");
    const entry = freshItem(rng, items, (ctx.memory.used ??= []), (x) => x.word);
    const hints = shuffle(rng, entry.hints);
    s.word = entry.word;
    s.has = {};
    s.hint = {};
    s.players.forEach((p, i) => {
      s.has[p.id] = rng() < 0.5 ? "word" : "hint";
      s.hint[p.id] = hints[i % hints.length];
    });
    s.starter = pick(rng, s.players).id;
    s.guesses = {};
    startPhase(s, "card", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "card") return { ...base, private: true, card: card(s, pid) };
    if (s.phase === "talk") {
      const n = s.opts.clues ?? 2;
      return {
        ...base,
        phase: "info",
        title: "Tragovi",
        big: `${nameOf(s, s.starter)} počinje`,
        starter: s.starter,
        lines: [`Naizmenično, svako kaže ${CLUES[n] ?? `${n} traga`} o onome što ima na karti.`, "Ko ima samo trag, blefira. Ko ima reč, pazi koliko odaje."],
        timer: s.opts.timer || 0,
        next: "Pogađanje",
      };
    }
    if (s.phase === "guess") {
      return {
        ...base,
        phase: "pick",
        private: true,
        prompt: `Šta ${nameOf(s, otherOf(s, pid))} ima na karti?`,
        sub: "Pravu reč ili samo trag?",
        options: [{ id: "word", label: LABELS.word }, { id: "hint", label: LABELS.hint }],
        button: "Potvrdi",
        waitText: "Čekamo drugog igrača…",
      };
    }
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
    if (s.phase === "guess" && a.type === "pick") {
      must(isWaiting(s, pid));
      must(a.choice in LABELS, "Izaberi REČ ili TRAG.");
      s.guesses[pid] = a.choice;
      if (finish(s, pid)) this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    if (s.phase === "card") return startPhase(s, "talk");
    if (s.phase === "talk") return startPhase(s, "guess", allIds(s));
    if (s.phase === "guess") return conclude(s);
  },
};

function allIds(s) {
  return s.players.map((p) => p.id);
}

function otherOf(s, pid) {
  return s.players.find((p) => p.id !== pid)?.id ?? pid;
}

function card(s, pid) {
  const note = ["Onaj drugi može imati bilo šta od toga."];
  if (s.has[pid] === "word") return { title: "Imaš reč", big: s.word, tone: "neutral", lines: note };
  return { title: "Imaš trag", big: s.hint[pid], tone: "neutral", lines: note };
}

function isRight(s, pid) {
  return s.guesses[pid] === s.has[otherOf(s, pid)];
}

function conclude(s) {
  const winners = allIds(s).filter((p) => isRight(s, p));
  winners.forEach((p) => addPoints(s, p, 1));
  s.result = {
    title: resultTitle(s, winners),
    tone: winners.length ? "win" : "lose",
    bigLabel: "Reč je bila",
    big: s.word,
    list: s.players.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      text: rowText(s, p.id),
      tag: isRight(s, p.id) ? "pogodak" : "promašaj",
      tagColor: isRight(s, p.id) ? "#3DDC97" : "#FF5A5F",
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function resultTitle(s, winners) {
  if (winners.length === 2) return "Oboje ste pogodili";
  if (winners.length === 1) return `Pogodak: ${nameOf(s, winners[0])}`;
  return "Niko nije pogodio";
}

function rowText(s, pid) {
  const held = s.has[pid] === "word" ? "Karta: REČ" : `Karta: TRAG „${s.hint[pid]}“`;
  const guess = s.guesses[pid] ? `odgovor: ${LABELS[s.guesses[pid]]}` : "bez odgovora";
  return `${held} · ${guess}`;
}
