import { baseState, startPhase, finish, isWaiting, nameOf, addPoints, enabledItems, freshItems, randInt, pick, must } from "../kit.js";
import { wordKey } from "../words.js";

const COLOR = "#E879F9";
const GOOD = "var(--good)";
const BAD = "var(--bad)";
const BOT_WORDS = ["more", "sunce", "leto", "voda", "nebo", "vatra", "zima", "muzika", "kafa", "škola", "noć", "drvo", "crveno", "veliko", "brzo"];

const CYR = { а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "đ", е: "e", ж: "ž", з: "z", и: "i", ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "ć", у: "u", ф: "f", х: "h", ц: "c", ч: "č", џ: "dž", ш: "š" };
const BASE = { č: "c", ć: "c", š: "s", ž: "z", đ: "dj" };

export function latinize(text) {
  return [...String(text ?? "").trim().toLowerCase()].map((ch) => CYR[ch] ?? ch).join("");
}

export function plain(text) {
  return [...latinize(text)].map((ch) => BASE[ch] ?? ch).join("").replace(/[^a-z0-9]/g, "");
}

export function distance(a, b) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

function sameClue(a, b) {
  const ka = wordKey(a);
  const pa = plain(a);
  const pb = plain(b);
  if (!pa || !pb) return false;
  if (ka && ka === wordKey(b)) return true;
  return Math.min(pa.length, pb.length) >= 5 && distance(pa, pb) <= 1;
}

function hitsWord(clue, word) {
  const cp = plain(clue);
  const ck = wordKey(clue);
  if (!cp) return false;
  const parts = [word, ...String(word).split(/\s+/).filter((w) => plain(w).length >= 3)];
  return parts.some((w) => {
    const wp = plain(w);
    const wk = wordKey(w);
    if (ck === wk || cp === wp) return true;
    if (wp.length >= 5 && distance(cp, wp) <= 1) return true;
    if (wk.length >= 4 && cp.startsWith(wk)) return true;
    if (wk.length === 3 && cp.startsWith(wp)) return true;
    if (ck.length >= 4 && wp.startsWith(ck)) return true;
    return wp.length >= 4 && cp.includes(wp);
  });
}

export function cancelledClues(word, clues) {
  const ids = Object.keys(clues).filter((pid) => plain(clues[pid]));
  const out = new Set(ids.filter((pid) => hitsWord(clues[pid], word)));
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      if (sameClue(clues[ids[i]], clues[ids[j]])) {
        out.add(ids[i]);
        out.add(ids[j]);
      }
    }
  }
  return ids.filter((pid) => out.has(pid));
}

export function checkGuess(guess, word) {
  const gp = plain(guess);
  const wp = plain(word);
  if (!gp) return "no";
  if (gp === wp || wordKey(guess) === wordKey(word)) return "yes";
  const d = distance(gp, wp);
  if (wp.length >= 5 && d <= 1) return "yes";
  if (wp.length >= 6 && d <= 2) return "close";
  if (gp.length >= 3 && (wp.includes(gp) || gp.includes(wp))) return "close";
  let prefix = 0;
  while (prefix < gp.length && gp[prefix] === wp[prefix]) prefix++;
  return prefix >= 4 ? "close" : "no";
}

export default {
  id: "jednarec",
  name: "Jedna reč",
  tagline: "Svako daje jedan trag. Isti tragovi nestaju.",
  players: { min: 3, max: 12 },
  color: COLOR,
  rules: [
    "Jedan igrač pogađa, a svi ostali vide tajnu reč.",
    "Svako tajno napiše jednu reč kao trag.",
    "Isti ili slični tragovi se poništavaju, a pogađač vidi samo one koji su ostali.",
    "Igrate zajedno: svaka pogođena reč je poen za ekipu.",
  ],
  options: [
    { key: "cats", type: "categories", source: "jednarec", label: "Kategorije" },
    { key: "rounds", type: "choice", label: "Rundi", def: "krug", choices: [["krug", "Jedan krug"], [8, "8"], [13, "13"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const items = [...new Set(enabledItems(ctx.content.jednarec ?? [], ctx.opts.cats).filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()))];
    must(items.length, "Uključi bar jednu kategoriju.");
    const n = s.players.length;
    const count = Number.isFinite(ctx.opts.rounds) ? ctx.opts.rounds : n;
    const start = randInt(ctx.rng, n);
    const words = freshItems(ctx.rng, items, (ctx.memory.used ??= []), count, (x) => x);
    s.rounds = words.map((word, i) => ({ word, guesser: s.players[(start + i) % n].id, clues: {}, cancelled: [], guess: null, correct: null }));
    s.index = 0;
    s.score = 0;
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "turn");
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    const r = s.rounds[s.index];
    if (s.phase === "turn") return { ...base, ...turnView(s, r) };
    if (s.phase === "clue") return { ...base, ...clueView(s, r, pid) };
    if (s.phase === "guess") return { ...base, ...guessView(s, r) };
    if (s.phase === "check") return { ...base, ...checkView(s, r) };
    if (s.phase === "reveal") return { ...base, ...revealView(s, r) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    const r = s.rounds[s.index];
    if (s.phase === "clue" && a.type === "write") {
      must(isWaiting(s, pid));
      const clue = String(a.values?.[0] ?? "").trim().slice(0, 24);
      must(plain(clue), "Napiši trag.");
      must(!/\s/.test(clue), "Samo jedna reč.");
      r.clues[pid] = clue;
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "guess" && a.type === "write") {
      must(isWaiting(s, pid));
      const guess = String(a.values?.[0] ?? "").trim().slice(0, 30);
      must(plain(guess), "Napiši reč.");
      r.guess = guess;
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "check" && a.type === "pick") {
      must(host, "Domaćin odlučuje.");
      must(a.choice === "da" || a.choice === "ne", "Izaberi.");
      r.correct = a.choice === "da";
      this.advance(s);
      return;
    }
    if ((s.phase === "turn" || s.phase === "reveal") && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    const r = s.rounds[s.index];
    if (s.phase === "turn") return startPhase(s, "clue", givers(s, r));
    if (s.phase === "clue") {
      r.cancelled = cancelledClues(r.word, r.clues);
      return startPhase(s, "guess", [r.guesser]);
    }
    if (s.phase === "guess") {
      const verdict = r.guess ? checkGuess(r.guess, r.word) : "no";
      if (verdict === "close") return startPhase(s, "check");
      r.correct = verdict === "yes";
      return reveal(s, r);
    }
    if (s.phase === "check") {
      r.correct = r.correct === true;
      return reveal(s, r);
    }
    if (s.phase === "reveal") {
      s.index++;
      if (s.index >= s.rounds.length) return conclude(s);
      return startPhase(s, "turn");
    }
  },

  bot(view, rng) {
    if (view.phase !== "write") return null;
    if (view.guessing) return { type: "write", values: [rng() < 0.5 ? pick(rng, view.clueWords?.length ? view.clueWords : BOT_WORDS) : pick(rng, BOT_WORDS)] };
    return { type: "write", values: [pick(rng, BOT_WORDS)] };
  },
};

function givers(s, r) {
  return s.players.map((p) => p.id).filter((id) => id !== r.guesser);
}

function roundLabel(s) {
  return `Runda ${s.index + 1} od ${s.rounds.length}`;
}

function surviving(s, r) {
  return givers(s, r)
    .filter((pid) => r.clues[pid] && !r.cancelled.includes(pid))
    .map((pid) => r.clues[pid]);
}

function turnView(s, r) {
  return {
    phase: "info",
    title: roundLabel(s),
    starter: r.guesser,
    big: `Pogađa ${nameOf(s, r.guesser)}`,
    sub: s.mode === "one" ? "Ostali pišu tragove, ti ne gledaj." : null,
    next: "Kreni",
  };
}

function clueView(s, r, pid) {
  const giver = pid !== r.guesser && givers(s, r).includes(pid);
  return {
    phase: "write",
    private: true,
    card: giver ? { title: "Tajna reč", big: r.word, sub: `Pogađa ${nameOf(s, r.guesser)}`, tone: "neutral" } : null,
    prompt: giver ? "Tvoj trag, jedna reč" : null,
    fields: [{ placeholder: "Trag…", max: 24 }],
    button: "Pošalji",
    waitText: pid === r.guesser ? "Ostali smišljaju tragove…" : "Čekamo ostale tragove…",
  };
}

function guessView(s, r) {
  const clues = surviving(s, r);
  const gone = r.cancelled.length;
  return {
    phase: "write",
    private: true,
    guessing: true,
    clueWords: clues,
    card: {
      title: roundLabel(s),
      big: clues.length ? clues.join(" · ") : "Nema tragova",
      sub: gone ? `Poništeno: ${gone}` : null,
      tone: "neutral",
    },
    prompt: "Koja je tajna reč?",
    fields: [{ placeholder: "Tajna reč…", max: 30 }],
    button: "Pogađam",
    waitText: `${nameOf(s, r.guesser)} pogađa…`,
  };
}

function checkView(s, r) {
  return {
    phase: "pick",
    group: true,
    card: { title: "Tajna reč", big: r.word, tone: "neutral" },
    prompt: `${nameOf(s, r.guesser)}: „${r.guess}“`,
    sub: "Skoro. Da li važi?",
    options: [
      { id: "da", label: "Važi" },
      { id: "ne", label: "Ne važi" },
    ],
    button: "Potvrdi",
  };
}

function reveal(s, r) {
  if (r.correct) {
    s.score++;
    s.players.forEach((p) => addPoints(s, p.id, 1));
  }
  startPhase(s, "reveal");
}

function revealView(s, r) {
  const last = s.index + 1 >= s.rounds.length;
  const name = nameOf(s, r.guesser);
  return {
    phase: "info",
    title: roundLabel(s),
    big: r.word,
    sub: r.guess ? `${name}: „${r.guess}“` : `${name}: bez odgovora`,
    lines: [`${r.correct ? "Tačno" : "Netačno"} · ${s.score} od ${s.index + 1}`],
    list: givers(s, r).map((pid) => {
      const off = r.cancelled.includes(pid);
      return {
        pid,
        label: nameOf(s, pid),
        text: r.clues[pid] || "bez traga",
        tag: off ? "poništeno" : null,
        tagColor: BAD,
      };
    }),
    next: last ? "Rezultat" : "Sledeća runda",
  };
}

function grade(score, total) {
  const q = total ? score / total : 0;
  if (score === total) return "Savršeno.";
  if (q >= 0.8) return "Odlično.";
  if (q >= 0.6) return "Jako dobro.";
  if (q >= 0.4) return "Može to bolje.";
  if (score > 0) return "Treba vežbe.";
  return "Nijedna. Ups.";
}

function conclude(s) {
  const total = s.rounds.length;
  const q = total ? s.score / total : 0;
  const ids = s.players.map((p) => p.id);
  s.result = {
    title: `${s.score} od ${total}`,
    tone: q >= 0.6 ? "win" : s.score === 0 ? "lose" : "neutral",
    sub: grade(s.score, total),
    list: s.rounds.map((r) => ({
      label: r.word,
      text: r.guess ? `${nameOf(s, r.guesser)}: „${r.guess}“` : `${nameOf(s, r.guesser)}: bez odgovora`,
      tag: r.correct ? "tačno" : "netačno",
      tagColor: r.correct ? GOOD : BAD,
      highlight: !!r.correct,
    })),
    winners: q >= 0.6 ? ids : [],
  };
  s.over = true;
  startPhase(s, "result");
}
