import { asset } from "./base.js";
import { store, update } from "./store.js";

const supported = () => "Notification" in window && "serviceWorker" in navigator;
const bridge = () => (typeof window.KrugAndroid?.notify === "function" ? window.KrugAndroid : null);

export const noteState = () => {
  if (bridge()) return store.state.noteOn === false ? "off" : "on";
  if (!supported()) return "none";
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission !== "granted") return "ask";
  return store.state.noteOn === false ? "off" : "on";
};

export async function enableNotes() {
  update((st) => (st.noteOn = true));
  if (bridge() || !supported()) return noteState();
  if (Notification.permission === "default") {
    try {
      await Notification.requestPermission();
    } catch {}
  }
  return noteState();
}

export const disableNotes = () => update((st) => (st.noteOn = false));

const recent = new Map();

export function note(title, body = "", tag = "krug") {
  if (!document.hidden || noteState() !== "on") return;
  const key = `${tag}|${title}|${body}`;
  const now = Date.now();
  if (now - (recent.get(key) ?? 0) < 15000) return;
  recent.set(key, now);
  const b = bridge();
  if (b) {
    try {
      b.notify(title, body);
    } catch {}
    return;
  }
  navigator.serviceWorker.ready
    .then((r) =>
      r.showNotification(title, {
        body,
        tag,
        renotify: true,
        icon: asset("icons/icon-192.png"),
        badge: asset("icons/badge-96.png"),
        vibrate: [90, 50, 90],
        data: { focus: true },
      }),
    )
    .catch(() => {});
}

export function clearNotes() {
  if (!supported()) return;
  navigator.serviceWorker.getRegistration?.().then((r) => r?.getNotifications?.().then((list) => list.forEach((n) => n.data?.focus && n.close()))).catch(() => {});
}
