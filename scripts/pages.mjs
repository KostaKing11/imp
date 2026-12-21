import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKIP = new Set(["KRUG.apk", "apk.json", "_dev"]);
const [out = path.join(ROOT, "build-pages"), base = "/imp/krug/"] = process.argv.slice(2);

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(path.join(ROOT, "public"), out, {
  recursive: true,
  filter: (src) => !SKIP.has(path.relative(path.join(ROOT, "public"), src).split(path.sep)[0]),
});
await cp(path.join(ROOT, "shared"), path.join(out, "shared"), { recursive: true });

const index = path.join(out, "index.html");
const html = (await readFile(index, "utf8")).replace(/(href|src)="\/(?!\/)/g, `$1="${base}`);
await writeFile(index, html);
console.log(`KRUG za ${base} -> ${out}`);
