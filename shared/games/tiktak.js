import { baseState, startPhase, finish, isWaiting, nameOf, tally, addPoints, playerOptions, pick, randInt, must } from "../kit.js";

const COLOR = "#4ADE80";
const MAX_MS = 60000;
const TIMERS = [[0, "Bez"], [60, "1 min"], [120, "2 min"], [180, "3 min"]];

export default {
  id: "tiktak",
  name: "Tik-tak",
  tagline: "Svi brojite isto vreme u glavi. Skoro svi.",
  players: { min: 3, max: 20 },
  color: COLOR,
  rules: [
    "Svako tajno dobije broj sekundi. Svi imaju isti, osim uljeza.",
    "Pritisni start, broji u glavi i stisni stop kad misliš da je prošlo tvoje vreme. Sat se ne vidi.",
    "Kad svi završe, vidite izmerena vremena. Svoj broj ne govorite naglas.",
    "Raspravite i glasajte ko je uljez. Najprecizniji dobija bonus poen.",
  ],
  options: [
    { key: "odd", type: "choice", label: "Uljez", def: "time", choices: [["time", "Drugo vreme"], ["range", "Zna samo opseg"]] },
    { key: "timer", type: "choice", label: "Vreme za priču", def: 60, choices: TIMERS },
  ],

  setup(ctx) {
    const s = baseState(ctx);
    const { rng } = ctx;
    s.target = 5 + randInt(rng, 10);
    s.odd = pick(rng, s.players).id;
    s.knows = ctx.opts.odd === "range";
    const gap = 3 + randInt(rng, 3);
    const up = s.target + gap <= 20 && (s.target - gap < 3 || rng() < 0.5);
    s.oddTarget = up ? s.target + gap : s.target - gap;
    const lo = Math.max(3, s.target - 2 - randInt(rng, 4));
    s.range = [lo, lo + 8];
    s.times = {};
    s.votes = {};
    s.groupPick = null;
    s.ejected = null;
    startPhase(s, "watch", s.players.map((p) => p.id));
    return s;
  },

  view(s, pid) {
    const base = { phase: s.phase, waiting: s.waiting };
    if (s.phase === "watch") {
      return { ...base, phase: "stopwatch", private: true, card: secretCard(s, pid), waitText: "Čekamo da svi stisnu stop" };
    }
    if (s.phase === "talk") {
      return {
        ...base,
        phase: "info",
        title: "Izmerena vremena",
        big: "Ko je brojao nešto drugo?",
        meter: timeMeter(s, null),
        list: timeRows(s),
        timer: s.opts.timer || 0,
        next: "Glasanje",
      };
    }
    if (s.phase === "vote") {
      if (s.mode === "one") {
        return { ...base, phase: "pick", group: true, prompt: "Koga ste izglasali?", sub: "Na tri, svi upiru prstom.", options: playerOptions(s), skip: "Niko, nerešeno", button: "Potvrdi" };
      }
      return { ...base, phase: "pick", private: true, prompt: "Ko je uljez?", options: playerOptions(s, [pid]), button: "Glasaj" };
    }
    if (s.phase === "result") return { ...base, ...s.result };
    return base;
  },

  act(s, pid, a, host) {
    if (s.phase === "watch" && a.type === "time") {
      must(isWaiting(s, pid));
      const ms = a.ms;
      must(typeof ms === "number" && Number.isFinite(ms) && ms >= 0 && ms <= MAX_MS, "Vreme nije u redu.");
      s.times[pid] = Math.round(ms);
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
        must(host, "Samo domaćin potvrđuje.");
        must(a.choice == null || s.players.some((p) => p.id === a.choice), "Izaberi igrača.");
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
    must(false);
  },

  advance(s) {
    if (s.phase === "watch") return startPhase(s, "talk");
    if (s.phase === "talk") return startPhase(s, "vote", s.mode === "one" ? [] : s.players.map((p) => p.id));
    if (s.phase === "vote") {
      s.ejected = s.mode === "one" ? s.groupPick : tally(s.votes).winner;
      return conclude(s);
    }
  },

  bot(view, rng) {
    if (view.phase === "stopwatch") return { type: "time", ms: Math.round(2000 + rng() * 16000) };
    return null;
  },
};

function secretCard(s, pid) {
  if (pid === s.odd && s.knows) {
    return { title: "Ti si uljez", big: `${s.range[0]} do ${s.range[1]} s`, tone: "bad", sub: "Pravo vreme je negde u ovom opsegu. Uklopi se." };
  }
  const t = pid === s.odd ? s.oddTarget : s.target;
  return { title: "Tvoje tajno vreme", big: secondsText(t), tone: "neutral" };
}

function goalOf(s, pid) {
  if (pid !== s.odd) return s.target;
  return s.knows ? null : s.oddTarget;
}

export function formatMs(ms) {
  if (ms == null) return "bez vremena";
  return `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
}

function secondsText(n) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} sekunda`;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return `${n} sekunde`;
  return `${n} sekundi`;
}

function sortedPlayers(s) {
  return [...s.players].sort((a, b) => (s.times[a.id] ?? Infinity) - (s.times[b.id] ?? Infinity));
}

function timeRows(s) {
  return sortedPlayers(s).map((p) => ({ pid: p.id, label: p.name, color: p.color, text: formatMs(s.times[p.id]) }));
}

function timeMeter(s, target) {
  const times = Object.values(s.times);
  const top = Math.max(20, ...times.map((ms) => Math.ceil(ms / 5000) * 5));
  const pct = (ms) => Math.round((ms / (top * 1000)) * 1000) / 10;
  return {
    left: "0 s",
    right: `${top} s`,
    target: target == null ? null : pct(target * 1000),
    marks: s.players.filter((p) => s.times[p.id] != null).map((p) => ({ value: pct(s.times[p.id]), color: p.color, label: p.name })),
  };
}

function conclude(s) {
  const caught = s.ejected === s.odd;
  let title;
  let tone;
  let winners;
  if (caught) {
    title = "Uhvatili ste uljeza";
    tone = "win";
    winners = s.players.filter((p) => p.id !== s.odd).map((p) => p.id);
    winners.forEach((p) => addPoints(s, p, 1));
  } else {
    title = s.ejected ? `${nameOf(s, s.ejected)} nije uljez` : "Uljez je pobegao";
    tone = "lose";
    winners = [s.odd];
    addPoints(s, s.odd, 2);
  }
  const errors = s.players
    .map((p) => ({ pid: p.id, goal: goalOf(s, p.id), ms: s.times[p.id] }))
    .filter((x) => x.goal != null && x.ms != null)
    .map((x) => ({ pid: x.pid, err: Math.abs(x.ms - x.goal * 1000) }));
  const bestErr = errors.length ? Math.min(...errors.map((x) => x.err)) : null;
  const best = errors.filter((x) => x.err === bestErr).map((x) => x.pid);
  best.forEach((p) => addPoints(s, p, 1));
  const counts = tally(s.votes).counts;
  s.result = {
    title,
    tone,
    big: secondsText(s.target),
    bigLabel: "Pravo vreme",
    meter: timeMeter(s, s.target),
    sub: `Uljez: ${nameOf(s, s.odd)}${s.knows ? "" : ` · tajno vreme ${s.oddTarget} s`}`,
    list: sortedPlayers(s).map((p) => {
      const goal = goalOf(s, p.id);
      const parts = [formatMs(s.times[p.id])];
      if (goal != null && goal !== s.target) parts.push(`cilj ${goal} s`);
      if (best.includes(p.id)) parts.push("najprecizniji");
      if (s.mode === "multi" && counts[p.id]) parts.push(counts[p.id] === 1 ? "1 glas" : `${counts[p.id]} glasa`);
      return {
        pid: p.id,
        label: p.name,
        color: p.color,
        text: parts.join(" · "),
        tag: p.id === s.odd ? "Uljez" : best.includes(p.id) ? "Bonus" : null,
        tagColor: p.id === s.odd ? "#FF4D5E" : COLOR,
        highlight: winners.includes(p.id),
      };
    }),
    winners,
  };
  s.over = true;
  startPhase(s, "result");
}
