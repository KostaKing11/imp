import { baseState, startPhase, finish, isWaiting, nameOf, addPoints, freshItem, shuffle, must } from "../kit.js";

const COLOR = "#5CE1FF";
const CHOICES = ["1", "2", "3"];

export default {
  id: "istina",
  name: "Dve istine i laž",
  tagline: "Tri priče o tebi. Jedna je izmišljena. Koja?",
  players: { min: 3, max: 12 },
  color: COLOR,
  rules: [
    "Svako tajno napiše tri tvrdnje o sebi: dve istinite i jednu laž, pa označi laž.",
    "Redom, tvrdnje jednog igrača se pročitaju naglas. Ostali smeju da postavljaju pitanja.",
    "Svi ostali tajno biraju koja tvrdnja je laž. Pogodak je poen.",
    "Autor dobija poen za svaki tuđi promašaj.",
  ],
  options: [],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng } = ctx;
    const ideas = ctx.content.istina ?? [];
    const used = (ctx.memory.used ??= []);
    s.ideas = {};
    for (const p of s.players) s.ideas[p.id] = ideas.length ? freshItem(rng, ideas, used, (x) => x) : null;
    s.order = shuffle(rng, allIds(s));
    s.entries = {};
    s.spotlights = [];
    s.index = 0;
    s.guesses = {};
    s.history = [];
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "write", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "write") return { ...base, ...writeView(s, pid) };
    if (s.phase === "show") return { ...base, ...showView(s) };
    if (s.phase === "guess") return { ...base, ...guessView(s) };
    if (s.phase === "reveal") return { ...base, ...revealView(s) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "write" && a.type === "write") {
      must(isWaiting(s, pid));
      const values = CHOICES.map((_, i) => String(a.values?.[i] ?? "").trim().slice(0, 70));
      must(values.every(Boolean), "Popuni sve tri.");
      must(Number.isInteger(a.mark) && a.mark >= 0 && a.mark < 3, "Dodirni koja tvrdnja je laž.");
      s.entries[pid] = { values, lie: a.mark };
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "guess" && a.type === "pick") {
      must(isWaiting(s, pid));
      must(CHOICES.includes(a.choice), "Izaberi tvrdnju.");
      s.guesses[pid] = CHOICES.indexOf(a.choice);
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if ((s.phase === "show" || s.phase === "reveal") && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    if (s.phase === "write") {
      s.spotlights = s.order.filter((pid) => s.entries[pid]);
      if (!s.spotlights.length) return conclude(s);
      return startPhase(s, "show");
    }
    if (s.phase === "show") {
      s.guesses = {};
      return startPhase(s, "guess", allIds(s).filter((p) => p !== current(s)));
    }
    if (s.phase === "guess") {
      scoreSpotlight(s);
      return startPhase(s, "reveal");
    }
    if (s.phase === "reveal") {
      s.index++;
      if (s.index >= s.spotlights.length) return conclude(s);
      return startPhase(s, "show");
    }
  },

  bot(view, rng) {
    if (view.phase !== "write") return null;
    return { type: "write", values: view.fields.map((_, i) => `tvrdnja ${i + 1} ${Math.floor(rng() * 100)}`), mark: Math.floor(rng() * 3) };
  },
};

function allIds(s) {
  return s.players.map((p) => p.id);
}

function current(s) {
  return s.spotlights[s.index];
}

function turnLabel(s) {
  return `Na redu ${s.index + 1} od ${s.spotlights.length}`;
}

function writeView(s, pid) {
  const idea = s.ideas[pid];
  return {
    phase: "write",
    private: true,
    card: { title: "Dve istine i laž", big: "Tri tvrdnje o tebi", sub: idea ? `Ideja: ${idea}` : null, tone: "neutral" },
    prompt: "Dve neka budu istinite, a jedna laž. Što uverljivije, to bolje.",
    fields: CHOICES.map((c) => ({ label: `Tvrdnja ${c}`, placeholder: "Nešto o tebi…", max: 70 })),
    mark: { label: "Dodirni onu koja je laž" },
    button: "Pošalji",
    waitText: "Čekamo ostale da smisle tvrdnje…",
  };
}

function statementRows(entry, showLie) {
  return entry.values.map((text, i) => ({
    label: text,
    tag: showLie && i === entry.lie ? "LAŽ" : CHOICES[i],
    tagColor: showLie && i === entry.lie ? "#FF4D5E" : COLOR,
    highlight: showLie && i === entry.lie,
  }));
}

function showView(s) {
  const pid = current(s);
  return {
    phase: "info",
    title: turnLabel(s),
    big: nameOf(s, pid),
    sub: `${nameOf(s, pid)} čita naglas sve tri. Ostali smeju da postavljaju pitanja.`,
    list: statementRows(s.entries[pid], false),
    next: "Glasanje",
  };
}

function guessView(s) {
  const pid = current(s);
  const entry = s.entries[pid];
  return {
    phase: "pick",
    private: true,
    prompt: "Koja tvrdnja je laž?",
    sub: `Tvrdnje: ${nameOf(s, pid)}`,
    options: entry.values.map((text, i) => ({ id: CHOICES[i], label: text })),
    button: "Glasaj",
    waitText: "Čekamo ostale glasove…",
  };
}

function scoreSpotlight(s) {
  const pid = current(s);
  const entry = s.entries[pid];
  const guessers = allIds(s).filter((g) => g in s.guesses);
  const right = guessers.filter((g) => s.guesses[g] === entry.lie);
  const wrong = guessers.filter((g) => s.guesses[g] !== entry.lie);
  right.forEach((g) => addPoints(s, g, 1));
  addPoints(s, pid, wrong.length);
  s.history.push({ pid, guesses: { ...s.guesses }, right, wrong });
}

function revealView(s) {
  const pid = current(s);
  const entry = s.entries[pid];
  const h = s.history[s.index];
  const last = s.index + 1 >= s.spotlights.length;
  return {
    phase: "info",
    title: `Laž: ${nameOf(s, pid)}`,
    big: entry.values[entry.lie],
    list: statementRows(entry, true),
    lines: [
      h.right.length ? `Pogodak (+1): ${joinNames(s, h.right)}` : "Bez pogodaka.",
      h.wrong.length ? `${nameOf(s, pid)} dobija +${h.wrong.length} za ${foolText(h.wrong.length)}.` : `${nameOf(s, pid)} ovog puta bez poena.`,
    ],
    next: last ? "Kraj" : "Sledeći igrač",
  };
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  const top = s.points[rows[0].id] || 0;
  const winners = rows.filter((p) => (s.points[p.id] || 0) === top).map((p) => p.id);
  const liar = bestLiar(s);
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : "Nerešeno na vrhu",
    tone: "win",
    bigLabel: "Najviše poena",
    big: String(top),
    sub: liar ? `Najuverljivija laž: ${nameOf(s, liar.pid)} (${foolText(liar.wrong.length)})` : null,
    list: rows.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      text: s.entries[p.id] ? pointsText(s.points[p.id] || 0) : `${pointsText(s.points[p.id] || 0)} · bez tvrdnji`,
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function bestLiar(s) {
  let best = null;
  for (const h of s.history) if (h.wrong.length && (!best || h.wrong.length > best.wrong.length)) best = h;
  return best;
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

function foolText(n) {
  return `${n} ${plural(n, "promašaj", "promašaja", "promašaja")}`;
}

function pointsText(n) {
  return `${n} ${plural(n, "poen", "poena", "poena")}`;
}
