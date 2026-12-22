import { store, update, onStore } from "./store.js";
import { P2P } from "./base.js";
import { Mqtt } from "./mqtt.js";
import { NS, BROKERS } from "./relay.js";
import { myBell } from "./zvono.js";
import { onNet, net } from "./net.js";
import { useEffect, useState } from "./lib.js";
import { Board, readAnnounce, makeAnnounce, cellsAround, geohash, topicCode } from "./blizu-core.js";

const SERVER = "https://krug.kosat.dpdns.org";
const SITE = P2P ? "gh" : "krug";
const BEAT_MS = 20_000;
const NET_TTL_MS = 10 * 60_000;
const GEO_TTL_MS = 10 * 60_000;
const LINKS = 2;
const MAX_FRIENDS = 40;

const friendTopic = (owner) => `${NS}/drug/${owner}`;
const netBase = (id) => `${NS}/javne/${SITE}/n/${id}`;
const geoBase = (cell) => `${NS}/javne/${SITE}/g/${cell}`;

const board = new Board({ site: SITE });
const watchers = new Set();
const state = { rooms: [], netId: null, geo: "off", online: false };

let links = [];
let dialing = false;
let retry = 0;
let retryTimer = 0;
let sweepTimer = 0;
let beatTimer = 0;
let netAt = 0;
let geoAt = 0;
let cells = [];
let myCell = null;
let subscribed = new Set();
let announced = null;
let since = 0;
let started = false;

function brokers() {
  try {
    return JSON.parse(localStorage.getItem("krug.brokers") || "null") ?? BROKERS;
  } catch {
    return BROKERS;
  }
}

function emit() {
  state.rooms = board.list({ exclude: net.room ? [net.room.code] : [], self: myBell() });
  state.online = links.length > 0;
  const snap = { ...state };
  for (const w of watchers) w(snap);
}

const hosting = () => !!(net.room && net.room.hostId === net.you);
const wanted = () => document.visibilityState === "visible" || hosting();

function friendOwners() {
  const z = store.state.zvono ?? {};
  const list = [...(store.state.drugari ?? []).map((d) => d.owner), ...(z.prati ?? []).map((p) => p.owner)];
  return [...new Set(list)].filter((o) => /^[0-9a-f]{32}$/.test(o)).slice(0, MAX_FRIENDS);
}

function patterns() {
  const out = friendOwners().map(friendTopic);
  if (state.netId) out.push(`${netBase(state.netId)}/+`);
  for (const c of cells) out.push(`${geoBase(c)}/+`);
  return out;
}

function matchKind(topic) {
  if (topic.startsWith(`${NS}/drug/`)) return friendOwners().some((o) => topic === friendTopic(o)) ? "friend" : null;
  if (state.netId && topic.startsWith(`${netBase(state.netId)}/`)) return "near";
  if (cells.some((c) => topic.startsWith(`${geoBase(c)}/`))) return "near";
  return null;
}

function resubscribe() {
  const want = patterns();
  for (const l of links) for (const t of want) if (!l.subs.has(t)) {
    l.subs.add(t);
    l.mqtt.subscribe(t);
  }
  subscribed = new Set(want);
}

function onMessage(topic, text) {
  const kind = matchKind(topic);
  if (!kind) return;
  const entry = readAnnounce(text);
  if (!entry) {
    if (!text && kind === "near") {
      const code = topicCode(topic);
      if (code && board.rooms.get(code) && !board.rooms.get(code).friend) {
        board.drop(code);
        emit();
      }
    } else if (!text && kind === "friend") {
      for (const r of board.rooms.values()) if (r.friend && friendTopic(r.owner) === topic) board.drop(r.code);
      emit();
    }
    return;
  }
  if (kind === "near" && topicCode(topic) !== entry.code) return;
  if (kind === "friend" && friendTopic(entry.owner ?? "") !== topic) return;
  if (board.take(entry, { friend: kind === "friend", near: kind === "near" })) emit();
}

async function dial() {
  if (dialing || links.length >= LINKS || !wanted()) return;
  dialing = true;
  const list = brokers();
  for (const cfg of list) {
    if (links.length >= LINKS || !wanted()) break;
    if (links.some((l) => l.url === cfg.url)) continue;
    const mqtt = new Mqtt(cfg.url, cfg);
    try {
      await mqtt.connect(6000);
    } catch {
      continue;
    }
    if (!wanted()) {
      mqtt.close();
      break;
    }
    const link = { url: cfg.url, mqtt, subs: new Set() };
    mqtt.onMessage = onMessage;
    mqtt.onClose = () => {
      links = links.filter((l) => l !== link);
      emit();
      later();
    };
    links.push(link);
    retry = 0;
    resubscribe();
    if (announced) publishAnnounce(true);
    emit();
  }
  dialing = false;
  if (links.length < LINKS) later();
}

function later() {
  clearTimeout(retryTimer);
  if (!wanted()) return;
  retryTimer = setTimeout(dial, Math.min(30_000, 2000 * 2 ** retry++));
}

function hangup() {
  clearTimeout(retryTimer);
  for (const l of links) {
    l.mqtt.onClose = () => {};
    l.mqtt.close();
  }
  links = [];
  emit();
}

async function refreshNet(force = false) {
  if (!force && state.netId && Date.now() - netAt < NET_TTL_MS) return;
  netAt = Date.now();
  try {
    const res = await fetch(`${P2P ? SERVER : ""}/api/mreza`, { cache: "no-store" });
    const id = (await res.json()).id;
    const next = typeof id === "string" && /^[0-9a-f]{16}$/.test(id) ? id : null;
    if (next !== state.netId) {
      state.netId = next;
      resubscribe();
      if (announced) publishAnnounce(true);
      emit();
    }
  } catch {}
}

const geoSupported = () => "geolocation" in navigator && !window.KrugAndroid;

function position() {
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, maximumAge: GEO_TTL_MS, timeout: 15_000 }));
}

async function refreshGeo(force = false) {
  if (!geoSupported()) {
    state.geo = "none";
    return;
  }
  if (!store.state.blizuGeo) {
    state.geo = "off";
    if (cells.length) {
      cells = [];
      myCell = null;
      resubscribe();
    }
    return;
  }
  if (!force && cells.length && Date.now() - geoAt < GEO_TTL_MS) return;
  geoAt = Date.now();
  state.geo = cells.length ? "on" : "wait";
  emit();
  try {
    const p = await position();
    const { latitude: lat, longitude: lon } = p.coords;
    const nextCell = geohash(lat, lon);
    const changed = nextCell !== myCell;
    myCell = nextCell;
    cells = cellsAround(lat, lon);
    state.geo = "on";
    if (changed) {
      resubscribe();
      if (announced) publishAnnounce(true);
    }
  } catch (e) {
    state.geo = e?.code === 1 ? "denied" : cells.length ? "on" : "error";
    if (e?.code === 1) update((st) => (st.blizuGeo = false));
  }
  emit();
}

export async function enableGeo() {
  update((st) => (st.blizuGeo = true));
  await refreshGeo(true);
  return state.geo;
}

export function disableGeo() {
  update((st) => (st.blizuGeo = false));
  refreshGeo(true);
}

function roomAnnounce() {
  const room = net.room;
  if (!room || room.hostId !== net.you || room.pub === false) return null;
  const me = room.players.find((p) => p.id === net.you);
  const owner = myBell();
  return {
    code: room.code,
    name: me?.name ?? store.state.profile.name,
    color: me?.color ?? store.state.profile.color,
    n: room.players.filter((p) => p.online).length,
    game: room.gameId,
    playing: !!room.playing,
    site: SITE,
    owner,
    tellFriends: store.state.zvono?.javi !== false && !!owner,
  };
}

function targets(a) {
  const out = [];
  if (a.tellFriends) out.push(friendTopic(a.owner));
  if (state.netId) out.push(`${netBase(state.netId)}/${a.code}`);
  if (myCell) out.push(`${geoBase(myCell)}/${a.code}`);
  return out;
}

function sendAll(topic, text) {
  for (const l of links) l.mqtt.publish(topic, text, true);
}

function publishAnnounce(force = false) {
  const a = roomAnnounce();
  const prev = announced;
  if (!a) {
    if (prev) for (const t of prev.topics) sendAll(t, "");
    announced = null;
    since = 0;
    return;
  }
  if (!prev || prev.code !== a.code) since = Date.now();
  const topics = targets(a);
  if (prev) for (const t of prev.topics) if (!topics.includes(t)) sendAll(t, "");
  const body = makeAnnounce({ ...a, since });
  const key = JSON.stringify({ ...a, topics });
  if (!force && prev?.key === key && Date.now() - prev.sent < BEAT_MS - 1000) return;
  for (const t of topics) sendAll(t, body);
  announced = { code: a.code, topics, key, sent: Date.now() };
}

function rememberPlayers() {
  const room = net.room;
  const mine = myBell();
  if (!room) return;
  const others = room.players.filter((p) => p.bell && p.bell !== mine && p.id !== net.you);
  if (!others.length) return;
  const list = store.state.drugari ?? [];
  const fresh = others.filter((p) => {
    const old = list.find((d) => d.owner === p.bell);
    return !old || old.name !== p.name || Date.now() - old.at > 6 * 3600_000;
  });
  if (!fresh.length) return;
  update((st) => {
    const now = Date.now();
    const rest = (st.drugari ?? []).filter((d) => !others.some((p) => p.bell === d.owner));
    st.drugari = [...others.map((p) => ({ owner: p.bell, name: String(p.name).slice(0, 16), at: now })), ...rest].slice(0, MAX_FRIENDS);
  });
}

export function forgetFriend(owner) {
  update((st) => {
    st.drugari = (st.drugari ?? []).filter((d) => d.owner !== owner);
  });
}

function wake() {
  if (wanted()) {
    dial();
    refreshNet();
    refreshGeo();
    publishAnnounce();
  } else hangup();
}

export function startBlizu() {
  if (started) return;
  started = true;
  let lastFriends = "";
  onStore(() => {
    const f = friendOwners().join();
    if (f !== lastFriends) {
      lastFriends = f;
      resubscribe();
    }
    publishAnnounce();
  });
  let lastRoom = null;
  onNet(() => {
    rememberPlayers();
    const code = net.room?.code ?? null;
    publishAnnounce();
    if (code !== lastRoom) {
      lastRoom = code;
      if (hosting()) dial();
      emit();
    }
  });
  document.addEventListener("visibilitychange", wake);
  addEventListener("online", () => {
    retry = 0;
    refreshNet(true);
    wake();
  });
  clearInterval(sweepTimer);
  sweepTimer = setInterval(() => {
    if (board.sweep()) emit();
  }, 5000);
  clearInterval(beatTimer);
  beatTimer = setInterval(() => {
    if (announced || roomAnnounce()) publishAnnounce(true);
  }, BEAT_MS);
  state.geo = geoSupported() ? (store.state.blizuGeo ? "wait" : "off") : "none";
  wake();
}

export function useBlizu() {
  const [s, set] = useState({ ...state });
  useEffect(() => {
    watchers.add(set);
    set({ ...state });
    return () => watchers.delete(set);
  }, []);
  return s;
}

export function onBlizu(fn) {
  watchers.add(fn);
  return () => watchers.delete(fn);
}

export const blizuState = () => ({ ...state });
