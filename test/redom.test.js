import test from "node:test";
import assert from "node:assert/strict";
import { createGame, viewFor, applyAction } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));

test("pantomima: skip limit, teams and no repeated words", () => {
  const s = createGame("pantomima", { players: players(5), opts: { skips: 1, rounds: 2 }, content: CONTENT, memory: {}, mode: "one", seed: 3 });
  assert.equal(s.phase, "timovi");
  const before = viewFor(s, null).teams.map((t) => t.members.length);
  assert.deepEqual(before.sort(), [2, 3]);
  const small = s.teams.find((t) => t.members.length === 2);
  applyAction(s, null, { type: "move", pid: small.members[0] }, true);
  assert.throws(() => applyAction(s, null, { type: "next" }, true));
  applyAction(s, null, { type: "shuffle" }, true);
  assert.ok(s.teams.every((t) => t.members.length >= 2));
  applyAction(s, null, { type: "next" }, true);
  const seen = new Set();
  while (!s.over) {
    const v = viewFor(s, null);
    if (v.phase === "mime") {
      for (const w of v.deck.slice(0, 4)) {
        assert.ok(!seen.has(w), `repeat ${w}`);
        seen.add(w);
      }
      applyAction(s, null, { type: "done", results: [{ i: 0, ok: false }, { i: 1, ok: false }, { i: 2, ok: true }, { i: 2, ok: true }, { i: 99, ok: true }] }, true);
      const t = s.turns[s.index];
      assert.equal(t.skips.length, 1);
      assert.equal(t.hits.length, 1);
    } else applyAction(s, null, { type: "next" }, true);
  }
  assert.equal(s.teams[0].score + s.teams[1].score, s.turns.length);
  const counts = s.teams.map((_, i) => s.turns.filter((t) => t.team === i).length);
  assert.equal(counts[0], counts[1]);
  assert.ok(s.players.every((p) => s.turns.some((t) => t.pid === p.id)));
});

test("nacelu: every player guesses once per round, points go to the guesser", () => {
  const memory = {};
  const s = createGame("nacelu", { players: players(3), opts: { rounds: 2 }, content: CONTENT, memory, mode: "one", seed: 9 });
  assert.equal(s.phase, "head");
  assert.equal(s.turns.length, 6);
  while (!s.over) {
    const v = viewFor(s, null);
    if (v.phase === "head") applyAction(s, null, { type: "done", results: [{ i: 0, ok: true }, { i: 1, ok: true }, { i: 2, ok: false }] }, true);
    else applyAction(s, null, { type: "next" }, true);
  }
  for (const p of s.players) assert.equal(s.points[p.id], 4);
  assert.ok(memory.used.length > 0);
  const again = createGame("nacelu", { players: players(3), opts: {}, content: CONTENT, memory, mode: "one", seed: 10 });
  assert.ok(!memory.used.slice(0, 5).includes(again.turns[0].deck[0]) || again.pool.length < 10);
});
