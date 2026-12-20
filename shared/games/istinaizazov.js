import { baseState, startPhase, nameOf, addPoints, enabledItems, shuffle, markUsed, must } from "../kit.js";
import { makePool } from "../redom.js";

const COLOR = "#4A6BFF";
const KINDS = {
  istina: { label: "Istina", color: "#4CC9F0", tone: "neutral", done: "Odgovoreno" },
  izazov: { label: "Izazov", color: "#FF5A5F", tone: "bad", done: "Urađeno" },
};

export default {
  id: "istinaizazov",
  name: "Istina ili izazov",
  tagline: "Priznaj nešto ili uradi nešto. Bez izvlačenja.",
  players: { min: 2, max: 20 },
  color: COLOR,
  rules: [
    "Igrate redom. Kad si na potezu, biraš istinu ili izazov.",
    "Istina je pitanje na koje odgovaraš iskreno, izazov je nešto što moraš da uradiš.",
    "Ekipa odlučuje da li se računa. Odgovoreno ili urađeno je poen, preskočeno ništa.",
    "Kad svi odigraju sve poteze, pobeđuje ko ima najviše poena.",
  ],
  options: [
    { key: "cats", type: "categories", source: "istinaizazov", label: "Kategorije" },
    { key: "rounds", type: "choice", label: "Poteza po igraču", def: 2, choices: [[1, "1"], [2, "2"], [3, "3"], [5, "5"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng } = ctx;
    s.decks = { istina: [], izazov: [] };
    for (const it of enabledItems(ctx.content.istinaizazov ?? [], ctx.opts.cats)) {
      const item = cleanItem(it);
      if (item && !s.decks[item.kind].includes(item.text)) s.decks[item.kind].push(item.text);
    }
    must(s.decks.istina.length + s.decks.izazov.length > 0, "Uključi bar jednu kategoriju.");
    s.rounds = ctx.opts.rounds ?? 2;
    const order = shuffle(rng, s.players.map((p) => p.id));
    s.turns = [];
    for (let r = 0; r < s.rounds; r++) for (const pid of order) s.turns.push({ pid, round: r + 1, kind: null, text: null, result: null });
    for (const k of Object.keys(KINDS)) s.decks[k] = makePool(rng, s.decks[k], (ctx.memory[k] ??= {}));
    s.cursor = { istina: 0, izazov: 0 };
    s.index = 0;
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startTurn(s);
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    const t = s.turns[s.index];
    if (s.phase === "choose") return { ...base, ...chooseView(s, t) };
    if (s.phase === "task") return { ...base, ...taskView(s, t, pid) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    const t = s.turns[s.index];
    if (s.phase === "choose" && a.type === "dilema") {
      must(s.waiting.includes(pid), "Nisi na potezu.");
      must(available(s).includes(a.choice), "Izaberi istinu ili izazov.");
      t.kind = a.choice;
      this.advance(s);
      return;
    }
    if (s.phase === "task" && a.type === "pick") {
      must(host || pid === t.pid, "Ne može sad.");
      must(a.choice === "done" || a.choice === "skip", "Izaberi kako je prošlo.");
      t.result = a.choice;
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    const t = s.turns[s.index];
    if (s.phase === "choose") {
      t.kind ??= available(s)[0];
      return drawTask(s, t);
    }
    if (s.phase === "task") {
      t.result ??= "skip";
      if (t.result === "done") addPoints(s, t.pid, 1);
      s.index++;
      if (s.index >= s.turns.length) return conclude(s);
      return startTurn(s);
    }
  },

  bot(view, rng) {
    if (view.phase !== "dilema") return null;
    return { type: "dilema", choice: view.options[Math.floor(rng() * view.options.length)].id };
  },
};

export function cleanItem(it) {
  if (!it || typeof it !== "object" || typeof it.kind !== "string" || typeof it.text !== "string") return null;
  const kind = it.kind.trim().toLowerCase();
  const text = it.text.trim().slice(0, 200);
  return KINDS[kind] && text ? { kind, text } : null;
}

export function pointsText(n) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} poen`;
  return `${n} poena`;
}

function available(s) {
  return Object.keys(KINDS).filter((k) => s.decks[k].length);
}

function startTurn(s) {
  const t = s.turns[s.index];
  if (available(s).length === 1) {
    t.kind = available(s)[0];
    return drawTask(s, t);
  }
  startPhase(s, "choose", [t.pid]);
}

function drawTask(s, t) {
  const deck = s.decks[t.kind];
  t.text = deck[s.cursor[t.kind]++ % deck.length];
  if (s.memory) markUsed(((s.memory[t.kind] ??= {}).used ??= []), [t.text]);
  startPhase(s, "task");
}

function chooseView(s, t) {
  return {
    phase: "dilema",
    private: true,
    title: s.rounds > 1 ? `Potez ${t.round} od ${s.rounds}` : null,
    prompt: `${nameOf(s, t.pid)}, šta biraš?`,
    options: available(s).map((k) => ({ id: k, label: KINDS[k].label, color: KINDS[k].color })),
    or: "ili",
    button: "Otkrij",
    waitText: `${nameOf(s, t.pid)} bira…`,
  };
}

function taskView(s, t, pid) {
  const k = KINDS[t.kind];
  return {
    phase: "pick",
    group: pid !== t.pid,
    card: { title: k.label, big: t.text, tone: k.tone },
    prompt: nameOf(s, t.pid),
    sub: `${pointsText(s.points[t.pid] || 0)} · potez ${t.round} od ${s.rounds}`,
    options: [
      { id: "done", label: k.done },
      { id: "skip", label: "Preskočeno" },
    ],
    button: s.index + 1 < s.turns.length ? "Dalje" : "Rezultati",
  };
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  const best = s.points[rows[0].id] || 0;
  const winners = best > 0 ? rows.filter((p) => (s.points[p.id] || 0) === best).map((p) => p.id) : [];
  const dares = {};
  for (const t of s.turns) if (t.kind === "izazov" && t.result === "done") dares[t.pid] = (dares[t.pid] || 0) + 1;
  const most = Math.max(0, ...Object.values(dares));
  const brave = s.players.filter((p) => most > 0 && dares[p.id] === most).map((p) => p.name);
  const skipped = s.turns.filter((t) => t.result === "skip").length;
  s.result = {
    title: !winners.length ? "Svi su se izvukli" : winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : "Nerešeno na vrhu",
    tone: winners.length ? "win" : "neutral",
    lines: [
      ...(brave.length ? [`Najviše izazova: ${brave.join(", ")}`] : []),
      ...(skipped ? [`Preskočeno ukupno: ${skipped}`] : []),
    ],
    list: rows.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      text: pointsText(s.points[p.id] || 0),
      tag: dares[p.id] ? `${dares[p.id]} ${dares[p.id] === 1 ? "izazov" : "izazova"}` : null,
      tagColor: KINDS.izazov.color,
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}
