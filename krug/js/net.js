import { useEffect, useState } from "./lib.js";
import { store, update } from "./store.js";
import { P2P } from "./base.js";
import { Rooms } from "../shared/rooms.js";
import { hostLink, guestLink, BROKERS } from "./relay.js";
import { myBell, ring } from "./zvono.js";

const listeners = new Set();
export const net = {
  status: "idle",
  room: null,
  you: null,
  view: null,
  error: null,
  note: null,
  pendingJoin: null,
};

let ws = null;
let retry = 0;
let wanted = false;
let pingTimer = null;
let queue = [];
let pendingGame = null;
let lastSeen = 0;
let retryTimer = 0;
let target = null;
let creating = false;

const HOST_KEY = "krug.host";
const HOST_FRESH_MS = 45 * 60_000;

function savedHost() {
  try {
    const snap = JSON.parse(localStorage.getItem(HOST_KEY) || "null");
    return snap && Date.now() - snap.at < HOST_FRESH_MS ? snap : null;
  } catch {
    return null;
  }
}

function saveHost(snap) {
  try {
    if (snap) localStorage.setItem(HOST_KEY, JSON.stringify({ ...snap, at: Date.now() }));
    else localStorage.removeItem(HOST_KEY);
  } catch {}
}

function brokers() {
  try {
    return JSON.parse(localStorage.getItem("krug.brokers") || "null") ?? BROKERS;
  } catch {
    return BROKERS;
  }
}

function resumeTarget() {
  const code = store.state.lastRoom;
  if (!code) return null;
  const snap = savedHost();
  if (snap?.room?.code === code) return { kind: "host", restore: snap };
  return { kind: "guest", code, resume: true };
}

function openLink() {
  if (!P2P) return new WebSocket(url());
  if (target.kind === "host") return hostLink({ Rooms, brokers: brokers(), restore: target.restore ?? null, save: saveHost });
  const link = guestLink({ code: target.code, resume: !!target.resume, brokers: brokers() });
  link.start(store.state.profile.token);
  return link;
}

function dropLink() {
  const old = ws;
  ws = null;
  clearInterval(pingTimer);
  clearTimeout(retryTimer);
  if (!old) return;
  old.onclose = old.onmessage = old.onopen = null;
  try {
    old.close();
  } catch {}
}

function aim(next) {
  dropLink();
  target = next;
  queue = [];
  retry = 0;
}

export function createRoom(game = null) {
  pendingGame = game;
  send({ t: "create", pub: store.state.roomPub !== false });
}

export function setRoomPublic(pub) {
  update((s) => (s.roomPub = pub));
  send({ t: "setPublic", pub });
  if (pub && net.room?.hostId === net.you) callFriends(net.room.code);
}

const emit = () => {
  const snap = { ...net };
  for (const l of listeners) l(snap);
};

function url() {
  return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
}

export function connect() {
  wanted = true;
  if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
  if (P2P && !target) target = resumeTarget();
  if (P2P && !target) {
    net.status = "open";
    emit();
    return;
  }
  net.status = "connecting";
  emit();
  clearTimeout(retryTimer);
  ws = openLink();
  ws.onopen = () => {
    retry = 0;
    lastSeen = Date.now();
    net.status = "open";
    net.error = null;
    const { profile } = store.state;
    raw({ t: "hello", token: profile.token, name: profile.name, color: profile.color, bell: myBell() });
    for (const m of queue) raw(m);
    queue = [];
    clearInterval(pingTimer);
    pingTimer = setInterval(() => {
      if (Date.now() - lastSeen > 50000) return redial();
      raw({ t: "ping" });
    }, 20000);
    emit();
  };
  ws.onmessage = (e) => {
    lastSeen = Date.now();
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return;
    }
    receive(msg);
  };
  ws.onclose = (e) => {
    clearInterval(pingTimer);
    ws = null;
    if (P2P && linkEnded(e?.reason)) return;
    net.status = wanted ? "reconnecting" : "idle";
    emit();
    if (wanted) {
      const delay = Math.min(8000, 500 * 2 ** retry++);
      retryTimer = setTimeout(() => wanted && connect(), delay);
    }
  };
  ws.onerror = () => {};
}

function linkEnded(reason) {
  if (reason === "lost") {
    target = { ...target, resume: true };
    return false;
  }
  if (reason === "offline" && target?.kind === "host" && target.restore) return false;
  if (reason !== "nohost" && reason !== "offline") return false;
  const joining = net.pendingJoin;
  target = null;
  queue = [];
  pendingGame = null;
  net.status = "open";
  if (reason === "offline") net.error = { msg: "Nema interneta. Proveri vezu pa probaj ponovo.", at: Date.now() };
  else if (joining) net.error = { msg: "Nema sobe sa tim kodom.", at: Date.now() };
  else if (net.room || store.state.lastRoom) {
    saveHost(null);
    clearRoom("Soba je zatvorena.");
  }
  net.pendingJoin = null;
  emit();
  return true;
}

function redial() {
  if (P2P && target) target = { ...target, resume: true };
  const old = ws;
  if (old) {
    old.onclose = old.onmessage = old.onopen = null;
    try {
      old.close();
    } catch {}
  }
  clearInterval(pingTimer);
  ws = null;
  retry = 0;
  connect();
}

function wake() {
  if (!wanted) return;
  ws?.wake?.();
  if (P2P && !target) return;
  if (!ws || ws.readyState > 1) {
    retry = 0;
    return connect();
  }
  if (ws.readyState !== 1) return;
  const sent = Date.now();
  raw({ t: "ping" });
  setTimeout(() => {
    if (wanted && lastSeen < sent) redial();
  }, 4000);
}

addEventListener("online", wake);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") wake();
});

function receive(msg) {
  switch (msg.t) {
    case "hello":
      if (msg.room) update((s) => (s.lastRoom = msg.room));
      else if (net.pendingJoin) {
        raw({ t: "join", code: net.pendingJoin });
      } else if (P2P && (target?.resume || target?.restore)) {
        clearRoom(net.room ? "Soba je zatvorena." : null);
        setTimeout(release, 0);
      } else if (store.state.lastRoom && net.room) {
        clearRoom("Soba je zatvorena.");
      }
      break;
    case "room":
      if (pendingGame && !net.room && msg.room.hostId === msg.you && !msg.room.gameId) {
        raw({ t: "setGame", ...pendingGame });
      }
      pendingGame = null;
      if (creating && msg.room.hostId === msg.you) {
        creating = false;
        callFriends(msg.room.code);
      }
      net.room = msg.room;
      net.you = msg.you;
      net.pendingJoin = null;
      if (!msg.room.playing) net.view = null;
      update((s) => (s.lastRoom = msg.room.code));
      break;
    case "view":
      net.view = msg.view;
      break;
    case "err":
      pendingGame = null;
      net.error = { msg: msg.msg, at: Date.now() };
      if (msg.code === "noroom") {
        net.pendingJoin = null;
        if (P2P) setTimeout(release, 0);
      }
      break;
    case "note":
      net.note = { msg: msg.msg, at: Date.now() };
      break;
    case "kicked":
      clearRoom("Domaćin te je izbacio iz sobe.");
      if (P2P) setTimeout(release, 0);
      break;
    case "left":
    case "gone":
      clearRoom(null);
      if (P2P) setTimeout(release, 0);
      break;
  }
  emit();
}

async function callFriends(code) {
  await new Promise((r) => setTimeout(r, 3000));
  if (net.room?.code !== code || net.room.pub === false || net.room.hostId !== net.you) return;
  const sent = await ring(code).catch(() => 0);
  if (!sent) return;
  net.note = { msg: sent === 1 ? "Javljeno jednom drugaru" : `Javljeno drugarima: ${sent}`, at: Date.now() };
  emit();
}

function clearRoom(reason) {
  net.room = null;
  net.you = null;
  net.view = null;
  if (reason) net.note = { msg: reason, at: Date.now() };
  update((s) => (s.lastRoom = null));
}

function release() {
  if (net.room) return;
  aim(null);
  if (net.status !== "idle") net.status = "open";
  emit();
}

function raw(msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
  else queue.push(msg);
}

export function send(msg) {
  if (msg.t === "create" || msg.t === "join") creating = msg.t === "create";
  if (P2P && msg.t === "create") {
    aim({ kind: "host" });
    connect();
    return raw(msg);
  }
  if (P2P && msg.t === "join") {
    if (!(ws?.kind === "guest" && ws.code === msg.code && ws.readyState < 2)) {
      aim({ kind: "guest", code: msg.code });
      connect();
    }
    return raw(msg);
  }
  if (P2P && !target) return;
  if (!ws || ws.readyState > 1) connect();
  raw(msg);
}

export function joinRoom(code) {
  net.pendingJoin = code;
  emit();
  send({ t: "join", code });
}

export function leaveRoom() {
  send({ t: "leave" });
  clearRoom(null);
  if (P2P) {
    const link = ws;
    ws = null;
    target = null;
    queue = [];
    clearInterval(pingTimer);
    if (link) {
      link.onclose = link.onmessage = link.onopen = null;
      setTimeout(() => link.close(), 300);
    }
    net.status = "open";
  }
  emit();
}

export function act(action) {
  if (!net.room) return;
  send({ t: "act", action: { step: net.view?.step, ...action } });
}

export const onNet = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function useNet() {
  const [s, set] = useState({ ...net });
  useEffect(() => {
    listeners.add(set);
    set({ ...net });
    return () => listeners.delete(set);
  }, []);
  return s;
}
