import crypto from "node:crypto";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import path from "node:path";
import { newVapidKeys, sendPush } from "./webpush.js";

const ORIGINS = new Set(["https://kostaking11.github.io", "https://krug.kosat.dpdns.org"]);
const PUSH_HOST = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;
const OWNER = /^[0-9a-f]{32}$/;
const KEY = /^[A-Za-z0-9_-]{24,64}$/;
const B64U = /^[A-Za-z0-9_-]+$/;
const MAX_SUBS = 300;
const MAX_OWNERS = 5000;
const RING_GAP_MS = 20_000;
const SUBJECT = "https://kostaking11.github.io/imp/krug/";
const ROOM_URL = {
  gh: (code) => `https://kostaking11.github.io/imp/krug/?soba=${code}`,
  krug: (code) => `https://krug.kosat.dpdns.org/s/${code}`,
};

export const ownerOf = (key) => crypto.createHash("sha256").update(`krug-zvono|${key}`).digest("hex").slice(0, 32);

const cleanName = (s) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 16);

export function cleanSub(sub) {
  if (!sub || typeof sub !== "object") return null;
  let url;
  try {
    url = new URL(String(sub.endpoint ?? ""));
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !PUSH_HOST.test(url.hostname) || url.href.length > 600) return null;
  const p256dh = String(sub.keys?.p256dh ?? "");
  const auth = String(sub.keys?.auth ?? "");
  if (!B64U.test(p256dh) || !B64U.test(auth) || Buffer.from(p256dh, "base64url").length !== 65 || Buffer.from(auth, "base64url").length !== 16) return null;
  return { endpoint: url.href, keys: { p256dh, auth } };
}

export class Zvono {
  constructor({ file, fetchFn = fetch, now = () => Date.now() }) {
    this.file = file;
    this.fetchFn = fetchFn;
    this.now = now;
    this.data = null;
    this.saving = Promise.resolve();
  }

  async load() {
    try {
      this.data = JSON.parse(await readFile(this.file, "utf8"));
    } catch {
      this.data = null;
    }
    if (!this.data?.vapid?.privateKey) this.data = { vapid: newVapidKeys(), owners: {} };
    this.data.owners ??= {};
    await this.save();
    return this;
  }

  save() {
    const text = JSON.stringify(this.data);
    this.saving = this.saving.then(async () => {
      await mkdir(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      await writeFile(tmp, text, { mode: 0o600 });
      await rename(tmp, this.file);
    });
    return this.saving;
  }

  publicKey() {
    return this.data.vapid.publicKey;
  }

  follow(owner, rawSub) {
    if (!OWNER.test(String(owner))) return { status: 400, body: { err: "owner" } };
    const sub = cleanSub(rawSub);
    if (!sub) return { status: 400, body: { err: "sub" } };
    const owners = this.data.owners;
    if (!owners[owner] && Object.keys(owners).length >= MAX_OWNERS) return { status: 503, body: { err: "puno" } };
    const entry = (owners[owner] ??= { subs: [], rangAt: 0 });
    entry.subs = entry.subs.filter((s) => s.endpoint !== sub.endpoint);
    if (entry.subs.length >= MAX_SUBS) entry.subs.shift();
    entry.subs.push({ ...sub, at: this.now() });
    this.save();
    return { status: 200, body: { ok: true } };
  }

  unfollow(owner, endpoint) {
    const entry = this.data.owners[String(owner)];
    if (entry) {
      entry.subs = entry.subs.filter((s) => s.endpoint !== String(endpoint));
      if (!entry.subs.length && !entry.rangAt) delete this.data.owners[owner];
      this.save();
    }
    return { status: 200, body: { ok: true } };
  }

  async ring({ key, name, code, site }) {
    if (!KEY.test(String(key ?? "")) || !/^\d{4}$/.test(String(code ?? "")) || !ROOM_URL[site]) return { status: 400, body: { err: "zahtev" } };
    const owner = ownerOf(key);
    const entry = this.data.owners[owner];
    if (!entry?.subs.length) return { status: 200, body: { sent: 0 } };
    const now = this.now();
    if (now - entry.rangAt < RING_GAP_MS) return { status: 429, body: { err: "prerano" } };
    entry.rangAt = now;
    const who = cleanName(name) || "Drugar";
    const payload = { title: `${who} pravi sobu`, body: `Uđi u sobu ${code}`, url: ROOM_URL[site](code), code };
    const results = await Promise.all(
      entry.subs.map((sub) => sendPush(sub, payload, this.data.vapid, { subject: SUBJECT, fetchFn: this.fetchFn }).catch(() => 0)),
    );
    const gone = new Set(entry.subs.filter((_, i) => results[i] === 404 || results[i] === 410).map((s) => s.endpoint));
    entry.subs = entry.subs.filter((s) => !gone.has(s.endpoint));
    this.save();
    return { status: 200, body: { sent: results.filter((r) => r >= 200 && r < 300).length } };
  }

  async handle(req, res) {
    const url = new URL(req.url, "http://x");
    if (!url.pathname.startsWith("/api/zvono/")) return false;
    const origin = req.headers.origin;
    const head = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", vary: "origin" };
    if (origin && ORIGINS.has(origin)) {
      head["access-control-allow-origin"] = origin;
      head["access-control-allow-methods"] = "GET, POST";
      head["access-control-allow-headers"] = "content-type";
      head["access-control-max-age"] = "86400";
    }
    const reply = (status, body) => {
      res.writeHead(status, head);
      res.end(JSON.stringify(body));
    };
    if (req.method === "OPTIONS") {
      res.writeHead(204, head);
      res.end();
      return true;
    }
    const action = url.pathname.slice("/api/zvono/".length);
    if (req.method === "GET" && action === "kljuc") {
      reply(200, { key: this.publicKey() });
      return true;
    }
    if (req.method !== "POST") {
      reply(405, { err: "metod" });
      return true;
    }
    if (origin && !ORIGINS.has(origin)) {
      reply(403, { err: "origin" });
      return true;
    }
    const msg = await readJson(req);
    if (!msg) {
      reply(400, { err: "json" });
      return true;
    }
    let out;
    if (action === "prati") out = this.follow(msg.owner, msg.sub);
    else if (action === "otprati") out = this.unfollow(msg.owner, msg.endpoint);
    else if (action === "javi") out = await this.ring(msg);
    else out = { status: 404, body: { err: "nema" } };
    reply(out.status, out.body);
    return true;
  }
}

function readJson(req) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > 8192) {
        resolve(null);
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString()));
      } catch {
        resolve(null);
      }
    });
    req.on("error", () => resolve(null));
  });
}
