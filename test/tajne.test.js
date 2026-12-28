import test from "node:test";
import assert from "node:assert/strict";
import { GAMES, createGame, viewFor, applyAction, defaultOptions } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";
import { makeRng, pick } from "../shared/kit.js";
import { botAction } from "./bot.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Igrač ${i + 1}`, color: "#fff" }));
const ids = (s) => s.players.map((p) => p.id);
const except = (s, list) => ids(s).filter((p) => !list.includes(p));
const secret = (text, from) => ({ text: JSON.stringify(text), from });
const answersOf = (s, all) => Object.entries(all).filter(([, v]) => v).map(([pid, v]) => secret(v, except(s, [pid])));

const upcoming = (s, t, wordOf = (x) => x) => t.deck.slice(t.go ? t.at + 1 : 0).map((x) => secret(wordOf(x), except(s, [t.pid])));
const headSecrets = (s) => (s.phase === "head" ? upcoming(s, s.turns[s.index], (x) => x.split(" – ")[0]) : []);
const wordKey = ({ text, from }) => ({ text: `"word":${text}`, from });
const teamSecrets = (phase) => (s) => {
  if (s.phase !== phase) return [];
  const t = s.turns[s.index];
  const mates = s.teams[t.team].members.filter((p) => p !== t.pid);
  return [...upcoming(s, t).map(wordKey), ...(t.go && t.deck[t.at] ? [secret(t.deck[t.at], mates)] : [])];
};

const SECRETS = {
  imp: (s) => (["card", "talk", "vote", "guess"].includes(s.phase) ? [secret(s.word, ids(s).filter((p) => s.roles[p] === "imposter")), ...(s.phase === "card" ? [] : [secret(s.word, ids(s))])] : []),
  uljez: (s) => (s.phase === "result" ? [] : [secret(s.word, [s.odd]), secret(s.oddWord, except(s, [s.odd]))]),
  folirant: (s) => (s.phase === "write" ? [secret(s.oddQuestion, except(s, [s.faker])), secret(s.question, [s.faker]), ...answersOf(s, s.answers)] : []),
  mafija: (s) => (s.phase === "card" ? ids(s).filter((p) => s.roles[p] === "mafia").map(() => secret("MAFIJA", ids(s).filter((p) => s.roles[p] !== "mafia"))) : []),
  blef: (s) => (s.phase === "result" ? [] : [secret(s.word, ids(s).filter((p) => s.has[p] !== "word"))]),
  tiktak: (s) => (s.phase === "watch" && s.waiting.includes(s.odd) ? [secret(viewFor(s, s.odd).card.big, except(s, [s.odd]))] : []),
  spijun: (s) => (["card", "talk", "vote"].includes(s.phase) ? [secret(s.rounds[s.index].place, s.rounds[s.index].spies)] : []),
  kobipre: (s) => (s.phase === "vote" ? s.prompts.slice(s.index + 1).map((x) => secret(x, ids(s))) : []),
  odgovori: (s) => (s.phase === "write" ? answersOf(s, s.rounds[s.index].answers) : []),
  istina: (s) => (s.phase === "write" ? Object.entries(s.entries).flatMap(([pid, e]) => e.values.map((v) => secret(v, except(s, [pid])))) : []),
  nikadnisam: (s) => (s.phase === "answer" ? s.prompts.slice(s.index + 1).map((x) => secret(x, ids(s))) : []),
  ovoilionu: (s) => (s.phase === "choose" ? s.prompts.slice(s.index + 1).map((x) => secret(x[0], ids(s))) : []),
  istinaizazov: (s) => (s.phase === "choose" ? ["istina", "izazov"].flatMap((k) => s.decks[k].slice(0, 5).map((x) => secret(x, ids(s)))) : []),
  paranoja: (s) => {
    const r = s.rounds[s.index];
    if (s.phase === "ask") return [secret(r.question, except(s, [r.reader]))];
    if (s.phase === "named" || (s.phase === "flip" && !r.reveal)) return [secret(r.question, ids(s))];
    return [];
  },
  kojenapisao: (s) => (s.phase === "write" ? answersOf(s, s.rounds[s.index].answers) : []),
  skala: (s) => (s.phase === "clue" ? [{ text: '"target":', from: except(s, [s.rounds[s.index].giver]) }] : s.phase === "guess" ? [{ text: '"target":', from: ids(s) }] : []),
  procena: (s) => (s.phase === "guess" ? [{ text: '"answer"', from: ids(s) }] : []),
  uskladi: (s) => (s.phase === "write" ? answersOf(s, s.words) : []),
  jednarec: (s) => (["turn", "clue", "guess"].includes(s.phase) ? [secret(s.rounds[s.index].word, [s.rounds[s.index].guesser])] : []),
  geografija: (s) => (s.phase === "write" ? Object.entries(s.answers).flatMap(([pid, list]) => list.filter(Boolean).map((v) => secret(v, except(s, [pid])))) : []),
  kosamja: (s) => (s.phase === "live" ? upcoming(s, s.live, (c) => c.t) : []),
  nacelu: headSecrets,
  pevaj: headSecrets,
  imitacija: headSecrets,
  pantomima: teamSecrets("mime"),
  tabu: teamSecrets("tabu"),
  petsekundi: (s) => (s.phase === "ready" ? [secret(s.turns[s.index].task, ids(s))] : []),
  bomba: (s) => (s.phase === "result" ? [] : [{ text: String(s.rounds[s.index].fuseMs), from: ids(s) }, { text: "endsAt", from: ids(s) }, { text: "deadline", from: ids(s) }]),
};

let step = 0;
const unique = (a) => (a.type === "write" ? { ...a, values: a.values.map((v) => (v ? `t${(step++).toString(36)}ajna` : v)) } : a);

for (const game of GAMES) {
  test(`${game.id}: tajna stiže samo na telefon kome pripada`, () => {
    assert.ok(SECRETS[game.id], "igra nema proveru tajne");
    let checked = 0;
    for (const n of new Set([3, 5].map((k) => Math.min(Math.max(k, game.players.min), game.players.max)))) {
      for (let seed = 1; seed <= 6; seed++) {
        const rng = makeRng(seed * 97 + n);
        const s = createGame(game.id, { players: players(n), opts: defaultOptions(game), content: CONTENT, memory: {}, mode: "multi", seed: seed * 13 + n });
        for (let k = 0; !s.over && k < 400; k++) {
          for (const { text, from } of SECRETS[game.id](s)) {
            for (const pid of from) {
              checked++;
              const sent = JSON.stringify(viewFor(s, pid));
              assert.ok(!sent.includes(text), `${s.phase}: ${pid} je dobio ${text}`);
            }
          }
          for (const pid of ids(s)) {
            const v = viewFor(s, pid);
            if (v.private && !s.waiting.includes(pid)) assert.deepEqual(Object.keys(v).filter((x) => v[x] != null && !["phase", "private", "waiting", "waitText", "pending", "step", "phaseAt", "game", "over"].includes(x)), []);
          }
          const pid = s.waiting.length ? pick(rng, s.waiting) : "p0";
          applyAction(s, pid, unique(botAction(game, viewFor(s, pid), rng)), pid === "p0");
        }
      }
    }
    assert.ok(checked > 0, "nijedna tajna nije proverena");
  });
}
