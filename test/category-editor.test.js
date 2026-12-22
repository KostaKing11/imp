import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const hook = `export async function resolve(spec, ctx, next) {
  if (spec.startsWith("../../shared/") && ctx.parentURL && ctx.parentURL.includes("/public/js/")) {
    return next(new URL(spec.replace("../../shared/", "../../../shared/"), ctx.parentURL).href, ctx);
  }
  return next(spec, ctx);
}`;
register(`data:text/javascript,${encodeURIComponent(hook)}`);

const M = await import("../public/js/ui/category-model.js");
const { SOURCES, parseItems, itemsToText, itemsToRows, rowsToItems, rowsToText, textToRows, addChips, splitChips, emptyRow, isComplete, kindOf, countLabel, schemaOf } = M;

const SAMPLE = {
  words: "Kišobran: kiša, vetar, sklapa se\nMore: so, talasi\nSunce: toplo, žuto, nebo, dan",
  pairs: "Kafa | Čaj\nPas | Mačka",
  questions: "Najbolja igrica? | Najgora igrica?\nOmiljena hrana? | Najgora hrana?",
  spectrums: "Dosadno | Zanimljivo\nHladno | Toplo",
  ovoilionu: "Pica | Burek\nLeto | Zima",
  procena: "Koliko je visok Burj Khalifa? | 828 | m\nKoliko nogu ima pauk? | 8\nKoliko je pi? | 3,14\nKoliko ljudi živi u Kini? | 1.400.000.000 | ljudi\nTemperatura na Marsu? | −63 | °C",
  tabu: "Kišobran: kiša, mokar, otvoriti, oluja, nositi\nTelefon: zvoni, ekran\nPrazna",
  istinaizazov: "Izazov | Imitiraj nekog iz ekipe\nIstina | Koga bi poveo na pusto ostrvo?",
  spijun: "Bazen: spasilac, trener, plivač\nŠkola\nBolnica: doktor, sestra, pacijent, posetilac",
};

const sampleFor = (source) => SAMPLE[source] ?? "Prva stavka\nDruga stavka, sa zarezom: i dvotačkom\nTreća | sa crtom";

test("every source parses, renders to text and parses back the same", () => {
  for (const [source] of SOURCES) {
    const items = parseItems(source, sampleFor(source));
    assert.ok(items.length >= 2, source);
    assert.deepEqual(parseItems(source, itemsToText(source, items)), items, source);
  }
});

test("easy mode rows keep every item exactly for every source", () => {
  for (const [source] of SOURCES) {
    const items = parseItems(source, sampleFor(source));
    const rows = itemsToRows(source, items);
    assert.deepEqual(rowsToItems(source, rows), items, source);
    assert.deepEqual(parseItems(source, rowsToText(source, rows)), items, source);
    assert.deepEqual(rowsToItems(source, textToRows(source, itemsToText(source, items))), items, source);
  }
});

test("switching easy and text back and forth keeps incomplete rows too", () => {
  for (const [source] of SOURCES) {
    const items = parseItems(source, sampleFor(source));
    const half = (() => {
      const k = kindOf(source);
      if (k === "chips") return emptyRow(source, { head: "Bez tragova" });
      if (k === "pair") return emptyRow(source, { a: "Samo levo" });
      if (k === "number") return emptyRow(source, { text: "Bez broja" });
      if (k === "truth") return emptyRow(source, { kind: "izazov", text: "" });
      return emptyRow(source, { text: "" });
    })();
    const rows = [...itemsToRows(source, items), half];
    const again = textToRows(source, rowsToText(source, textToRows(source, rowsToText(source, rows))));
    assert.deepEqual(rowsToItems(source, again), rowsToItems(source, rows), source);
    assert.equal(rowsToText(source, again), rowsToText(source, rows), source);
  }
});

test("stored item shapes stay the same as before", () => {
  assert.deepEqual(rowsToItems("words", textToRows("words", "Pas: laje, rep")), [{ word: "Pas", hints: ["laje", "rep"] }]);
  assert.deepEqual(rowsToItems("tabu", textToRows("tabu", "Pas: laje")), [{ word: "Pas", taboo: ["laje"] }]);
  assert.deepEqual(rowsToItems("spijun", textToRows("spijun", "Bazen")), [{ place: "Bazen", roles: [] }]);
  assert.deepEqual(rowsToItems("pairs", textToRows("pairs", "Kafa | Čaj")), [["Kafa", "Čaj"]]);
  assert.deepEqual(rowsToItems("procena", textToRows("procena", "Koliko? | 12,5 | kg")), [{ text: "Koliko?", answer: 12.5, unit: "kg" }]);
  assert.deepEqual(rowsToItems("procena", textToRows("procena", "Koliko? | 3")), [{ text: "Koliko?", answer: 3 }]);
  assert.deepEqual(rowsToItems("istinaizazov", textToRows("istinaizazov", "Izazov | Skoči")), [{ kind: "izazov", text: "Skoči" }]);
  assert.deepEqual(rowsToItems("kosamja", textToRows("kosamja", "Nikola Tesla")), ["Nikola Tesla"]);
  assert.deepEqual(itemsToRows("spijun", ["Bioskop"]).map((r) => rowsToItems("spijun", [r])[0]), [{ place: "Bioskop", roles: [] }]);
});

test("comma pasted text becomes separate chips", () => {
  assert.deepEqual(addChips([], "a, b, c", 10), ["a", "b", "c"]);
  assert.deepEqual(addChips(["a"], " ,b,,  c ,\n d", 10), ["a", "b", "c", "d"]);
  assert.deepEqual(splitChips("x: y, z"), ["x y", "z"]);
  assert.deepEqual(addChips(["Kiša"], "kiša, vetar", 10), ["Kiša", "vetar"]);
});

test("chip limits and length limits hold", () => {
  assert.equal(addChips([], "1,2,3,4,5,6,7", 5).length, 5);
  assert.deepEqual(addChips(["1", "2", "3", "4", "5"], "6", 5), ["1", "2", "3", "4", "5"]);
  assert.equal(schemaOf("tabu").max, 5);
  assert.equal(schemaOf("spijun").max, 12);
  assert.equal(schemaOf("words").max, 10);
  const long = "x".repeat(80);
  assert.equal(addChips([], long, 5)[0].length, 40);
  const row = emptyRow("words", { head: long, list: Array.from({ length: 14 }, (_, i) => `t${i}`) });
  const [item] = rowsToItems("words", [row]);
  assert.equal(item.word.length, 40);
  assert.equal(item.hints.length, 10);
  const [tb] = rowsToItems("tabu", [emptyRow("tabu", { head: "A", list: ["1", "2", "3", "4", "5", "6"] })]);
  assert.equal(tb.taboo.length, 5);
  assert.equal(rowsToItems("kosamja", [emptyRow("kosamja", { text: "y".repeat(300) })])[0].length, 140);
  assert.equal(rowsToItems("pairs", [emptyRow("pairs", { a: "z".repeat(300), b: "b" })])[0][0].length, 120);
});

test("incomplete items are not counted or saved", () => {
  const rows = [
    emptyRow("words", { head: "Pas", list: [] }),
    emptyRow("words", { head: "", list: ["laje"] }),
    emptyRow("words", { head: "Mačka", list: ["mjau"] }),
  ];
  assert.deepEqual(rows.map((r) => isComplete("words", r)), [false, false, true]);
  assert.deepEqual(rowsToItems("words", rows), [{ word: "Mačka", hints: ["mjau"] }]);
  assert.equal(isComplete("tabu", emptyRow("tabu", { head: "Pas" })), true);
  assert.equal(isComplete("pairs", emptyRow("pairs", { a: "Kafa", b: " " })), false);
  assert.equal(isComplete("procena", emptyRow("procena", { text: "Koliko?", num: "abc" })), false);
  assert.equal(isComplete("procena", emptyRow("procena", { text: "", num: "5" })), false);
  assert.equal(isComplete("istinaizazov", emptyRow("istinaizazov", { kind: "izazov", text: "  " })), false);
  assert.equal(isComplete("kosamja", emptyRow("kosamja", { text: "   " })), false);
});

test("separators typed in easy mode cannot break the text form", () => {
  const rows = [emptyRow("words", { head: "A:B", list: ["c:d"] }), emptyRow("pairs", { a: "x|y", b: "z" })];
  assert.deepEqual(rowsToItems("words", [rows[0]]), [{ word: "AB", hints: ["cd"] }]);
  assert.deepEqual(rowsToItems("pairs", [rows[1]]), [["xy", "z"]]);
});

test("count labels use the right Serbian form", () => {
  assert.equal(countLabel("words", 1), "1 reč");
  assert.equal(countLabel("words", 12), "12 reči");
  assert.equal(countLabel("kosamja", 3), "3 lika");
  assert.equal(countLabel("kosamja", 11), "11 likova");
  assert.equal(countLabel("pevaj", 21), "21 pesma");
  assert.equal(countLabel("pevaj", 5), "5 pesama");
});
