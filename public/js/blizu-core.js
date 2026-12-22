const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";
export const GEO_PRECISION = 5;
export const FRESH_MS = 60_000;
export const STALE_AT_MS = 60_000;
export const AHEAD_MS = 5 * 60_000;
export const POP_NEW_MS = 5 * 60_000;
export const POP_FRIEND_MS = 30 * 60_000;

export function geohash(lat, lon, precision = GEO_PRECISION) {
  let latR = [-90, 90];
  let lonR = [-180, 180];
  let out = "";
  let bits = 0;
  let ch = 0;
  let even = true;
  while (out.length < precision) {
    const r = even ? lonR : latR;
    const v = even ? lon : lat;
    const mid = (r[0] + r[1]) / 2;
    ch <<= 1;
    if (v >= mid) {
      ch |= 1;
      r[0] = mid;
    } else r[1] = mid;
    even = !even;
    if (++bits === 5) {
      out += BASE32[ch];
      bits = 0;
      ch = 0;
    }
  }
  return out;
}

export function cellSize(precision = GEO_PRECISION) {
  const lonBits = Math.ceil((precision * 5) / 2);
  const latBits = Math.floor((precision * 5) / 2);
  return { h: 180 / 2 ** latBits, w: 360 / 2 ** lonBits };
}

export function cellsAround(lat, lon, precision = GEO_PRECISION) {
  const { h, w } = cellSize(precision);
  const out = new Set();
  for (const dy of [-1, 0, 1]) {
    for (const dx of [-1, 0, 1]) {
      const y = Math.max(-89.999, Math.min(89.999, lat + dy * h));
      let x = lon + dx * w;
      if (x > 180) x -= 360;
      if (x < -180) x += 360;
      out.add(geohash(y, x, precision));
    }
  }
  return [...out];
}

const isCode = (s) => typeof s === "string" && /^\d{4}$/.test(s);
const isOwner = (s) => typeof s === "string" && /^[0-9a-f]{32}$/.test(s);
const isGame = (s) => typeof s === "string" && /^[a-z0-9]{2,20}$/.test(s);

export function readAnnounce(text, now = Date.now()) {
  if (!text) return null;
  let m;
  try {
    m = JSON.parse(text);
  } catch {
    return null;
  }
  if (!m || typeof m !== "object" || m.v !== 1 || !isCode(m.code)) return null;
  const at = Number(m.at);
  if (!Number.isFinite(at) || now - at > STALE_AT_MS || at - now > AHEAD_MS) return null;
  const name = String(m.name ?? "").replace(/\s+/g, " ").trim().slice(0, 16);
  if (!name) return null;
  const since = Number(m.since);
  return {
    code: m.code,
    name,
    color: typeof m.color === "string" && /^#[0-9a-fA-F]{6}$/.test(m.color) ? m.color : "#9B5DE5",
    n: Math.max(1, Math.min(40, Math.floor(Number(m.n)) || 1)),
    game: isGame(m.game) ? m.game : null,
    playing: m.playing === true,
    site: m.site === "gh" || m.site === "krug" ? m.site : null,
    owner: isOwner(m.owner) ? m.owner : null,
    at,
    since: Number.isFinite(since) && since <= at ? since : at,
  };
}

export function makeAnnounce({ code, name, color, n, game, playing, site, owner, since }, now = Date.now()) {
  return JSON.stringify({ v: 1, code, name: String(name ?? "").slice(0, 16), color, n, game: game ?? null, playing: !!playing, site, owner: owner ?? null, at: now, since: since ?? now });
}

export class Board {
  constructor({ site, now = () => Date.now() }) {
    this.site = site;
    this.now = now;
    this.rooms = new Map();
  }

  take(entry, { friend = false, near = false } = {}) {
    if (!entry || entry.site !== this.site) return false;
    const t = this.now();
    const old = this.rooms.get(entry.code);
    const next = {
      ...entry,
      friend: friend || (old?.friend ?? false),
      near: near || (old?.near ?? false),
      heard: t,
      firstHeard: old?.firstHeard ?? t,
    };
    this.rooms.set(entry.code, next);
    return !old || old.n !== next.n || old.game !== next.game || old.playing !== next.playing || old.name !== next.name || old.friend !== next.friend || old.near !== next.near;
  }

  drop(code) {
    return this.rooms.delete(code);
  }

  sweep() {
    const t = this.now();
    let changed = false;
    for (const [code, r] of this.rooms) {
      if (t - r.heard > FRESH_MS) {
        this.rooms.delete(code);
        changed = true;
      }
    }
    return changed;
  }

  list({ exclude = [], self = null } = {}) {
    return [...this.rooms.values()]
      .filter((r) => !exclude.includes(r.code) && (!self || r.owner !== self))
      .sort((a, b) => Number(b.friend) - Number(a.friend) || Number(a.playing) - Number(b.playing) || b.since - a.since);
  }
}

export function shouldPop(room, now = Date.now()) {
  if (room.playing) return false;
  const age = now - room.since;
  return room.friend ? age < POP_FRIEND_MS : room.near && age < POP_NEW_MS;
}

export function topicCode(topic) {
  const last = String(topic).split("/").pop();
  return isCode(last) ? last : null;
}
