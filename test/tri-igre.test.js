import test from "node:test";
import assert from "node:assert/strict";
import { createGame, applyAction, viewFor } from "../shared/runner.js";
import { CONTENT, withCustom } from "../shared/content/index.js";
import { parseNumber, formatNumber } from "../shared/games/procena.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));

test("procena: broj prihvata razmake i zareze, nevažeći unos je null", () => {
  assert.equal(parseNumber("8 849"), 8849);
  assert.equal(parseNumber("42.195"), 42195);
  assert.equal(parseNumber("42,195"), 42195);
  assert.equal(parseNumber("1.000.000"), 1000000);
  assert.equal(parseNumber("3,5"), 3.5);
  assert.equal(parseNumber("0,500"), 0.5);
  assert.equal(parseNumber("1.234,5"), 1234.5);
  assert.equal(parseNumber(" 1969 "), 1969);
  for (const bad of ["", "abc", "12a", "1..2", "1,2,3", null, undefined]) assert.equal(parseNumber(bad), null);
  for (const n of [42195, 3.25, 1969, 384400, -12345.5]) assert.equal(parseNumber(formatNumber(n)), n);
});

test("procena: najbliži dobija 2, tačan pogodak 4, nevažeći bez poena", () => {
  const content = { ...CONTENT, procena: [{ name: "T", items: [{ text: "Koliko?", answer: 100 }] }] };
  const s = createGame("procena", { players: players(3), opts: { rounds: 3 }, content, mode: "multi", seed: 1 });
  assert.equal(s.questions.length, 1);
  applyAction(s, "p0", { type: "write", values: ["100"] }, true);
  applyAction(s, "p1", { type: "write", values: ["99"] }, false);
  applyAction(s, "p2", { type: "write", values: ["sto"] }, false);
  assert.equal(s.phase, "reveal");
  assert.deepEqual(s.points, { p0: 4, p1: 0, p2: 0 });
  const v = viewFor(s, null);
  assert.equal(v.big, "100");
  assert.ok(v.list.find((r) => r.pid === "p2").text.includes("bez odgovora"));
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.over, true);
});

test("procena: nerešeno daje poene svima najbližima", () => {
  const content = { ...CONTENT, procena: [{ name: "T", items: [{ text: "Koliko?", answer: 10 }] }] };
  const s = createGame("procena", { players: players(3), opts: {}, content, mode: "one", seed: 2 });
  applyAction(s, "p0", { type: "write", values: ["8"] }, true);
  applyAction(s, "p1", { type: "write", values: ["12"] }, true);
  applyAction(s, "p2", { type: "write", values: ["50"] }, true);
  assert.deepEqual(s.points, { p0: 2, p1: 2, p2: 0 });
});

test("ovoilionu: poen za pogođenu većinu, nerešeno bez poena", () => {
  const content = { ...CONTENT, ovoilionu: [{ name: "T", items: [["A", "B"], ["C", "D"]] }] };
  const s = createGame("ovoilionu", { players: players(3), opts: { rounds: 5, guess: true }, content, mode: "multi", seed: 3 });
  assert.equal(s.prompts.length, 2);
  const v = viewFor(s, "p0");
  assert.equal(v.phase, "dilema");
  assert.ok(v.guess);
  assert.throws(() => applyAction(s, "p0", { type: "dilema", choice: "a" }, true));
  applyAction(s, "p0", { type: "dilema", choice: "a", guess: "a" }, true);
  applyAction(s, "p1", { type: "dilema", choice: "a", guess: "b" }, false);
  applyAction(s, "p2", { type: "dilema", choice: "b", guess: "a" }, false);
  assert.deepEqual(s.points, { p0: 1, p1: 0, p2: 1 });
  applyAction(s, "p0", { type: "next" }, true);
  applyAction(s, "p0", { type: "dilema", choice: "a", guess: "a" }, true);
  applyAction(s, "p1", { type: "dilema", choice: "b", guess: "a" }, false);
  applyAction(s, "p0", { type: "force" }, true);
  assert.equal(s.history[1].majority, null);
  assert.deepEqual(s.points, { p0: 1, p1: 0, p2: 1 });
});

test("ovoilionu: anonimno ne otkriva imena", () => {
  const content = { ...CONTENT, ovoilionu: [{ name: "T", items: [["A", "B"]] }] };
  const s = createGame("ovoilionu", { players: players(2), opts: { anon: true, guess: false }, content, mode: "multi", seed: 4 });
  assert.equal(viewFor(s, "p0").guess, null);
  applyAction(s, "p0", { type: "dilema", choice: "a" }, true);
  applyAction(s, "p1", { type: "dilema", choice: "b" }, false);
  const v = viewFor(s, "p1");
  assert.ok(v.list.every((r) => !String(r.text ?? "").includes("I0") && !String(r.text ?? "").includes("I1")));
});

test("nikadnisam: ko jeste gubi prst, igra staje kad neko ostane bez prstiju", () => {
  const content = { ...CONTENT, nikadnisam: [{ name: "T", items: Array.from({ length: 10 }, (_, i) => `Nikad nisam ${i}.`) }] };
  const s = createGame("nikadnisam", { players: players(3), opts: { lives: 3 }, content, mode: "one", seed: 5 });
  for (let r = 0; r < 3; r++) {
    applyAction(s, "p0", { type: "dilema", choice: "jesam" }, true);
    applyAction(s, "p1", { type: "dilema", choice: r === 0 ? "jesam" : "nisam" }, true);
    applyAction(s, "p2", { type: "dilema", choice: "nisam" }, true);
    assert.equal(s.phase, "reveal");
    applyAction(s, null, { type: "next" }, true);
  }
  assert.equal(s.over, true);
  assert.deepEqual(s.fingers, { p0: 0, p1: 2, p2: 3 });
  assert.deepEqual(s.result.winners, ["p2"]);
});

test("svoje kategorije: loše stavke se preskaču", () => {
  const custom = {
    procena: [{ name: "Moje", items: ["bez broja", { text: "Koliko?", answer: "1.500" }, { text: "", answer: 3 }] }],
    ovoilionu: [{ name: "Moje", items: ["samo tekst", ["X", "Y"], ["Z"]] }],
    nikadnisam: [{ name: "Moje", items: [42, "Nikad nisam letela."] }],
  };
  const content = withCustom(CONTENT, custom);
  const a = createGame("procena", { players: players(2), opts: { cats: ["Moje"] }, content, mode: "one", seed: 6 });
  assert.deepEqual(a.questions.map((q) => q.answer), [1500]);
  const b = createGame("ovoilionu", { players: players(2), opts: { cats: ["Moje"] }, content, mode: "one", seed: 6 });
  assert.equal(b.prompts.length, 1);
  const c = createGame("nikadnisam", { players: players(2), opts: { cats: ["Moje"] }, content, mode: "one", seed: 6 });
  assert.deepEqual(c.prompts, ["Nikad nisam letela."]);
  assert.throws(() => createGame("ovoilionu", { players: players(2), opts: { cats: ["Nema"] }, content, mode: "one", seed: 6 }));
});

test("sadržaj: dovoljno stavki i bez duplikata", () => {
  const count = (k) => CONTENT[k].reduce((n, c) => n + c.items.length, 0);
  for (const k of ["procena", "ovoilionu", "nikadnisam"]) {
    assert.ok(CONTENT[k].length >= 4, k);
    assert.ok(count(k) >= 80, k);
    const keys = CONTENT[k].flatMap((c) => c.items.map((x) => JSON.stringify(typeof x === "object" && !Array.isArray(x) ? x.text : x)));
    assert.equal(new Set(keys).size, keys.length, `${k} duplikati`);
  }
});
