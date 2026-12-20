import { baseState, startPhase, finish, isWaiting, nameOf, tally, addPoints, playerOptions, freshItems, pick, shuffle, must } from "../kit.js";

const COLOR = "#8F6BFF";
const SPY = "#FF4D5E";
const CHOICES = 12;

export default {
  id: "spijun",
  name: "Špijun",
  tagline: "Svi znaju gde ste. Špijun samo klima glavom.",
  players: { min: 3, max: 12 },
  color: COLOR,
  rules: [
    "Svi tajno vide istu lokaciju i svoju ulogu na njoj. Špijun ne zna gde ste.",
    "Redom postavljate pitanja jedni drugima. Ko odgovori, pita sledeći.",
    "Pitaj tako da provališ špijuna, a da on ne provali lokaciju.",
    "Na kraju glasate. Uhvaćeni špijun ima jedan pokušaj da pogodi lokaciju.",
    "Špijun koji pobegne ili pogodi dobija 2 poena. Inače svi ostali po 1.",
  ],
  options: [
    { key: "cats", type: "categories", source: "spijun", label: "Kategorije" },
    { key: "twoSpies", type: "toggle", label: "Dva špijuna", note: "Od 7 igrača", def: false },
    { key: "timer", type: "choice", label: "Vreme za pitanja", def: 480, choices: [[0, "Bez"], [300, "5 min"], [480, "8 min"], [600, "10 min"]] },
    { key: "rounds", type: "choice", label: "Rundi", def: 1, choices: [[1, "1"], [3, "3"], [5, "5"]] },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng, opts } = ctx;
    const cats = (ctx.content.spijun ?? []).filter((c) => !opts.cats || opts.cats.includes(c.name));
    const entries = cats.flatMap((c) => c.items.map(normalize).filter(Boolean).map((it) => ({ ...it, cat: c.name })));
    must(entries.length, "Uključi bar jednu kategoriju.");
    const count = Math.min(opts.rounds ?? 1, new Set(entries.map((e) => e.place)).size);
    const places = freshItems(rng, entries, (ctx.memory.used ??= []), count, (x) => x.place);
    const ids = allIds(s);
    const spyCount = opts.twoSpies && ids.length >= 7 ? 2 : 1;
    s.rounds = places.map((entry) => {
      const order = shuffle(rng, ids);
      const spies = order.slice(0, spyCount);
      const roles = shuffle(rng, entry.roles);
      const assigned = {};
      order.slice(spyCount).forEach((pid, i) => (assigned[pid] = roles.length ? roles[i % roles.length] : null));
      return {
        place: entry.place,
        roles: assigned,
        spies,
        starter: pick(rng, ids),
        choices: guessChoices(rng, entry, entries),
        votes: {},
        groupPick: null,
        caught: null,
        guess: null,
        outcome: null,
      };
    });
    s.index = 0;
    s.players.forEach((p) => addPoints(s, p.id, 0));
    startPhase(s, "card", ids);
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    const r = s.rounds[s.index];
    if (s.phase === "card") return { ...base, private: true, card: card(s, r, pid) };
    if (s.phase === "talk") {
      return {
        ...base,
        phase: "info",
        title: s.rounds.length > 1 ? roundLabel(s) : "Pitanja",
        big: `${nameOf(s, r.starter)} počinje`,
        starter: r.starter,
        timer: s.opts.timer || 0,
        next: "Glasanje",
      };
    }
    if (s.phase === "vote") {
      if (s.mode === "one") {
        return { ...base, phase: "pick", group: true, prompt: "Ko je špijun?", sub: "Na tri, svi upiru prstom. Izaberite onoga sa najviše prstiju.", options: playerOptions(s), skip: "Niko, nerešeno", button: "Potvrdi" };
      }
      return { ...base, phase: "pick", private: true, prompt: "Ko je špijun?", options: playerOptions(s, [pid]), button: "Glasaj", waitText: "Čekamo ostale glasove…" };
    }
    if (s.phase === "guess") {
      return {
        ...base,
        phase: "pick",
        private: true,
        prompt: "Gde ste?",
        options: r.choices.map((label, i) => ({ id: String(i), label })),
        button: "Pogodi",
        waitText: `${nameOf(s, r.caught)} pogađa lokaciju…`,
      };
    }
    if (s.phase === "reveal") return { ...base, ...revealView(s, r) };
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    const r = s.rounds[s.index];
    if (s.phase === "card" && a.type === "ready") {
      must(isWaiting(s, pid));
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if ((s.phase === "talk" || s.phase === "reveal") && a.type === "next") {
      must(host, "Samo domaćin nastavlja.");
      this.advance(s);
      return;
    }
    if (s.phase === "vote" && a.type === "pick") {
      const valid = s.players.some((p) => p.id === a.choice);
      if (s.mode === "one") {
        must(host, "Samo domaćin potvrđuje.");
        must(a.choice == null || valid, "Izaberi igrača.");
        r.groupPick = a.choice ?? null;
        this.advance(s);
        return;
      }
      must(isWaiting(s, pid));
      must(a.choice !== pid, "Ne možeš da glasaš za sebe.");
      must(valid, "Izaberi igrača.");
      r.votes[pid] = a.choice;
      if (finish(s, pid)) this.advance(s);
      return;
    }
    if (s.phase === "guess" && a.type === "pick") {
      must(isWaiting(s, pid));
      const i = Number(a.choice);
      must(Number.isInteger(i) && i >= 0 && i < r.choices.length, "Izaberi lokaciju.");
      r.guess = r.choices[i];
      if (finish(s, pid)) this.advance(s);
      return;
    }
    must(false);
  },

  advance(s) {
    const r = s.rounds[s.index];
    if (s.phase === "card") return startPhase(s, "talk");
    if (s.phase === "talk") return startPhase(s, "vote", s.mode === "one" ? [] : allIds(s));
    if (s.phase === "vote") {
      r.caught = s.mode === "one" ? r.groupPick : tally(r.votes).winner;
      if (r.caught && r.spies.includes(r.caught)) return startPhase(s, "guess", [r.caught]);
      return closeRound(s, r);
    }
    if (s.phase === "guess") return closeRound(s, r);
    if (s.phase === "reveal") {
      s.index++;
      if (s.index >= s.rounds.length) return conclude(s);
      return startPhase(s, "card", allIds(s));
    }
  },
};

function normalize(item) {
  if (typeof item === "string") return item.trim() ? { place: item.trim(), roles: [] } : null;
  if (!item?.place) return null;
  return { place: item.place, roles: Array.isArray(item.roles) ? item.roles.filter((x) => typeof x === "string" && x) : [] };
}

function guessChoices(rng, entry, entries) {
  const same = unique(entries.filter((e) => e.cat === entry.cat).map((e) => e.place)).filter((p) => p !== entry.place);
  const other = unique(entries.filter((e) => e.cat !== entry.cat).map((e) => e.place)).filter((p) => p !== entry.place && !same.includes(p));
  const picked = shuffle(rng, same).slice(0, CHOICES - 1);
  if (picked.length < CHOICES - 1) picked.push(...shuffle(rng, other).slice(0, CHOICES - 1 - picked.length));
  return shuffle(rng, [entry.place, ...picked]);
}

function unique(list) {
  return [...new Set(list)];
}

function allIds(s) {
  return s.players.map((p) => p.id);
}

function roundLabel(s) {
  return `Runda ${s.index + 1} od ${s.rounds.length}`;
}

function card(s, r, pid) {
  if (r.spies.includes(pid)) {
    return { title: "Ti si", big: "ŠPIJUN", tone: "bad", sub: r.spies.length > 1 ? "Ima još jedan špijun." : null };
  }
  return { title: s.rounds.length > 1 ? `${roundLabel(s)} · Lokacija` : "Lokacija", big: r.place, sub: r.roles[pid] ? `Uloga: ${r.roles[pid]}` : null, tone: "good" };
}

function closeRound(s, r) {
  const caughtSpy = !!r.caught && r.spies.includes(r.caught);
  const guessedRight = caughtSpy && r.guess === r.place;
  const spyWins = !caughtSpy || guessedRight;
  const winners = spyWins ? [...r.spies] : allIds(s).filter((p) => !r.spies.includes(p));
  winners.forEach((p) => addPoints(s, p, spyWins ? 2 : 1));
  r.outcome = { spyWins, caughtSpy, guessedRight, winners, title: outcomeTitle(s, r, caughtSpy, guessedRight) };
  if (s.rounds.length === 1) return conclude(s);
  startPhase(s, "reveal");
}

function outcomeTitle(s, r, caughtSpy, guessedRight) {
  const many = r.spies.length > 1;
  if (caughtSpy) return guessedRight ? "Špijun je pogodio lokaciju" : "Uhvatili ste špijuna";
  if (r.caught) return `${nameOf(s, r.caught)} nije špijun`;
  return many ? "Špijuni su pobegli" : "Špijun je pobegao";
}

function spiesLine(s, r) {
  const names = joinNames(s, r.spies);
  const head = r.spies.length > 1 ? `Špijuni: ${names}` : `Špijun: ${names}`;
  return r.outcome.caughtSpy ? `${head} · Pokušaj: ${r.guess ?? "bez odgovora"}` : head;
}

function roundRows(s, r, withPoints) {
  const counts = tally(r.votes).counts;
  return s.players.map((p) => {
    const spy = r.spies.includes(p.id);
    const parts = [spy ? null : r.roles[p.id]];
    if (s.mode === "multi") parts.push(votesText(counts[p.id] || 0));
    else if (p.id === r.caught) parts.push("izbor grupe");
    if (withPoints) parts.push(pointsText(s.points[p.id] || 0));
    return {
      pid: p.id,
      label: p.name,
      color: p.color,
      text: parts.filter(Boolean).join(" · "),
      tag: spy ? "Špijun" : null,
      tagColor: SPY,
      highlight: r.outcome.winners.includes(p.id),
    };
  });
}

function revealView(s, r) {
  const last = s.index + 1 >= s.rounds.length;
  return {
    phase: "info",
    title: `${roundLabel(s)} · ${r.place}`,
    big: r.outcome.title,
    sub: spiesLine(s, r),
    list: roundRows(s, r, true),
    next: last ? "Kraj" : "Sledeća runda",
  };
}

function conclude(s) {
  if (s.rounds.length === 1) {
    const r = s.rounds[0];
    s.result = {
      title: r.outcome.title,
      tone: r.outcome.spyWins ? "lose" : "win",
      bigLabel: "Lokacija",
      big: r.place,
      sub: spiesLine(s, r),
      list: roundRows(s, r, false),
      winners: r.outcome.winners,
    };
  } else {
    const rows = [...s.players].sort((a, b) => (s.points[b.id] || 0) - (s.points[a.id] || 0));
    const best = s.points[rows[0].id] || 0;
    const winners = rows.filter((p) => (s.points[p.id] || 0) === best).map((p) => p.id);
    const spyCount = {};
    s.rounds.forEach((r) => r.spies.forEach((p) => (spyCount[p] = (spyCount[p] || 0) + 1)));
    s.result = {
      title: winners.length === 1 ? `Pobeda: ${nameOf(s, winners[0])}` : "Nerešeno na vrhu",
      tone: "win",
      bigLabel: "Najviše poena",
      big: String(best),
      list: rows.map((p) => ({
        pid: p.id,
        label: p.name,
        color: p.color,
        text: pointsText(s.points[p.id] || 0),
        tag: spyCount[p.id] ? (spyCount[p.id] > 1 ? `Špijun ×${spyCount[p.id]}` : "Špijun") : null,
        tagColor: SPY,
        highlight: winners.includes(p.id),
      })),
      winners,
    };
  }
  s.over = true;
  startPhase(s, "result");
}

function joinNames(s, ids) {
  const names = ids.map((p) => nameOf(s, p));
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} i ${names[names.length - 1]}`;
}

function plural(n, one, few, many) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}

function votesText(n) {
  return n ? `${n} ${plural(n, "glas", "glasa", "glasova")}` : "";
}

function pointsText(n) {
  return `${n} ${plural(n, "poen", "poena", "poena")}`;
}
