import test from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../shared/runner.js";
import { CONTENT, withCustom } from "../shared/content/index.js";
import { freshItems, makeRng } from "../shared/kit.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Igrač ${i + 1}`, color: "#fff" }));

test("freshItems: no repeats inside one pick while items last", () => {
  const items = ["a", "b", "c", "d", "e", "f"];
  const used = [];
  for (let seed = 1; seed < 200; seed++) {
    const out = freshItems(makeRng(seed), items, used, 6, (x) => x);
    assert.equal(new Set(out).size, 6);
  }
  const more = freshItems(makeRng(7), items, [], 9, (x) => x);
  assert.equal(more.length, 9);
  assert.equal(new Set(more.slice(0, 6)).size, 6);
});

test("round prompts do not repeat inside one game", () => {
  const cases = [
    ["skala", "spectrums", (s) => s.rounds.map((r) => `${r.left}|${r.right}`), { rounds: 2 }, 3],
    ["kobipre", "kobipre", (s) => s.prompts, { rounds: 5 }, 3],
    ["odgovori", "odgovori", (s) => s.rounds.map((r) => r.prompt), { rounds: 5 }, 3],
  ];
  for (const [id, source, list, opts, n] of cases) {
    const items = Array.from({ length: 6 }, (_, i) => (source === "spectrums" ? [`L${i}`, `R${i}`] : `Stavka ${i}`));
    const content = withCustom(CONTENT, { [source]: [{ name: "Moja", items }] });
    const memory = {};
    for (let seed = 1; seed <= 40; seed++) {
      const s = createGame(id, { players: players(n), opts: { ...opts, cats: ["Moja"] }, content, memory, mode: "one", seed });
      const got = list(s);
      assert.equal(new Set(got).size, got.length, `${id} seed ${seed}: ${got.join(", ")}`);
    }
  }
});
