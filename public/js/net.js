import { useEffect, useState } from "./lib.js";
import { store, update } from "./store.js";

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

export function createRoom(game = null) {
  pendingGame = game;
  send({ t: "create" });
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
  net.status = "connecting";
  emit();
  ws = new WebSocket(url());
  ws.onopen = () => {
    retry = 0;
    net.status = "open";
    net.error = null;
    const { profile } = store.state;
    raw({ t: "hello", token: profile.token, name: profile.name, color: profile.color });
    for (const m of queue) raw(m);
    queue = [];
    clearInterval(pingTimer);
    pingTimer = setInterval(() => raw({ t: "ping" }), 20000);
    emit();
  };
  ws.onmessage = (e) => {
    let msg;
    try {
      msg = JSON.parse(e.data);
    } catch {
      return;
    }
    receive(msg);
  };
  ws.onclose = () => {
    clearInterval(pingTimer);
    ws = null;
    net.status = wanted ? "reconnecting" : "idle";
    emit();
    if (wanted) {
      const delay = Math.min(8000, 500 * 2 ** retry++);
      setTimeout(() => wanted && connect(), delay);
    }
  };
  ws.onerror = () => {};
}

function receive(msg) {
  switch (msg.t) {
    case "hello":
      if (msg.room) update((s) => (s.lastRoom = msg.room));
      else if (net.pendingJoin) {
        raw({ t: "join", code: net.pendingJoin });
      } else if (store.state.lastRoom && net.room) {
        clearRoom("Soba je zatvorena.");
      }
      break;
    case "room":
      if (pendingGame && !net.room && msg.room.hostId === msg.you && !msg.room.gameId) {
        raw({ t: "setGame", ...pendingGame });
      }
      pendingGame = null;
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
      if (msg.code === "noroom") net.pendingJoin = null;
      break;
    case "note":
      net.note = { msg: msg.msg, at: Date.now() };
      break;
    case "kicked":
      clearRoom("Domaćin te je izbacio iz sobe.");
      break;
    case "left":
    case "gone":
      clearRoom(null);
      break;
  }
  emit();
}

function clearRoom(reason) {
  net.room = null;
  net.you = null;
  net.view = null;
  if (reason) net.note = { msg: reason, at: Date.now() };
  update((s) => (s.lastRoom = null));
}

function raw(msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
  else queue.push(msg);
}

export function send(msg) {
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
  emit();
}

export function act(action) {
  send({ t: "act", action: { ...action, step: net.view?.step } });
}

export function useNet() {
  const [s, set] = useState({ ...net });
  useEffect(() => {
    listeners.add(set);
    set({ ...net });
    return () => listeners.delete(set);
  }, []);
  return s;
}
