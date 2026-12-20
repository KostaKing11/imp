import test from "node:test";
import assert from "node:assert/strict";
import { CONTENT } from "../shared/content/index.js";
import { createGame, viewFor, applyAction } from "../shared/runner.js";
import { makeRng, freshItem, freshItems, freshOrder } from "../shared/kit.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));
const itemsOf = (v) => (v.length && v[0].items ? v.flatMap((c) => c.items) : v);
const keyOf = (x) => {
  if (typeof x === "string") return x.toLowerCase().trim();
  if (Array.isArray(x)) return x.map((s) => s.toLowerCase().trim()).sort().join("|");
  return (x.place ?? x.word ?? x.text).toLowerCase().trim();
};
const LISTS = Object.keys(CONTENT).filter((k) => k !== "geografija");

test("sadržaj: svaki spisak ima bar 200 stavki", () => {
  for (const k of LISTS) assert.ok(itemsOf(CONTENT[k]).length >= 200, `${k}: ${itemsOf(CONTENT[k]).length}`);
});

test("sadržaj: bez duplikata i praznih stavki", () => {
  const all = [];
  for (const k of LISTS) {
    const items = itemsOf(CONTENT[k]);
    const keys = items.map(keyOf);
    assert.ok(keys.every((x) => x.length > 0), k);
    const dupes = keys.filter((x, i) => keys.indexOf(x) !== i);
    all.push(...dupes.map((d) => `${k}: ${d}`));
  }
  assert.deepEqual(all, []);
});

test("sadržaj: oblik stavki odgovara igri", () => {
  for (const w of itemsOf(CONTENT.words)) assert.equal(w.hints.length, 5, w.word);
  for (const t of itemsOf(CONTENT.tabu)) assert.ok(t.taboo.length >= 3, t.word);
  for (const s of itemsOf(CONTENT.spijun)) assert.ok(s.roles.length >= 6, s.place);
  for (const p of itemsOf(CONTENT.procena)) assert.ok(Number.isFinite(p.answer), p.text);
  for (const k of ["pairs", "questions", "spectrums", "ovoilionu"]) for (const x of itemsOf(CONTENT[k])) assert.equal(x.length, 2, k);
  for (const x of itemsOf(CONTENT.istinaizazov)) assert.ok(["istina", "izazov"].includes(x.kind), x.text);
});

test("ne ponavlja se dok se ceo spisak ne potroši", () => {
  const items = Array.from({ length: 50 }, (_, i) => `s${i}`);
  const used = [];
  const rng = makeRng(5);
  const first = Array.from({ length: 50 }, () => freshItem(rng, items, used, (x) => x));
  assert.equal(new Set(first).size, 50);
  const next = freshItems(rng, items, used, 10, (x) => x);
  assert.equal(new Set(next).size, 10);
  assert.ok(next.every((x) => !first.slice(-16).includes(x)));
});

test("redosled stavlja neviđeno napred, a najstarije viđeno pre novijeg", () => {
  const items = ["a", "b", "c", "d"];
  const order = freshOrder(makeRng(1), items, ["c", "a"]);
  assert.deepEqual(order.slice(0, 2).sort(), ["b", "d"]);
  assert.deepEqual(order.slice(2), ["c", "a"]);
});

test("Ko sam ja?: likovi se ne ponavljaju kroz mnogo partija na jednom telefonu", () => {
  const memory = {};
  const seen = new Set();
  const total = itemsOf(CONTENT.kosamja).length;
  let shown = 0;
  for (let game = 0; game < 12 && shown < total - 40; game++) {
    const s = createGame("kosamja", { players: players(3), opts: { rounds: 2 }, content: CONTENT, memory, mode: "one", seed: 100 + game });
    while (!s.over) {
      const v = viewFor(s, null);
      if (v.phase === "forehead") {
        for (let i = 0; i < 6; i++) {
          const cur = viewFor(s, null);
          assert.ok(!seen.has(cur.char), `ponovljeno: ${cur.char}`);
          seen.add(cur.char);
          shown++;
          applyAction(s, null, { type: i % 2 ? "skip" : "hit", card: cur.card }, true);
        }
        const cur = viewFor(s, null);
        assert.ok(!seen.has(cur.char), `ponovljeno: ${cur.char}`);
        seen.add(cur.char);
        shown++;
        applyAction(s, null, { type: "timeup" }, true);
      } else applyAction(s, null, { type: "next" }, true);
    }
  }
  assert.ok(shown > 200);
});

test("Na čelu i Pantomima pamte samo stvarno prikazane reči", () => {
  const memory = {};
  const s = createGame("nacelu", { players: players(2), opts: { rounds: 1 }, content: CONTENT, memory, mode: "one", seed: 4 });
  assert.equal((memory.used ?? []).length, 0);
  while (!s.over) {
    const v = viewFor(s, null);
    if (v.phase === "head" || v.deck) applyAction(s, null, { type: "done", results: [{ i: 0, ok: true }, { i: 1, ok: false }, { i: 2, ok: true }] }, true);
    else applyAction(s, null, { type: "next" }, true);
  }
  assert.ok(memory.used.length >= 3 && memory.used.length <= 12, String(memory.used.length));
});

test("Istina ili izazov pamti izvučene zadatke između partija", () => {
  const memory = {};
  const seen = new Set();
  for (let g = 0; g < 4; g++) {
    const s = createGame("istinaizazov", { players: players(3), opts: { rounds: 3 }, content: CONTENT, memory, mode: "one", seed: 30 + g });
    let guard = 0;
    while (!s.over && guard++ < 200) {
      const v = viewFor(s, null);
      if (s.phase === "choose") applyAction(s, v.waiting[0], { type: "dilema", choice: g % 2 ? "izazov" : "istina" }, true);
      else if (s.phase === "task") {
        const t = s.turns[s.index].text;
        assert.ok(!seen.has(t), `ponovljeno: ${t}`);
        seen.add(t);
        applyAction(s, null, { type: "pick", choice: "done" }, true);
      } else applyAction(s, null, { type: "next" }, true);
    }
  }
  assert.ok(seen.size >= 30);
});
