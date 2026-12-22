import crypto from "node:crypto";

const ORIGINS = new Set(["https://kostaking11.github.io", "https://krug.kosat.dpdns.org"]);

function expandV6(ip) {
  const [head, tail = ""] = ip.split("::");
  const a = head ? head.split(":") : [];
  const b = tail ? tail.split(":") : [];
  const fill = ip.includes("::") ? Array(Math.max(0, 8 - a.length - b.length)).fill("0") : [];
  return [...a, ...fill, ...b].map((x) => x.toLowerCase().replace(/^0+(?=.)/, ""));
}

export function networkOf(ip) {
  let s = String(ip ?? "").trim().replace(/^\[|\]$/g, "").split("%")[0];
  const mapped = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) s = mapped[1];
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(s)) return s;
  if (s.includes(":")) return expandV6(s).slice(0, 4).join(":") + "::/64";
  return null;
}

export function clientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim();
  return fwd || req.socket?.remoteAddress || "";
}

export class Mreza {
  constructor({ secret }) {
    this.secret = String(secret);
  }

  idOf(ip) {
    const net = networkOf(ip);
    if (!net) return null;
    return crypto.createHmac("sha256", this.secret).update(`krug-mreza|${net}`).digest("hex").slice(0, 16);
  }

  handle(req, res) {
    const url = new URL(req.url, "http://x");
    if (url.pathname !== "/api/mreza") return false;
    const origin = req.headers.origin;
    const head = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", vary: "origin" };
    if (origin && ORIGINS.has(origin)) {
      head["access-control-allow-origin"] = origin;
      head["access-control-allow-methods"] = "GET";
      head["access-control-max-age"] = "86400";
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204, head);
      res.end();
      return true;
    }
    if (req.method !== "GET") {
      res.writeHead(405, head);
      res.end(JSON.stringify({ err: "metod" }));
      return true;
    }
    res.writeHead(200, head);
    res.end(JSON.stringify({ id: this.idOf(clientIp(req)) }));
    return true;
  }
}
