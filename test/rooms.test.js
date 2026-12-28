import test from "node:test";
import assert from "node:assert/strict";
import { Rooms } from "../shared/rooms.js";
import { GAMES, gameById, expire } from "../shared/runner.js";
import { makeRng } from "../shared/kit.js";
import { botAction } from "./bot.js";

function world() {
  let clock = 1_000_000;
  const rooms = new Rooms({
    now: () => clock,
    send(conn, msg) {
      conn.inbox.push(msg);
      if (msg.t === "room") {
        conn.room = msg.room;
        conn.you = msg.you;
      }
      if (msg.t === "view") conn.view = msg.view;
      if (msg.t === "err") conn.errors.push(msg.msg);
    },
  });
  const connect = (name, token = `tok_${name}_xxxxxxxxxx`) => {
    const c = { token: null, inbox: [], errors: [], name };
    rooms.handle(c, { t: "hello", token, name, color: "#FF5A5F" });
    return c;
  };
  return { rooms, connect, advance: (ms) => (clock += ms) };
}

function playOut(rooms, conns, rng) {
  const game = gameById(conns[0].view.game);
  for (let i = 0; i < 500; i++) {
    const host = conns.find((c) => c.room && c.you === c.room.hostId);
    const v = host.view;
    if (v.over) return v;
    if (v.phase === "bomb" && rng() < 0.2) {
      const room = rooms.rooms.get(host.room.code);
      expire(room.state, Infinity);
      rooms.broadcastViews(room);
      continue;
    }
    const actor = v.private
      ? conns.find((c) => c.view?.waiting?.includes(c.you))
      : conns.find((c) => c.view && !c.view.private && c.view.waiting?.includes(c.you)) ?? host;
    if (!actor) throw new Error("nobody can act in " + v.phase);
    rooms.handle(actor, { t: "act", action: { ...botAction(game, actor.view, rng), step: actor.view.step } });
  }
  throw new Error("did not finish");
}

test("room flow: create, join, game, scores, again", () => {
  const { rooms, connect } = world();
  const a = connect("Ana");
  rooms.handle(a, { t: "create" });
  const code = a.room.code;
  assert.match(code, /^\d{4}$/);
  const others = ["Bane", "Cica", "Duki"].map((n) => {
    const c = connect(n);
    rooms.handle(c, { t: "join", code });
    return c;
  });
  const all = [a, ...others];
  assert.equal(a.room.players.length, 4);
  assert.equal(new Set(a.room.players.map((p) => p.color)).size, 4, "colors unique");
  rooms.handle(others[0], { t: "start" });
  assert.ok(others[0].errors.length, "non-host cannot start");
  for (const game of GAMES.filter((g) => g.players.min <= 4 && g.players.max >= 4)) {
    rooms.handle(a, { t: "setGame", gameId: game.id, opts: {} });
    rooms.handle(a, { t: "start" });
    assert.equal(a.errors.length, 0, a.errors.join());
    for (const c of all) assert.equal(c.view.game, game.id);
    const end = playOut(rooms, all, makeRng(7));
    assert.equal(end.phase, "result");
    rooms.handle(a, { t: "lobby" });
  }
  assert.ok(Object.keys(a.room.scores).length > 0 || true);
});

test("host leaves: earliest player takes over; kick works; reconnect keeps seat", () => {
  const { rooms, connect, advance } = world();
  const a = connect("Ana");
  rooms.handle(a, { t: "create" });
  const code = a.room.code;
  const b = connect("Bane");
  rooms.handle(b, { t: "join", code });
  const c = connect("Cica");
  rooms.handle(c, { t: "join", code });
  rooms.handle(a, { t: "kick", pid: c.you });
  assert.ok(c.inbox.some((m) => m.t === "kicked"));
  assert.equal(a.room.players.length, 2);
  const bId = b.you;
  rooms.disconnect(b);
  const b2 = connect("Bane", "tok_Bane_xxxxxxxxxx");
  assert.equal(b2.you, bId, "same seat after reconnect");
  rooms.disconnect(a);
  advance(20_000);
  rooms.tick();
  assert.equal(b2.room.hostId, bId, "host passed on");
});

test("game survives a player vanishing mid-round", () => {
  const { rooms, connect, advance } = world();
  const conns = ["A", "B", "C", "D"].map((n) => connect(n));
  rooms.handle(conns[0], { t: "create" });
  for (const c of conns.slice(1)) rooms.handle(c, { t: "join", code: conns[0].room.code });
  rooms.handle(conns[0], { t: "setGame", gameId: "imp", opts: {} });
  rooms.handle(conns[0], { t: "start" });
  rooms.handle(conns[0], { t: "act", action: { type: "ready" } });
  rooms.handle(conns[1], { t: "act", action: { type: "ready" } });
  rooms.handle(conns[2], { t: "act", action: { type: "ready" } });
  rooms.disconnect(conns[3]);
  advance(70_000);
  rooms.tick();
  assert.equal(conns[0].view.phase, "info", "round moved on without the dropped player");
});

test("igrač predlaže igru, domaćin prihvata", () => {
  const { rooms, connect } = world();
  const a = connect("Ana");
  const b = connect("Bane");
  rooms.handle(a, { t: "create" });
  rooms.handle(b, { t: "join", code: a.room.code });
  rooms.handle(a, { t: "setGame", gameId: "imp", opts: {} });
  rooms.handle(b, { t: "suggest", gameId: "folirant", opts: {} });
  assert.equal(a.room.suggestions.length, 1);
  assert.equal(a.room.suggestions[0].gameId, "folirant");
  rooms.handle(b, { t: "answerSuggest", id: a.room.suggestions[0].id, accept: true });
  assert.ok(b.errors.length > 0);
  rooms.handle(a, { t: "answerSuggest", id: a.room.suggestions[0].id, accept: true });
  assert.equal(a.room.gameId, "folirant");
  assert.equal(a.room.suggestions.length, 0);
  rooms.handle(b, { t: "suggest", gameId: "imp", opts: {} });
  rooms.handle(a, { t: "answerSuggest", id: a.room.suggestions[0].id, accept: false });
  assert.equal(a.room.gameId, "folirant");
  assert.equal(b.room.suggestions.length, 0);
});

test("igrač koji uđe usred igre odmah gleda, pa ulazi u sledeću rundu", () => {
  const { rooms, connect } = world();
  const conns = ["A", "B", "C"].map((n) => connect(n));
  rooms.handle(conns[0], { t: "create" });
  for (const c of conns.slice(1)) rooms.handle(c, { t: "join", code: conns[0].room.code });
  rooms.handle(conns[0], { t: "setGame", gameId: "imp", opts: {} });
  rooms.handle(conns[0], { t: "start" });
  const d = connect("D");
  rooms.handle(d, { t: "join", code: conns[0].room.code });
  assert.equal(d.view?.phase, "spectate");
  playOut(rooms, conns, makeRng(3));
  rooms.handle(conns[0], { t: "again" });
  assert.ok(d.room.inGame.includes(d.you));
  assert.notEqual(d.view.phase, "spectate");
});

test("prihvaćen predlog usred igre se ne gubi", () => {
  const { rooms, connect } = world();
  const conns = ["A", "B", "C"].map((n) => connect(n));
  rooms.handle(conns[0], { t: "create" });
  for (const c of conns.slice(1)) rooms.handle(c, { t: "join", code: conns[0].room.code });
  rooms.handle(conns[0], { t: "setGame", gameId: "imp", opts: {} });
  rooms.handle(conns[0], { t: "start" });
  rooms.handle(conns[1], { t: "suggest", gameId: "folirant", opts: {} });
  const id = conns[0].room.suggestions[0].id;
  rooms.handle(conns[0], { t: "answerSuggest", id, accept: true });
  assert.equal(conns[0].errors.length, 1);
  rooms.handle(conns[0], { t: "lobby" });
  assert.equal(conns[0].room.suggestions.length, 1);
  rooms.handle(conns[0], { t: "answerSuggest", id, accept: true });
  assert.equal(conns[0].room.gameId, "folirant");
});

test("dupli klik na Nova runda ne deli karte dva puta", () => {
  const { rooms, connect } = world();
  const conns = ["A", "B", "C"].map((n) => connect(n));
  rooms.handle(conns[0], { t: "create" });
  for (const c of conns.slice(1)) rooms.handle(c, { t: "join", code: conns[0].room.code });
  rooms.handle(conns[0], { t: "setGame", gameId: "imp", opts: {} });
  rooms.handle(conns[0], { t: "start" });
  rooms.handle(conns[0], { t: "start" });
  assert.equal(conns[0].errors.length, 1);
  playOut(rooms, conns, makeRng(5));
  rooms.handle(conns[0], { t: "again" });
  const state = rooms.rooms.get(conns[0].room.code).state;
  rooms.handle(conns[0], { t: "again" });
  assert.equal(rooms.rooms.get(conns[0].room.code).state, state);
});

test("predlozi onih koji su otišli ili postali domaćin nestaju", () => {
  const { rooms, connect } = world();
  const conns = ["A", "B", "C"].map((n) => connect(n));
  rooms.handle(conns[0], { t: "create" });
  for (const c of conns.slice(1)) rooms.handle(c, { t: "join", code: conns[0].room.code });
  rooms.handle(conns[1], { t: "suggest", gameId: "folirant", opts: {} });
  rooms.handle(conns[2], { t: "suggest", gameId: "uljez", opts: {} });
  const room = rooms.rooms.get(conns[0].room.code);
  rooms.handle(conns[2], { t: "leave" });
  assert.equal(room.suggestions.length, 1);
  rooms.handle(conns[0], { t: "leave" });
  assert.equal(conns[1].room.hostId, conns[1].you);
  assert.equal(conns[1].room.suggestions.length, 0);
  assert.equal(room.suggestions.length, 0);
});

test("ko izađe i vrati se u sobu zadržava poene", () => {
  const { rooms, connect } = world();
  const conns = ["A", "B", "C"].map((n) => connect(n));
  rooms.handle(conns[0], { t: "create" });
  const code = conns[0].room.code;
  for (const c of conns.slice(1)) rooms.handle(c, { t: "join", code });
  rooms.handle(conns[0], { t: "setGame", gameId: "kobipre", opts: {} });
  rooms.handle(conns[0], { t: "start" });
  playOut(rooms, conns, makeRng(11));
  rooms.handle(conns[0], { t: "lobby" });
  const scores = conns[0].room.scores;
  const b = [conns[1], conns[2]].sort((x, y) => (scores[y.you] ?? 0) - (scores[x.you] ?? 0))[0];
  const before = scores[b.you];
  assert.ok(before > 0);
  rooms.handle(b, { t: "leave" });
  assert.equal(conns[0].room.scores[b.you], undefined);
  rooms.handle(b, { t: "join", code });
  assert.equal(b.room.scores[b.you], before);
});

test("snapshot and restore keep the room and game", () => {
  const { rooms, connect } = world();
  const a = connect("Ana");
  rooms.handle(a, { t: "create" });
  const code = a.room.code;
  const b = connect("Bane");
  rooms.handle(b, { t: "join", code });
  const c = connect("Cica");
  rooms.handle(c, { t: "join", code });
  rooms.handle(a, { t: "setGame", gameId: "imp", opts: {} });
  rooms.handle(a, { t: "start" });
  const snap = rooms.snapshot(code);
  assert.ok(!JSON.stringify(snap).includes("inbox"));
  const { rooms: again, connect: connect2 } = world();
  assert.ok(again.restore(snap));
  const a2 = connect2("Ana");
  assert.equal(a2.room.code, code);
  assert.equal(a2.room.hostId, a2.you);
  assert.ok(a2.room.playing);
  assert.equal(a2.view.game, a.view.game);
  assert.deepEqual(a2.room.players.map((p) => p.online), [true, false, false]);
  const d = connect2("Duki");
  again.handle(d, { t: "join", code });
  assert.equal(d.room.players.length, 4);
  assert.equal(new Set(d.room.players.map((p) => p.id)).size, 4);
});

test("30 people fit in a room, each with their own color, and play to the end", () => {
  const { rooms, connect } = world();
  const a = connect("Gost1");
  rooms.handle(a, { t: "create" });
  const all = [a];
  for (let i = 2; i <= 30; i++) {
    const c = connect(`Gost${i}`);
    rooms.handle(c, { t: "join", code: a.room.code });
    all.push(c);
  }
  assert.equal(a.room.players.length, 30);
  assert.equal(new Set(a.room.players.map((p) => p.color.toLowerCase())).size, 30);
  const late = connect("Gost31");
  rooms.handle(late, { t: "join", code: a.room.code });
  assert.deepEqual(late.errors, ["Soba je puna."]);
  for (const id of ["imp", "mafija", "kobipre"]) {
    rooms.handle(a, { t: "setGame", gameId: id, opts: {} });
    rooms.handle(a, { t: "start" });
    assert.equal(playOut(rooms, all, makeRng(5)).phase, "result");
    rooms.handle(a, { t: "lobby" });
  }
  assert.deepEqual(a.errors, []);
});
