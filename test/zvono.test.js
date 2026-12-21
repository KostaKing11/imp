import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { encrypt, encryptWith, decrypt, vapidHeader, newVapidKeys } from "../server/webpush.js";
import { Zvono, ownerOf, cleanSub } from "../server/zvono.js";
import { Rooms } from "../shared/rooms.js";

function device(endpoint = `https://fcm.googleapis.com/fcm/send/${crypto.randomBytes(8).toString("hex")}`) {
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  const auth = crypto.randomBytes(16).toString("base64url");
  return {
    sub: { endpoint, keys: { p256dh: ecdh.getPublicKey().toString("base64url"), auth } },
    privateKey: ecdh.getPrivateKey().toString("base64url"),
    auth,
  };
}

async function freshZvono(fetchFn, now = () => Date.now()) {
  const dir = await mkdtemp(path.join(tmpdir(), "zvono-"));
  return new Zvono({ file: path.join(dir, "zvono.json"), fetchFn, now }).load();
}

test("šifrovana poruka se otključava ključem telefona", () => {
  const d = device();
  const body = encrypt(JSON.stringify({ title: "Kosta pravi sobu" }), d.sub.keys);
  assert.equal(body.readUInt32BE(16), 4096);
  assert.equal(body[20], 65);
  assert.deepEqual(JSON.parse(decrypt(body, d)), { title: "Kosta pravi sobu" });
});

test("šifrovanje se poklapa sa primerom iz RFC 8291", () => {
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.setPrivateKey(Buffer.from("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", "base64url"));
  const out = encryptWith(
    "When I grow up, I want to be a watermelon",
    { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" },
    Buffer.from("DGv6ra1nlYgDCS1FRnbzlw", "base64url"),
    ecdh,
  );
  assert.equal(
    out.toString("base64url"),
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
  );
});

test("tuđi ključ ne može da otključa poruku", () => {
  const a = device();
  const b = device();
  const body = encrypt("tajna", a.sub.keys);
  assert.throws(() => decrypt(body, b));
});

test("VAPID potpis je ispravan ES256 za server pretplate", () => {
  const vapid = newVapidKeys();
  const head = vapidHeader("https://fcm.googleapis.com/fcm/send/abc", vapid, { subject: "https://kostaking11.github.io/imp/krug/", now: 1_700_000_000_000 });
  const [, t, k] = head.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, vapid.publicKey);
  const [h, b, sig] = t.split(".");
  const claims = JSON.parse(Buffer.from(b, "base64url").toString());
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.equal(claims.exp, 1_700_000_000 + 12 * 3600);
  const pub = Buffer.from(vapid.publicKey, "base64url");
  const key = crypto.createPublicKey({ key: { kty: "EC", crv: "P-256", x: pub.subarray(1, 33).toString("base64url"), y: pub.subarray(33).toString("base64url") }, format: "jwk" });
  assert.ok(crypto.verify("sha256", Buffer.from(`${h}.${b}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url")));
});

test("pretplata samo ka pravim push serverima", () => {
  const d = device();
  assert.ok(cleanSub(d.sub));
  assert.equal(cleanSub({ ...d.sub, endpoint: "https://evil.example/fcm.googleapis.com" }), null);
  assert.equal(cleanSub({ ...d.sub, endpoint: "http://fcm.googleapis.com/x" }), null);
  assert.equal(cleanSub({ ...d.sub, endpoint: "https://127.0.0.1/x" }), null);
  assert.equal(cleanSub({ ...d.sub, keys: { p256dh: "abc", auth: d.auth } }), null);
  assert.ok(cleanSub(device("https://updates.push.services.mozilla.com/wpush/v2/x").sub));
  assert.ok(cleanSub(device("https://web.push.apple.com/x").sub));
});

test("telefon i server računaju isti broj domaćina", async () => {
  const key = "abcdefghijklmnopqrstuvwxyz012345";
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(`krug-zvono|${key}`));
  const web = [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
  assert.equal(ownerOf(key), web);
  assert.match(web, /^[0-9a-f]{32}$/);
});

test("javi stiže samo onima koji prate, sa linkom za ulazak", async () => {
  const sent = [];
  const z = await freshZvono(async (url, init) => {
    sent.push({ url, init });
    return { status: 201 };
  });
  const key = crypto.randomBytes(24).toString("base64url");
  const owner = ownerOf(key);
  const a = device();
  const b = device();
  const stranger = device();
  assert.equal(z.follow(owner, a.sub).status, 200);
  assert.equal(z.follow(owner, b.sub).status, 200);
  assert.equal(z.follow(owner, a.sub).status, 200);
  assert.equal(z.follow(ownerOf("drugi-kljuc-xxxxxxxxxxxxxxxxxx"), stranger.sub).status, 200);
  const out = await z.ring({ key, name: "Kosta", code: "4821", site: "gh" });
  assert.deepEqual(out, { status: 200, body: { sent: 2 } });
  assert.deepEqual(sent.map((s) => s.url).sort(), [a.sub.endpoint, b.sub.endpoint].sort());
  const toA = sent.find((s) => s.url === a.sub.endpoint).init;
  assert.equal(toA.headers["content-encoding"], "aes128gcm");
  assert.match(toA.headers.authorization, /^vapid t=/);
  const msg = JSON.parse(decrypt(toA.body, a));
  assert.equal(msg.title, "Kosta pravi sobu");
  assert.equal(msg.url, "https://kostaking11.github.io/imp/krug/?soba=4821");
});

test("bez ključa niko ne može da javi tuđim pratiocima", async () => {
  const sent = [];
  const z = await freshZvono(async (url) => {
    sent.push(url);
    return { status: 201 };
  });
  const key = crypto.randomBytes(24).toString("base64url");
  const owner = ownerOf(key);
  z.follow(owner, device().sub);
  assert.equal((await z.ring({ key: owner, name: "Lažni", code: "1234", site: "gh" })).body.sent, 0);
  assert.equal((await z.ring({ key: "kratko", name: "X", code: "1234", site: "gh" })).status, 400);
  assert.equal((await z.ring({ key, name: "X", code: "12a4", site: "gh" })).status, 400);
  assert.equal((await z.ring({ key, name: "X", code: "1234", site: "evil" })).status, 400);
  assert.equal(sent.length, 0);
});

test("prečesto javljanje se odbija, a ugašene pretplate brišu", async () => {
  let clock = 1_000_000;
  const dead = device();
  const live = device();
  const z = await freshZvono(async (url) => ({ status: url === dead.sub.endpoint ? 410 : 201 }), () => clock);
  const key = crypto.randomBytes(24).toString("base64url");
  const owner = ownerOf(key);
  z.follow(owner, dead.sub);
  z.follow(owner, live.sub);
  assert.equal((await z.ring({ key, name: "Kosta", code: "1111", site: "krug" })).body.sent, 1);
  assert.equal((await z.ring({ key, name: "Kosta", code: "2222", site: "krug" })).status, 429);
  clock += 25_000;
  await z.ring({ key, name: "Kosta", code: "3333", site: "krug" });
  assert.deepEqual(z.data.owners[owner].subs.map((s) => s.endpoint), [live.sub.endpoint]);
});

test("otprati skida pretplatu i ključevi ostaju sačuvani", async () => {
  const z = await freshZvono(async () => ({ status: 201 }));
  const key = crypto.randomBytes(24).toString("base64url");
  const owner = ownerOf(key);
  const a = device();
  z.follow(owner, a.sub);
  z.unfollow(owner, a.sub.endpoint);
  assert.equal((await z.ring({ key, name: "K", code: "1234", site: "gh" })).body.sent, 0);
  await z.saving;
  const again = await new Zvono({ file: z.file }).load();
  assert.equal(again.publicKey(), z.publicKey());
  const saved = JSON.parse(await readFile(z.file, "utf8"));
  assert.ok(saved.vapid.privateKey);
});

test("HTTP: CORS samo za KRUG sajtove", async () => {
  const z = await freshZvono(async () => ({ status: 201 }));
  const server = http.createServer((req, res) => z.handle(req, res).then((done) => done || (res.writeHead(404), res.end())));
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}/api/zvono/`;
  try {
    const pre = await fetch(base + "prati", { method: "OPTIONS", headers: { origin: "https://kostaking11.github.io" } });
    assert.equal(pre.status, 204);
    assert.equal(pre.headers.get("access-control-allow-origin"), "https://kostaking11.github.io");
    const key = await (await fetch(base + "kljuc")).json();
    assert.equal(key.key, z.publicKey());
    const evil = await fetch(base + "prati", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: "{}" });
    assert.equal(evil.status, 403);
    assert.equal(evil.headers.get("access-control-allow-origin"), null);
    const ok = await fetch(base + "prati", {
      method: "POST",
      headers: { origin: "https://kostaking11.github.io", "content-type": "application/json" },
      body: JSON.stringify({ owner: ownerOf("x".repeat(30)), sub: device().sub }),
    });
    assert.equal(ok.status, 200);
    const bad = await fetch(base + "javi", { method: "POST", headers: { "content-type": "application/json" }, body: "nije json" });
    assert.equal(bad.status, 400);
  } finally {
    server.close();
  }
});

test("soba pokazuje zvono domaćina, a loše vrednosti odbacuje", () => {
  const conns = [];
  const rooms = new Rooms({
    send(conn, msg) {
      if (msg.t === "room") conn.room = msg.room;
    },
  });
  const bell = ownerOf("y".repeat(30));
  const host = { token: null };
  const guest = { token: null };
  conns.push(host, guest);
  rooms.handle(host, { t: "hello", token: "tok_host_xxxxxxxx", name: "Kosta", color: "#FF5A5F", bell });
  rooms.handle(host, { t: "create" });
  rooms.handle(guest, { t: "hello", token: "tok_guest_xxxxxxx", name: "Leona", color: "#4CC9F0", bell: "<script>" });
  rooms.handle(guest, { t: "join", code: host.room.code });
  const [h, g] = guest.room.players;
  assert.equal(h.bell, bell);
  assert.equal(g.bell, undefined);
});
