import { baseState, startPhase, finish, isWaiting, nameOf, tally, addPoints, playerOptions, enabledItems, freshItem, pick, shuffle, must } from "../kit.js";
import { sameWord } from "../words.js";

const ROLES = {
  civil: { name: "Nevin", color: "#3DDC97", desc: "Znaš tajnu reč. Daj pametnu asocijaciju i nanjuši impostera." },
  imposter: { name: "Imposter", color: "#FF4D5E", desc: "Ne znaš reč. Slušaj ostale, uklopi se i nemoj da te izglasaju." },
  jester: { name: "Džoker", color: "#B57BFF", desc: "Znaš reč, ali pobeđuješ ako grupa izglasa TEBE. Budi sumnjiv, ali ne previše." },
  helper: { name: "Pomoćnik", color: "#FFB347", desc: "Znaš reč i znaš ko je imposter. Tajno mu pomozi. Ako imposter pobedi, pobeđuješ i ti." },
};

export default {
  id: "imp",
  name: "IMP",
  tagline: "Svi znaju tajnu reč. Jedan od vas samo glumi.",
  players: { min: 3, max: 20 },
  color: "#FF4D5E",
  rules: [
    "Svako tajno vidi svoju kartu. Svi imaju istu reč, osim impostera.",
    "Redom, svako kaže jednu reč povezanu sa tajnom reči. Ne previše očigledno, da imposter ne provali.",
    "Posle kruga raspravite i glasajte ko je imposter.",
    "Ako uhvatite impostera, on ima poslednju šansu: ako pogodi reč, ipak pobeđuje.",
  ],
  options: [
    { key: "cats", type: "categories", source: "words", label: "Kategorije" },
    { key: "imposters", type: "stepper", label: "Impostera", min: 1, max: 3, def: 1 },
    { key: "hint", type: "toggle", label: "Imposter dobija trag", def: true },
    { key: "jester", type: "toggle", label: "Džoker", note: "Pobeđuje ako ga izglasaju", def: false },
    { key: "helper", type: "toggle", label: "Pomoćnik", note: "Zna impostera i pomaže mu", def: false },
    { key: "lastChance", type: "toggle", label: "Poslednja šansa", note: "Uhvaćeni imposter pogađa reč", def: true },
    { key: "timer", type: "choice", label: "Vreme za priču", def: 120, choices: [[0, "Bez"], [60, "1 min"], [120, "2 min"], [180, "3 min"], [300, "5 min"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng, opts } = ctx;
    const items = enabledItems(ctx.content.words, opts.cats);
    must(items.length > 0, "Uključi bar jednu kategoriju.");
    const entry = freshItem(rng, items, ctx.memory.used ??= [], (x) => x.word);
    const n = s.players.length;
    const impCount = Math.max(1, Math.min(opts.imposters ?? 1, Math.floor((n - 1) / 2)));
    const order = shuffle(rng, s.players.map((p) => p.id));
    s.roles = {};
    const specials = [];
    if (opts.jester && n - impCount >= 3) specials.push("jester");
    if (opts.helper && n - impCount - specials.length >= 3) specials.push("helper");
    order.forEach((pid, i) => {
      if (i < impCount) s.roles[pid] = "imposter";
      else s.roles[pid] = specials[i - impCount] ?? "civil";
    });
    s.word = entry.word;
    s.hints = {};
    for (const pid of order) if (s.roles[pid] === "imposter") s.hints[pid] = opts.hint === false ? null : pick(rng, entry.hints);
    s.starter = pick(rng, s.players.filter((p) => s.roles[p.id] !== "imposter" || n <= 3).map((p) => p.id));
    s.votes = {};
    s.ejected = null;
    s.guess = null;
    startPhase(s, "card", s.players.map((p) => p.id));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "card") {
      return { ...base, private: true, card: card(s, pid) };
    }
    if (s.phase === "talk") {
      return {
        ...base,
        phase: "info",
        title: "Krug asocijacija",
        big: `${nameOf(s, s.starter)} počinje`,
        starter: s.starter,
        lines: ["Redom ukrug, svako kaže jednu reč povezanu sa tajnom reči.", "Onda raspravite ko je zvučao kao da blefira."],
        timer: s.opts.timer || 0,
        next: "Glasanje",
      };
    }
    if (s.phase === "vote") {
      if (s.mode === "one") {
        return { ...base, phase: "pick", group: true, prompt: "Koga ste izglasali?", sub: "Na tri, svi upiru prstom. Izaberite onoga sa najviše prstiju.", options: playerOptions(s), skip: "Niko, nerešeno", button: "Potvrdi" };
      }
      return { ...base, phase: "pick", private: true, prompt: "Ko je imposter?", options: playerOptions(s, [pid]), button: "Glasaj" };
    }
    if (s.phase === "guess") {
      return {
        ...base,
        phase: "write",
        private: true,
        card: { title: "Uhvaćen si", big: "Poslednja šansa", tone: "bad", sub: s.hints[pid] ? `Tvoj trag je bio: ${s.hints[pid]}` : null },
        prompt: "Pogodi tajnu reč. Ako pogodiš, ipak pobeđuješ.",
        fields: [{ placeholder: "Tajna reč…", max: 40 }],
        button: "Pogodi",
        waitText: `${nameOf(s, s.ejected)} pokušava da pogodi reč…`,
      };
    }
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "card" && a.type === "ready") {
      must(isWaiting(s, pid));
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "talk" && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    if (s.phase === "vote" && a.type === "pick") {
      if (s.mode === "one") {
        s.groupPick = a.choice ?? null;
        this.advance(s);
        return;
      }
      must(isWaiting(s, pid));
      must(a.choice !== pid, "Ne možeš da glasaš za sebe.");
      must(s.players.some((p) => p.id === a.choice), "Izaberi igrača.");
      s.votes[pid] = a.choice;
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "guess" && a.type === "write") {
      must(isWaiting(s, pid));
      s.guess = String(a.values?.[0] ?? "").slice(0, 40);
      if (finish(s, pid)) this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    if (s.phase === "card") return startPhase(s, "talk");
    if (s.phase === "talk") return startPhase(s, "vote", s.mode === "one" ? [] : s.players.map((p) => p.id));
    if (s.phase === "vote") {
      s.ejected = s.mode === "one" ? s.groupPick : tally(s.votes).winner;
      if (s.ejected && s.roles[s.ejected] === "imposter" && s.opts.lastChance !== false) {
        return startPhase(s, "guess", [s.ejected]);
      }
      return conclude(s);
    }
    if (s.phase === "guess") return conclude(s);
  },
};

function card(s, pid) {
  const role = s.roles[pid];
  const imps = Object.keys(s.roles).filter((p) => s.roles[p] === "imposter");
  if (role === "imposter") {
    const others = imps.filter((p) => p !== pid).map((p) => nameOf(s, p));
    return {
      title: "Ti si",
      big: "IMPOSTER",
      tone: "bad",
      sub: s.hints[pid] ? `Tvoj jedini trag: ${s.hints[pid]}` : "Nemaš trag. Srećno.",
      lines: others.length ? [`Sa tobom: ${others.join(", ")}`] : [],
      role: ROLES.imposter,
    };
  }
  const lines = [];
  if (role === "helper") lines.push(`Imposter: ${imps.map((p) => nameOf(s, p)).join(", ")}`);
  return { title: "Tajna reč", big: s.word, tone: "good", lines, role: role === "civil" ? null : ROLES[role] };
}

function conclude(s) {
  const imps = s.players.filter((p) => s.roles[p.id] === "imposter").map((p) => p.id);
  const ej = s.ejected;
  const ejRole = ej ? s.roles[ej] : null;
  const guessedRight = ejRole === "imposter" && s.guess != null && sameWord(s.guess, s.word);
  let title;
  let tone;
  let winners;
  if (ejRole === "jester") {
    title = "Džoker je izglasan i pobeđuje";
    tone = "odd";
    winners = [ej];
    addPoints(s, ej, 3);
  } else if (ejRole === "imposter" && !guessedRight) {
    title = "Uhvatili ste impostera";
    tone = "win";
    winners = s.players.filter((p) => ["civil", "jester"].includes(s.roles[p.id])).map((p) => p.id);
    winners.forEach((p) => addPoints(s, p, 1));
  } else {
    title = ejRole === "imposter" ? "Imposter je pogodio reč" : ej ? `${nameOf(s, ej)} nije imposter` : "Niko nije izglasan";
    tone = "lose";
    winners = s.players.filter((p) => ["imposter", "helper"].includes(s.roles[p.id])).map((p) => p.id);
    imps.forEach((p) => addPoints(s, p, 2));
    s.players.filter((p) => s.roles[p.id] === "helper").forEach((p) => addPoints(s, p.id, 1));
  }
  const counts = tally(s.votes).counts;
  s.result = {
    title,
    tone,
    big: s.word,
    bigLabel: "Reč je bila",
    sub: ejRole === "imposter" && s.guess ? `${nameOf(s, ej)} je pogađao: „${s.guess}“` : null,
    list: s.players.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      tag: s.roles[p.id] === "civil" ? null : ROLES[s.roles[p.id]].name,
      tagColor: ROLES[s.roles[p.id]].color,
      text: s.mode === "multi" ? votesText(counts[p.id]) : p.id === ej ? "izbor grupe" : "",
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}

function votesText(n = 0) {
  if (!n) return "";
  return n === 1 ? "1 glas" : `${n} glasa`;
}
