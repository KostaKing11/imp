import { baseState, startPhase, finish, isWaiting, nameOf, addPoints, freshItems, pick, must } from "../kit.js";
import { latinize, plain, distance } from "./jednarec.js";

const COLOR = "#D4A72C";
const BAD = "var(--bad)";
const LETTERS = ["A", "B", "C", "Č", "D", "E", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "R", "S", "Š", "T", "U", "V", "Z"];
const SHORT = ["Država", "Grad", "Reka", "Biljka", "Životinja", "Predmet"];
const FULL = ["Država", "Grad", "Reka", "Planina", "Biljka", "Životinja", "Predmet", "Ime"];
const ONLY = 20;
const UNIQUE = 10;
const SHARED = 5;
const BOT_ENDS = ["ana", "ora", "ilo", "eta", "ica"];

export function firstLetter(text) {
  const t = latinize(text).replace(/^[^\p{L}]+/u, "");
  if (!t) return "";
  for (const d of ["dž", "lj", "nj"]) if (t.startsWith(d)) return d;
  return t[0];
}

export function validAnswer(letter, text) {
  if (plain(text).length < 2) return false;
  const want = latinize(letter);
  const got = firstLetter(text);
  if (got === want) return true;
  return ["č", "š", "ž"].includes(want) && plain(want) === got;
}

function sameAnswer(a, b) {
  const pa = plain(a);
  const pb = plain(b);
  if (pa === pb) return true;
  return Math.min(pa.length, pb.length) >= 5 && distance(pa, pb) <= 1;
}

export function scoreCategory(letter, answers) {
  const valid = Object.keys(answers).filter((pid) => validAnswer(letter, answers[pid]));
  const out = {};
  for (const pid of Object.keys(answers)) out[pid] = 0;
  for (const pid of valid) {
    if (valid.length === 1) out[pid] = ONLY;
    else out[pid] = valid.some((o) => o !== pid && sameAnswer(answers[o], answers[pid])) ? SHARED : UNIQUE;
  }
  return out;
}

export default {
  id: "geografija",
  name: "Zanimljiva geografija",
  tagline: "Jedno slovo, sve kategorije. Ko se seti više?",
  players: { min: 2, max: 12 },
  color: COLOR,
  rules: [
    "Svake runde stiže jedno slovo.",
    "Svako tajno popuni kategorije rečima na to slovo.",
    `Odgovor koji niko drugi nema nosi ${UNIQUE}, isti kao kod nekog ${SHARED}, a ${ONLY} ako jedini imaš odgovor u kategoriji.`,
    "Posle poslednje runde pobeđuje ko ima najviše poena.",
  ],
  options: [
    { key: "set", type: "choice", label: "Kategorije", def: "osnovne", choices: [["osnovne", "Osnovnih 6"], ["sve", "Svih 8"]] },
    { key: "rounds", type: "choice", label: "Rundi", def: 5, choices: [[3, "3"], [5, "5"], [8, "8"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    s.cats = ctx.opts.set === "sve" ? [...FULL] : [...SHORT];
    const count = Math.min(Number.isFinite(ctx.opts.rounds) ? ctx.opts.rounds : 5, LETTERS.length);
    s.letters = freshItems(ctx.rng, LETTERS, (ctx.memory.used ??= []), count, (x) => x);
    s.index = 0;
    s.cat = 0;
    s.answers = {};
    s.history = [];
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "write", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "write") return { ...base, ...writeView(s) };
    if (s.phase === "pregled") return { ...base, ...pregledView(s) };
    if (s.phase === "tabela") return { ...base, ...tabelaView(s) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "write" && a.type === "write") {
      must(isWaiting(s, pid));
      const values = Array.isArray(a.values) ? a.values : [];
      s.answers[pid] = s.cats.map((_, i) => String(values[i] ?? "").trim().slice(0, 30));
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if ((s.phase === "pregled" || s.phase === "tabela") && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    if (s.phase === "write") {
      scoreRound(s);
      s.cat = 0;
      return startPhase(s, "pregled");
    }
    if (s.phase === "pregled") {
      if (s.cat + 1 < s.cats.length) {
        s.cat++;
        return startPhase(s, "pregled");
      }
      if (s.index + 1 >= s.letters.length) return conclude(s);
      return startPhase(s, "tabela");
    }
    if (s.phase === "tabela") {
      s.index++;
      s.answers = {};
      return startPhase(s, "write", allIds(s));
    }
  },

  bot(view, rng) {
    if (view.phase !== "write" || !view.letter) return null;
    return {
      type: "write",
      values: view.fields.map(() => {
        const r = rng();
        if (r < 0.2) return "";
        if (r < 0.3) return "xyz";
        return view.letter + pick(rng, BOT_ENDS);
      }),
    };
  },
};

function allIds(s) {
  return s.players.map((p) => p.id);
}

function letterOf(s) {
  return s.letters[s.index];
}

function writeView(s) {
  const letter = letterOf(s);
  return {
    phase: "write",
    private: true,
    letter,
    card: { title: `Runda ${s.index + 1} od ${s.letters.length}`, big: letter, tone: "neutral" },
    fields: s.cats.map((c) => ({ label: c, placeholder: `${letter}…`, max: 30 })),
    allowEmpty: true,
    labeled: true,
    button: "Gotovo",
    waitText: "Čekamo ostale…",
  };
}

function scoreRound(s) {
  const letter = letterOf(s);
  const entry = { letter, answers: {}, points: {} };
  for (const p of s.players) entry.answers[p.id] = s.answers[p.id] ?? s.cats.map(() => "");
  entry.points = s.cats.map((_, i) => {
    const byPid = {};
    for (const p of s.players) byPid[p.id] = entry.answers[p.id][i] ?? "";
    return scoreCategory(letter, byPid);
  });
  for (const p of s.players) addPoints(s, p.id, entry.points.reduce((sum, c) => sum + (c[p.id] || 0), 0));
  s.history.push(entry);
}

function pregledView(s) {
  const h = s.history[s.index];
  const pts = h.points[s.cat];
  const lastCat = s.cat + 1 >= s.cats.length;
  const lastRound = s.index + 1 >= s.letters.length;
  const rows = [...s.players]
    .sort((a, b) => (pts[b.id] || 0) - (pts[a.id] || 0))
    .map((p) => {
      const text = h.answers[p.id][s.cat] ?? "";
      const n = pts[p.id] || 0;
      return {
        pid: p.id,
        label: p.name,
        text: text || "—",
        tag: n ? `+${n}` : text ? "ne važi" : null,
        tagColor: n ? COLOR : BAD,
        highlight: n === ONLY,
      };
    });
  return {
    phase: "info",
    title: `Slovo ${h.letter} · ${s.cat + 1} od ${s.cats.length}`,
    big: s.cats[s.cat],
    list: rows,
    next: !lastCat ? `Dalje: ${s.cats[s.cat + 1]}` : lastRound ? "Rezultat" : "Tabela",
  };
}

function roundPoints(s, pid) {
  const h = s.history[s.index];
  return h.points.reduce((sum, c) => sum + (c[pid] || 0), 0);
}

function tabelaView(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  return {
    phase: "info",
    title: `Posle runde ${s.index + 1} od ${s.letters.length}`,
    list: rows.map((p) => ({ pid: p.id, label: p.name, text: pointsText(s.points[p.id] || 0), tag: `+${roundPoints(s, p.id)}`, tagColor: COLOR })),
    next: "Sledeća runda",
  };
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
  const best = s.points[rows[0].id] || 0;
  const winners = best > 0 ? rows.filter((p) => (s.points[p.id] || 0) === best).map((p) => p.id) : [];
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : winners.length ? "Nerešeno na vrhu" : "Niko nije bodovao",
    tone: winners.length ? "win" : "neutral",
    bigLabel: best > 0 ? "Najviše poena" : null,
    big: best > 0 ? String(best) : null,
    sub: winners.length > 1 ? joinNames(s, winners) : null,
    list: rows.map((p) => ({ pid: p.id, label: p.name, text: pointsText(s.points[p.id] || 0), highlight: winners.includes(p.id) })),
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
