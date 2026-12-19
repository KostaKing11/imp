import { baseState, startPhase, finish, isWaiting, addPoints, enabledItems, freshItem, pick, must } from "../kit.js";
import { sameWord } from "../words.js";

const BOT_WORDS = ["more", "sunce", "leto", "voda", "nebo", "vatra", "zima", "muzika", "kafa", "škola", "noć", "drvo"];

export default {
  id: "uskladi",
  name: "Uskladi se",
  tagline: "Svi na istoj strani: napišite istu reč.",
  players: { min: 2, max: 20 },
  color: "#FF8FD8",
  rules: [
    "Svi vide istu polaznu reč i tajno napišu JEDNU reč koja im padne na pamet.",
    "Reči se otkrivaju zajedno. Ako ste svi napisali istu, pobedili ste.",
    "Ako niste, sledeće runde svako piše reč koja stoji između upravo otkrivenih reči.",
    "Nijedna reč ne sme da se ponovi. Igrate zajedno, protiv broja rundi.",
  ],
  options: [
    { key: "cats", type: "categories", source: "words", label: "Kategorije" },
    { key: "maxRounds", type: "stepper", label: "Najviše rundi", min: 3, max: 12, def: 8 },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const items = enabledItems(ctx.content.words, ctx.opts.cats);
    must(items.length, "Uključi bar jednu kategoriju.");
    s.seed = freshItem(ctx.rng, items, (ctx.memory.used ??= []), (x) => x.word).word;
    s.maxRounds = ctx.opts.maxRounds ?? 8;
    s.round = 1;
    s.targets = [s.seed];
    s.used = [s.seed];
    s.words = {};
    startPhase(s, "write", allIds(s));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "write") return { ...base, ...writeView(s) };
    if (s.phase === "reveal") {
      return {
        ...base,
        phase: "info",
        title: `Runda ${s.round}: niste se poklopili`,
        list: wordRows(s),
        lines: ["Sledeće runde svako piše reč koja stoji između ovih reči.", "Reči koje su već bile ne važe."],
        sub: `Runda ${s.round} od ${s.maxRounds}`,
        next: "Sledeća runda",
      };
    }
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "write" && a.type === "write") {
      must(isWaiting(s, pid));
      const word = String(a.values?.[0] ?? "").trim().slice(0, 30);
      must(word, "Napiši jednu reč.");
      must(!s.used.some((u) => sameWord(u, word)), "Ta reč je već bila.");
      s.words[pid] = word;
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
    if (s.phase === "write") return closeRound(s);
    if (s.phase === "reveal") {
      s.round++;
      s.words = {};
      return startPhase(s, "write", allIds(s));
    }
  },

  bot(view, rng) {
    if (view.phase !== "write") return null;
    const free = BOT_WORDS.filter((w) => !(view.used ?? []).some((u) => sameWord(u, w)));
    return { type: "write", values: [free.length ? pick(rng, free) : `reč${Math.floor(rng() * 1e6)}`] };
  },
};

function allIds(s) {
  return s.players.map((p) => p.id);
}

function writeView(s) {
  const first = s.round === 1;
  return {
    phase: "write",
    private: true,
    card: {
      title: first ? "Polazna reč" : "Nađi reč između",
      big: s.targets.join(" · "),
      tone: "neutral",
      lines: [`Runda ${s.round} od ${s.maxRounds}`],
    },
    prompt: first ? "Napiši JEDNU reč koja ti prva padne na pamet. Cilj je da svi napišete istu." : "Napiši JEDNU reč koja stoji između ovih reči. Cilj je da svi napišete istu.",
    fields: [{ placeholder: "Jedna reč…", max: 30 }],
    used: s.used,
    button: "Pošalji",
    waitText: "Čekamo ostale reči…",
  };
}

function wordRows(s) {
  return s.players.map((p) => ({ pid: p.id, label: p.name, color: p.color, text: s.words[p.id] || "(bez reči)" }));
}

function closeRound(s) {
  const written = Object.values(s.words);
  const synced = written.length >= 2 && written.every((w) => sameWord(w, written[0]));
  s.lastRows = wordRows(s);
  for (const w of written) if (!s.used.some((u) => sameWord(u, w))) s.used.push(w);
  if (synced) return conclude(s, written[0]);
  if (s.round >= s.maxRounds) return conclude(s, null);
  const fresh = written.filter((w, i) => written.findIndex((x) => sameWord(x, w)) === i);
  if (fresh.length) s.targets = fresh;
  startPhase(s, "reveal");
}

function conclude(s, word) {
  const ids = allIds(s);
  if (word) ids.forEach((p) => addPoints(s, p, 1));
  s.result = word
    ? { title: "Uskladili ste se", tone: "win", bigLabel: "Zajednička reč", big: word, sub: s.round === 1 ? "Iz prve!" : `Uspelo je u ${s.round}. rundi.`, list: s.lastRows, winners: ids }
    : { title: "Niste se uskladili", tone: "lose", bigLabel: "Polazna reč", big: s.seed, sub: "Potrošili ste sve runde. Poslednje reči:", list: s.lastRows, winners: [] };
  s.over = true;
  startPhase(s, "result");
}
