import { parseNumber, formatNumber } from "../../shared/games/procena.js";

export const SOURCES = [
  ["words", "Reči", "IMP, Blef i Uskladi se", "Jedna reč po redu, pa dvotačka i tragovi odvojeni zarezom.", "Kišobran: kiša, vetar, sklapa se"],
  ["pairs", "Parovi", "Uljez", "Dve slične reči po redu, odvojene crtom |", "Kafa | Čaj"],
  ["questions", "Pitanja", "Folirant", "Pitanje za sve | pitanje za foliranta", "Najbolja igrica? | Najgora igrica?"],
  ["kobipre", "Ko bi pre", "Ko bi pre?", "Jedno pitanje po redu.", "Ko bi pre zaboravio sopstveni rođendan?"],
  ["odgovori", "Teme", "Najbolji odgovor", "Jedna tema po redu. ___ je prazno mesto.", "Moj tajni talenat je ___."],
  ["spectrums", "Skale", "Skala", "Dva suprotna kraja odvojena crtom |", "Dosadno | Zanimljivo"],
  ["procena", "Pitanja sa brojem", "Proceni", "Pitanje | tačan broj | jedinica (može bez nje)", "Koliko je visok Burj Khalifa? | 828 | m"],
  ["ovoilionu", "Dileme", "Ovo ili ono", "Dve opcije odvojene crtom |", "Pica | Burek"],
  ["nikadnisam", "Izjave", "Nikad nisam", "Jedna izjava po redu.", "Nikad nisam zaspao/la u bioskopu."],
  ["kosamja", "Likovi", "Ko sam ja?", "Jedan lik ili poznata osoba po redu.", "Nikola Tesla"],
  ["nacelu", "Reči za čelo", "Na čelu", "Jedna reč po redu.", "Spider-Man"],
  ["pantomima", "Pojmovi za pantomimu", "Pantomima", "Jedan pojam po redu.", "Pecanje"],
  ["tabu", "Tabu kartice", "Tabu", "Reč, pa dvotačka i zabranjene reči odvojene zarezom.", "Kišobran: kiša, mokar, otvoriti, oluja, nositi"],
  ["istinaizazov", "Istine i izazovi", "Istina ili izazov", "Istina ili Izazov, pa crta | i tekst.", "Izazov | Imitiraj nekog iz ekipe"],
  ["spijun", "Lokacije", "Špijun", "Mesto, pa dvotačka i uloge odvojene zarezom.", "Bazen: spasilac, trener, plivač"],
  ["paranoja", "Paranoja", "Paranoja", "Jedno pitanje po redu.", "Ko od nas bi prvi pobegao od kuće?"],
  ["kojenapisao", "Lična pitanja", "Ko je napisao?", "Jedno pitanje po redu.", "Šta bi prvo kupio sa milion evra?"],
  ["jednarec", "Tajne reči", "Jedna reč", "Jedna reč po redu.", "Lubenica"],
  ["pevaj", "Pesme", "Pevaj", "Jedna pesma po redu.", "Waka Waka – Shakira"],
  ["imitacija", "Imitacije", "Imitacija", "Jedan pojam po redu.", "Pingvin"],
  ["petsekundi", "Zadaci za 5 sekundi", "5 sekundi", "Šta da nabroji, posle „Nabroj 3“.", "marke automobila"],
];

const PAIR_SOURCES = ["pairs", "questions", "spectrums", "ovoilionu"];

const CHIPS = {
  words: { head: "word", list: "hints", max: 10, min: 1, headPh: "Reč", chipPh: "Trag", addPh: "Nova reč" },
  tabu: { head: "word", list: "taboo", max: 5, min: 0, headPh: "Reč", chipPh: "Zabranjena reč", addPh: "Nova reč" },
  spijun: { head: "place", list: "roles", max: 12, min: 0, headPh: "Mesto", chipPh: "Uloga", addPh: "Novo mesto" },
};

const PAIRS = {
  pairs: { ph: ["Kafa", "Čaj"], stacked: false },
  questions: { ph: ["Pitanje za sve", "Pitanje za foliranta"], stacked: true },
  spectrums: { ph: ["Dosadno", "Zanimljivo"], stacked: false },
  ovoilionu: { ph: ["Pica", "Burek"], stacked: false },
};

const NOUNS = {
  words: ["reč", "reči", "reči"],
  pairs: ["par", "para", "parova"],
  questions: ["pitanje", "pitanja", "pitanja"],
  kobipre: ["pitanje", "pitanja", "pitanja"],
  odgovori: ["tema", "teme", "tema"],
  spectrums: ["skala", "skale", "skala"],
  procena: ["pitanje", "pitanja", "pitanja"],
  ovoilionu: ["dilema", "dileme", "dilema"],
  nikadnisam: ["izjava", "izjave", "izjava"],
  kosamja: ["lik", "lika", "likova"],
  nacelu: ["reč", "reči", "reči"],
  pantomima: ["pojam", "pojma", "pojmova"],
  tabu: ["kartica", "kartice", "kartica"],
  istinaizazov: ["kartica", "kartice", "kartica"],
  spijun: ["lokacija", "lokacije", "lokacija"],
  paranoja: ["pitanje", "pitanja", "pitanja"],
  kojenapisao: ["pitanje", "pitanja", "pitanja"],
  jednarec: ["reč", "reči", "reči"],
  pevaj: ["pesma", "pesme", "pesama"],
  imitacija: ["imitacija", "imitacije", "imitacija"],
  petsekundi: ["zadatak", "zadatka", "zadataka"],
};

export const LIMITS = { head: 40, chip: 40, pair: 120, text: 140, unit: 12, line: 140 };

export function kindOf(source) {
  if (CHIPS[source]) return "chips";
  if (PAIRS[source]) return "pair";
  if (source === "procena") return "number";
  if (source === "istinaizazov") return "truth";
  return "line";
}

export function schemaOf(source) {
  const kind = kindOf(source);
  const example = SOURCES.find(([k]) => k === source)?.[4] ?? "";
  if (kind === "chips") return { kind, ...CHIPS[source] };
  if (kind === "pair") return { kind, ...PAIRS[source] };
  return { kind, example };
}

function plural(n, [one, few, many]) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function countLabel(source, n) {
  return `${n} ${plural(n, NOUNS[source] ?? ["stavka", "stavke", "stavki"])}`;
}

export function parseItems(source, text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const out = [];
  for (const line of lines) {
    if (source === "words") {
      const [word, rest = ""] = line.split(":");
      const hints = rest.split(",").map((h) => h.trim()).filter(Boolean);
      if (word.trim() && hints.length) out.push({ word: word.trim().slice(0, 40), hints: hints.slice(0, 10).map((h) => h.slice(0, 40)) });
    } else if (source === "procena") {
      const [text, num, unit = ""] = line.split("|").map((x) => x.trim());
      const answer = parseNumber(num);
      if (text && answer != null) out.push({ text: text.slice(0, 140), answer, ...(unit ? { unit: unit.slice(0, 12) } : {}) });
    } else if (source === "tabu" || source === "spijun") {
      const [head, rest = ""] = line.split(":");
      const list = rest.split(",").map((h) => h.trim()).filter(Boolean).slice(0, source === "tabu" ? 5 : 12).map((h) => h.slice(0, 40));
      if (head.trim()) out.push(source === "tabu" ? { word: head.trim().slice(0, 40), taboo: list } : { place: head.trim().slice(0, 40), roles: list });
    } else if (source === "istinaizazov") {
      const [k = "", t = ""] = line.split("|").map((x) => x.trim());
      const kind = k.toLowerCase();
      if (t && (kind === "istina" || kind === "izazov")) out.push({ kind, text: t.slice(0, 140) });
    } else if (PAIR_SOURCES.includes(source)) {
      const [a, b] = line.split("|").map((x) => x?.trim());
      if (a && b) out.push([a.slice(0, 120), b.slice(0, 120)]);
    } else out.push(line.slice(0, 140));
  }
  return out;
}

export function itemsToText(source, items) {
  if (source === "words") return items.map((i) => (typeof i === "string" ? i : `${i.word}: ${(i.hints ?? []).join(", ")}`)).join("\n");
  if (source === "tabu") return items.map((i) => `${i.word}: ${(i.taboo ?? []).join(", ")}`).join("\n");
  if (source === "spijun") return items.map((i) => (typeof i === "string" ? i : i.roles?.length ? `${i.place}: ${i.roles.join(", ")}` : i.place)).join("\n");
  if (source === "istinaizazov") return items.map((i) => `${i.kind === "izazov" ? "Izazov" : "Istina"} | ${i.text}`).join("\n");
  if (source === "procena") return items.map((i) => [i.text, formatNumber(i.answer), i.unit].filter(Boolean).join(" | ")).join("\n");
  if (PAIR_SOURCES.includes(source)) return items.map(([a, b]) => `${a} | ${b}`).join("\n");
  return items.join("\n");
}

let seq = 0;
const nextId = () => `r${++seq}`;

export const clean = {
  head: (v) => v.replace(/[:\n]/g, "").slice(0, LIMITS.head),
  chip: (v) => v.replace(/[:,\n]/g, "").trim().slice(0, LIMITS.chip),
  pair: (v) => v.replace(/[|\n]/g, "").slice(0, LIMITS.pair),
  text: (v) => v.replace(/[|\n]/g, "").slice(0, LIMITS.text),
  unit: (v) => v.replace(/[|\n]/g, "").slice(0, LIMITS.unit),
  num: (v) => v.replace(/[^\d.,\s+\-−]/g, "").slice(0, 20),
  line: (v) => v.replace(/\n/g, " ").slice(0, LIMITS.line),
};

export function emptyRow(source, init = {}) {
  const kind = kindOf(source);
  const id = nextId();
  if (kind === "chips") return { id, head: "", list: [], ...init };
  if (kind === "pair") return { id, a: "", b: "", ...init };
  if (kind === "number") return { id, text: "", num: "", unit: "", ...init };
  if (kind === "truth") return { id, kind: "istina", text: "", ...init };
  return { id, text: "", ...init };
}

export function itemToRow(source, item) {
  const kind = kindOf(source);
  if (kind === "chips") {
    const s = CHIPS[source];
    if (typeof item === "string") return emptyRow(source, { head: item, list: [] });
    return emptyRow(source, { head: item[s.head] ?? "", list: [...(item[s.list] ?? [])] });
  }
  if (kind === "pair") return emptyRow(source, { a: item[0] ?? "", b: item[1] ?? "" });
  if (kind === "number") return emptyRow(source, { text: item.text, num: formatNumber(item.answer), unit: item.unit ?? "" });
  if (kind === "truth") return emptyRow(source, { kind: item.kind === "izazov" ? "izazov" : "istina", text: item.text });
  return emptyRow(source, { text: String(item) });
}

export function itemsToRows(source, items) {
  return (items ?? []).map((i) => itemToRow(source, i));
}

export function lineToRow(source, line) {
  const kind = kindOf(source);
  if (kind === "chips") {
    const [head, rest = ""] = line.split(":");
    return emptyRow(source, { head: clean.head(head.trim()), list: addChips([], rest, CHIPS[source].max) });
  }
  if (kind === "pair") {
    const [a = "", b = ""] = line.split("|").map((x) => x.trim());
    return emptyRow(source, { a: clean.pair(a), b: clean.pair(b) });
  }
  if (kind === "number") {
    const [text = "", num = "", unit = ""] = line.split("|").map((x) => x.trim());
    return emptyRow(source, { text: clean.text(text), num: clean.num(num), unit: clean.unit(unit) });
  }
  if (kind === "truth") {
    const bar = line.indexOf("|");
    const k = bar >= 0 ? line.slice(0, bar).trim().toLowerCase() : "";
    if (k === "istina" || k === "izazov") return emptyRow(source, { kind: k, text: clean.text(line.slice(bar + 1).split("|")[0].trim()) });
    return emptyRow(source, { kind: "istina", text: clean.text(line.trim()) });
  }
  return emptyRow(source, { text: clean.line(line.trim()) });
}

export function textToRows(source, text) {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => lineToRow(source, l));
}

function rowLine(source, r) {
  const kind = kindOf(source);
  if (kind === "chips") {
    const head = clean.head(r.head).trim();
    const list = r.list.map(clean.chip).filter(Boolean);
    return list.length ? `${head}: ${list.join(", ")}` : head;
  }
  if (kind === "pair") {
    const [a, b] = [clean.pair(r.a).trim(), clean.pair(r.b).trim()];
    return a || b ? `${a} | ${b}` : "";
  }
  if (kind === "number") {
    const [text, num, unit] = [clean.text(r.text).trim(), clean.num(r.num).trim(), clean.unit(r.unit).trim()];
    return text || num ? [text, num, unit].filter((x, i) => x || i < 2).join(" | ") : "";
  }
  if (kind === "truth") {
    const text = clean.text(r.text).trim();
    return text ? `${r.kind === "izazov" ? "Izazov" : "Istina"} | ${text}` : "";
  }
  return clean.line(r.text).trim();
}

export function rowsToText(source, rows) {
  return rows.map((r) => rowLine(source, r)).filter(Boolean).join("\n");
}

export function rowToItem(source, r) {
  const kind = kindOf(source);
  if (kind === "chips") {
    const s = CHIPS[source];
    const head = clean.head(r.head).trim();
    const list = r.list.map(clean.chip).filter(Boolean).slice(0, s.max);
    if (!head || list.length < s.min) return null;
    return { [s.head]: head, [s.list]: list };
  }
  if (kind === "pair") {
    const a = clean.pair(r.a).trim();
    const b = clean.pair(r.b).trim();
    return a && b ? [a, b] : null;
  }
  if (kind === "number") {
    const text = clean.text(r.text).trim();
    const answer = parseNumber(r.num);
    if (!text || answer == null) return null;
    const unit = clean.unit(r.unit).trim();
    return { text, answer, ...(unit ? { unit } : {}) };
  }
  if (kind === "truth") {
    const text = clean.text(r.text).trim();
    return text ? { kind: r.kind === "izazov" ? "izazov" : "istina", text } : null;
  }
  const text = clean.line(r.text).trim();
  return text || null;
}

export function rowsToItems(source, rows) {
  return rows.map((r) => rowToItem(source, r)).filter((x) => x != null);
}

export function isComplete(source, row) {
  return rowToItem(source, row) != null;
}

export function splitChips(raw) {
  return String(raw ?? "").split(/[,\n]/).map(clean.chip).filter(Boolean);
}

export function addChips(list, raw, max) {
  const out = [...list];
  const seen = new Set(out.map((x) => x.toLowerCase()));
  for (const c of splitChips(raw)) {
    if (out.length >= max) break;
    if (seen.has(c.toLowerCase())) continue;
    seen.add(c.toLowerCase());
    out.push(c);
  }
  return out;
}
