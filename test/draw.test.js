import test from "node:test";
import assert from "node:assert/strict";
import { drawPool, pickGame, wheelOrder, spinTo, wrap } from "../public/js/draw.js";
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
  assert.deepEqual(drawPool(GAMES, [], fits), GAMES.filter(fits));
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

test("wheelOrder: every game exactly once", () => {
  const order = wheelOrder(GAMES, makeRng(9));
  assert.equal(order.length, GAMES.length);
  assert.equal(new Set(order.map((g) => g.id)).size, GAMES.length);
});

test("spinTo: lands on the target, spins at least the minimum, keeps going forward", () => {
  for (const n of [1, 2, 3, 7, 25]) {
    for (let from = -30; from < 60; from += 7) {
      for (let target = 0; target < n; target++) {
        const to = spinTo(from, target, n, 20);
        assert.equal(wrap(to, n), target);
        assert.ok(to - from >= 20, `${n} ${from} ${target}`);
        assert.ok(to - from < 20 + n);
      }
    }
  }
});

test("wheel: one draw after another continues from where it stopped", () => {
  const order = wheelOrder(GAMES.slice(0, 9), makeRng(4));
  let at = 3;
  const recent = [];
  for (let i = 0; i < 50; i++) {
    const g = pickGame(order, recent);
    const to = spinTo(at, order.indexOf(g), order.length, 20);
    assert.equal(order[wrap(to, order.length)], g);
    at = to;
    recent.push(g.id);
  }
});
