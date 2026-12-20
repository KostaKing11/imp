import test from "node:test";
import assert from "node:assert/strict";
import { createGame, applyAction, viewFor } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";
import { cancelledClues, checkGuess } from "../shared/games/jednarec.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));

test("jednarec: sadržaj ima dovoljno reči bez duplikata", () => {
  const all = CONTENT.jednarec.flatMap((c) => c.items);
  assert.ok(CONTENT.jednarec.length >= 6 && CONTENT.jednarec.length <= 8);
  assert.ok(all.length >= 260, `samo ${all.length}`);
  const keys = all.map((w) => w.toLowerCase());
  assert.equal(new Set(keys).size, keys.length, keys.filter((k, i) => keys.indexOf(k) !== i).join(", "));
});

test("jednarec: isti, slični i zabranjeni tragovi se poništavaju", () => {
  const out = cancelledClues("Sunce", { a: "Leto", b: "leto", c: "Žuto", d: "zuto", e: "Plaža", f: "suncokret", g: "SUNCE", h: "toplo", i: "Toplota" });
  assert.deepEqual(out.sort(), ["a", "b", "c", "d", "f", "g"]);
  assert.deepEqual(cancelledClues("More", { a: "plaža", b: "plaze", c: "talasi", d: "talas" }).sort(), ["a", "b", "c", "d"]);
  assert.deepEqual(cancelledClues("Ajfelova kula", { a: "kula", b: "Pariz", c: "toranj" }), ["a"]);
  assert.deepEqual(cancelledClues("Sladoled", { a: "slad", b: "hladno", c: "kornet" }), ["a"]);
  assert.deepEqual(cancelledClues("Pas", { a: "kost", b: "maca", c: "humor" }), []);
  assert.deepEqual(cancelledClues("Pingvin", { a: "Antarktik", b: "Antartik" }).sort(), ["a", "b"]);
});

test("jednarec: provera odgovora prašta padeže i sitne greške", () => {
  assert.equal(checkGuess("sunce", "Sunce"), "yes");
  assert.equal(checkGuess("ČOKOLADA", "Čokolada"), "yes");
  assert.equal(checkGuess("cokolada", "Čokolada"), "yes");
  assert.equal(checkGuess("čokolade", "Čokolada"), "yes");
  assert.equal(checkGuess("pingivn", "Pingvin"), "close");
  assert.equal(checkGuess("pingvn", "Pingvin"), "yes");
  assert.equal(checkGuess("kula", "Ajfelova kula"), "close");
  assert.equal(checkGuess("hari poter", "Hari Poter"), "yes");
  assert.equal(checkGuess("Мачка", "Mačka"), "yes");
  assert.equal(checkGuess("pas", "Mačka"), "no");
  assert.equal(checkGuess("", "Mačka"), "no");
});

function setup(opts = {}) {
  const content = { ...CONTENT, jednarec: [{ name: "T", items: ["Sunce", "Pingvin", "Čokolada", "Mačka"] }] };
  return createGame("jednarec", { players: players(4), opts, content, mode: "multi", seed: 5 });
}

test("jednarec: tok runde, pogađač ne vidi reč ni poništene tragove", () => {
  const s = setup({ rounds: 8 });
  assert.equal(s.rounds.length, 8);
  const r = s.rounds[0];
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.phase, "clue");
  assert.ok(!s.waiting.includes(r.guesser));
  const gv = viewFor(s, r.guesser);
  assert.ok(!JSON.stringify(gv).includes(r.word));
  const [a, b, c] = s.waiting;
  assert.throws(() => applyAction(s, a, { type: "write", values: ["dve reči"] }, false));
  applyAction(s, a, { type: "write", values: ["zzzisto"] }, false);
  applyAction(s, b, { type: "write", values: ["ZZZISTO"] }, false);
  applyAction(s, c, { type: "write", values: ["qqqtrag"] }, false);
  assert.equal(s.phase, "guess");
  const v = viewFor(s, r.guesser);
  assert.equal(v.card.big, "qqqtrag");
  assert.equal(v.card.sub, "Poništeno: 2");
  applyAction(s, r.guesser, { type: "write", values: [r.word.toLowerCase()] }, false);
  assert.equal(s.phase, "reveal");
  assert.equal(s.score, 1);
  const rv = viewFor(s, null);
  assert.equal(rv.list.filter((x) => x.tag === "poništeno").length, 2);
  assert.equal(s.points.p0, 1);
});

test("jednarec: skoro tačan odgovor potvrđuje domaćin, promašaj je nula", () => {
  const s = setup();
  assert.equal(s.rounds.length, 4);
  s.rounds[0].word = "Pingvin";
  applyAction(s, "p0", { type: "next" }, true);
  for (const pid of [...s.waiting]) applyAction(s, pid, { type: "write", values: [`trag${pid}`] }, false);
  applyAction(s, s.rounds[0].guesser, { type: "write", values: ["pingivn"] }, false);
  assert.equal(s.phase, "check");
  assert.equal(viewFor(s, null).group, true);
  assert.throws(() => applyAction(s, "p1", { type: "pick", choice: "da" }, false));
  applyAction(s, "p0", { type: "pick", choice: "da" }, true);
  assert.equal(s.score, 1);
  applyAction(s, "p0", { type: "next" }, true);
  s.rounds[1].word = "Mačka";
  applyAction(s, "p0", { type: "next" }, true);
  for (const pid of [...s.waiting]) applyAction(s, pid, { type: "write", values: [`trag${pid}`] }, false);
  applyAction(s, s.rounds[1].guesser, { type: "write", values: ["kuca"] }, false);
  assert.equal(s.phase, "reveal");
  assert.equal(s.score, 1);
  for (let i = 2; i < 4; i++) {
    applyAction(s, "p0", { type: "next" }, true);
    applyAction(s, "p0", { type: "next" }, true);
    applyAction(s, "p0", { type: "force" }, true);
    applyAction(s, "p0", { type: "force" }, true);
  }
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.over, true);
  const end = viewFor(s, null);
  assert.equal(end.title, "1 od 4");
  assert.equal(end.list.length, 4);
});

test("jednarec: pogađači se smenjuju", () => {
  const s = setup();
  assert.equal(new Set(s.rounds.map((r) => r.guesser)).size, 4);
});
