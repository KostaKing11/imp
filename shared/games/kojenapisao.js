import { baseState, startPhase, finish, isWaiting, nameOf, addPoints, enabledItems, freshItems, shuffle, must } from "../kit.js";

const COLOR = "#14B8A6";
const MAX = 60;
const FOOL_ONE = 2;

export default {
  id: "kojenapisao",
  name: "Ko je napisao?",
  tagline: "Svi odgovaraju tajno. Provali ko je šta napisao.",
  players: { min: 3, max: 12 },
  color: COLOR,
  rules: [
    "Svi dobiju isto pitanje i tajno napišu kratak odgovor.",
    "Odgovori se otkrivaju jedan po jedan, bez imena.",
    "Za svaki odgovor pogađate ko ga je napisao. Tačan pogodak je poen.",
    "Autor dobija poen za svakog koga prevari, zato piši tako da te ne provale.",
  ],
  options: [
    { key: "cats", type: "categories", source: "kojenapisao", label: "Kategorije" },
    { key: "rounds", type: "choice", label: "Pitanja", def: 2, choices: [[1, "1"], [2, "2"], [3, "3"], [5, "5"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng } = ctx;
    const items = enabledItems(ctx.content.kojenapisao ?? [], ctx.opts.cats).map(textOf).filter(Boolean);
    must(items.length, "Uključi bar jednu kategoriju.");
    const count = Math.min(ctx.opts.rounds ?? 2, new Set(items).size);
    s.rounds = freshItems(rng, items, (ctx.memory.used ??= []), count, (x) => x).map((prompt) => ({
      prompt,
      order: shuffle(rng, allIds(s)),
      answers: {},
      entries: [],
    }));
    s.index = 0;
    s.cursor = 0;
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "write", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    const r = s.rounds[s.index];
    if (s.phase === "write") return { ...base, ...writeView(s, r) };
    if (s.phase === "guess") return { ...base, ...guessView(s, r, pid) };
    if (s.phase === "reveal") return { ...base, ...revealView(s, r) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    const r = s.rounds[s.index];
    if (s.phase === "write" && a.type === "write") {
      must(isWaiting(s, pid));
      r.answers[pid] = String(a.values?.[0] ?? "").trim().slice(0, MAX);
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "guess" && a.type === "pick") {
      const e = r.entries[s.cursor];
      if (s.mode === "one") {
        must(host, "Samo domaćin potvrđuje.");
        must(authors(r).includes(a.choice), "Izaberi igrača.");
        e.group = a.choice;
        this.advance(s);
        return;
      }
      must(isWaiting(s, pid));
      must(a.choice !== pid, "Ovo nije tvoj odgovor.");
      must(authors(r).includes(a.choice), "Izaberi igrača.");
      e.guesses[pid] = a.choice;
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
    const r = s.rounds[s.index];
    if (s.phase === "write") {
      r.entries = r.order.filter((pid) => r.answers[pid]).map((pid) => ({ pid, text: r.answers[pid], guesses: {}, group: null, fooled: 0, right: [] }));
      s.cursor = 0;
      return nextEntry(s);
    }
    if (s.phase === "guess") {
      score(s, r.entries[s.cursor]);
      return startPhase(s, "reveal");
    }
    if (s.phase === "reveal") {
      s.cursor++;
      return nextEntry(s);
    }
  },
};

function textOf(item) {
  if (typeof item === "string") return item.trim();
  return typeof item?.text === "string" ? item.text.trim() : "";
}

function allIds(s) {
  return s.players.map((p) => p.id);
}

function authors(r) {
  return r.entries.map((e) => e.pid);
}

function nextEntry(s) {
  const r = s.rounds[s.index];
  if (s.cursor < r.entries.length) {
    const e = r.entries[s.cursor];
    return startPhase(s, "guess", s.mode === "one" ? [] : allIds(s).filter((p) => p !== e.pid));
  }
  s.index++;
  s.cursor = 0;
  if (s.index >= s.rounds.length) return conclude(s);
  startPhase(s, "write", allIds(s));
}

function score(s, e) {
  if (s.mode === "one") {
    if (e.group && e.group !== e.pid) addPoints(s, e.pid, FOOL_ONE);
    return;
  }
  for (const [guesser, choice] of Object.entries(e.guesses)) {
    if (choice === e.pid) {
      e.right.push(guesser);
      addPoints(s, guesser, 1);
    } else e.fooled++;
  }
  addPoints(s, e.pid, e.fooled);
}

function roundLabel(s) {
  return s.rounds.length > 1 ? `Pitanje ${s.index + 1} od ${s.rounds.length}` : "Pitanje";
}

function entryLabel(s, r) {
  return `Odgovor ${s.cursor + 1} od ${r.entries.length}`;
}

function writeView(s, r) {
  return {
    phase: "write",
    private: true,
    card: { title: roundLabel(s), big: r.prompt, tone: "neutral" },
    prompt: "Napiši tako da te ne provale.",
    fields: [{ placeholder: "Tvoj odgovor…", max: MAX }],
    button: "Pošalji",
    waitText: "Čekamo ostale odgovore…",
  };
}

function guessView(s, r, pid) {
  const e = r.entries[s.cursor];
  const card = { title: entryLabel(s, r), big: `„${e.text}“`, sub: r.prompt, tone: "odd" };
  const options = r.entries.map((x) => x.pid).filter((p) => s.mode === "one" || p !== pid).map((p) => ({ id: p, label: nameOf(s, p), color: colorOf(s, p) }));
  if (s.mode === "one") return { phase: "pick", group: true, card, prompt: "Ko je ovo napisao?", options, button: "Potvrdi" };
  return {
    phase: "pick",
    private: true,
    card,
    prompt: "Ko je ovo napisao?",
    options,
    button: "Pogađam",
    waitText: pid === e.pid ? "Ovo je tvoj odgovor. Poker lice." : "Čekamo ostale…",
  };
}

function revealView(s, r) {
  const e = r.entries[s.cursor];
  const author = nameOf(s, e.pid);
  const view = { phase: "info", title: entryLabel(s, r), starter: e.pid, big: author, sub: `„${e.text}“`, next: nextLabel(s, r) };
  if (s.mode === "one") {
    if (!e.group) return view;
    return { ...view, lines: [e.group === e.pid ? "Pogodili ste." : `Mislili ste da je ${nameOf(s, e.group)}. +${FOOL_ONE} za ${author}`] };
  }
  const list = Object.entries(e.guesses).map(([g, choice]) => ({
    pid: g,
    label: nameOf(s, g),
    color: colorOf(s, g),
    text: nameOf(s, choice),
    tag: choice === e.pid ? "+1" : null,
    tagColor: COLOR,
    highlight: choice === e.pid,
  }));
  const lines = [];
  if (e.fooled) lines.push(`+${e.fooled} za ${author}`);
  else if (list.length) lines.push("Svi su pogodili.");
  return { ...view, list, lines };
}

function nextLabel(s, r) {
  if (s.cursor + 1 < r.entries.length) return "Sledeći odgovor";
  return s.index + 1 < s.rounds.length ? "Sledeće pitanje" : "Kraj";
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  const top = s.points[rows[0].id] || 0;
  const winners = top ? rows.filter((p) => (s.points[p.id] || 0) === top).map((p) => p.id) : [];
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : winners.length ? "Nerešeno na vrhu" : s.mode === "one" ? "Sve ste provalili" : "Niko nije bodovao",
    tone: winners.length ? "win" : "neutral",
    bigLabel: "Najviše poena",
    big: String(top),
    list: rows.map((p) => ({ pid: p.id, label: p.name, color: p.color, text: pointsText(s.points[p.id] || 0), highlight: winners.includes(p.id) })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function colorOf(s, pid) {
  return s.players.find((p) => p.id === pid)?.color;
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
