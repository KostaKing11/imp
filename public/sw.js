const CACHE = "krug-v25";
const CORE = ["/", "/css/app.css", "/js/app.js", "/vendor/preact.mjs", "/manifest.webmanifest", "/icons/icon-192.png", "/fonts/unbounded.woff2", "/fonts/onest.woff2"];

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
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname === "/ws" || url.pathname.endsWith(".apk")) return;
  const fresh = url.pathname.startsWith("/fonts/") || url.pathname.startsWith("/vendor/") ? e.request : new Request(e.request, { cache: "no-cache" });
  e.respondWith(
    fetch(fresh)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(url.pathname === "/" || !url.pathname.includes(".") ? "/" : e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(url.pathname.includes(".") ? e.request : "/").then((r) => r || caches.match("/"))),
  );
});
