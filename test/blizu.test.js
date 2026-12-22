import test from "node:test";
import assert from "node:assert/strict";
import { geohash, cellsAround, cellSize, readAnnounce, makeAnnounce, Board, shouldPop, topicCode, FRESH_MS, POP_NEW_MS } from "../public/js/blizu-core.js";
import { networkOf, Mreza } from "../server/mreza.js";
import { Rooms } from "../shared/rooms.js";

test("geohash daje poznate vrednosti", () => {
  assert.equal(geohash(57.64911, 10.40744, 11), "u4pruydqqvj");
  assert.equal(geohash(44.8125, 20.4612), "srywc");
});

test("susedne ćelije pokrivaju telefon pored tebe i preko granice ćelije", () => {
  const { h, w } = cellSize();
  const lat = 44.8125;
  const lon = 20.4612;
  const around = cellsAround(lat, lon);
  assert.equal(around.length, 9);
  assert.ok(around.includes(geohash(lat, lon)));
  for (const [dy, dx] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6], [0.6, 0.6]]) {
    assert.ok(around.includes(geohash(lat + dy * h, lon + dx * w)));
  }
});

test("susedi rade i preko 180. meridijana", () => {
  const around = cellsAround(0, 179.99);
  assert.equal(around.length, 9);
  assert.ok(around.some((c) => c.startsWith("8")));
});

const base = { code: "1234", name: "Kosta", color: "#FF5A5F", n: 3, game: "imp", playing: false, site: "gh", owner: "a".repeat(32) };

test("objava sobe se čita i odbacuje loše poruke", () => {
  const now = 5_000_000;
  const r = readAnnounce(makeAnnounce({ ...base, since: now - 1000 }, now), now);
  assert.equal(r.code, "1234");
  assert.equal(r.name, "Kosta");
  assert.equal(r.since, now - 1000);
  assert.equal(readAnnounce("", now), null);
  assert.equal(readAnnounce("{bad", now), null);
  assert.equal(readAnnounce(makeAnnounce({ ...base, code: "12a4" }, now), now), null);
  assert.equal(readAnnounce(makeAnnounce({ ...base, name: "   " }, now), now), null);
  assert.equal(readAnnounce(makeAnnounce(base, now - 10 * 60_000), now), null);
  const weird = readAnnounce(JSON.stringify({ v: 1, code: "9999", name: "<b>x</b>".repeat(5), color: "red", n: 999, game: "../x", at: now, site: "zzz", owner: "nope" }), now);
  assert.equal(weird.name.length, 16);
  assert.equal(weird.color, "#9B5DE5");
  assert.equal(weird.n, 40);
  assert.equal(weird.game, null);
  assert.equal(weird.site, null);
  assert.equal(weird.owner, null);
});

test("tabla soba spaja drugare i blizinu, briše stare i ne meša sajtove", () => {
  let t = 1_000_000;
  const b = new Board({ site: "gh", now: () => t });
  const r = readAnnounce(makeAnnounce(base, t), t);
  assert.equal(b.take(r, { near: true }), true);
  assert.equal(b.take(r, { friend: true }), true);
  assert.equal(b.take(r, { near: true }), false);
  const row = b.list()[0];
  assert.equal(row.friend && row.near, true);
  assert.equal(b.take({ ...r, code: "5555", site: "krug" }, { near: true }), false);
  assert.equal(b.list().length, 1);
  assert.equal(b.list({ exclude: ["1234"] }).length, 0);
  assert.equal(b.list({ self: base.owner }).length, 0);
  t += FRESH_MS + 1;
  assert.equal(b.sweep(), true);
  assert.equal(b.list().length, 0);
});

test("drugari su prvi, igre u toku na kraju", () => {
  const t = 1_000_000;
  const b = new Board({ site: "gh", now: () => t });
  b.take(readAnnounce(makeAnnounce({ ...base, code: "1111", owner: null }, t), t), { near: true });
  b.take(readAnnounce(makeAnnounce({ ...base, code: "2222", playing: true }, t), t), { near: true });
  b.take(readAnnounce(makeAnnounce({ ...base, code: "3333" }, t), t), { friend: true });
  assert.deepEqual(b.list().map((x) => x.code), ["3333", "1111", "2222"]);
});

test("iskačući prozor samo za nove sobe, drugare i ne za igre u toku", () => {
  const now = 10_000_000;
  assert.equal(shouldPop({ friend: true, near: false, playing: false, since: now - 20 * 60_000 }, now), true);
  assert.equal(shouldPop({ friend: false, near: true, playing: false, since: now - 60_000 }, now), true);
  assert.equal(shouldPop({ friend: false, near: true, playing: false, since: now - POP_NEW_MS - 1 }, now), false);
  assert.equal(shouldPop({ friend: true, near: false, playing: true, since: now }, now), false);
  assert.equal(shouldPop({ friend: false, near: false, playing: false, since: now }, now), false);
});

test("kod iz teme", () => {
  assert.equal(topicCode("x/javne/gh/n/abc/4821"), "4821");
  assert.equal(topicCode("x/drug/aaaa"), null);
});

test("ista mreža: isti IPv4, ista /64 IPv6, različite mreže se razlikuju", () => {
  assert.equal(networkOf("::ffff:93.87.1.2"), "93.87.1.2");
  assert.equal(networkOf("2a02:2a40:1:2:aaaa:bbbb:cccc:dddd"), networkOf("2a02:2a40:1:2::1"));
  assert.notEqual(networkOf("2a02:2a40:1:2::1"), networkOf("2a02:2a40:1:3::1"));
  assert.equal(networkOf("nije-ip"), null);
  const m = new Mreza({ secret: "tajna" });
  assert.match(m.idOf("93.87.1.2"), /^[0-9a-f]{16}$/);
  assert.equal(m.idOf("93.87.1.2"), m.idOf("::ffff:93.87.1.2"));
  assert.notEqual(m.idOf("93.87.1.2"), m.idOf("93.87.1.3"));
  assert.notEqual(new Mreza({ secret: "druga" }).idOf("93.87.1.2"), m.idOf("93.87.1.2"));
});

test("soba je javna osim ako domaćin kaže drugačije, i samo domaćin menja", () => {
  const rooms = new Rooms({ send: (c, m) => m.t === "room" && (c.room = m.room) });
  const host = { token: null };
  const guest = { token: null };
  rooms.handle(host, { t: "hello", token: "tok_host_xxxxxxxxxxxx", name: "Kosta" });
  rooms.handle(guest, { t: "hello", token: "tok_guest_xxxxxxxxxxx", name: "Andrej" });
  rooms.handle(host, { t: "create" });
  assert.equal(host.room.pub, true);
  rooms.handle(guest, { t: "join", code: host.room.code });
  rooms.handle(guest, { t: "setPublic", pub: false });
  assert.equal(host.room.pub, true);
  rooms.handle(host, { t: "setPublic", pub: false });
  assert.equal(guest.room.pub, false);
  const snap = rooms.snapshot(host.room.code);
  const again = new Rooms({ send() {} });
  again.restore(snap);
  assert.equal(again.roomInfo(again.rooms.get(host.room.code)).pub, false);
  const h2 = { token: null };
  rooms.handle(h2, { t: "hello", token: "tok_h2_xxxxxxxxxxxxxx", name: "Leona" });
  rooms.handle(h2, { t: "create", pub: false });
  assert.equal(h2.room.pub, false);
});
