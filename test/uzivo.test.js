import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { Rooms } from "../shared/rooms.js";
import { gameById } from "../shared/runner.js";
import { makeRng } from "../shared/kit.js";
import { botAction } from "./bot.js";

const TURN = ["kosamja", "nacelu", "pevaj", "imitacija", "pantomima", "tabu"];
const LIVE = [...TURN, "petsekundi", "bomba"];

function world(t, n, gameId, opts = {}) {
  mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1_800_000_000_000 });
  t.after(() => mock.timers.reset());
  const rooms = new Rooms({
    send(conn, msg) {
      if (msg.t === "room") Object.assign(conn, { room: msg.room, you: msg.you });
      if (msg.t === "view") conn.view = msg.view;
      if (msg.t === "err") conn.errors.push(msg.msg);
    },
  });
  const connect = (name) => {
    const c = { token: null, errors: [], name };
    rooms.handle(c, { t: "hello", token: `tok_${name}_xxxxxxxxxx`, name, color: "#FF5A5F" });
    return c;
  };
  const conns = Array.from({ length: n }, (_, i) => connect(`Igrac${i}`));
  rooms.handle(conns[0], { t: "create" });
  const code = conns[0].room.code;
  for (const c of conns.slice(1)) rooms.handle(c, { t: "join", code });
  rooms.handle(conns[0], { t: "setGame", gameId, opts });
  rooms.handle(conns[0], { t: "start" });
  const w = {
    rooms,
    conns,
    code,
    connect,
    host: conns[0],
    get room() {
      return rooms.rooms.get(code);
    },
    get state() {
      return this.room.state;
    },
    act: (c, action) => rooms.handle(c, { t: "act", action: { ...action, step: c.view.step } }),
    byId: (pid) => conns.find((c) => c.you === pid),
    later(ms) {
      for (let k = 0; k < ms; k += 1000) {
        mock.timers.tick(Math.min(1000, ms - k));
        rooms.tick();
      }
    },
  };
  if (w.state.phase === "timovi") w.act(conns[0], { type: "next" });
  return w;
}

const actorOf = (w) => w.byId(w.state.turnOf);

for (const id of TURN) {
  test(`${id}: igra onaj ko je na redu, ostali uživo vide broj i isto vreme`, (t) => {
    const w = world(t, 5, id, { seconds: 60, rounds: 1 });
    const actor = actorOf(w);
    const other = w.conns.find((c) => c !== actor);
    assert.equal(other.view.phase, "watch");
    assert.equal(other.view.card, null);
    w.act(other, { type: "go" });
    assert.equal(w.state.deadline, null, "tuđi telefon ne pokreće vreme");
    w.act(actor, { type: "go" });
    mock.timers.tick(5000);
    w.act(actor, { type: "mark", i: 0, r: "hit" });
    w.act(actor, { type: "mark", i: 0, r: "hit" });
    w.act(actor, { type: "mark", i: 1, r: "skip" });
    w.act(actor, { type: "mark", i: 2, r: "hit" });
    for (const c of w.conns) {
      assert.equal(c.view.hits, 2, c.name);
      assert.equal(c.view.left, w.state.deadline - 3500 - Date.now());
    }
    w.act(other, { type: "mark", i: 3, r: "hit" });
    assert.equal(other.view.hits, 2);
    w.act(other, { type: "done" });
    assert.equal(other.view.phase, "watch");
    w.act(actor, { type: "done" });
    assert.equal(other.view.phase, "info");
    const points = w.state.points[actor.you];
    assert.equal(points, 2);
  });

  test(`${id}: kad istekne vreme a telefon na redu ćuti, potez se sam završi`, (t) => {
    const w = world(t, 4, id, { seconds: 60, rounds: 1 });
    const actor = actorOf(w);
    w.act(actor, { type: "go" });
    w.act(actor, { type: "mark", i: 0, r: "hit" });
    const seconds = w.state.seconds;
    mock.timers.tick(seconds * 1000 + 2000);
    assert.equal(w.host.view.live, true);
    mock.timers.tick(2000);
    assert.equal(w.host.view.phase, "info");
    assert.equal(w.state.points[actor.you], 1);
  });

  test(`${id}: ko ispadne pre poteza biva preskočen, ko se vrati nastavlja gde je stao`, (t) => {
    const w = world(t, 5, id, { seconds: 90, rounds: 1 });
    const first = actorOf(w);
    w.rooms.disconnect(first);
    w.later(24_000);
    const second = actorOf(w);
    assert.notEqual(second, first, "red je prešao na sledećeg");
    w.act(second, { type: "go" });
    w.act(second, { type: "mark", i: 0, r: "hit" });
    w.rooms.disconnect(second);
    w.later(8000);
    const back = w.connect(second.name);
    assert.equal(back.you, second.you);
    assert.equal(back.view.go, true);
    assert.equal(back.view.at, 1);
    assert.equal(back.view.hits, 1);
    assert.equal(back.view.left, w.state.seconds * 1000 - 8000);
    assert.ok(back.view.deck.length > 1);
  });

  test(`${id}: ko izađe zauvek ne dolazi više na red`, (t) => {
    const w = world(t, 6, id, { rounds: 2 });
    const gone = w.conns[3];
    w.rooms.handle(gone, { t: "leave" });
    for (let k = 0; k < 200 && !w.state.over; k++) {
      assert.notEqual(w.state.turnOf, gone.you);
      const actor = w.state.turnOf ? actorOf(w) : w.host;
      if (actor.view.phase === "info") w.act(w.host, { type: "next" });
      else if (!actor.view.go) w.act(actor, { type: "go" });
      else w.act(actor, { type: "done" });
    }
    assert.ok(w.state.over);
  });
}

for (const id of LIVE) {
  test(`${id}: cela igra u sobi sa 4, 6 i 9 telefona dok ljudi ispadaju i vraćaju se`, async (t) => {
    for (const n of [4, 6, 9]) {
      await t.test(`${n} telefona`, (tt) => {
        const w = world(tt, n, id, { rounds: id === "bomba" ? 3 : 1 });
        const rng = makeRng(n * 31);
        for (let k = 0; k < 900 && !w.state.over; k++) {
          const off = w.conns.findIndex((c) => c.off);
          if (off >= 0 && rng() < 0.3) {
            const back = w.connect(w.conns[off].name);
            w.conns[off] = back;
            assert.equal(back.room.code, w.code);
          } else if (off < 0 && rng() < 0.06) {
            const c = w.conns[1 + Math.floor(rng() * (n - 1))];
            w.rooms.disconnect(c);
            c.off = true;
          }
          w.later(rng() < 0.1 ? 9000 : 700);
          if (w.state.over) break;
          const live = w.conns.filter((c) => !c.off);
          const host = live.find((c) => c.you === w.room.hostId);
          const actor = live.find((c) => w.state.waiting.includes(c.you)) ?? (w.state.waiting.length ? null : host);
          if (actor) w.act(actor, botAction(gameById(id), actor.view, rng));
        }
        assert.ok(w.state.over, `${id} stoji u ${w.state.phase}`);
        const seen = w.conns.filter((c) => !c.off);
        for (const c of seen) assert.equal(c.view.phase, "result");
        assert.deepEqual([...new Set(w.conns.flatMap((c) => c.errors))], []);
      });
    }
  });
}

test("tabu: protivnici mogu da pritisnu Tabu, svoj tim ne može", (t) => {
  const w = world(t, 6, "tabu", {});
  const actor = actorOf(w);
  const team = w.state.teams[w.state.turns[0].team];
  const mate = w.conns.find((c) => c !== actor && team.members.includes(c.you));
  const rival = w.conns.find((c) => !team.members.includes(c.you));
  w.act(actor, { type: "go" });
  assert.equal(mate.view.card, null);
  assert.equal(rival.view.card.word, actor.view.deck[0].word);
  w.act(mate, { type: "mark", i: 0, r: "tabu" });
  assert.equal(actor.view.fouls, 0);
  w.act(rival, { type: "mark", i: 0, r: "tabu" });
  assert.equal(actor.view.fouls, 1);
  assert.equal(actor.view.at, 1);
  w.act(actor, { type: "mark", i: 0, r: "hit" });
  assert.equal(actor.view.hits, 0, "karta se ne broji dvaput");
});

test("5 sekundi: većina odlučuje, na redu ne glasa, neodlučno važi", (t) => {
  const w = world(t, 5, "petsekundi", { rounds: 1 });
  const actor = actorOf(w);
  const judges = w.conns.filter((c) => c !== actor);
  assert.ok(!JSON.stringify(judges[0].view).includes(w.state.turns[0].task));
  w.act(actor, { type: "next" });
  assert.equal(judges[0].view.task, w.state.turns[0].task);
  w.act(actor, { type: "judge", ok: true });
  assert.equal(actor.errors.length, 1);
  w.act(judges[0], { type: "judge", ok: true });
  w.act(judges[1], { type: "judge", ok: false });
  w.act(judges[2], { type: "judge", ok: false });
  assert.equal(w.state.index, 0);
  w.act(judges[3], { type: "judge", ok: true });
  assert.equal(w.state.index, 1);
  assert.equal(w.state.points[actor.you], 1);
  const next = actorOf(w);
  w.act(next, { type: "next" });
  mock.timers.tick(26_000);
  assert.equal(w.state.index, 2, "bez glasova se ne čeka zauvek");
  assert.equal(w.state.points[next.you], 0);
});

test("bomba: dodaje samo onaj kod koga je, puca sama kod poslednjeg", (t) => {
  const w = world(t, 4, "bomba", { rounds: 3 });
  w.act(actorOf(w), { type: "next" });
  const a = actorOf(w);
  const fuse = w.state.rounds[0].fuseMs;
  const c = w.conns.find((x) => x !== a);
  w.act(c, { type: "pass", hop: 0 });
  assert.equal(actorOf(w), a);
  w.act(a, { type: "pass", hop: 0 });
  w.act(a, { type: "pass", hop: 0 });
  const b = actorOf(w);
  assert.notEqual(b, a);
  for (let ms = 0; ms < fuse - 100; ms += 50) mock.timers.tick(Math.min(50, fuse - 100 - ms));
  assert.equal(w.host.view.phase, "bomb");
  assert.equal(w.host.view.heat, 2);
  mock.timers.tick(200);
  assert.equal(w.host.view.boom, true);
  assert.equal(w.state.rounds[0].loser, b.you);
  assert.equal(w.state.losses[b.you], 1);
});

test("bomba: kad ode onaj kod koga je, bomba ide dalje", (t) => {
  const w = world(t, 5, "bomba", { rounds: 3 });
  w.act(actorOf(w), { type: "next" });
  const a = actorOf(w);
  w.rooms.handle(a, { t: "leave" });
  assert.equal(w.state.phase, "bomb");
  assert.notEqual(w.state.turnOf, a.you);
});

test("vreme za priču teče isto na svim telefonima", (t) => {
  const w = world(t, 3, "imp", { timer: 60 });
  for (const c of w.conns) w.act(c, { type: "ready" });
  assert.equal(w.host.view.left, 60_000);
  mock.timers.tick(12_000);
  w.rooms.disconnect(w.conns[2]);
  const back = w.connect(w.conns[2].name);
  assert.equal(back.view.left, 48_000);
});

test("sačuvana soba nastavlja sat posle ponovnog otvaranja", (t) => {
  const w = world(t, 4, "nacelu", { seconds: 60 });
  const actor = actorOf(w);
  w.act(actor, { type: "go" });
  const snap = JSON.parse(JSON.stringify(w.rooms.snapshot(w.code)));
  w.rooms.stop();
  const again = new Rooms({ send() {} });
  assert.ok(again.restore(snap));
  mock.timers.tick(64_000);
  assert.equal(again.rooms.get(w.code).state.phase, "recap");
});

test("zakasneli dodir iz prošlog poteza ne pravi grešku", (t) => {
  const w = world(t, 4, "nacelu", {});
  const actor = actorOf(w);
  const step = actor.view.step;
  w.act(actor, { type: "go" });
  w.act(actor, { type: "done" });
  w.rooms.handle(actor, { t: "act", action: { type: "done", step } });
  assert.deepEqual(actor.errors, []);
});
