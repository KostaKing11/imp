import test from "node:test";
import assert from "node:assert/strict";
import { drawPool, pickGame, reelStrip } from "../public/js/draw.js";
import { GAMES } from "../shared/runner.js";
import { makeRng } from "../shared/kit.js";

const fitsFor = (n) => (g) => n >= g.players.min && n <= g.players.max;

test("drawPool: keeps the filter when something in it fits", () => {
  const visible = GAMES.slice(0, 5);
  const fits = fitsFor(5);
  const pool = drawPool(GAMES, visible, fits);
  assert.ok(pool.length > 0);
  assert.ok(pool.every((g) => visible.includes(g) && fits(g)));
});

test("drawPool: falls back to every fitting game when the filter has none", () => {
  const fits = fitsFor(4);
  const pool = drawPool(GAMES, [], fits);
  assert.deepEqual(pool, GAMES.filter(fits));
});

test("drawPool: every game fits when the player count is unknown", () => {
  assert.equal(drawPool(GAMES, GAMES, () => true).length, GAMES.length);
});

test("pickGame: only from the pool and never the last two picks", () => {
  const pool = GAMES.slice(0, 6);
  const rng = makeRng(3);
  const recent = [];
  for (let i = 0; i < 300; i++) {
    const g = pickGame(pool, recent, rng);
    assert.ok(pool.includes(g));
    assert.ok(!recent.slice(-2).includes(g.id));
    recent.push(g.id);
  }
});

test("pickGame: two games alternate, one game repeats, empty gives null", () => {
  const two = GAMES.slice(0, 2);
  assert.equal(pickGame(two, [two[0].id], makeRng(1)), two[1]);
  assert.equal(pickGame([GAMES[0]], [GAMES[0].id]), GAMES[0]);
  assert.equal(pickGame([], []), null);
});

test("pickGame: spreads over the whole pool", () => {
  const pool = GAMES.slice(0, 8);
  const rng = makeRng(11);
  const seen = new Set();
  const recent = [];
  for (let i = 0; i < 200; i++) {
    const g = pickGame(pool, recent, rng);
    seen.add(g.id);
    recent.push(g.id);
  }
  assert.equal(seen.size, pool.length);
});

test("reelStrip: starts where the last draw stopped, ends on the target, no twin neighbours", () => {
  for (const size of [2, 3, 8, GAMES.length]) {
    const pool = GAMES.slice(0, size);
    for (let seed = 1; seed < 60; seed++) {
      const rng = makeRng(seed);
      const start = pool[seed % size];
      const target = pickGame(pool, [start.id], rng);
      const strip = reelStrip(pool, start, target, 24, rng);
      assert.equal(strip.length, 24);
      assert.equal(strip[0], start);
      assert.equal(strip.at(-1), target);
      for (let i = 1; i < strip.length; i++) assert.notEqual(strip[i].id, strip[i - 1].id);
      assert.ok(strip.every((g) => pool.includes(g)));
    }
  }
});

test("reelStrip: a single game still fills the reel", () => {
  const strip = reelStrip([GAMES[0]], null, GAMES[0], 10);
  assert.equal(strip.length, 10);
  assert.ok(strip.every((g) => g === GAMES[0]));
});
