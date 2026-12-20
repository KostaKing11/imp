import test from "node:test";
import assert from "node:assert/strict";
import { createGame, applyAction, viewFor, dropPlayer } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));

test("kojenapisao: sadržaj ima 110+ pitanja bez duplikata", () => {
  const all = CONTENT.kojenapisao.flatMap((c) => c.items);
  assert.equal(CONTENT.kojenapisao.length, 4);
  assert.ok(all.length >= 110);
  assert.equal(new Set(all).size, all.length);
});

function writeAll(s, skip = []) {
  for (const pid of [...s.waiting]) applyAction(s, pid, { type: "write", values: [skip.includes(pid) ? "" : `odgovor ${pid}`] }, pid === "p0");
}

test("kojenapisao: svako svoj, tačan pogodak +1, autor +1 za svakog prevarenog", () => {
  const s = createGame("kojenapisao", { players: players(4), opts: { rounds: 1 }, content: CONTENT, mode: "multi", seed: 5 });
  writeAll(s);
  assert.equal(s.phase, "guess");
  const r = s.rounds[0];
  const e = r.entries[0];
  assert.equal(r.entries.length, 4);
  assert.ok(!s.waiting.includes(e.pid));
  assert.equal(viewFor(s, e.pid).waitText, "Ovo je tvoj odgovor. Poker lice.");
  const [a, b, c] = s.waiting;
  assert.ok(!viewFor(s, a).options.some((o) => o.id === a));
  assert.throws(() => applyAction(s, a, { type: "pick", choice: a }, false));
  applyAction(s, a, { type: "pick", choice: e.pid }, false);
  applyAction(s, b, { type: "pick", choice: a }, false);
  applyAction(s, c, { type: "pick", choice: a === e.pid ? b : a }, false);
  assert.equal(s.phase, "reveal");
  assert.equal(s.points[a], 1);
  assert.equal(s.points[b], 0);
  assert.equal(s.points[e.pid], 2);
  const v = viewFor(s, null);
  assert.equal(v.big, `I${e.pid.slice(1)}`);
  assert.deepEqual(v.lines, [`+2 za I${e.pid.slice(1)}`]);
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.phase, "guess");
  assert.equal(s.cursor, 1);
});

test("kojenapisao: jedan telefon, grupa promaši pa autor dobija 2, pogodi pa niko", () => {
  const s = createGame("kojenapisao", { players: players(3), opts: { rounds: 1 }, content: CONTENT, mode: "one", seed: 6 });
  writeAll(s);
  const [e1, e2, e3] = s.rounds[0].entries;
  const v = viewFor(s, null);
  assert.equal(v.group, true);
  assert.equal(v.options.length, 3);
  applyAction(s, "p0", { type: "pick", choice: e2.pid }, true);
  assert.equal(s.points[e1.pid], 2);
  applyAction(s, "p0", { type: "next" }, true);
  applyAction(s, "p0", { type: "pick", choice: e2.pid }, true);
  assert.equal(s.points[e2.pid], 0);
  applyAction(s, "p0", { type: "next" }, true);
  applyAction(s, "p0", { type: "pick", choice: e3.pid }, true);
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.over, true);
  assert.equal(s.result.title, `Pobeda: I${e1.pid.slice(1)}`);
});

test("kojenapisao: prazni odgovori se preskaču, bez odgovora ide dalje", () => {
  const s = createGame("kojenapisao", { players: players(3), opts: { rounds: 2 }, content: CONTENT, mode: "multi", seed: 7 });
  writeAll(s, ["p0", "p1", "p2"]);
  assert.equal(s.phase, "write");
  assert.equal(s.index, 1);
  writeAll(s, ["p1"]);
  assert.equal(s.rounds[1].entries.length, 2);
  assert.ok(viewFor(s, s.waiting[0]).options.every((o) => o.id !== "p1"));
});

test("kojenapisao: ispadanje i preskakanje završavaju fazu sa onim što ima", () => {
  const s = createGame("kojenapisao", { players: players(4), opts: { rounds: 1 }, content: CONTENT, mode: "multi", seed: 8 });
  writeAll(s);
  const e = s.rounds[0].entries[0];
  const first = s.waiting[0];
  applyAction(s, first, { type: "pick", choice: e.pid }, first === "p0");
  dropPlayer(s, s.waiting[0]);
  applyAction(s, null, { type: "force" }, true);
  assert.equal(s.phase, "reveal");
  assert.equal(s.points[first], 1);
  assert.equal(s.points[e.pid], 0);
});
