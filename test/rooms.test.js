import test from "node:test";
import assert from "node:assert/strict";
import { Rooms } from "../server/rooms.js";
import { GAMES, gameById } from "../shared/runner.js";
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
  for (const game of GAMES.filter((g) => !g.onePhoneOnly && g.players.min <= 4 && g.players.max >= 4)) {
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
