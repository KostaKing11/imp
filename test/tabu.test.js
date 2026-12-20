import test from "node:test";
import assert from "node:assert/strict";
import { createGame, applyAction, viewFor } from "../shared/runner.js";
import { CONTENT, withCustom } from "../shared/content/index.js";
import { readTabu, turnGain, pointsText, cleanCard } from "../shared/games/tabu.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));

test("tabu: pogođeno +1, tabu -1, preskakanje ograničeno", () => {
  const deck = ["a", "b", "c", "d", "e", "f"];
  const r = readTabu(deck, [
    { i: 0, r: "hit" },
    { i: 1, r: "tabu" },
    { i: 2, r: "skip" },
    { i: 3, r: "skip" },
    { i: 4, r: "hit" },
    { i: 4, r: "hit" },
    { i: 9, r: "hit" },
    { i: 5, r: "nešto" },
  ], 1);
  assert.deepEqual(r, { hits: ["a", "e"], tabus: ["b"], skips: ["c"] });
  assert.equal(turnGain(r), 1);
  assert.equal(turnGain({ hits: [], tabus: ["x", "y"] }), -2);
  assert.deepEqual(readTabu(deck, "loše"), { hits: [], tabus: [], skips: [] });
});

test("tabu: poeni idu timu i igraču, rezultat ima pobednika", () => {
  const s = createGame("tabu", { players: players(4), opts: { rounds: 1 }, content: CONTENT, mode: "one", seed: 3 });
  assert.equal(s.phase, "timovi");
  applyAction(s, null, { type: "next" }, true);
  assert.equal(s.phase, "tabu");
  const v = viewFor(s, null);
  assert.equal(v.deck[0].taboo.length, 5);
  assert.ok(v.deck.every((c) => typeof c.word === "string"));
  const first = s.turns[0];
  applyAction(s, null, { type: "done", results: [{ i: 0, r: "hit" }, { i: 1, r: "hit" }, { i: 2, r: "tabu" }] }, true);
  assert.equal(s.teams[first.team].score, 1);
  assert.equal(s.points[first.pid], 1);
  assert.equal(viewFor(s, null).big, "+1");
  applyAction(s, null, { type: "next" }, true);
  const second = s.turns[1];
  assert.notEqual(second.team, first.team);
  const shown = viewFor(s, null).deck[0].word;
  assert.ok(!first.hits.includes(shown) && !first.tabus.includes(shown));
  applyAction(s, null, { type: "done", results: [{ i: 0, r: "tabu" }] }, true);
  assert.equal(s.teams[second.team].score, -1);
  while (!s.over) applyAction(s, null, s.phase === "tabu" ? { type: "done", results: [] } : { type: "next" }, true);
  const end = viewFor(s, null);
  assert.equal(end.phase, "result");
  assert.equal(end.title, `Pobeda: ${s.teams[first.team].name}`);
  assert.deepEqual(end.winners.sort(), [...s.teams[first.team].members].sort());
});

test("tabu: sadržaj je dovoljan, bez duplikata, po pet zabranjenih reči", () => {
  const items = CONTENT.tabu.flatMap((c) => c.items);
  assert.ok(items.length >= 220);
  assert.ok(CONTENT.tabu.length >= 7 && CONTENT.tabu.length <= 9);
  const words = items.map((x) => x.word.toLowerCase());
  assert.equal(new Set(words).size, words.length);
  for (const x of items) {
    assert.equal(x.taboo.length, 5, x.word);
    assert.equal(new Set(x.taboo.map((w) => w.toLowerCase())).size, 5, x.word);
    assert.ok(!x.taboo.some((w) => w.toLowerCase() === x.word.toLowerCase()), x.word);
  }
});

test("tabu: svoje kategorije, loše stavke se preskaču", () => {
  assert.equal(cleanCard("tekst"), null);
  assert.deepEqual(cleanCard({ word: " Kišobran ", hints: ["kiša", "", 3] }), { word: "Kišobran", taboo: ["kiša"] });
  const content = withCustom(CONTENT, { tabu: [{ name: "Moje", items: [{ word: "A", taboo: ["x"] }, { word: "" }, 7, { word: "B" }, { word: "C" }, { word: "D" }, { word: "E" }] }] });
  const s = createGame("tabu", { players: players(4), opts: { cats: ["Moje"] }, content, mode: "one", seed: 1 });
  assert.deepEqual(Object.keys(s.cards).sort(), ["A", "B", "C", "D", "E"]);
  assert.throws(() => createGame("tabu", { players: players(4), opts: { cats: ["Nema"] }, content, mode: "one", seed: 1 }));
  assert.throws(() => createGame("tabu", { players: players(4), opts: {}, content, mode: "multi", seed: 1 }));
});

test("tabu: tekst poena", () => {
  assert.equal(pointsText(1), "1 poen");
  assert.equal(pointsText(-1), "-1 poen");
  assert.equal(pointsText(3), "3 poena");
  assert.equal(pointsText(11), "11 poena");
  assert.equal(pointsText(21), "21 poen");
});
