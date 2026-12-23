import { baseState, startPhase, nameOf, addPoints, playerOptions, freshItems, pick, randInt, must } from "../kit.js";
import { inRoom, openTurn } from "../uzivo.js";

const COLOR = "#FF6A2B";
const FUSE_MIN = 15000;
const FUSE_MAX = 45000;
const HEAT_MS = [12000, 5000];

export default {
  id: "bomba",
  name: "Bomba",
  tagline: "Reci nešto i dodaj dalje. Brzo, fitilj gori.",
  players: { min: 3, max: 20 },
  color: COLOR,
  rules: [
    "Telefon je bomba. Svaka runda ima temu, na primer „Nešto što leti“.",
    "Ko drži telefon, kaže nešto što odgovara temi i doda ga igraču levo. Ponavljanje ne važi.",
    "Fitilj gori nasumično dugo i niko ne zna kad će pući.",
    "Kod koga eksplodira, gubi rundu. Pobeđuje ko najmanje puta eksplodira.",
  ],
  roomRules: [
    "Svaka runda ima temu, na primer „Nešto što leti“. Bomba je na telefonu jednog igrača.",
    "Kad je kod tebe, kaži nešto što odgovara temi i dodirni Dodaj. Ponavljanje ne važi.",
    "Fitilj gori nasumično dugo i niko ne zna kad će pući.",
    "Kod koga eksplodira, gubi rundu. Pobeđuje ko najmanje puta eksplodira.",
  ],
  options: [{ key: "rounds", type: "choice", label: "Rundi", def: 5, choices: [[3, "3"], [5, "5"], [8, "8"]] }],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng } = ctx;
    const prompts = ctx.content.bomba ?? [];
    must(prompts.length, "Nema tema za bombu.");
    const used = (ctx.memory.used ??= []);
    s.rounds = freshItems(rng, prompts, used, ctx.opts.rounds ?? 5, (x) => x).map((prompt) => ({
      prompt,
      fuseMs: FUSE_MIN + randInt(rng, FUSE_MAX - FUSE_MIN + 1),
      starter: pick(rng, s.players).id,
      loser: null,
    }));
    s.index = 0;
    s.losses = {};
    s.players.forEach((p) => {
      s.losses[p.id] = 0;
      addPoints(s, p.id, 0);
    });
    openTurn(s, "intro", s.rounds[0].starter);
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    const r = s.rounds[s.index];
    if (s.phase === "intro") return { ...base, ...introView(s, r), ...(inRoom(s) ? { can: pid === r.starter, live: true, hint: "" } : {}) };
    if (s.phase === "bomb" && inRoom(s)) return { ...base, ...bombView(s, r, pid) };
    if (s.phase === "boom") return { ...base, ...boomView(s, r) };
    if (s.phase === "bomb") return { ...base, prompt: r.prompt, fuseMs: r.fuseMs, round: s.index + 1, rounds: s.rounds.length };
    if (s.phase === "who") {
      return {
        ...base,
        phase: "pick",
        group: true,
        prompt: "Kod koga je eksplodirala?",
        sub: r.prompt,
        options: playerOptions(s),
        button: "Potvrdi",
      };
    }
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "intro" && a.type === "next") {
      must(host || (inRoom(s) && pid === s.rounds[s.index].starter), "Samo domaćin pali fitilj.");
      this.advance(s);
      return;
    }
    if (s.phase === "bomb" && inRoom(s)) {
      const r = s.rounds[s.index];
      must(a.type === "pass");
      if (pid === r.holder && a.hop === r.hop) pass(s, r);
      return;
    }
    if (s.phase === "boom" && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    if (s.phase === "bomb" && a.type === "boom") {
      must(host, "Samo domaćin.");
      this.advance(s);
      return;
    }
    if (s.phase === "who" && a.type === "pick") {
      must(host, "Samo domaćin potvrđuje.");
      must(s.players.some((p) => p.id === a.choice), "Izaberi igrača.");
      s.rounds[s.index].loser = a.choice;
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    const r = s.rounds[s.index];
    if (s.phase === "intro") return inRoom(s) ? light(s, r) : startPhase(s, "bomb");
    if (s.phase === "bomb") {
      if (!inRoom(s)) return startPhase(s, "who");
      r.loser = r.holder;
      closeRound(s, r);
      return startPhase(s, "boom");
    }
    if (s.phase === "who") closeRound(s, r);
    if (s.phase === "who" || s.phase === "boom") {
      s.index++;
      if (s.index >= s.rounds.length) return conclude(s);
      return openTurn(s, "intro", s.rounds[s.index].starter);
    }
  },

  expire(s, now) {
    const r = s.rounds[s.index];
    if (now >= r.endsAt) return this.advance(s);
    r.heat++;
    aim(s, r);
  },

  skip(s) {
    const r = s.rounds[s.index];
    if (s.phase === "bomb" && inRoom(s)) return pass(s, r);
    if (s.phase === "intro" && inRoom(s)) {
      r.starter = after(s, r.starter);
      return openTurn(s, "intro", r.starter);
    }
    return this.advance(s);
  },

  bot(view) {
    if (view.phase === "bomb" && view.live) return { type: "pass", hop: view.hop };
    return view.phase === "bomb" ? { type: "boom" } : null;
  },
};

function after(s, pid) {
  const ids = s.players.map((p) => p.id);
  const at = ids.indexOf(pid);
  const ring = [...ids.slice(at + 1), ...ids.slice(0, at + 1)];
  const here = ring.filter((id) => !(s.gone ?? []).includes(id));
  return here.find((id) => !(s.away ?? []).includes(id)) ?? here[0] ?? pid;
}

function hold(s, r, pid) {
  r.holder = pid;
  s.waiting = [pid];
  s.turnOf = pid;
}

function aim(s, r) {
  const marks = [...HEAT_MS.map((ms) => r.endsAt - ms), r.endsAt];
  s.deadline = marks[r.heat];
}

function light(s, r) {
  startPhase(s, "bomb");
  r.endsAt = Date.now() + r.fuseMs;
  r.heat = 0;
  r.hop = 0;
  aim(s, r);
  hold(s, r, r.starter);
}

function pass(s, r) {
  r.hop++;
  hold(s, r, after(s, r.holder));
}

function bombView(s, r, pid) {
  const next = after(s, r.holder);
  return { live: true, prompt: r.prompt, round: s.index + 1, rounds: s.rounds.length, heat: r.heat, hop: r.hop, holder: r.holder, mine: pid === r.holder, to: next };
}

function boomView(s, r) {
  const rows = [...s.players].sort((a, b) => s.losses[a.id] - s.losses[b.id]);
  return {
    phase: "info",
    boom: true,
    title: `Runda ${s.index + 1} od ${s.rounds.length}`,
    starter: r.loser,
    big: nameOf(s, r.loser),
    list: rows.map((p) => ({ pid: p.id, label: p.name, color: p.color, text: blastsText(s.losses[p.id]), highlight: p.id === r.loser })),
    next: s.index + 1 >= s.rounds.length ? "Rezultati" : "Sledeća runda",
  };
}

function introView(s, r) {
  return {
    phase: "info",
    title: `Runda ${s.index + 1} od ${s.rounds.length}`,
    big: r.prompt,
    starter: r.starter,
    next: "Pali fitilj",
  };
}

function closeRound(s, r) {
  if (r.loser) s.losses[r.loser]++;
  for (const p of s.players) if (p.id !== r.loser) addPoints(s, p.id, 1);
}

function conclude(s) {
  const rows = [...s.players].sort((a, b) => s.losses[a.id] - s.losses[b.id]);
  const fewest = s.losses[rows[0].id];
  const most = s.losses[rows[rows.length - 1].id];
  const winners = rows.filter((p) => s.losses[p.id] === fewest).map((p) => p.id);
  const unlucky = rows.filter((p) => s.losses[p.id] === most).map((p) => p.id);
  s.result = {
    title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : "Nerešeno na vrhu",
    tone: "win",
    sub: most > fewest ? `Najviše eksplozija: ${joinNames(s, unlucky)} (${blastsText(most)})` : null,
    list: rows.map((p) => ({ pid: p.id, label: p.name, color: p.color, text: blastsText(s.losses[p.id]), highlight: winners.includes(p.id) })),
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

function blastsText(n) {
  if (!n) return "bez eksplozije";
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} eksplozija`;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return `${n} eksplozije`;
  return `${n} eksplozija`;
}
