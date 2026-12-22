import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { precacheList } from "../scripts/precache.mjs";

const root = new URL("..", import.meta.url);

test("bez interneta: spisak za čuvanje sadrži svaki fajl aplikacije", async () => {
  const saved = JSON.parse(await readFile(new URL("public/precache.json", root), "utf8"));
  assert.deepEqual(saved, await precacheList(), "pokreni: node scripts/precache.mjs");
});

test("bez interneta: svaki fajl sa spiska postoji", async () => {
  const saved = JSON.parse(await readFile(new URL("public/precache.json", root), "utf8"));
  for (const f of saved.filter(Boolean)) await stat(new URL(f.startsWith("shared/") ? f : `public/${f}`, root));
});

test("bez interneta: stranica učitava samo fajlove sa spiska", async () => {
  const saved = new Set(JSON.parse(await readFile(new URL("public/precache.json", root), "utf8")));
  const html = await readFile(new URL("public/index.html", root), "utf8");
  const used = [...html.matchAll(/(?:href|src)="\/([^"?]+\.(?:css|js|woff2))/g)].map((m) => m[1]);
  assert.ok(used.length > 5);
  for (const f of used) assert.ok(saved.has(f), f);
});
