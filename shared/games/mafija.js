import { addPoints, baseState, startPhase, finish, isWaiting, nameOf, playerOptions, shuffle, must } from "../kit.js";

const ROLES = {
  mafia: { name: "Mafija", color: "#E5383B", evil: true, desc: "Svake noći se probudi sa ostalim mafijašima i tiho izaberite žrtvu. Danju glumi nevinog i sve poriči. Pobeđuješ kad mafija nadbroji grad." },
  lady: { name: "Dama", color: "#F15BB5", evil: true, desc: "Radiš za mafiju. Svake noći poseti jednog igrača, te noći njegova moć ne radi. Pobeđuješ sa mafijom.", heir: "Kad ispadnu i mafija i Kupidon, ti postaješ mafija." },
  cupid: { name: "Kupidon", color: "#FF8A5C", evil: true, desc: "Radiš za mafiju. Tajno spoji dvoje, možeš i sebe: kad jedno ispadne, ispada i drugo. Kad ispadne poslednji mafijaš, ti postaješ mafija. Pobeđuješ sa mafijom." },
  police: { name: "Policajac", color: "#5B8CFF", desc: "Svake noći pokaži na jednog igrača i saznaćeš da li je zao. Iskoristi to da usmeriš glasanje, ali se ne otkrivaj." },
  doctor: { name: "Doktor", color: "#2EC4B6", desc: "Svake noći izaberi igrača kog štitiš. Ako ga mafija napadne, preživeće. Možeš da štitiš i sebe." },
  jester: { name: "Džoker", color: "#B57BFF", desc: "Pobeđuješ sam: navuci grad da izglasa TEBE. Budi sumnjiv, ali ne previše očigledno." },
  priest: { name: "Sveštenik", color: "#F4C542", desc: "Igraš za grad. Kad ispadneš, noću ili na glasanju, umiru svi i niko ne pobeđuje. Zato moraš da preživiš." },
  sava: { name: "Sava Komnenović", color: "#4CC9F0", desc: "Igraš za grad. Jednom dnevno pogledaj nekog pravo u oči i reci „Pogledao sam te“. Taj igrač odmah ispada." },
  narrator: { name: "Narator", color: "#A0AEC0", desc: "Ti ne igraš, ti vodiš igru. Uspavaj grad, budi noćne uloge jednu po jednu i pričaj priču svakog dana." },
  civil: { name: "Građanin", color: "#3DDC97", desc: "Nemaš posebnu moć. Prati šta se dešava danju, raspravljaj i pomozi da se mafija izglasa." },
};

const SPECIALS = ["doctor", "police", "lady", "cupid", "jester", "priest", "sava"];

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
  players: { min: 4, max: 30 },
  color: "#9D4EDD",
  rules: [
    "Svako tajno vidi svoju ulogu. Mafijaši znaju jedni druge.",
    "Noću grad spava, a noćne uloge se bude redom i tiho deluju.",
    "Danju svi čuju šta se desilo, raspravljaju i izglasaju jednog igrača.",
    "Grad pobeđuje kad nestane mafije. Mafija pobeđuje kad nadbroji grad.",
    "Kupidon na početku tajno spoji dvoje. Kad neko ispadne, izaberite ga u telefonu: ako je spojen, ispada i drugo.",
    "Kad igra Kupidon, mafija se nasleđuje: posle poslednjeg mafijaša mafija postaje Kupidon, a posle njega Dama. Grad tad pobeđuje tek kad svi oni ispadnu.",
    "Kad ispadne sveštenik, noću ili na glasanju, umiru svi i niko ne pobeđuje. Ko god ispadne, izaberite ga u telefonu.",
    "Sava Komnenović jednom dnevno pogleda nekog i kaže „Pogledao sam te“. Taj igrač odmah ispada, bez glasanja.",
  ],
  options: [
    { key: "mafia", type: "stepper", label: "Mafijaša", min: 1, max: 4, def: 1 },
    { key: "lady", type: "toggle", label: "Dama", note: "Radi za mafiju i blokira moći", def: false },
    { key: "cupid", type: "toggle", label: "Kupidon", note: "Spaja dvoje i nasleđuje mafiju", def: false },
    { key: "police", type: "toggle", label: "Policajac", note: "Noću proverava ko je zao", def: true },
    { key: "doctor", type: "toggle", label: "Doktor", note: "Noću štiti jednog igrača", def: true },
    { key: "jester", type: "toggle", label: "Džoker", note: "Pobeđuje ako ga izglasaju", def: false },
    { key: "priest", type: "toggle", label: "Sveštenik", note: "Kad ispadne, umiru svi", def: false },
    { key: "sava", type: "toggle", label: "Sava Komnenović", note: "Koga pogleda, ispada", def: false },
    { key: "narrator", type: "toggle", label: "Narator", note: "Vodi igru, od 5 igrača", def: false },
  ],

  unfit(opts, n) {
    const slots = dealSlots(opts, n);
    return [...SPECIALS, "narrator"].filter((role) => opts[role] && !slots.includes(role));
  },

  setup(ctx) {
    const s = baseState(ctx);
    const order = shuffle(ctx.rng, s.players.map((p) => p.id));
    const slots = dealSlots(ctx.opts, order.length);
    s.roles = {};
    order.forEach((pid, i) => (s.roles[pid] = slots[i] ?? "civil"));
    s.pair = null;
    s.out = [];
    s.fallen = null;
    startPhase(s, "card", s.players.map((p) => p.id));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "card") return { ...base, private: true, quiet: inPlay(s, "cupid"), card: card(s, pid), link: s.roles[pid] === "cupid" ? linkPick(s) : undefined };
    if (s.phase === "play") {
      return {
        ...base,
        phase: "info",
        sub: leaderText(s),
        lines: nightLines(s),
        ...(tracksFalls(s) ? { next: "Ko ispada?", can: isNarrator(s, pid), alt: { label: "Kraj igre", type: "end" } } : { next: "Kraj igre" }),
      };
    }
    if (s.phase === "fall") {
      return { ...base, phase: "pick", group: true, can: isNarrator(s, pid), prompt: "Ko ispada?", options: aliveOptions(s), skip: "Niko" };
    }
    if (s.phase === "fallen") return { ...base, phase: "info", ...fallenView(s), can: isNarrator(s, pid), next: allDead(s) ? "Otkrij uloge" : "Dalje" };
    if (s.phase === "winner") {
      return { ...base, phase: "pick", group: true, prompt: "Ko je pobedio?", options: winnerOptions(s), button: "Otkrij uloge" };
    }
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "card" && a.type === "ready") {
      must(isWaiting(s, pid));
      if (s.roles[pid] === "cupid") s.pair = checkedPair(s, a.pair);
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "play" && a.type === "next" && tracksFalls(s)) {
      must(host || isNarrator(s, pid), "Samo domaćin nastavlja.");
      startPhase(s, "fall");
      return;
    }
    if (s.phase === "play" && (a.type === "next" || a.type === "end")) {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    if (s.phase === "fall" && a.type === "pick") {
      must(host || isNarrator(s, pid), "Samo domaćin bira.");
      if (a.choice === null) return this.advance(s);
      must(aliveOptions(s).some((o) => o.id === a.choice), "Izaberi ko ispada.");
      fell(s, a.choice);
      return;
    }
    if (s.phase === "fallen" && a.type === "next") {
      must(host || isNarrator(s, pid), "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    if (s.phase === "winner" && a.type === "pick") {
      must(host, "Samo domaćin bira.");
      must(winnerOptions(s).some((o) => o.id === a.choice), "Izaberi ko je pobedio.");
      s.side = a.choice;
      this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    if (s.phase === "card") return startPhase(s, "play");
    if (s.phase === "play") return startPhase(s, "winner");
    if (s.phase === "fallen" && allDead(s)) {
      s.side = "none";
      return conclude(s);
    }
    if (s.phase === "fall" || s.phase === "fallen") return startPhase(s, "play");
    if (s.phase === "winner") return conclude(s);
  },

  bot(view, rng) {
    if (view.link) return { type: "ready", pair: shuffle(rng, view.link.options.map((o) => o.id)).slice(0, 2) };
    if (view.alt && rng() < 0.4) return { type: view.alt.type };
    return null;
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
    if (ROLES[role].evil && evilCount(slots) + 1 >= playing - evilCount(slots) - 1) continue;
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

const isNarrator = (s, pid) => s.roles[pid] === "narrator";

function linkPick(s) {
  return { options: playerOptions(s, idsWith(s, "narrator")), button: "Spoji" };
}

function checkedPair(s, pair) {
  const allowed = linkPick(s).options.map((o) => o.id);
  must(Array.isArray(pair) && pair.length === 2 && pair[0] !== pair[1] && pair.every((p) => allowed.includes(p)), "Izaberi dvoje.");
  return [...pair];
}

function aliveOptions(s) {
  return playerOptions(s, [...idsWith(s, "narrator"), ...s.out]);
}

function pairAlive(s) {
  return !!s.pair && !s.pair.some((p) => s.out.includes(p));
}

function tracksFalls(s) {
  return pairAlive(s) || inPlay(s, "priest");
}

function allDead(s) {
  return s.fallen.some((p) => s.roles[p] === "priest");
}

function fell(s, pid) {
  const partner = s.pair?.includes(pid) ? s.pair.find((p) => p !== pid) : null;
  s.fallen = partner ? [pid, partner] : [pid];
  s.out.push(...s.fallen);
  startPhase(s, "fallen");
}

function pairNames(s, pair) {
  return pair.map((p) => nameOf(s, p)).join(" i ");
}

function fallenView(s) {
  const together = s.fallen.length === 2;
  const who = together ? `Ispadaju ${pairNames(s, s.fallen)}` : `Ispada ${pairAlive(s) ? "samo " : ""}${nameOf(s, s.fallen[0])}`;
  if (allDead(s)) return { fallen: s.fallen, big: "Svi su umrli", sub: `${together ? `${who}. ` : ""}${namesWith(s, "priest")[0]} je sveštenik.` };
  return {
    fallen: s.fallen,
    big: who,
    sub: together ? "Kupidon ih je spojio." : undefined,
  };
}

function card(s, pid) {
  const role = s.roles[pid];
  const info = ROLES[role];
  return {
    title: "Tvoja uloga",
    big: info.name.toUpperCase(),
    tone: info.evil ? "bad" : role === "jester" ? "odd" : role === "narrator" ? "neutral" : "good",
    role: { name: info.name, desc: roleDesc(s, role), color: info.color },
    lines: cardLines(s, pid, role),
  };
}

const inPlay = (s, role) => idsWith(s, role).length > 0;

function roleDesc(s, role) {
  const { desc, heir } = ROLES[role];
  return heir && inPlay(s, "cupid") ? `${desc} ${heir}` : desc;
}

function cardLines(s, pid, role) {
  if (role === "mafia") {
    const others = namesWith(s, "mafia", pid);
    return [others.length ? `Ostali mafijaši: ${others.join(", ")}` : "Ti si jedini mafijaš.", ...roleLine(s, "cupid")];
  }
  if (role === "lady") return [...roleLine(s, "mafia"), ...roleLine(s, "cupid")];
  if (role === "cupid") return [...roleLine(s, "mafia"), ...roleLine(s, "lady")];
  if (role === "narrator") return s.players.filter((p) => p.id !== pid).map((p) => `${p.name}: ${ROLES[s.roles[p.id]].name}`);
  return [];
}

function roleLine(s, role) {
  const names = namesWith(s, role);
  return names.length ? [`${ROLES[role].name}: ${names.join(", ")}`] : [];
}

function nightLines(s) {
  const night = NIGHT.filter(([role]) => inPlay(s, role)).map(([, text]) => text);
  return [
    "Noć: svi zatvore oči, grad spava.",
    ...night,
    "Dan: svi se bude, čuju ko je stradao, raspravljaju i izglasaju jednog igrača.",
    ...(inPlay(s, "sava") ? ["Koga Sava Komnenović danju pogleda, taj odmah ispada. Sme jednog dnevno."] : []),
    ...(pairAlive(s) ? ["Kupidon je spojio dvoje: kad jedno ispadne, ispada i drugo."] : []),
    ...(inPlay(s, "priest") ? ["Kad ispadne sveštenik, umiru svi i niko ne pobeđuje."] : []),
    ...endLines(s),
  ];
}

function endLines(s) {
  if (!inPlay(s, "cupid")) return ["Grad pobeđuje kad nestane mafije. Mafija pobeđuje kad nadbroji grad."];
  const heirs = inPlay(s, "lady") ? "Kupidon, a posle njega Dama" : "Kupidon";
  return [`Kad ispadne poslednji mafijaš, mafija postaje ${heirs}.`, "Grad pobeđuje kad svi oni ispadnu. Mafija pobeđuje kad nadbroji grad."];
}

function leaderText(s) {
  const narrator = idsWith(s, "narrator")[0];
  if (narrator) return `Igru vodi ${nameOf(s, narrator)}. Uloge su kod naratora.`;
  return "Nema naratora: neko proziva uloge zatvorenih očiju, a prvi ko ispadne preuzima vođenje.";
}

const SIDES = {
  town: { label: "Grad", color: "#3DDC97", title: "Grad je pobedio", points: 1 },
  mafia: { label: "Mafija", color: "#E5383B", title: "Mafija je pobedila", points: 2 },
  jester: { label: "Džoker", color: "#B57BFF", title: "Džoker je pobedio", points: 3 },
  none: { label: "Niko", color: "#F4C542", title: "Svi su umrli", points: 0 },
};

function winnerOptions(s) {
  const sides = ["town", "mafia", ...(idsWith(s, "jester").length ? ["jester"] : []), ...(inPlay(s, "priest") ? ["none"] : [])];
  return sides.map((id) => ({ id, label: SIDES[id].label }));
}

function sideOf(role) {
  if (role === "narrator") return null;
  if (role === "jester") return "jester";
  return ROLES[role].evil ? "mafia" : "town";
}

function conclude(s) {
  const side = SIDES[s.side] ? s.side : null;
  const winners = side ? s.players.filter((p) => sideOf(s.roles[p.id]) === side).map((p) => p.id) : [];
  winners.forEach((p) => addPoints(s, p, SIDES[side].points));
  s.result = {
    title: side ? SIDES[side].title : "Uloge",
    tone: side === "town" ? "win" : side ? "lose" : "neutral",
    ...(s.pair ? { bigLabel: "Kupidon je spojio", big: pairNames(s, s.pair) } : {}),
    list: s.players.map((p) => ({
      pid: p.id,
      label: p.name,
      color: p.color,
      tag: ROLES[s.roles[p.id]].name,
      tagColor: ROLES[s.roles[p.id]].color,
      highlight: winners.includes(p.id),
    })),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}
