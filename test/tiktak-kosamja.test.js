import test from "node:test";
import assert from "node:assert/strict";
import { createGame, viewFor, applyAction } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Igrač ${i + 1}`, color: "#fff" }));

test("tiktak: uljez ima drugo vreme, ostali isto", () => {
  for (let seed = 1; seed < 60; seed++) {
    const s = createGame("tiktak", { players: players(5), opts: {}, content: CONTENT, mode: "multi", seed });
    const bigs = s.players.map((p) => viewFor(s, p.id).card.big);
    const odd = viewFor(s, s.odd).card.big;
    assert.equal(bigs.filter((b) => b === odd).length, 1);
    assert.ok(s.oddTarget >= 3 && s.oddTarget <= 20 && s.oddTarget !== s.target);
    assert.equal(viewFor(s, s.odd).phase, "stopwatch");
  }
});

test("tiktak: opseg sadrži pravo vreme", () => {
  for (let seed = 1; seed < 60; seed++) {
    const s = createGame("tiktak", { players: players(4), opts: { odd: "range" }, content: CONTENT, mode: "one", seed });
    const v = viewFor(s, s.odd);
    assert.equal(v.card.tone, "bad");
    assert.ok(s.range[0] <= s.target && s.target <= s.range[1]);
  }
});

test("tiktak: server prihvata samo 0 do 60 s", () => {
  const s = createGame("tiktak", { players: players(3), opts: {}, content: CONTENT, mode: "multi", seed: 3 });
  for (const ms of [-1, 60001, "abc", null, Infinity]) assert.throws(() => applyAction(s, "p0", { type: "time", ms }, true));
  applyAction(s, "p0", { type: "time", ms: 0 }, true);
  applyAction(s, "p1", { type: "time", ms: 60000 }, true);
  assert.throws(() => applyAction(s, "p1", { type: "time", ms: 5000 }, false));
  applyAction(s, "p2", { type: "time", ms: 7432.6 }, false);
  assert.equal(s.phase, "talk");
  assert.equal(s.times.p2, 7433);
});

test("kosamja: na čelu, dupli dodir na isti lik se ne broji dvaput", () => {
  const s = createGame("kosamja", { players: players(3), opts: { rounds: 2 }, content: CONTENT, mode: "one", seed: 5 });
  assert.equal(s.turns.length, 6);
  applyAction(s, null, { type: "next" }, true);
  const v = viewFor(s, null);
  assert.equal(v.phase, "forehead");
  applyAction(s, null, { type: "hit", card: v.card }, true);
  assert.throws(() => applyAction(s, null, { type: "hit", card: v.card }, true));
  applyAction(s, null, { type: "skip", card: v.card + 1 }, true);
  applyAction(s, null, { type: "timeup" }, true);
  assert.equal(s.points.p0, 1);
  assert.equal(s.phase, "ready");
  assert.equal(viewFor(s, null).starter, "p1");
});

test("kosamja: svoje kategorije sa lošim stavkama ne ruše igru", () => {
  const content = { ...CONTENT, kosamja: [{ name: "Moje", items: ["Baka", { x: 1 }, "", 5, "Deka"] }] };
  for (const mode of ["one", "multi"]) {
    const s = createGame("kosamja", { players: players(3), opts: { cats: ["Moje"] }, content, mode, seed: 1 });
    assert.deepEqual(s.deck.map((c) => c.t).sort(), ["Baka", "Deka"]);
  }
});
