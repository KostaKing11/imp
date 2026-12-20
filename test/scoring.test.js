import test from "node:test";
import assert from "node:assert/strict";
import { GAMES, createGame, applyAction, viewFor } from "../shared/runner.js";
import { SCORING, placeAward, matchAward, awardRule } from "../shared/scoring.js";
import { CONTENT } from "../shared/content/index.js";

const players = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Igrač ${i + 1}`, color: "#fff" }));
const ids = (n) => players(n).map((p) => p.id);

test("every game has a scoring kind and a rule text", () => {
  for (const g of GAMES) {
    assert.ok(SCORING[g.id], g.id);
    assert.ok(awardRule(g.id)?.length > 10, g.id);
  }
});

test("placeAward: 3/2/1 with four or more players", () => {
  assert.deepEqual(placeAward({ p0: 9, p1: 7, p2: 4, p3: 1, p4: 0 }, ids(5)), { p0: 3, p1: 2, p2: 1 });
});

test("placeAward: 2/1 with three players", () => {
  assert.deepEqual(placeAward({ p0: 2, p1: 5, p2: 1 }, ids(3)), { p1: 2, p0: 1 });
});

test("placeAward: ties share the place and push the next one down", () => {
  assert.deepEqual(placeAward({ p0: 6, p1: 6, p2: 3, p3: 1 }, ids(4)), { p0: 3, p1: 3, p2: 1 });
  assert.deepEqual(placeAward({ p0: 6, p1: 4, p2: 4, p3: 2 }, ids(4)), { p0: 3, p1: 2, p2: 2 });
});

test("placeAward: nothing for zero, everyone equal gets 1", () => {
  assert.deepEqual(placeAward({}, ids(4)), {});
  assert.deepEqual(placeAward({ p0: 2, p1: 2, p2: 2, p3: 2 }, ids(4)), { p0: 1, p1: 1, p2: 1, p3: 1 });
});

test("matchAward: rank games turn raw points into places", () => {
  const state = { game: "skala", over: true, players: players(5), points: { p0: 40, p1: 12, p2: 33, p3: 0, p4: 5 } };
  assert.deepEqual(matchAward(state), { p0: 3, p2: 2, p1: 1 });
});

test("matchAward: nothing before the game is over", () => {
  assert.deepEqual(matchAward({ game: "skala", over: false, players: players(4), points: { p0: 5 } }), {});
});

test("matchAward: team games give the winning team 2 each, a draw 1 each", () => {
  const teams = [
    { members: ["p0", "p1"], score: 7 },
    { members: ["p2", "p3"], score: 4 },
  ];
  const won = { game: "tabu", over: true, players: players(4), points: {}, teams, result: { winners: ["p0", "p1"] } };
  assert.deepEqual(matchAward(won), { p0: 2, p1: 2 });
  const draw = { ...won, teams: teams.map((t) => ({ ...t, score: 5 })), result: { winners: [] } };
  assert.deepEqual(matchAward(draw), { p0: 1, p1: 1, p2: 1, p3: 1 });
});

test("matchAward: co-op games give everyone 1 only on success", () => {
  const base = { game: "uskladi", over: true, players: players(4), points: {} };
  assert.deepEqual(matchAward({ ...base, result: { winners: ids(4) } }), { p0: 1, p1: 1, p2: 1, p3: 1 });
  assert.deepEqual(matchAward({ ...base, result: { winners: [] } }), {});
});

function playImp(roles, ejectedRole, guess) {
  const s = createGame("imp", { players: players(6), opts: { helper: true, jester: true, lastChance: true }, content: CONTENT, mode: "one", seed: 7 });
  for (const p of s.players) applyAction(s, p.id, { type: "ready" }, true);
  applyAction(s, "p0", { type: "next" }, true);
  const target = ejectedRole ? s.players.find((p) => s.roles[p.id] === ejectedRole).id : null;
  applyAction(s, "p0", { type: "pick", choice: target }, true);
  if (s.phase === "guess") applyAction(s, target, { type: "write", values: [guess ?? "xxx"] }, true);
  return s;
}

const byRole = (s, award) => Object.fromEntries(Object.entries(award).map(([pid, n]) => [`${s.roles[pid]}:${pid}`, n]));

test("IMP: imposter 2 and helper 1 when the imposter wins", () => {
  const s = playImp(null, "civil");
  const award = matchAward(s);
  for (const [pid, role] of Object.entries(s.roles)) {
    const want = role === "imposter" ? 2 : role === "helper" ? 1 : undefined;
    assert.equal(award[pid], want, JSON.stringify(byRole(s, award)));
  }
});

test("IMP: every innocent 1 when the imposter is caught", () => {
  const s = playImp(null, "imposter", "zzzz");
  const award = matchAward(s);
  for (const [pid, role] of Object.entries(s.roles)) {
    const want = role === "civil" || role === "jester" ? 1 : undefined;
    assert.equal(award[pid], want, JSON.stringify(byRole(s, award)));
  }
});

test("IMP: a helper who gets voted out scores nothing, the imposter still 2", () => {
  const s = playImp(null, "helper");
  const award = matchAward(s);
  for (const [pid, role] of Object.entries(s.roles)) assert.equal(award[pid], role === "imposter" ? 2 : undefined, role);
  const row = viewFor(s, "p0").list.find((r) => s.roles[r.pid] === "helper");
  assert.equal(row.out, true);
  assert.ok(!row.highlight);
});

test("IMP: the jester gets 3 when voted out", () => {
  const s = playImp(null, "jester");
  const award = matchAward(s);
  const jester = Object.keys(s.roles).find((p) => s.roles[p] === "jester");
  assert.deepEqual(award, { [jester]: 3 });
});

test("IMP: the result view carries the award for the table", () => {
  const s = playImp(null, "civil");
  assert.deepEqual(viewFor(s, "p0").award, matchAward(s));
});

function playMafija(side) {
  const s = createGame("mafija", { players: players(7), opts: { mafia: 2, lady: true, jester: true, narrator: true }, content: CONTENT, mode: "one", seed: 3 });
  for (const p of s.players) applyAction(s, p.id, { type: "ready" }, true);
  applyAction(s, "p0", { type: "next" }, true);
  assert.equal(s.phase, "winner");
  applyAction(s, "p0", { type: "pick", choice: side }, true);
  return s;
}

test("Mafija: the group says who won and the right side scores", () => {
  const town = playMafija("town");
  for (const [pid, role] of Object.entries(town.roles)) {
    const want = ["civil", "doctor", "police"].includes(role) ? 1 : undefined;
    assert.equal(matchAward(town)[pid], want, role);
  }
  const mafia = playMafija("mafia");
  for (const [pid, role] of Object.entries(mafia.roles)) assert.equal(matchAward(mafia)[pid], ["mafia", "lady"].includes(role) ? 2 : undefined, role);
  const jester = playMafija("jester");
  assert.deepEqual(Object.values(matchAward(jester)), [3]);
});

test("Mafija: an unknown side is refused", () => {
  const s = createGame("mafija", { players: players(5), opts: {}, content: CONTENT, mode: "one", seed: 1 });
  for (const p of s.players) applyAction(s, p.id, { type: "ready" }, true);
  applyAction(s, "p0", { type: "next" }, true);
  assert.throws(() => applyAction(s, "p0", { type: "pick", choice: "jester" }, true));
  assert.throws(() => applyAction(s, "p0", { type: "pick", choice: "town" }, false));
});
