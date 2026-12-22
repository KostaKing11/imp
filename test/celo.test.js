import test from "node:test";
import assert from "node:assert/strict";
import { onForehead, gravity } from "../public/js/tilt.js";
import { createGame, viewFor, applyAction, GAMES } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";
import { favoriteWeights } from "../shared/kit.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Igrač ${i + 1}`, color: "#fff" }));

test("čelo: položen i uspravan telefon je na čelu", () => {
  for (const [b, g] of [[0, 90], [0, -90], [3, 88], [-4, -86], [180, 85], [-178, -80], [20, 75], [-25, 80]]) assert.ok(onForehead(b, g), `${b},${g}`);
});

test("čelo: ravan, nagnut ili uspravan po visini nije na čelu", () => {
  for (const [b, g] of [[0, 0], [10, 5], [90, 0], [60, 10], [0, 45], [30, 50], [-60, 40], [180, 0], [70, 60], [null, 90], [0, undefined]]) assert.ok(!onForehead(b, g), `${b},${g}`);
});

test("čelo: kad se igra uspravno, broji se uspravan telefon po visini", () => {
  assert.ok(onForehead(90, 0, false));
  assert.ok(onForehead(80, -10, false));
  assert.ok(!onForehead(0, 90, false));
  assert.ok(!onForehead(40, 0, false));
});

test("čelo: gravitacija je jedinični vektor", () => {
  for (const [b, g] of [[0, 0], [37, -61], [170, 12], [-90, 89]]) {
    const { x, y, z } = gravity(b, g);
    assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-9);
  }
});

test("pevaj i imitacija: telefon na čelu, svako pogađa jednom po krugu", () => {
  for (const id of ["pevaj", "imitacija"]) {
    const s = createGame(id, { players: players(3), opts: { rounds: 2 }, content: CONTENT, memory: {}, mode: "one", seed: 3 });
    const guessers = [];
    while (!s.over) {
      const v = viewFor(s, null);
      if (v.phase === "head") {
        guessers.push(v.guesser);
        assert.ok(v.deck.length >= 10);
        applyAction(s, null, { type: "done", results: [{ i: 0, ok: true }, { i: 1, ok: false }] }, true);
      } else applyAction(s, null, { type: "next" }, true);
    }
    assert.equal(guessers.length, 6);
    for (const p of s.players) assert.equal(guessers.filter((g) => g === p.id).length, 2);
    for (const p of s.players) assert.equal(s.points[p.id], 2);
  }
});

test("pevaj: svaka pesma ima naslov i po želji izvođača posle crte", () => {
  for (const song of CONTENT.pevaj.flatMap((c) => c.items)) {
    const parts = song.split(" – ");
    assert.ok(parts.length <= 2 && parts.every((x) => x.trim()), song);
    assert.ok(song.length <= 56, song);
  }
});

test("5 sekundi: uspeh je poen, svaki igrač dobija zadatak svakog kruga", () => {
  const s = createGame("petsekundi", { players: players(4), opts: { rounds: 2 }, content: CONTENT, memory: {}, mode: "one", seed: 7 });
  const tasks = new Set();
  let n = 0;
  while (!s.over) {
    const v = viewFor(s, null);
    if (v.phase === "rush") {
      assert.equal(v.seconds, 5);
      tasks.add(v.task);
      applyAction(s, null, { type: "judge", ok: v.who === "p1" }, true);
      n++;
    } else applyAction(s, null, { type: "next" }, true);
  }
  assert.equal(n, 8);
  assert.equal(tasks.size, 8);
  assert.equal(s.points.p1, 2);
  assert.equal(s.points.p0, 0);
  assert.deepEqual(viewFor(s, null).winners, ["p1"]);
});

test("5 sekundi: odluka mora biti da ili ne, samo domaćin", () => {
  const s = createGame("petsekundi", { players: players(2), opts: {}, content: CONTENT, memory: {}, mode: "one", seed: 1 });
  applyAction(s, null, { type: "next" }, true);
  assert.throws(() => applyAction(s, null, { type: "judge", ok: "da" }, true));
  assert.throws(() => applyAction(s, null, { type: "judge", ok: true }, false));
  applyAction(s, null, { type: "judge", ok: true }, true);
  assert.equal(s.phase, "ready");
});

test("nove igre su samo za jedan telefon", () => {
  for (const id of ["pevaj", "imitacija", "petsekundi"]) assert.ok(GAMES.find((g) => g.id === id).onePhoneOnly, id);
});

test("pevaj: W playlist ima najslušanije na početku i one češće dolaze prve", () => {
  const w = CONTENT.pevaj.find((c) => c.name === "W playlist");
  assert.ok(w && w.top > 0 && w.items.length > w.top);
  const top = new Set(w.items.slice(0, w.top));
  let firstTop = 0;
  const runs = 40;
  for (let seed = 1; seed <= runs; seed++) {
    const s = createGame("pevaj", { players: players(2), opts: { cats: ["W playlist"] }, content: CONTENT, memory: {}, mode: "one", seed });
    const share = s.pool.slice(0, 20).filter((x) => top.has(x)).length / 20;
    firstTop += share;
  }
  assert.ok(firstTop / runs > (w.top / w.items.length) * 2.5, String(firstTop / runs));
});

test("pevaj: bez W playliste nema prednosti ni za jednu pesmu", () => {
  const cats = CONTENT.pevaj.filter((c) => c.name !== "W playlist").map((c) => c.name);
  assert.equal(favoriteWeights(CONTENT.pevaj, cats).size, 0);
  assert.ok(favoriteWeights(CONTENT.pevaj, null).size > 0);
});
