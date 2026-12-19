import { baseState, startPhase, finish, isWaiting, nameOf, tally, addPoints, playerOptions, enabledItems, freshItem, pick, must } from "../kit.js";

const COLOR = "#4DA3FF";
const TIMERS = [[0, "Bez"], [60, "1 min"], [120, "2 min"], [180, "3 min"]];

export default {
  id: "folirant",
  name: "Folirant",
  tagline: "Svi odgovaraju na isto pitanje. Jedan ne zna da nije.",
  players: { min: 3, max: 20 },
  color: COLOR,
  rules: [
    "Svako tajno dobije pitanje i napiše kratak odgovor.",
    "Jedan igrač, folirant, dobio je malo drugačije pitanje i ne zna to.",
    "Onda se otkrije pravo pitanje i svi odgovori sa imenima.",
    "Raspravite čiji odgovor štrči i glasajte. Nerešeno znači da je folirant pobegao.",
  ],
  options: [
    { key: "cats", type: "categories", source: "questions", label: "Kategorije" },
    { key: "timer", type: "choice", label: "Vreme za raspravu", def: 60, choices: TIMERS },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng, opts } = ctx;
    const items = enabledItems(ctx.content.questions, opts.cats);
    must(items.length, "Uključi bar jednu kategoriju.");
    const [main, odd] = freshItem(rng, items, (ctx.memory.used ??= []), (x) => x.join("|"));
    s.question = main;
    s.oddQuestion = odd;
    s.faker = pick(rng, s.players).id;
    s.answers = {};
    s.votes = {};
    s.groupPick = null;
    s.ejected = null;
    startPhase(s, "write", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "write") return { ...base, ...writeView(s, pid) };
    if (s.phase === "answers") {
      return {
        ...base,
        phase: "info",
        title: "Ovo pitanje su svi dobili, osim jednog od vas",
        big: s.question,
        list: answerRows(s),
        lines: ["Pročitajte odgovore naglas. Čiji ne odgovara baš na ovo pitanje?"],
        timer: s.opts.timer || 0,
        next: "Glasanje",
      };
    }
    if (s.phase === "vote") return voteView(s, pid, base);
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "write" && a.type === "write") {
      must(isWaiting(s, pid));
      s.answers[pid] = String(a.values?.[0] ?? "").trim().slice(0, 60);
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "answers" && a.type === "next") {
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
    if (s.phase === "write") return startPhase(s, "answers");
    if (s.phase === "answers") return startPhase(s, "vote", s.mode === "one" ? [] : allIds(s));
    if (s.phase === "vote") return conclude(s);
  },
};

function allIds(s) {
  return s.players.map((p) => p.id);
}

function writeView(s, pid) {
  return {
    phase: "write",
    private: true,
    card: { title: "Tvoje pitanje", big: pid === s.faker ? s.oddQuestion : s.question, tone: "neutral" },
    prompt: "Odgovori kratko. Svi odgovori će se pročitati sa imenima.",
    fields: [{ placeholder: "Tvoj odgovor…", max: 60 }],
    button: "Pošalji",
    waitText: "Čekamo ostale odgovore…",
  };
}

function answerRows(s) {
  return s.players.map((p) => ({ pid: p.id, label: p.name, color: p.color, text: s.answers[p.id] || "(bez odgovora)" }));
}

function voteView(s, pid, base) {
  if (s.mode === "one") {
    return { ...base, phase: "pick", group: true, prompt: "Koga ste izglasali?", sub: "Na tri, svi upiru prstom. Izaberite onoga sa najviše prstiju.", options: playerOptions(s), skip: "Niko, nerešeno", button: "Potvrdi" };
  }
  return { ...base, phase: "pick", private: true, prompt: "Ko je folirant?", sub: s.question, options: playerOptions(s, [pid]), button: "Glasaj", waitText: "Čekamo ostale glasove…" };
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
  const caught = s.ejected === s.faker;
  const winners = caught ? allIds(s).filter((p) => p !== s.faker) : [s.faker];
  winners.forEach((p) => addPoints(s, p, caught ? 1 : 2));
  const counts = tally(s.votes).counts;
  s.result = {
    title: caught ? "Uhvatili ste foliranta" : "Folirant je pobegao",
    tone: caught ? "win" : "lose",
    bigLabel: "Folirant",
    big: nameOf(s, s.faker),
    sub: `Svi: „${s.question}“ · Folirant: „${s.oddQuestion}“`,
    list: s.players.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      tag: p.id === s.faker ? "Folirant" : null,
      tagColor: COLOR,
      text: [s.answers[p.id] || "(bez odgovora)", s.mode === "multi" ? votesText(counts[p.id]) : p.id === s.ejected ? "izbor grupe" : ""].filter(Boolean).join(" · "),
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function votesText(n = 0) {
  if (!n) return "";
  return n === 1 ? "1 glas" : `${n} glasa`;
}
