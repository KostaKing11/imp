import test from "node:test";
import assert from "node:assert/strict";
import { createGame, applyAction, viewFor } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));

test("paranoja: sadržaj ima 120+ pitanja, sva počinju sa „Ko od nas“", () => {
  const all = CONTENT.paranoja.flatMap((c) => c.items);
  assert.ok(CONTENT.paranoja.length >= 4 && CONTENT.paranoja.length <= 5);
  assert.ok(all.length >= 120);
  assert.equal(new Set(all).size, all.length);
  for (const q of all) assert.ok(q.startsWith("Ko od nas ") && q.endsWith("?"), q);
});

test("paranoja: pitanje vidi samo igrač na potezu, ostali vide samo ime", () => {
  const s = createGame("paranoja", { players: players(4), opts: { rounds: 5 }, content: CONTENT, mode: "multi", seed: 9 });
  const r = s.rounds[0];
  assert.deepEqual(s.waiting, [r.reader]);
  const mine = viewFor(s, r.reader);
  assert.equal(mine.prompt, r.question);
  assert.equal(mine.options.length, 4);
  applyAction(s, r.reader, { type: "pick", choice: r.reader }, false);
  const named = viewFor(s, null);
  assert.equal(named.big, "I" + r.reader.slice(1));
  assert.ok(!JSON.stringify(named).includes(r.question));
  applyAction(s, "p0", { type: "next" }, true);
  const flip = viewFor(s, null);
  assert.equal(JSON.stringify(flip).includes(r.question), r.reveal);
  if (!r.reveal) assert.equal(flip.big, "Pitanje ostaje tajna");
});

test("paranoja: igrač na potezu se menja, najsumnjiviji na kraju", () => {
  const s = createGame("paranoja", { players: players(3), opts: { rounds: 5 }, content: CONTENT, mode: "one", seed: 2 });
  const readers = s.rounds.map((r) => r.reader);
  assert.equal(new Set(readers.slice(0, 3)).size, 3);
  assert.equal(readers[3], readers[0]);
  for (let i = 0; i < 5; i++) {
    assert.equal(s.phase, "ask");
    applyAction(s, s.waiting[0], { type: "pick", choice: i < 3 ? "p2" : "p1" }, true);
    applyAction(s, "p0", { type: "next" }, true);
    assert.equal(s.phase, "flip");
    applyAction(s, "p0", { type: "next" }, true);
  }
  assert.equal(s.over, true);
  assert.equal(s.result.title, "Najsumnjiviji");
  assert.equal(s.result.big, "I2");
  assert.equal(s.result.bigLabel, "3 puta na meti");
  assert.equal(s.result.list[0].pid, "p2");
  assert.equal(s.result.list[2].text, "nijednom");
});

test("paranoja: preskočen izbor ide na sledeću rundu bez novčića", () => {
  const s = createGame("paranoja", { players: players(3), opts: { rounds: 5 }, content: CONTENT, mode: "multi", seed: 3 });
  applyAction(s, null, { type: "force" }, true);
  assert.equal(s.phase, "named");
  assert.equal(viewFor(s, null).big, "Bez odgovora");
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.phase, "ask");
  assert.equal(s.index, 1);
});
