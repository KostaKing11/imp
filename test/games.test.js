import test from "node:test";
import assert from "node:assert/strict";
import { GAMES, createGame, viewFor, applyAction, dropPlayer, expire, defaultOptions, matchAward } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";
import { makeRng, pick } from "../shared/kit.js";
import { botAction } from "./bot.js";

const COLORS = ["#f00", "#0f0", "#00f", "#ff0", "#0ff", "#f0f", "#fff", "#888", "#800", "#080", "#008", "#880"];
const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Igrač ${i + 1}`, color: COLORS[i % COLORS.length] }));

function play(game, n, mode, seed, { force = false, drop = false } = {}) {
  const rng = makeRng(seed);
  const opts = defaultOptions(game);
  for (const o of game.options ?? []) {
    if (o.type === "toggle" && rng() < 0.5) opts[o.key] = !o.def;
    if (o.type === "stepper") opts[o.key] = o.min + Math.floor(rng() * (o.max - o.min + 1));
  }
  const s = createGame(game.id, { players: players(n), opts, content: CONTENT, memory: {}, mode, seed });
  let steps = 0;
  while (!s.over) {
    assert.ok(steps++ < 60 * n + 400, `${game.id} stuck in ${s.phase}`);
    if (drop && s.waiting.length > (s.turnOf ? 0 : 1) && rng() < 0.1) {
      dropPlayer(s, s.waiting[0], rng() < 0.3 && (s.gone?.length ?? 0) < n - 2);
      continue;
    }
    if (s.deadline != null && rng() < 0.15) {
      expire(s, Infinity);
      continue;
    }
    if (force && rng() < 0.05) {
      applyAction(s, null, { type: "force" }, true);
      continue;
    }
    if (s.waiting.length) {
      const pid = pick(rng, s.waiting);
      const v = viewFor(s, pid);
      assert.ok(v.phase, "view has phase");
      applyAction(s, pid, botAction(game, v, rng), mode === "one" || pid === "p0");
    } else {
      const v = viewFor(s, mode === "one" ? null : "p0");
      assert.ok(!v.private, `${game.id}/${s.phase}: shared phase must not be private`);
      applyAction(s, "p0", botAction(game, v, rng), true);
    }
  }
  const end = viewFor(s, "p0");
  assert.equal(end.phase, "result");
  assert.ok(end.title, "result has title");
  for (const p of Object.keys(s.points)) assert.ok(s.players.some((x) => x.id === p));
  for (const [p, n] of Object.entries(matchAward(s))) {
    assert.ok(s.players.some((x) => x.id === p), `${game.id}: award for unknown player`);
    assert.ok([1, 2, 3].includes(n), `${game.id}: award ${n}`);
  }
  assert.deepEqual(end.award, matchAward(s));
  JSON.parse(JSON.stringify(s));
  return s;
}

for (const game of GAMES) {
  test(`${game.id}: plays to the end in every mode and size`, () => {
    const modes = ["one", "multi"];
    const max = Math.min(game.players.max, game.players.min + 6);
    for (const mode of modes) {
      for (let n = game.players.min; n <= max; n++) {
        for (let seed = 1; seed <= 25; seed++) {
          play(game, n, mode, seed * 7919 + n);
          play(game, n, mode, seed * 31 + n, { force: true });
          if (mode === "multi") play(game, n, mode, seed * 131 + n, { drop: true });
        }
      }
    }
  });

  test(`${game.id}: metadata is complete`, () => {
    assert.ok(game.name && game.tagline && game.color && game.rules?.length);
    assert.ok(game.players.min >= 1 && game.players.max >= game.players.min);
  });

  test(`${game.id}: rejects wrong player counts`, () => {
    assert.throws(() => createGame(game.id, { players: players(game.players.min - 1), opts: {}, content: CONTENT, mode: "one" }));
  });
}

for (const game of GAMES.filter((g) => g.players.max === 30)) {
  test(`${game.id}: plays to the end with 30 players`, () => {
    for (const mode of ["one", "multi"]) {
      for (let seed = 1; seed <= 3; seed++) {
        const s = play(game, 30, mode, seed * 101);
        assert.equal(s.players.length, 30);
        if (mode === "multi") play(game, 30, mode, seed * 57, { drop: true });
      }
    }
  });
}
