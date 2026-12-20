import test from "node:test";
import assert from "node:assert/strict";
import { createGame, applyAction, viewFor } from "../shared/runner.js";
import { CONTENT, withCustom } from "../shared/content/index.js";
import { cleanItem } from "../shared/games/istinaizazov.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));

test("istinaizazov: urađeno je poen, preskočeno nije, svi igraju redom", () => {
  const s = createGame("istinaizazov", { players: players(3), opts: { rounds: 2 }, content: CONTENT, mode: "multi", seed: 4 });
  assert.equal(s.turns.length, 6);
  assert.deepEqual(s.turns.slice(0, 3).map((t) => t.pid), s.turns.slice(3).map((t) => t.pid));
  const first = s.turns[0].pid;
  const other = s.players.find((p) => p.id !== first && p.id !== "p0")?.id;
  assert.equal(s.phase, "choose");
  assert.deepEqual(s.waiting, [first]);
  const cv = viewFor(s, first);
  assert.equal(cv.phase, "dilema");
  assert.ok(cv.private);
  if (other) assert.throws(() => applyAction(s, other, { type: "dilema", choice: "izazov" }, false));
  applyAction(s, first, { type: "dilema", choice: "izazov" }, first === "p0");
  assert.equal(s.phase, "task");
  const tv = viewFor(s, first);
  assert.equal(tv.phase, "pick");
  assert.ok(!tv.private);
  assert.equal(tv.group, false);
  assert.equal(tv.card.title, "Izazov");
  assert.ok(CONTENT.istinaizazov.some((c) => c.items.some((x) => x.kind === "izazov" && x.text === tv.card.big)));
  if (other) {
    assert.equal(viewFor(s, other).group, true);
    assert.throws(() => applyAction(s, other, { type: "pick", choice: "done" }, false));
  }
  applyAction(s, first, { type: "pick", choice: "done" }, first === "p0");
  assert.equal(s.points[first], 1);
  const second = s.turns[1].pid;
  applyAction(s, second, { type: "dilema", choice: "istina" }, second === "p0");
  applyAction(s, "p0", { type: "pick", choice: "skip" }, true);
  assert.equal(s.points[second], 0);
  while (!s.over) {
    if (s.phase === "choose") applyAction(s, s.waiting[0], { type: "dilema", choice: "istina" }, false);
    else applyAction(s, "p0", { type: "pick", choice: "done" }, true);
  }
  const end = viewFor(s, "p0");
  assert.equal(end.phase, "result");
  assert.equal(s.points[first], 2);
  assert.equal(s.points[second], 1);
  assert.ok(end.winners.includes(first));
  assert.ok(end.lines.some((l) => l.includes("Najviše izazova")));
  const texts = s.turns.map((t) => t.text);
  assert.equal(new Set(texts).size, texts.length);
});

test("istinaizazov: preskakanje domaćina bez izbora ne ruši igru", () => {
  const s = createGame("istinaizazov", { players: players(2), opts: { rounds: 1 }, content: CONTENT, mode: "one", seed: 9 });
  applyAction(s, null, { type: "force" }, true);
  assert.equal(s.phase, "task");
  applyAction(s, null, { type: "force" }, true);
  applyAction(s, null, { type: "force" }, true);
  applyAction(s, null, { type: "force" }, true);
  assert.ok(s.over);
  assert.equal(viewFor(s, null).title, "Svi su se izvukli");
});

test("istinaizazov: samo jedna vrsta u kategorijama preskače izbor", () => {
  assert.equal(cleanItem({ kind: "x", text: "a" }), null);
  assert.deepEqual(cleanItem({ kind: " Izazov ", text: " Skoči " }), { kind: "izazov", text: "Skoči" });
  const content = withCustom(CONTENT, { istinaizazov: [{ name: "Moje", items: [{ kind: "istina", text: "Da?" }, "loše", { kind: "istina", text: "" }] }] });
  const s = createGame("istinaizazov", { players: players(2), opts: { cats: ["Moje"], rounds: 2 }, content, mode: "one", seed: 2 });
  assert.equal(s.phase, "task");
  assert.equal(viewFor(s, null).card.big, "Da?");
  assert.throws(() => createGame("istinaizazov", { players: players(2), opts: { cats: ["Nema"] }, content, mode: "one", seed: 2 }));
});

test("istinaizazov: sadržaj je dovoljan i bez duplikata", () => {
  const items = CONTENT.istinaizazov.flatMap((c) => c.items);
  assert.ok(items.length >= 160);
  assert.ok(CONTENT.istinaizazov.length >= 4 && CONTENT.istinaizazov.length <= 6);
  const truths = items.filter((x) => x.kind === "istina").length;
  assert.ok(Math.abs(truths * 2 - items.length) <= items.length * 0.1);
  const texts = items.map((x) => x.text);
  assert.equal(new Set(texts).size, texts.length);
  assert.ok(items.every((x) => cleanItem(x)));
});
