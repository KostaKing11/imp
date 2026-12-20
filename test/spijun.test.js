import test from "node:test";
import assert from "node:assert/strict";
import { createGame, applyAction, viewFor, dropPlayer, gameById } from "../shared/runner.js";
import { CONTENT } from "../shared/content/index.js";
import { makeRng, pick } from "../shared/kit.js";
import { botAction } from "./bot.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `I${i}`, color: "#fff" }));

function toVote(s) {
  for (const pid of [...s.waiting]) applyAction(s, pid, { type: "ready" }, pid === "p0");
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.phase, "vote");
}

function voteAll(s, target) {
  for (const pid of [...s.waiting]) {
    const choice = pid === target ? s.players.find((p) => p.id !== target).id : target;
    applyAction(s, pid, { type: "pick", choice }, pid === "p0");
  }
}

test("spijun: sadržaj ima 45+ lokacija, 7-8 uloga i bez duplikata", () => {
  const places = CONTENT.spijun.flatMap((c) => c.items.map((i) => i.place));
  assert.ok(CONTENT.spijun.length >= 4 && CONTENT.spijun.length <= 5);
  assert.ok(places.length >= 45);
  assert.equal(new Set(places).size, places.length);
  for (const c of CONTENT.spijun) for (const i of c.items) assert.ok(i.roles.length >= 7 && i.roles.length <= 8, i.place);
});

test("spijun: karte, špijun ne vidi lokaciju, ostali vide lokaciju i ulogu", () => {
  const s = createGame("spijun", { players: players(5), opts: {}, content: CONTENT, mode: "multi", seed: 4 });
  const r = s.rounds[0];
  assert.equal(r.spies.length, 1);
  for (const p of s.players) {
    const v = viewFor(s, p.id);
    if (r.spies.includes(p.id)) {
      assert.equal(v.card.big, "ŠPIJUN");
      assert.ok(!JSON.stringify(v).includes(r.place));
    } else {
      assert.equal(v.card.big, r.place);
      assert.ok(v.card.sub.includes(r.roles[p.id]));
    }
  }
});

test("spijun: ponuđene lokacije su iz iste kategorije i sadrže pravu", () => {
  for (let seed = 1; seed < 30; seed++) {
    const s = createGame("spijun", { players: players(4), opts: {}, content: CONTENT, mode: "one", seed });
    const r = s.rounds[0];
    const cat = CONTENT.spijun.find((c) => c.items.some((i) => i.place === r.place));
    assert.equal(r.choices.length, 12);
    assert.ok(r.choices.includes(r.place));
    assert.equal(new Set(r.choices).size, 12);
    for (const c of r.choices) assert.ok(cat.items.some((i) => i.place === c));
  }
});

test("spijun: male kategorije se dopune iz drugih", () => {
  const content = { ...CONTENT, spijun: [{ name: "A", items: [{ place: "X", roles: ["a"] }, { place: "Y", roles: ["b"] }] }, { name: "B", items: [{ place: "Z", roles: [] }, "W"] }] };
  const s = createGame("spijun", { players: players(3), opts: { cats: ["A"] }, content, mode: "one", seed: 3 });
  assert.deepEqual([...s.rounds[0].choices].sort(), ["X", "Y"]);
  const t = createGame("spijun", { players: players(3), opts: {}, content, mode: "one", seed: 3 });
  assert.equal(t.rounds[0].choices.length, 4);
});

test("spijun: neuhvaćen špijun dobija 2", () => {
  const s = createGame("spijun", { players: players(4), opts: {}, content: CONTENT, mode: "multi", seed: 11 });
  const spy = s.rounds[0].spies[0];
  const innocent = s.players.find((p) => p.id !== spy).id;
  toVote(s);
  voteAll(s, innocent);
  assert.equal(s.over, true);
  assert.equal(s.points[spy], 2);
  assert.equal(Object.values(s.points).reduce((a, b) => a + b, 0), 2);
  assert.equal(s.result.tone, "lose");
});

test("spijun: uhvaćen špijun koji pogodi lokaciju dobija 2", () => {
  const s = createGame("spijun", { players: players(4), opts: {}, content: CONTENT, mode: "multi", seed: 12 });
  const r = s.rounds[0];
  const spy = r.spies[0];
  toVote(s);
  voteAll(s, spy);
  assert.equal(s.phase, "guess");
  assert.deepEqual(s.waiting, [spy]);
  const v = viewFor(s, spy);
  assert.equal(v.options.length, 12);
  applyAction(s, spy, { type: "pick", choice: String(r.choices.indexOf(r.place)) }, false);
  assert.equal(s.over, true);
  assert.equal(s.points[spy], 2);
  assert.match(s.result.title, /^Špijun .+ je pogodio lokaciju$/);
});

test("spijun: uhvaćen špijun koji promaši daje svima ostalima po 1", () => {
  const s = createGame("spijun", { players: players(5), opts: {}, content: CONTENT, mode: "one", seed: 13 });
  const r = s.rounds[0];
  const spy = r.spies[0];
  for (const pid of [...s.waiting]) applyAction(s, pid, { type: "ready" }, true);
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(viewFor(s, null).group, true);
  applyAction(s, "p0", { type: "pick", choice: spy }, true);
  assert.equal(s.phase, "guess");
  const wrong = r.choices.findIndex((c) => c !== r.place);
  applyAction(s, spy, { type: "pick", choice: String(wrong) }, true);
  assert.equal(s.points[spy], 0);
  for (const p of s.players) if (p.id !== spy) assert.equal(s.points[p.id], 1);
  assert.equal(s.result.tone, "win");
});

test("spijun: domaćin preskoči pogađanje, špijun gubi", () => {
  const s = createGame("spijun", { players: players(3), opts: {}, content: CONTENT, mode: "one", seed: 14 });
  const spy = s.rounds[0].spies[0];
  for (const pid of [...s.waiting]) applyAction(s, pid, { type: "ready" }, true);
  applyAction(s, "p0", { type: "next" }, true);
  applyAction(s, "p0", { type: "pick", choice: spy }, true);
  applyAction(s, null, { type: "force" }, true);
  assert.equal(s.over, true);
  assert.equal(s.points[spy], 0);
});

test("spijun: dva špijuna tek od 7 igrača", () => {
  const few = createGame("spijun", { players: players(6), opts: { twoSpies: true }, content: CONTENT, mode: "multi", seed: 5 });
  assert.equal(few.rounds[0].spies.length, 1);
  const many = createGame("spijun", { players: players(7), opts: { twoSpies: true }, content: CONTENT, mode: "multi", seed: 5 });
  const r = many.rounds[0];
  assert.equal(r.spies.length, 2);
  toVote(many);
  voteAll(many, many.players.find((p) => !r.spies.includes(p.id)).id);
  for (const spy of r.spies) assert.equal(many.points[spy], 2);
});

test("spijun: više rundi se igra do kraja, sa tabelom", () => {
  const game = gameById("spijun");
  for (const mode of ["one", "multi"]) {
    for (const rounds of [3, 5]) {
      for (let seed = 1; seed <= 20; seed++) {
        const rng = makeRng(seed);
        const s = createGame("spijun", { players: players(7), opts: { rounds, twoSpies: seed % 2 === 0 }, content: CONTENT, mode, seed });
        assert.equal(s.rounds.length, rounds);
        assert.equal(new Set(s.rounds.map((r) => r.place)).size, rounds);
        let reveals = 0;
        let steps = 0;
        while (!s.over) {
          assert.ok(steps++ < 600);
          if (s.phase === "reveal") reveals++;
          if (mode === "multi" && s.waiting.length > 1 && rng() < 0.05) {
            dropPlayer(s, s.waiting[0]);
            continue;
          }
          if (s.waiting.length) {
            const pid = pick(rng, s.waiting);
            applyAction(s, pid, botAction(game, viewFor(s, pid), rng), mode === "one");
          } else applyAction(s, "p0", botAction(game, viewFor(s, null), rng), true);
        }
        assert.equal(reveals, rounds);
        assert.ok(s.result.title.startsWith("Pobeda") || s.result.title === "Nerešeno na vrhu");
        const total = s.rounds.reduce((n, r) => n + r.outcome.winners.length * (r.outcome.spyWins ? 2 : 1), 0);
        assert.equal(Object.values(s.points).reduce((a, b) => a + b, 0), total);
      }
    }
  }
});
