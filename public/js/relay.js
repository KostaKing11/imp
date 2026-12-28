import { Mqtt } from "./mqtt.js";

export const NS = "kostaking11-krug/v1";
export const BROKERS = [
  { url: "wss://broker.hivemq.com:8884/mqtt" },
  { url: "wss://broker.emqx.io:8084/mqtt" },
  { url: "wss://public.cloud.shiftr.io", username: "public", password: "public" },
  { url: "wss://test.mosquitto.org:8081" },
];

const HOST_OPEN_MS = 10_000;
const JOIN_WAIT_MS = 10_000;
const RESUME_WAIT_MS = 120_000;
const GUEST_SILENT_MS = 50_000;
const HI_EVERY_MS = 1500;
const SPARE_AFTER_MS = 2500;

const hostTopic = (code) => `${NS}/${code}/h`;
const guestTopic = (code, cid) => `${NS}/${code}/g/${cid}`;
const isId = (s) => typeof s === "string" && /^[a-z0-9]{8,24}$/.test(s);

export const randomId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => (b % 36).toString(36)).join("");

const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

export async function hashToken(token) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`krug|${token}`));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}

function makeLink() {
  const link = { readyState: 0, onopen: null, onmessage: null, onclose: null };
  link.opened = () => {
    if (link.readyState !== 0) return;
    link.readyState = 1;
    link.onopen?.();
  };
  link.deliver = (msg) => {
    if (link.readyState === 1) link.onmessage?.({ data: JSON.stringify(msg) });
  };
  link.ended = (reason) => {
    if (link.readyState === 3) return;
    link.readyState = 3;
    link.onclose?.({ reason });
  };
  return link;
}

export function hostLink({ Rooms, brokers = BROKERS, restore = null, save = () => {}, now = () => Date.now() }) {
  const link = makeLink();
  const hid = isId(restore?.hid) ? restore.hid : randomId();
  const local = { local: true, token: null };
  const guests = new Map();
  const slots = brokers.map((cfg) => ({ cfg, mqtt: null, retry: 0, timer: 0 }));
  let code = null;
  let alive = true;
  let saveTimer = 0;

  const rooms = new Rooms({
    now,
    send(conn, msg) {
      if (conn === local) {
        if (msg.t === "room") useCode(msg.room.code);
        setTimeout(() => link.deliver(msg), 0);
        return;
      }
      toGuest(conn, msg);
    },
  });

  const known = new Set();
  if (restore && rooms.restore(restore)) {
    code = restore.room.code;
    for (const cid of restore.guests ?? []) if (isId(cid)) known.add(cid);
  }

  function toGuest(conn, msg) {
    const mqtt = slots[conn.broker]?.mqtt;
    if (mqtt) mqtt.publish(guestTopic(conn.code, conn.cid), JSON.stringify({ h: hid, m: msg }));
  }

  function useCode(next) {
    if (next === code) return;
    code = next;
    for (const s of slots) s.mqtt?.subscribe(hostTopic(code));
  }

  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => save(snapshot()), 250);
  }

  function snapshot() {
    const snap = code ? rooms.snapshot(code) : null;
    return snap && { ...snap, hid, guests: [...guests.keys()] };
  }

  function dial(i) {
    const slot = slots[i];
    if (!alive || slot.mqtt) return;
    clearTimeout(slot.timer);
    const mqtt = new Mqtt(slot.cfg.url, slot.cfg);
    mqtt
      .connect()
      .then(() => {
        if (!alive) return mqtt.close();
        slot.mqtt = mqtt;
        slot.retry = 0;
        mqtt.onMessage = (topic, text) => fromGuest(i, topic, text);
        mqtt.onClose = () => {
          slot.mqtt = null;
          later(i);
        };
        if (code) mqtt.subscribe(hostTopic(code));
        for (const cid of known) if (!guests.has(cid)) mqtt.publish(guestTopic(code, cid), JSON.stringify({ h: hid, m: { t: "__hi" } }));
        link.opened();
      })
      .catch(() => later(i));
  }

  function later(i) {
    if (!alive) return;
    const slot = slots[i];
    clearTimeout(slot.timer);
    slot.timer = setTimeout(() => dial(i), Math.min(15_000, 1000 * 2 ** slot.retry++));
  }

  function fromGuest(i, topic, text) {
    if (!code || topic !== hostTopic(code)) return;
    const env = parse(text);
    if (!env || !isId(env.c)) return;
    if (env.to && env.to !== hid) return;
    let g = guests.get(env.c);
    const hi = () => slots[i].mqtt?.publish(guestTopic(code, env.c), JSON.stringify({ h: hid, m: { t: "__hi" } }));
    if (env.bye) {
      if (g) dropGuest(env.c, g);
      return;
    }
    if (!g && guests.size >= 40) return;
    const fresh = !g;
    if (fresh) {
      g = { conn: { cid: env.c, code, broker: i, token: null, budget: 40 }, seen: now() };
      guests.set(env.c, g);
    }
    g.seen = now();
    g.conn.broker = i;
    if (env.hi || (fresh && env.m?.t !== "hello")) return hi();
    if (!env.m || --g.conn.budget < 0) return;
    rooms.handle(g.conn, env.m);
    persist();
  }

  function dropGuest(cid, g) {
    guests.delete(cid);
    rooms.disconnect(g.conn);
    persist();
  }

  const budgetTimer = setInterval(() => {
    for (const g of guests.values()) g.conn.budget = 40;
  }, 2000);

  const tickTimer = setInterval(() => {
    const t = now();
    for (const [cid, g] of guests) if (t - g.seen > GUEST_SILENT_MS) dropGuest(cid, g);
    rooms.tick();
    persist();
  }, 5000);

  const openTimer = setTimeout(() => {
    if (link.readyState === 0) {
      teardown();
      link.ended("offline");
    }
  }, HOST_OPEN_MS);

  function teardown() {
    alive = false;
    rooms.stop();
    clearInterval(budgetTimer);
    clearInterval(tickTimer);
    clearTimeout(openTimer);
    for (const s of slots) {
      clearTimeout(s.timer);
      s.mqtt?.close();
      s.mqtt = null;
    }
  }

  link.send = (text) => {
    const msg = parse(text);
    if (!msg || !alive) return;
    if (msg.t === "leave") {
      for (const g of guests.values()) {
        toGuest(g.conn, { t: "note", msg: "Domaćin je zatvorio sobu." });
        toGuest(g.conn, { t: "gone" });
      }
      guests.clear();
      known.clear();
      rooms.rooms.clear();
      rooms.byToken.clear();
      setTimeout(() => link.deliver({ t: "left" }), 0);
      clearTimeout(saveTimer);
      save(null);
      code = null;
      return;
    }
    rooms.handle(local, msg);
    persist();
  };

  link.close = () => {
    if (!alive) return;
    clearTimeout(saveTimer);
    save(snapshot());
    teardown();
    link.readyState = 3;
  };

  link.wake = () => {
    slots.forEach((s, i) => {
      if (!s.mqtt) {
        s.retry = 0;
        dial(i);
      }
    });
  };

  link.kind = "host";
  link.rooms = rooms;
  slots.forEach((_, i) => dial(i));
  return link;
}

export function guestLink({ code, resume = false, brokers = BROKERS }) {
  const link = makeLink();
  const cid = randomId();
  const slots = brokers.map((cfg) => ({ cfg, mqtt: null, timer: 0 }));
  let chosen = -1;
  let hid = null;
  let alive = true;
  let token = null;
  let everConnected = false;

  const publish = (i, env) => slots[i]?.mqtt?.publish(hostTopic(code), JSON.stringify({ c: cid, ...env }));

  function dial(i) {
    const slot = slots[i];
    if (!alive || slot.mqtt || (chosen >= 0 && chosen !== i)) return;
    const mqtt = new Mqtt(slot.cfg.url, slot.cfg);
    mqtt
      .connect()
      .then(() => {
        if (!alive || (chosen >= 0 && chosen !== i)) return mqtt.close();
        slot.mqtt = mqtt;
        everConnected = true;
        mqtt.onMessage = (topic, text) => fromHost(i, topic, text);
        mqtt.onClose = () => {
          slot.mqtt = null;
          if (i === chosen) return finish("lost");
          if (chosen < 0) slot.timer = setTimeout(() => dial(i), 2000);
        };
        mqtt.subscribe(guestTopic(code, cid));
        publish(i, { hi: 1 });
      })
      .catch(() => {
        if (alive && chosen < 0) slot.timer = setTimeout(() => dial(i), 2000);
      });
  }

  function fromHost(i, topic, text) {
    if (topic !== guestTopic(code, cid)) return;
    const env = parse(text);
    if (!env || !isId(env.h) || !env.m) return;
    if (chosen < 0) {
      if (env.m.t !== "__hi") return;
      chosen = i;
      hid = env.h;
      clearInterval(hiTimer);
      clearTimeout(waitTimer);
      slots.forEach((s, j) => {
        if (j === i) return;
        clearTimeout(s.timer);
        s.mqtt?.close();
        s.mqtt = null;
      });
      link.opened();
      return;
    }
    if (i !== chosen || env.h !== hid) return;
    if (env.m.t === "__hi") return link.onopen?.();
    link.deliver(env.m);
  }

  const hiTimer = setInterval(() => {
    slots.forEach((s, i) => s.mqtt && publish(i, { hi: 1 }));
  }, HI_EVERY_MS);

  const waitTimer = setTimeout(() => finish(everConnected ? "nohost" : "offline"), resume ? RESUME_WAIT_MS : JOIN_WAIT_MS);

  function teardown() {
    alive = false;
    clearInterval(hiTimer);
    clearTimeout(waitTimer);
    for (const s of slots) {
      clearTimeout(s.timer);
      s.mqtt?.close();
      s.mqtt = null;
    }
  }

  function finish(reason) {
    if (!alive) return;
    teardown();
    link.ended(reason);
  }

  link.send = (text) => {
    const msg = parse(text);
    if (!msg || chosen < 0) return;
    if (msg.t === "hello") msg.token = token;
    publish(chosen, { to: hid, m: msg });
  };

  link.close = () => {
    if (!alive) return;
    if (chosen >= 0) publish(chosen, { to: hid, bye: 1 });
    teardown();
    link.readyState = 3;
  };

  link.wake = () => {};
  link.kind = "guest";
  link.code = code;
  link.start = (plainToken) =>
    hashToken(plainToken).then((t) => {
      token = t;
      dial(0);
      slots.slice(1).forEach((slot, k) => (slot.timer = setTimeout(() => dial(k + 1), SPARE_AFTER_MS)));
    });
  return link;
}
