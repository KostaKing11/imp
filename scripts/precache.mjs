import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIRS = [
  ["public/css", "css"],
  ["public/js", "js"],
  ["public/vendor", "vendor"],
  ["public/fonts", "fonts"],
  ["shared", "shared"],
];

async function walk(dir, as) {
  const out = [];
  for (const e of await readdir(path.join(ROOT, dir), { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...(await walk(`${dir}/${e.name}`, `${as}/${e.name}`)));
    else if (/\.(js|mjs|css|woff2)$/.test(e.name)) out.push(`${as}/${e.name}`);
  }
  return out;
}

export async function precacheList() {
  const files = (await Promise.all(DIRS.map(([d, as]) => walk(d, as)))).flat();
  return ["", "manifest.webmanifest", "icons/icon-192.png", "icons/icon.svg", ...files.sort()];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const list = await precacheList();
  await writeFile(path.join(ROOT, "public", "precache.json"), `${JSON.stringify(list, null, 1)}\n`);
  console.log(`${list.length} fajlova`);
}
