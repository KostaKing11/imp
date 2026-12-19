import { baseState, startPhase, nameOf, addPoints, playerOptions, freshItem, pick, randInt, must } from "../kit.js";

const COLOR = "#FF6A2B";
const FUSE_MIN = 15000;
const FUSE_MAX = 45000;

export default {
  id: "bomba",
  name: "Bomba",
  tagline: "Reci nešto i dodaj dalje. Brzo, fitilj gori.",
  players: { min: 3, max: 20 },
  onePhoneOnly: true,
  color: COLOR,
  rules: [
    "Telefon je bomba. Svaka runda ima temu, na primer „Nešto što leti“.",
    "Ko drži telefon, kaže nešto što odgovara temi i doda ga igraču levo. Ponavljanje ne važi.",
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
    s.rounds = Array.from({ length: ctx.opts.rounds ?? 5 }, () => ({
      prompt: freshItem(rng, prompts, used, (x) => x),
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
    startPhase(s, "intro");
    return s;
  },

  view(s) {
    const base = { phase: s.phase, waiting: s.waiting };
    const r = s.rounds[s.index];
    if (s.phase === "intro") return { ...base, ...introView(s, r) };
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
      must(host, "Samo domaćin pali fitilj.");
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
    if (s.phase === "intro") return startPhase(s, "bomb");
    if (s.phase === "bomb") return startPhase(s, "who");
    if (s.phase === "who") {
      closeRound(s, s.rounds[s.index]);
      s.index++;
      if (s.index >= s.rounds.length) return conclude(s);
      return startPhase(s, "intro");
    }
  },

  bot(view) {
    return view.phase === "bomb" ? { type: "boom" } : null;
  },
};

function introView(s, r) {
  return {
    phase: "info",
    title: `Runda ${s.index + 1} od ${s.rounds.length}`,
    big: r.prompt,
    starter: r.starter,
    lines: [
      "Kad krene, svako kaže nešto što odgovara i doda telefon levo. Kod koga eksplodira, gubi.",
      `Počinje: ${nameOf(s, r.starter)}`,
    ],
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
    bigLabel: "Najmanje eksplozija",
    big: String(fewest),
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
