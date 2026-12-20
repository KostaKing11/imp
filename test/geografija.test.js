import test from "node:test";
import assert from "node:assert/strict";
import { createGame, applyAction, viewFor } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";
import { validAnswer, scoreCategory, firstLetter } from "../shared/games/geografija.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));

test("geografija: pravilo slova", () => {
  assert.ok(validAnswer("B", "Brazil"));
  assert.ok(validAnswer("B", "  beograd"));
  assert.ok(!validAnswer("B", "Argentina"));
  assert.ok(!validAnswer("B", "B"));
  assert.ok(validAnswer("Č", "Čačak"));
  assert.ok(validAnswer("Č", "Cacak"));
  assert.ok(!validAnswer("C", "Čačak"));
  assert.ok(validAnswer("C", "Crna Gora"));
  assert.ok(!validAnswer("Č", "Ćuprija"));
  assert.ok(validAnswer("Š", "Sabac"));
  assert.ok(!validAnswer("S", "Šabac"));
  assert.ok(validAnswer("Z", "Zambija"));
  assert.ok(!validAnswer("N", "Njujork"));
  assert.ok(!validAnswer("L", "Ljubljana"));
  assert.ok(!validAnswer("D", "Džakarta"));
  assert.ok(!validAnswer("D", "Đakovica"));
  assert.ok(validAnswer("B", "Београд"));
  assert.equal(firstLetter("„Njegoš“"), "nj");
});

test("geografija: 20 za jedinog, 10 za jedinstven, 5 za isti", () => {
  assert.deepEqual(scoreCategory("B", { a: "Brazil", b: "", c: "Argentina" }), { a: 20, b: 0, c: 0 });
  assert.deepEqual(scoreCategory("B", { a: "Brazil", b: "brazil", c: "Belgija", d: "Bugarska" }), { a: 5, b: 5, c: 10, d: 10 });
  assert.deepEqual(scoreCategory("B", { a: "Brazil", b: "Brazl", c: "Kina" }), { a: 5, b: 5, c: 0 });
  assert.deepEqual(scoreCategory("Č", { a: "Čad", b: "Cad", c: "Češka" }), { a: 5, b: 5, c: 10 });
  assert.deepEqual(scoreCategory("A", { a: "", b: "" }), { a: 0, b: 0 });
});

test("geografija: runda, pregled po kategorijama, prazna polja i kraj", () => {
  const s = createGame("geografija", { players: players(3), opts: { rounds: 3 }, content: CONTENT, mode: "multi", seed: 9 });
  assert.equal(s.letters.length, 3);
  assert.equal(new Set(s.letters).size, 3);
  assert.equal(s.cats.length, 6);
  const v = viewFor(s, "p0");
  assert.equal(v.fields.length, 6);
  assert.equal(v.fields[0].label, "Država");
  const L = s.letters[0];
  applyAction(s, "p0", { type: "write", values: [`${L}aaa`, `${L}bbb`, "", "", "", ""] }, true);
  applyAction(s, "p1", { type: "write", values: [`${L}aaa`] }, false);
  applyAction(s, "p0", { type: "force" }, true);
  assert.equal(s.phase, "pregled");
  assert.deepEqual(s.points, { p0: 25, p1: 5, p2: 0 });
  const p = viewFor(s, null);
  assert.equal(p.big, "Država");
  assert.equal(p.list.length, 3);
  assert.equal(p.list.find((r) => r.pid === "p0").tag, "+5");
  for (let i = 0; i < 6; i++) applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.phase, "tabela");
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.phase, "write");
  for (let r = 1; r < 3; r++) {
    applyAction(s, "p0", { type: "force" }, true);
    while (s.phase === "pregled" || s.phase === "tabela") applyAction(s, "p0", { type: "next" }, true);
  }
  assert.equal(s.over, true);
  assert.equal(viewFor(s, null).title, "Pobeda: I0");
});

test("geografija: svih 8 kategorija", () => {
  const s = createGame("geografija", { players: players(2), opts: { set: "sve", rounds: 8 }, content: CONTENT, mode: "one", seed: 1 });
  assert.equal(s.cats.length, 8);
  assert.equal(new Set(s.letters).size, 8);
});
