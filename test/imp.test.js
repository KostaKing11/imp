import test from "node:test";
import assert from "node:assert/strict";
import { createGame, viewFor, applyAction, matchAward, gameById } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";

const GAME = gameById("imp");
const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Ime${i}x`, color: "#fff" }));
const ids = (s) => s.players.map((p) => p.id);
const withRole = (s, role) => ids(s).filter((p) => s.roles[p] === role);
const start = (n, opts, seed = 1) => createGame("imp", { players: players(n), opts, content: CONTENT, memory: {}, mode: "multi", seed });

function toVote(s) {
  for (const pid of ids(s)) applyAction(s, pid, { type: "ready" }, false);
  applyAction(s, "p0", { type: "next" }, true);
}

function voteOut(s, target) {
  const spare = ids(s).find((p) => p !== target);
  for (const pid of ids(s)) applyAction(s, pid, { type: "pick", choice: pid === target ? spare : target }, false);
}

test("do 6 impostera, a mala ekipa ih dobija manje", () => {
  assert.equal(GAME.options.find((o) => o.key === "imposters").max, 6);
  for (let n = GAME.players.min; n <= GAME.players.max; n++) {
    const s = start(n, { imposters: 6, jester: true, helper: true }, n);
    const count = withRole(s, "imposter").length;
    assert.equal(count, Math.min(6, Math.floor((n - 1) / 2)));
    assert.ok(count < n - count);
    assert.ok(withRole(s, "civil").length >= 1);
  }
});

test("šest impostera se znaju, ne vide reč, a ostali ne znaju ko su", () => {
  const s = start(30, { imposters: 6, helper: true, jester: true }, 5);
  const imps = withRole(s, "imposter");
  for (const pid of imps) {
    const { card } = viewFor(s, pid);
    assert.equal(card.lines[0].split(/[:,] /).length, 6);
    assert.ok(!JSON.stringify(card).includes(JSON.stringify(s.word)));
  }
  for (const pid of withRole(s, "civil")) assert.deepEqual(viewFor(s, pid).card.lines, []);
  assert.equal(viewFor(s, withRole(s, "helper")[0]).card.lines[0].split(/[:,] /).length, 7);
});

test("glasanje i poeni rade i sa šest impostera", () => {
  const caught = start(30, { imposters: 6, lastChance: false }, 8);
  toVote(caught);
  voteOut(caught, withRole(caught, "imposter")[0]);
  const good = withRole(caught, "civil");
  assert.equal(caught.over, true);
  assert.deepEqual(matchAward(caught), Object.fromEntries(good.map((p) => [p, 1])));

  const wrong = start(30, { imposters: 6, lastChance: false }, 9);
  toVote(wrong);
  voteOut(wrong, withRole(wrong, "civil")[0]);
  assert.deepEqual(matchAward(wrong), Object.fromEntries(withRole(wrong, "imposter").map((p) => [p, 2])));
});
