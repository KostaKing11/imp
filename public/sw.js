const CACHE = "krug-v38";
const BASE = new URL(self.registration.scope).pathname;
const CORE = ["", "css/app.css", "css/staklo.css", "css/editor.css", "css/blizu.css", "css/pokret.css", "js/app.js", "vendor/preact.mjs", "manifest.webmanifest", "icons/icon-192.png", "fonts/unbounded.woff2", "fonts/onest.woff2"].map((p) => BASE + p);

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname === BASE + "ws" || url.pathname.endsWith(".apk")) return;
  const fresh = url.pathname.startsWith(BASE + "fonts/") || url.pathname.startsWith(BASE + "vendor/") ? e.request : new Request(e.request, { cache: "no-cache" });
  e.respondWith(
    fetch(fresh)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(url.pathname === BASE || !url.pathname.includes(".") ? BASE : e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(url.pathname.includes(".") ? e.request : BASE).then((r) => r || caches.match(BASE))),
  );
});

self.addEventListener("push", (e) => {
  let msg = {};
  try {
    msg = e.data?.json() ?? {};
  } catch {}
  const title = typeof msg.title === "string" ? msg.title.slice(0, 60) : "KRUG";
  e.waitUntil(
    self.registration.showNotification(title, {
      body: typeof msg.body === "string" ? msg.body.slice(0, 120) : "",
      icon: BASE + "icons/icon-192.png",
      badge: BASE + "icons/badge-96.png",
      tag: "krug-soba",
      renotify: true,
      vibrate: [120, 60, 120],
      data: { url: safeUrl(msg.url) },
    }),
  );
});

function safeUrl(u) {
  try {
    const url = new URL(u);
    if (url.protocol === "https:" && (url.origin === location.origin || ["kostaking11.github.io", "krug.kosat.dpdns.org"].includes(url.hostname))) return url.href;
  } catch {}
  return self.registration.scope;
}

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  if (e.notification.data?.focus) {
    e.waitUntil(
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
        const open = list.find((c) => c.url.startsWith(self.registration.scope));
        return open ? open.focus() : self.clients.openWindow(self.registration.scope);
      }),
    );
    return;
  }
  const url = e.notification.data?.url ?? self.registration.scope;
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const same = new URL(url).origin === location.origin;
      const open = same && list.find((c) => c.url.startsWith(self.registration.scope));
      if (open) return open.navigate(url).then((c) => (c ?? open).focus()).catch(() => self.clients.openWindow(url));
      return self.clients.openWindow(url);
    }),
  );
});
