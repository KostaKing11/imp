import { baseState, startPhase, finish, isWaiting, nameOf, shuffle, must } from "../kit.js";

const ROLES = {
  mafia: { name: "Mafija", color: "#E5383B", evil: true, desc: "Svake noći se probudi sa ostalim mafijašima i tiho izaberite žrtvu. Danju glumi nevinog i sve poriči. Pobeđuješ kad mafija nadbroji grad." },
  lady: { name: "Dama", color: "#F15BB5", evil: true, desc: "Radiš za mafiju. Svake noći poseti jednog igrača, te noći njegova moć ne radi. Pobeđuješ sa mafijom." },
  police: { name: "Policajac", color: "#5B8CFF", desc: "Svake noći pokaži na jednog igrača i saznaćeš da li je zao. Iskoristi to da usmeriš glasanje, ali se ne otkrivaj." },
  doctor: { name: "Doktor", color: "#2EC4B6", desc: "Svake noći izaberi igrača kog štitiš. Ako ga mafija napadne, preživeće. Možeš da štitiš i sebe." },
  jester: { name: "Džoker", color: "#B57BFF", desc: "Pobeđuješ sam: navuci grad da izglasa TEBE. Budi sumnjiv, ali ne previše očigledno." },
  narrator: { name: "Narator", color: "#A0AEC0", desc: "Ti ne igraš, ti vodiš igru. Uspavaj grad, budi noćne uloge jednu po jednu i pričaj priču svakog dana." },
  civil: { name: "Građanin", color: "#3DDC97", desc: "Nemaš posebnu moć. Prati šta se dešava danju, raspravljaj i pomozi da se mafija izglasa." },
};

const SPECIALS = ["doctor", "police", "lady", "jester"];

const NIGHT = [
  ["lady", "Dama se budi i bira koga posećuje. Tom igraču moć te noći ne radi."],
  ["mafia", "Mafija se budi i tiho bira žrtvu."],
  ["doctor", "Doktor se budi i bira koga štiti."],
  ["police", "Policajac se budi, pokaže na jednog igrača i saznaje da li je zao."],
];

export default {
  id: "mafija",
  name: "Mafija",
  tagline: "Telefon deli uloge, a grad se brani naglas.",
  players: { min: 4, max: 20 },
  color: "#9D4EDD",
  rules: [
    "Svako tajno vidi svoju ulogu. Mafijaši znaju jedni druge.",
    "Noću grad spava, a noćne uloge se bude redom i tiho deluju.",
    "Danju svi čuju šta se desilo, raspravljaju i izglasaju jednog igrača.",
    "Grad pobeđuje kad nestane mafije. Mafija pobeđuje kad nadbroji grad.",
  ],
  options: [
    { key: "mafia", type: "stepper", label: "Mafijaša", min: 1, max: 4, def: 1, note: "Koliko stane, ostalo je grad" },
    { key: "lady", type: "toggle", label: "Dama", note: "Radi za mafiju i blokira moći", def: false },
    { key: "police", type: "toggle", label: "Policajac", note: "Noću proverava ko je zao", def: true },
    { key: "doctor", type: "toggle", label: "Doktor", note: "Noću štiti jednog igrača", def: true },
    { key: "jester", type: "toggle", label: "Džoker", note: "Pobeđuje ako ga izglasaju", def: false },
    { key: "narrator", type: "toggle", label: "Narator", note: "Jedan igrač ne igra nego vodi, treba 5+", def: false },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const order = shuffle(ctx.rng, s.players.map((p) => p.id));
    const slots = dealSlots(ctx.opts, order.length);
    s.roles = {};
    order.forEach((pid, i) => (s.roles[pid] = slots[i] ?? "civil"));
    startPhase(s, "card", s.players.map((p) => p.id));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "card") return { ...base, private: true, card: card(s, pid) };
    if (s.phase === "play") {
      return {
        ...base,
        phase: "info",
        title: "Igrajte naglas",
        sub: leaderText(s),
        lines: nightLines(s),
        next: "Otkrij uloge",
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
    if (s.phase === "play" && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    if (s.phase === "card") return startPhase(s, "play");
    if (s.phase === "play") return conclude(s);
  },
};

function dealSlots(opts, n) {
  const slots = [];
  if (opts.narrator && n >= 5) slots.push("narrator");
  const playing = n - slots.length;
  const mafia = Math.max(1, Math.min(opts.mafia ?? 1, Math.floor((playing - 1) / 2)));
  for (let i = 0; i < mafia; i++) slots.push("mafia");
  for (const role of SPECIALS) {
    if (!opts[role] || n - slots.length < 2) continue;
    if (role === "lady" && evilCount(slots) + 1 >= playing - evilCount(slots) - 1) continue;
    slots.push(role);
  }
  return slots;
}

function evilCount(slots) {
  return slots.filter((r) => ROLES[r].evil).length;
}

function idsWith(s, role) {
  return s.players.filter((p) => s.roles[p.id] === role).map((p) => p.id);
}

function namesWith(s, role, except) {
  return idsWith(s, role).filter((p) => p !== except).map((p) => nameOf(s, p));
}

function card(s, pid) {
  const role = s.roles[pid];
  const info = ROLES[role];
  return {
    title: "Tvoja uloga",
    big: info.name.toUpperCase(),
    tone: info.evil ? "bad" : role === "jester" ? "odd" : role === "narrator" ? "neutral" : "good",
    role: { name: info.name, desc: info.desc, color: info.color },
    lines: cardLines(s, pid, role),
  };
}

function cardLines(s, pid, role) {
  if (role === "mafia") {
    const others = namesWith(s, "mafia", pid);
    return [others.length ? `Ostali mafijaši: ${others.join(", ")}` : "Ti si jedini mafijaš."];
  }
  if (role === "lady") return [`Mafija: ${namesWith(s, "mafia").join(", ")}`];
  if (role === "narrator") return s.players.filter((p) => p.id !== pid).map((p) => `${p.name}: ${ROLES[s.roles[p.id]].name}`);
  return [];
}

function nightLines(s) {
  const inPlay = new Set(Object.values(s.roles));
  const night = NIGHT.filter(([role]) => inPlay.has(role)).map(([, text]) => text);
  return [
    "Noć: svi zatvore oči, grad spava.",
    ...night,
    "Dan: svi se bude, čuju ko je stradao, raspravljaju i izglasaju jednog igrača.",
    "Grad pobeđuje kad nestane mafije. Mafija pobeđuje kad nadbroji grad.",
  ];
}

function leaderText(s) {
  const narrator = idsWith(s, "narrator")[0];
  if (narrator) return `Igru vodi ${nameOf(s, narrator)}. Uloge su kod naratora.`;
  return "Nema naratora: neko proziva uloge zatvorenih očiju, a prvi ko ispadne preuzima vođenje.";
}

function conclude(s) {
  s.result = {
    title: "Uloge",
    tone: "neutral",
    list: s.players.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      tag: ROLES[s.roles[p.id]].name,
      tagColor: ROLES[s.roles[p.id]].color,
    })),
    winners: [],
  };
  s.over = true;
  startPhase(s, "result");
}
