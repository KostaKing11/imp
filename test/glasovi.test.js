import test from "node:test";
import assert from "node:assert/strict";
import { createGame, viewFor, applyAction, gameById, defaultOptions } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";
import { makeRng, votesText } from "../shared/kit.js";
import { botAction } from "./bot.js";

const ids = (s) => s.players.map((p) => p.id);

function finishWithVotes(gameId, count) {
  const players = Array.from({ length: count + 1 }, (_, i) => ({ id: `p${i}`, name: `Ime${i}x`, color: "#fff" }));
  const game = gameById(gameId);
  const s = createGame(gameId, { players, opts: defaultOptions(game), content: CONTENT, memory: {}, mode: "multi", seed: count });
  const rng = makeRng(count);
  for (let k = 0; !s.over && k < 400; k++) {
    if (s.phase === "vote") {
      for (const pid of ids(s)) applyAction(s, pid, { type: "pick", choice: pid === "p0" ? "p1" : "p0" }, pid === "p0");
      continue;
    }
    const pid = s.waiting[0] ?? "p0";
    applyAction(s, pid, botAction(game, viewFor(s, pid), rng), pid === "p0");
  }
  assert.ok(s.over);
  return s.result.list.find((r) => r.pid === "p0").text;
}

test("glas, glasa i glasova uz pravi broj", () => {
  const want = { 0: "", 1: "1 glas", 2: "2 glasa", 4: "4 glasa", 5: "5 glasova", 11: "11 glasova", 12: "12 glasova", 14: "14 glasova", 20: "20 glasova", 21: "21 glas", 22: "22 glasa", 29: "29 glasova" };
  for (const [n, text] of Object.entries(want)) assert.equal(votesText(Number(n)), text);
  assert.equal(votesText(undefined), "");
});

for (const gameId of ["imp", "uljez", "folirant", "tiktak", "spijun"]) {
  test(`${gameId}: rezultat piše glasove kako treba`, () => {
    for (const [n, word] of [[3, "3 glasa"], [5, "5 glasova"], [11, "11 glasova"]]) assert.ok(finishWithVotes(gameId, n).includes(word), `${gameId} ${n}: ${finishWithVotes(gameId, n)}`);
  });
}
