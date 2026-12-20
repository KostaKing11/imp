import { baseState, startPhase, finish, isWaiting, nameOf, addPoints, enabledItems, freshItem, must } from "../kit.js";

const COLOR = "#3DDC97";
const CLOSEST = 2;
const EXACT = 2;

export default {
  id: "procena",
  name: "Proceni",
  tagline: "Niko ne zna tačno. Najbliži uzima poene.",
  players: { min: 2, max: 20 },
  color: COLOR,
  rules: [
    "Stigne pitanje sa brojem za odgovor: koliko, koje godine, koliko metara…",
    "Svako tajno upiše svoju procenu.",
    `Ko je najbliži tačnom broju dobija ${CLOSEST} poena. Ako pogodiš baš tačno, dobijaš još ${EXACT}.`,
    "Posle poslednjeg pitanja pobeđuje ko ima najviše poena.",
  ],
  options: [
    { key: "cats", type: "categories", source: "procena", label: "Kategorije" },
    { key: "rounds", type: "stepper", label: "Pitanja", min: 3, max: 15, def: 7 },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const items = enabledItems(ctx.content.procena, ctx.opts.cats).map(cleanItem).filter(Boolean);
    must(items.length, "Uključi bar jednu kategoriju.");
    const used = (ctx.memory.used ??= []);
    const count = Math.min(ctx.opts.rounds ?? 7, items.length);
    s.questions = [];
    while (s.questions.length < count) {
      const q = freshItem(ctx.rng, items, used, (x) => x.text);
      if (!s.questions.some((x) => x.text === q.text)) s.questions.push(q);
    }
    s.index = 0;
    s.guesses = {};
    s.history = [];
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "guess", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "guess") return { ...base, ...guessView(s) };
    if (s.phase === "reveal") return { ...base, ...revealView(s) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "guess" && a.type === "write") {
      must(isWaiting(s, pid));
      s.guesses[pid] = parseNumber(a.values?.[0]);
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
    if (s.phase === "guess") {
      scoreRound(s);
      return startPhase(s, "reveal");
    }
    if (s.phase === "reveal") {
      s.index++;
      if (s.index >= s.questions.length) return conclude(s);
      s.guesses = {};
      return startPhase(s, "guess", allIds(s));
    }
  },

  bot(view, rng) {
    if (view.phase !== "write") return null;
    const r = rng();
    const value = r < 0.1 ? "ne znam" : r < 0.2 ? "" : r < 0.5 ? `${Math.floor(rng() * 3000)}` : `${Math.floor(rng() * 90) + 1},${Math.floor(rng() * 1000)}`;
    return { type: "write", values: [value] };
  },
};

export function parseNumber(raw) {
  let t = String(raw ?? "").trim().replace(/[\s\u00a0'’_]/g, "");
  if (!t || t.length > 20) return null;
  const neg = t.startsWith("-") || t.startsWith("−");
  if (neg || t.startsWith("+")) t = t.slice(1);
  if (!/^[\d.,]+$/.test(t) || !/\d/.test(t)) return null;
  const seps = t.replace(/\d/g, "");
  let num;
  if (!seps) num = t;
  else if (/^\d{1,3}([.,]\d{3})+$/.test(t) && new Set(seps).size === 1 && (seps.length > 1 || !/^0[.,]/.test(t))) num = t.replace(/[.,]/g, "");
  else {
    const last = Math.max(t.lastIndexOf("."), t.lastIndexOf(","));
    const whole = t.slice(0, last);
    const frac = t.slice(last + 1);
    if (/[.,]/.test(frac)) return null;
    if (/[.,]/.test(whole) && !/^\d{1,3}([.,]\d{3})+$/.test(whole)) return null;
    num = `${whole.replace(/[.,]/g, "") || "0"}.${frac || "0"}`;
  }
  const n = Number(num);
  if (!Number.isFinite(n)) return null;
  return Math.round((neg ? -n : n) * 100) / 100;
}

export function formatNumber(n) {
  const neg = n < 0;
  const [whole, frac] = String(Math.abs(n)).split(".");
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : whole;
  return `${neg ? "−" : ""}${grouped}${frac ? `,${frac}` : ""}`;
}

function cleanItem(x) {
  if (Array.isArray(x)) x = { text: x[0], answer: x[1], unit: x[2] };
  if (!x || typeof x.text !== "string" || !x.text.trim()) return null;
  const answer = typeof x.answer === "number" ? x.answer : parseNumber(x.answer);
  if (answer == null || !Number.isFinite(answer)) return null;
  const unit = typeof x.unit === "string" && x.unit.trim() ? x.unit.trim().slice(0, 12) : null;
  return { text: x.text.trim().slice(0, 160), answer, unit };
}

function allIds(s) {
  return s.players.map((p) => p.id);
}

function roundLabel(s) {
  return `Pitanje ${s.index + 1} od ${s.questions.length}`;
}

function withUnit(n, unit) {
  return unit ? `${formatNumber(n)} ${unit}` : formatNumber(n);
}

const UNITS = { m: "u metrima", km: "u kilometrima", cm: "u centimetrima", min: "u minutima", s: "u sekundama", kg: "u kilogramima", "°C": "u stepenima Celzijusa", "°F": "u stepenima Farenhajta" };

function unitText(unit) {
  if (!unit) return null;
  return UNITS[unit] ? `Odgovor ${UNITS[unit]}` : `Odgovor u: ${unit}`;
}

function guessView(s) {
  const q = s.questions[s.index];
  return {
    phase: "write",
    private: true,
    card: { title: roundLabel(s), big: q.text, sub: unitText(q.unit), tone: "neutral" },
    fields: [{ placeholder: "Tvoj broj", max: 20, inputmode: "decimal" }],
    button: "Pošalji",
    waitText: "Čekamo ostale procene…",
  };
}

function scoreRound(s) {
  const q = s.questions[s.index];
  const dist = {};
  for (const p of s.players) {
    const g = s.guesses[p.id];
    if (g != null) dist[p.id] = Math.abs(g - q.answer);
  }
  const best = Math.min(Infinity, ...Object.values(dist));
  const gained = {};
  for (const [pid, d] of Object.entries(dist)) {
    if (d !== best) continue;
    gained[pid] = CLOSEST + (d === 0 ? EXACT : 0);
    addPoints(s, pid, gained[pid]);
  }
  s.history.push({ guesses: { ...s.guesses }, dist, gained });
}

function revealView(s) {
  const q = s.questions[s.index];
  const r = s.history[s.index];
  const last = s.index + 1 >= s.questions.length;
  const rows = [...s.players]
    .sort((a, b) => (r.dist[a.id] ?? Infinity) - (r.dist[b.id] ?? Infinity))
    .map((p) => {
      const g = r.guesses[p.id];
      const d = r.dist[p.id];
      const pts = r.gained[p.id];
      return {
        pid: p.id,
        label: p.name,
        color: p.color,
        text: g == null ? "bez odgovora" : d === 0 ? `${withUnit(g, q.unit)} · tačno` : `${withUnit(g, q.unit)} · ${g > q.answer ? "više" : "manje"} za ${formatNumber(round2(d))}`,
        tag: pts ? `+${pts}` : null,
        tagColor: COLOR,
        highlight: !!pts,
      };
    });
  const winners = Object.keys(r.gained);
  const exact = winners.filter((p) => r.dist[p] === 0);
  return {
    phase: "info",
    title: roundLabel(s),
    big: withUnit(q.answer, q.unit),
    sub: q.text,
    list: rows,
    lines: [winners.length ? (exact.length ? `Pogođeno tačno: ${joinNames(s, exact)}` : `Najbliže: ${joinNames(s, winners)}`) : "Niko nije upisao broj."],
    next: last ? "Kraj" : "Sledeće pitanje",
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  const best = s.points[rows[0].id] || 0;
  const winners = best > 0 ? rows.filter((p) => (s.points[p.id] || 0) === best).map((p) => p.id) : [];
  const exact = {};
  for (const h of s.history) for (const [pid, d] of Object.entries(h.dist)) if (d === 0) exact[pid] = (exact[pid] || 0) + 1;
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : winners.length ? "Nerešeno na vrhu" : "Niko nije bio blizu",
    tone: winners.length ? "win" : "neutral",
    bigLabel: best > 0 ? "Najviše poena" : null,
    big: best > 0 ? String(best) : null,
    sub: winners.length > 1 ? joinNames(s, winners) : null,
    list: rows.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      text: pointsText(s.points[p.id] || 0),
      tag: exact[p.id] ? `${exact[p.id]}× tačno` : null,
      tagColor: COLOR,
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function joinNames(s, ids) {
  const names = ids.map((p) => nameOf(s, p));
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} i ${names[names.length - 1]}`;
}

function pointsText(n) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} poen`;
  return `${n} poena`;
}
