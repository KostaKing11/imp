import test from "node:test";
import assert from "node:assert/strict";
import { CONTENT, addNewCategories, newCategories } from "../shared/content/index.js";
import { createGame } from "../shared/runner.js";
import { makeRng, mixedOrder, markUsed } from "../shared/kit.js";

const CATS = CONTENT.kosamja;
const OLD = ["Sport", "Muzika", "Internet", "Crtaći", "Filmovi i serije", "Igrice", "Iz škole", "Glumci"];
const plain = (s) => s.toLowerCase().replaceAll("đ", "dj").normalize("NFD").replace(/[^a-z0-9]/g, "");
const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));

test("Ko sam ja?: bar 1000 likova i bar 40 u svakoj kategoriji", () => {
  assert.ok(CATS.flatMap((c) => c.items).length >= 1000);
  for (const c of CATS) assert.ok(c.items.length >= 40, `${c.name}: ${c.items.length}`);
});

test("Ko sam ja?: nema istog lika dvaput ni kad se zanemare kvačice, razmaci i velika slova", () => {
  const seen = new Map();
  const dupes = [];
  for (const c of CATS) {
    for (const name of c.items) {
      const key = plain(name);
      assert.ok(key, name);
      if (seen.has(key)) dupes.push(`${name} (${c.name}) = ${seen.get(key)}`);
      seen.set(key, `${name} (${c.name})`);
    }
  }
  assert.deepEqual(dupes, []);
});

test("Ko sam ja?: imena su čista i dovoljno kratka", () => {
  for (const name of CATS.flatMap((c) => c.items)) {
    assert.equal(name, name.trim().replace(/\s+/g, " "));
    assert.ok(name.length <= 34, name);
    assert.ok(!/[;|]/.test(name), name);
  }
});

test("Ko sam ja?: velika kategorija ne zatrpa male i ista ne dolazi dvaput zaredom", () => {
  const count = Object.fromEntries(CATS.map((c) => [c.name, 0]));
  for (let seed = 1; seed <= 60; seed++) {
    const s = createGame("kosamja", { players: players(4), opts: {}, content: CONTENT, memory: {}, mode: "one", seed: seed * 7919 });
    s.deck.slice(0, 50).forEach((x, i, list) => {
      count[x.c]++;
      if (i) assert.notEqual(x.c, list[i - 1].c);
    });
  }
  const values = Object.values(count);
  assert.ok(Math.min(...values) >= 40, JSON.stringify(count));
  assert.ok(Math.max(...values) / Math.min(...values) < 3.5, JSON.stringify(count));
});

test("mešanje prođe ceo spisak pre ponavljanja, a posle ne vraća skoro viđene", () => {
  const groups = CATS.map((c) => c.items);
  const total = groups.flat().length;
  const used = [];
  const rng = makeRng(11);
  const shown = [];
  while (shown.length < total) {
    const next = mixedOrder(rng, groups, used).slice(0, Math.min(200, total - shown.length));
    markUsed(used, next);
    shown.push(...next);
  }
  assert.equal(new Set(shown).size, total);
  const again = mixedOrder(rng, groups, used).slice(0, 200);
  const recent = new Set(shown.slice(-Math.floor(total / 3)));
  assert.ok(again.every((x) => !recent.has(x)));
});

test("mešanje radi i sa jednom kategorijom i sa praznom", () => {
  const order = mixedOrder(makeRng(3), [["a", "b", "c"], []], ["a"]);
  assert.deepEqual(order.slice(0, 2).sort(), ["b", "c"]);
  assert.equal(order[2], "a");
});

test("sačuvan izbor kategorija dobija nove koje su izašle iz uključenih", () => {
  const all = CATS.map((c) => c.name);
  const full = addNewCategories("kosamja", OLD);
  assert.deepEqual(all.filter((n) => !full.includes(n)), []);
  const noSchool = addNewCategories("kosamja", OLD.filter((n) => n !== "Iz škole"));
  assert.ok(!noSchool.includes("Nauka") && !noSchool.includes("Stari vek"));
  assert.ok(noSchool.includes("MCU") && noSchool.includes("Anime"));
  assert.deepEqual(addNewCategories("kosamja", ["Sport", "Moje"]), ["Sport", "Moje"]);
  assert.deepEqual(addNewCategories("kosamja", OLD, newCategories("kosamja")), OLD);
});

test("svaka nova kategorija zna iz koje je stare izašla", () => {
  for (const c of CATS) if (!OLD.includes(c.name)) assert.ok(c.from?.length && c.from.every((x) => OLD.includes(x)), c.name);
});
