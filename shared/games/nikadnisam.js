import { baseState, startPhase, finish, isWaiting, nameOf, addPoints, enabledItems, freshItem, pick, must } from "../kit.js";

const COLOR = "#FDBA74";
const MAX_ROUNDS = 30;
const YES = "#FF5A5F";
const NO = "#3DDC97";

export default {
  id: "nikadnisam",
  name: "Nikad nisam",
  tagline: "Ko je sve probao, prvi ostaje bez prstiju.",
  players: { min: 2, max: 20 },
  color: COLOR,
  rules: [
    "Stigne izjava „Nikad nisam…“ i svako tajno označi: Jesam ili Nisam.",
    "Svako kreće sa istim brojem prstiju. Ko jeste, spušta jedan.",
    "Posle svake izjave vidi se koliko vas jeste, i ko, ako igrate otvoreno.",
    "Igra se završava kad neko ostane bez prstiju. Pobeđuje ko ima najviše prstiju.",
  ],
  options: [
    { key: "cats", type: "categories", source: "nikadnisam", label: "Kategorije" },
    { key: "lives", type: "stepper", label: "Prstiju", min: 3, max: 10, def: 5 },
    { key: "anon", type: "toggle", label: "Anonimno", def: false },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const items = [...new Set(enabledItems(ctx.content.nikadnisam, ctx.opts.cats).filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim().slice(0, 160)))];
    must(items.length, "Uključi bar jednu kategoriju.");
    const used = (ctx.memory.used ??= []);
    const count = Math.min(MAX_ROUNDS, items.length);
    s.prompts = [];
    while (s.prompts.length < count) {
      const it = freshItem(ctx.rng, items, used, (x) => x);
      if (!s.prompts.includes(it)) s.prompts.push(it);
    }
    s.lives = ctx.opts.lives ?? 5;
    s.fingers = Object.fromEntries(s.players.map((p) => [p.id, s.lives]));
    s.index = 0;
    s.answers = {};
    s.history = [];
    startPhase(s, "answer", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "answer") return { ...base, ...answerView(s, pid) };
    if (s.phase === "reveal") return { ...base, ...revealView(s) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "answer" && a.type === "dilema") {
      must(isWaiting(s, pid));
      must(a.choice === "jesam" || a.choice === "nisam", "Izaberi Jesam ili Nisam.");
      s.answers[pid] = a.choice;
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
    if (s.phase === "answer") {
      const did = allIds(s).filter((p) => s.answers[p] === "jesam");
      did.forEach((p) => (s.fingers[p] = Math.max(0, s.fingers[p] - 1)));
      s.history.push({ prompt: s.prompts[s.index], answers: { ...s.answers }, did });
      return startPhase(s, "reveal");
    }
    if (s.phase === "reveal") {
      s.index++;
      if (isOver(s)) return conclude(s);
      s.answers = {};
      return startPhase(s, "answer", allIds(s));
    }
  },

  bot(view, rng) {
    if (view.phase !== "dilema") return null;
    return { type: "dilema", choice: pick(rng, view.options.map((o) => o.id)) };
  },
};

function allIds(s) {
  return s.players.map((p) => p.id);
}

function isOver(s) {
  return s.index >= s.prompts.length || allIds(s).some((p) => s.fingers[p] <= 0);
}

function fingersText(n) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} prst`;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return `${n} prsta`;
  return `${n} prstiju`;
}

function answerView(s, pid) {
  const f = pid ? s.fingers[pid] : null;
  return {
    phase: "dilema",
    private: true,
    title: `Izjava ${s.index + 1}`,
    prompt: s.prompts[s.index],
    sub: f != null ? `Imaš još ${fingersText(f)}` : null,
    options: [
      { id: "jesam", label: "Jesam", color: YES },
      { id: "nisam", label: "Nisam", color: NO },
    ],
    or: "ili",
    button: "Potvrdi",
    waitText: "Čekamo ostale…",
  };
}

function revealView(s) {
  const r = s.history[s.index];
  const answered = allIds(s).filter((p) => r.answers[p]).length;
  const n = r.did.length;
  const ending = s.index + 1 >= s.prompts.length || allIds(s).some((p) => s.fingers[p] <= 0);
  const out = s.players.filter((p) => s.fingers[p.id] <= 0 && r.did.includes(p.id)).map((p) => p.id);
  const rows = s.opts.anon
    ? []
    : [...s.players]
        .sort((a, b) => Number(r.did.includes(b.id)) - Number(r.did.includes(a.id)) || s.fingers[a.id] - s.fingers[b.id])
        .map((p) => ({
          pid: p.id,
          label: p.name,
          color: p.color,
          text: r.did.includes(p.id) ? "Jesam" : r.answers[p.id] ? "Nisam" : "bez odgovora",
          tag: s.fingers[p.id] ? fingersText(s.fingers[p.id]) : "Bez prstiju",
          tagColor: s.fingers[p.id] ? COLOR : YES,
          highlight: r.did.includes(p.id),
        }));
  const lines = [];
  if (!s.opts.anon && out.length) lines.push(`Bez prstiju: ${joinNames(s, out)}`);
  if (s.opts.anon) {
    const left = allIds(s).map((p) => s.fingers[p]);
    lines.push(`Najviše prstiju: ${Math.max(...left)} · najmanje: ${Math.min(...left)}`);
  }
  return {
    phase: "info",
    title: `Izjava ${s.index + 1}`,
    big: r.prompt,
    sub: !answered ? "Niko nije odgovorio." : n === 0 ? "Niko od vas." : n === answered ? "Svi ste!" : `${n} od ${answered} ${n === 1 ? "jeste" : "jesu"}`,
    list: rows,
    lines,
    next: ending ? "Kraj" : "Sledeća izjava",
  };
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => s.fingers[b.id] - s.fingers[a.id]);
  const best = s.fingers[rows[0].id];
  const winners = rows.filter((p) => s.fingers[p.id] === best).map((p) => p.id);
  const out = rows.filter((p) => s.fingers[p.id] <= 0).map((p) => p.id);
  s.players.forEach((p) => addPoints(s, p.id, s.fingers[p.id]));
  const most = mostDone(s);
  const lines = [];
  if (!s.opts.anon && most && most.ids.join() !== out.join()) lines.push(`Najviše puta „jesam“: ${joinNames(s, most.ids)} (${most.n} od ${s.history.length})`);
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : winners.length === s.players.length ? "Svi su izjednačeni" : "Nerešeno na vrhu",
    tone: "win",
    bigLabel: "Najviše prstiju",
    big: String(best),
    sub: out.length ? `Bez prstiju: ${joinNames(s, out)}` : null,
    lines,
    list: rows.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      text: fingersText(s.fingers[p.id]),
      tag: s.fingers[p.id] <= 0 ? "Bez prstiju" : null,
      tagColor: YES,
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function mostDone(s) {
  const c = {};
  for (const h of s.history) for (const p of h.did) c[p] = (c[p] || 0) + 1;
  const n = Math.max(0, ...Object.values(c));
  if (!n) return null;
  return { n, ids: allIds(s).filter((p) => c[p] === n) };
}

function joinNames(s, ids) {
  const names = ids.map((p) => nameOf(s, p));
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} i ${names[names.length - 1]}`;
}
