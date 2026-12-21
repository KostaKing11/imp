import { store, update } from "./store.js";
import { P2P } from "./base.js";

const SERVER = "https://krug.kosat.dpdns.org";
const API = `${P2P ? SERVER : ""}/api/zvono/`;
const RUNG = "krug.zvono.rung";
const RUNG_FRESH_MS = 45 * 60_000;
const GH_SITE = "http://kostaking11.github.io/imp/krug/";

export class ZvonoError extends Error {}

const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export async function ownerOf(key) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`krug-zvono|${key}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

async function init() {
  const z = store.state.zvono ?? {};
  if (z.key && z.owner) return;
  const key = z.key ?? b64u(crypto.getRandomValues(new Uint8Array(24)));
  const owner = await ownerOf(key);
  update((st) => {
    st.zvono = { prati: [], javi: true, ...st.zvono, key, owner };
  });
}

try {
  await init();
} catch {}

export const myBell = () => store.state.zvono?.owner ?? null;
export const following = (owner) => !!store.state.zvono?.prati?.some((p) => p.owner === owner);
export const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;
export const inApk = () => !!window.KrugAndroid;
export const browserLink = (owner, name) => `${GH_SITE}?prati=${owner}&ime=${encodeURIComponent(name)}`;

async function post(action, body) {
  let res;
  try {
    res = await fetch(API + action, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ZvonoError("Server za obaveštenja se ne javlja.");
  }
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new ZvonoError(res.status === 429 ? "Malo sačekaj pa probaj opet." : "Server za obaveštenja se ne javlja.");
  return out;
}

let serverKey = null;
async function getServerKey() {
  if (serverKey) return serverKey;
  try {
    const res = await fetch(API + "kljuc");
    serverKey = (await res.json()).key;
  } catch {}
  if (!serverKey) throw new ZvonoError("Server za obaveštenja se ne javlja.");
  return serverKey;
}

function within(ms, promise) {
  return Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new ZvonoError("Obaveštenja ovde ne rade.")), ms))]);
}

const sameKey = (buf, key) => !!buf && b64u(new Uint8Array(buf)) === key;

async function subscription() {
  if (Notification.permission === "denied") throw new ZvonoError("Obaveštenja su blokirana za KRUG u podešavanjima pregledača.");
  const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (perm !== "granted") throw new ZvonoError(perm === "denied" ? "Obaveštenja su blokirana za KRUG u podešavanjima pregledača." : "Nisi dozvolio obaveštenja.");
  const [reg, key] = await Promise.all([within(8000, navigator.serviceWorker.ready), getServerKey()]);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options?.applicationServerKey, key)) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  return sub ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(key) }));
}

export async function follow(owner, name) {
  if (!canPush()) throw new ZvonoError("Ovaj pregledač ne podržava obaveštenja.");
  const sub = await subscription();
  await post("prati", { owner, sub: sub.toJSON() });
  update((st) => {
    const z = (st.zvono ??= { prati: [], javi: true });
    z.prati = [...(z.prati ?? []).filter((p) => p.owner !== owner), { owner, name: String(name ?? "").slice(0, 16) }];
  });
}

export async function unfollow(owner) {
  const reg = canPush() ? await within(8000, navigator.serviceWorker.ready).catch(() => null) : null;
  const sub = reg && (await reg.pushManager.getSubscription());
  if (sub) await post("otprati", { owner, endpoint: sub.endpoint });
  update((st) => {
    st.zvono.prati = (st.zvono.prati ?? []).filter((p) => p.owner !== owner);
  });
  if (sub && !store.state.zvono.prati.length) await sub.unsubscribe().catch(() => {});
}

export function setRinging(on) {
  update((st) => {
    st.zvono.javi = on;
  });
}

function alreadyRung(code) {
  try {
    const last = JSON.parse(localStorage.getItem(RUNG) || "null");
    return last?.code === code && Date.now() - last.at < RUNG_FRESH_MS;
  } catch {
    return false;
  }
}

export async function ring(code) {
  const z = store.state.zvono;
  if (!z?.key || z.javi === false || alreadyRung(code)) return 0;
  try {
    localStorage.setItem(RUNG, JSON.stringify({ code, at: Date.now() }));
  } catch {}
  const out = await post("javi", { key: z.key, name: store.state.profile.name, code, site: P2P ? "gh" : "krug" }).catch(() => ({}));
  return out.sent ?? 0;
}
