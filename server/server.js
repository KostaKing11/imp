import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { Rooms } from "../shared/rooms.js";
import { Zvono } from "./zvono.js";
import { Mreza } from "./mreza.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT || 7696);
const MOUNTS = [
  ["/shared/", path.join(ROOT, "shared")],
  ["/", path.join(ROOT, "public")],
];
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
  ".apk": "application/vnd.android.package-archive",
};

async function serveFile(req, res) {
  const url = new URL(req.url, "http://x");
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/health") {
    res.writeHead(200, { "content-type": "text/plain" });
    return res.end("ok");
  }
  for (const [prefix, dir] of MOUNTS) {
    if (!pathname.startsWith(prefix)) continue;
    let rel = pathname.slice(prefix.length) || "index.html";
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.resolve(dir, rel);
    if (!file.startsWith(dir + path.sep)) break;
    try {
      const st = await stat(file);
      if (!st.isFile()) break;
      const body = await readFile(file);
      const ext = path.extname(file);
      const cache = ext === ".woff2" || rel.startsWith("vendor/") ? "public, max-age=604800" : "no-store";
      res.writeHead(200, {
        "content-type": TYPES[ext] ?? "application/octet-stream",
        "cache-control": cache,
        "x-content-type-options": "nosniff",
      });
      return res.end(body);
    } catch {
      break;
    }
  }
  if (!path.extname(pathname)) {
    const body = await readFile(path.join(ROOT, "public", "index.html"));
    res.writeHead(200, { "content-type": TYPES[".html"], "cache-control": "no-store" });
    return res.end(body);
  }
  res.writeHead(404, { "content-type": "text/plain" });
  res.end("nema");
}

const zvono = await new Zvono({ file: process.env.ZVONO_FILE || path.join(ROOT, "data", "zvono.json") }).load();

const mreza = new Mreza({ secret: zvono.data.vapid.privateKey });

const server = http.createServer((req, res) => {
  if (mreza.handle(req, res)) return;
  zvono
    .handle(req, res)
    .then((done) => done || serveFile(req, res))
    .catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
});

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 32 * 1024 });
const rooms = new Rooms({
  send(conn, msg) {
    if (conn.ws.readyState === 1) conn.ws.send(JSON.stringify(msg));
  },
});

wss.on("connection", (ws) => {
  const conn = { ws, token: null, name: "", color: "", budget: 40, alive: true };
  ws.on("pong", () => (conn.alive = true));
  ws.on("message", (data) => {
    if (--conn.budget < 0) return;
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }
    rooms.handle(conn, msg);
  });
  ws.on("close", () => rooms.disconnect(conn));
  ws.on("error", () => {});
  wss.connections ??= new Set();
  wss.connections.add(conn);
  ws.on("close", () => wss.connections.delete(conn));
});

setInterval(() => {
  for (const conn of wss.connections ?? []) {
    conn.budget = 40;
  }
}, 2000);

setInterval(() => {
  for (const conn of wss.connections ?? []) {
    if (!conn.alive) {
      conn.ws.terminate();
      continue;
    }
    conn.alive = false;
    conn.ws.ping();
  }
  rooms.tick();
}, 5000);

server.listen(PORT, () => console.log(`krug na :${PORT}`));
