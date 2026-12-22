import { baseState, startPhase, finish, isWaiting, nameOf, playerOptions, enabledItems, freshItems, shuffle, must } from "../kit.js";

const COLOR = "#FF3366";

export default {
  id: "paranoja",
  name: "Paranoja",
  tagline: "Čuješ samo svoje ime. Pitanje možda nikad.",
  players: { min: 3, max: 20 },
  color: COLOR,
  rules: [
    "Igrač na potezu tajno vidi pitanje tipa „Ko od nas…“ i izabere nekog od vas. Može i sebe.",
    "Svi vide samo izabrano ime. Pitanje ostaje skriveno.",
    "Onda novčić odlučuje: pismo otkriva pitanje, glava ga čuva zauvek.",
    "Svake runde na potezu je neko drugi.",
  ],
  options: [
    { key: "cats", type: "categories", source: "paranoja", label: "Kategorije" },
    { key: "rounds", type: "choice", label: "Rundi", def: 8, choices: [[5, "5"], [8, "8"], [12, "12"], [16, "16"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng } = ctx;
    const items = enabledItems(ctx.content.paranoja ?? [], ctx.opts.cats).map(textOf).filter(Boolean);
    must(items.length, "Uključi bar jednu kategoriju.");
    const count = Math.min(ctx.opts.rounds ?? 8, new Set(items).size);
    const questions = freshItems(rng, items, (ctx.memory.used ??= []), count, (x) => x);
    const order = shuffle(rng, allIds(s));
    s.rounds = questions.map((question, i) => ({ question, reader: order[i % order.length], reveal: rng() < 0.5, chosen: null }));
    s.index = 0;
    s.named = {};
    startRound(s);
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    const r = s.rounds[s.index];
    if (s.phase === "ask") {
      return {
        ...base,
        phase: "pick",
        private: true,
        prompt: r.question,
        options: playerOptions(s),
        button: "Izaberi",
        waitText: `${nameOf(s, r.reader)} čita pitanje…`,
      };
    }
    if (s.phase === "named") {
      if (!r.chosen) return { ...base, phase: "info", title: roundLabel(s), big: "Bez odgovora", next: nextLabel(s) };
      return { ...base, phase: "info", title: `${nameOf(s, r.reader)} kaže`, starter: r.chosen, big: nameOf(s, r.chosen), next: "Baci novčić" };
    }
    if (s.phase === "flip") {
      if (r.reveal) return { ...base, phase: "info", coin: "pismo", title: "Novčić: pismo", starter: r.chosen, big: r.question, next: nextLabel(s) };
      return { ...base, phase: "info", coin: "glava", title: "Novčić: glava", big: "Pitanje ostaje tajna", next: nextLabel(s) };
    }
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    const r = s.rounds[s.index];
    if (s.phase === "ask" && a.type === "pick") {
      must(isWaiting(s, pid));
      must(s.players.some((p) => p.id === a.choice), "Izaberi igrača.");
      r.chosen = a.choice;
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if ((s.phase === "named" || s.phase === "flip") && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    const r = s.rounds[s.index];
    if (s.phase === "ask") {
      if (r.chosen) s.named[r.chosen] = (s.named[r.chosen] || 0) + 1;
      return startPhase(s, "named");
    }
    if (s.phase === "named" && r.chosen) return startPhase(s, "flip");
    if (s.phase === "named" || s.phase === "flip") {
      s.index++;
      if (s.index >= s.rounds.length) return conclude(s);
      return startRound(s);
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

function startRound(s) {
  const r = s.rounds[s.index];
  if (!s.players.some((p) => p.id === r.reader)) r.reader = s.players[s.index % s.players.length].id;
  startPhase(s, "ask", [r.reader]);
}

function roundLabel(s) {
  return `Runda ${s.index + 1} od ${s.rounds.length}`;
}

function nextLabel(s) {
  return s.index + 1 >= s.rounds.length ? "Kraj" : "Sledeća runda";
}

function conclude(s) {
  const max = Math.max(0, ...Object.values(s.named));
  const top = max ? s.players.filter((p) => s.named[p.id] === max).map((p) => p.id) : [];
  const rows = [...s.players].sort((a, b) => (s.named[b.id] || 0) - (s.named[a.id] || 0));
  s.result = {
    title: top.length ? "Najsumnjiviji" : "Niko nije izabran",
    tone: "odd",
    bigLabel: top.length ? `${timesText(max)} na meti` : null,
    big: top.length ? joinNames(s, top) : null,
    list: rows.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      text: s.named[p.id] ? timesText(s.named[p.id]) : "nijednom",
      highlight: top.includes(p.id),
    })),
    winners: top,
  };
  s.over = true;
  startPhase(s, "result");
}

function joinNames(s, ids) {
  const names = ids.map((p) => nameOf(s, p));
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} i ${names[names.length - 1]}`;
}

function timesText(n) {
  return `${n} ${n % 10 === 1 && n % 100 !== 11 ? "put" : "puta"}`;
}
