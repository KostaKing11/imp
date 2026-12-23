import words from "./words.js";
import pairs from "./pairs.js";
import questions from "./questions.js";
import spectrums from "./spectrums.js";
import kobipre from "./kobipre.js";
import odgovori from "./odgovori.js";
import bomba from "./bomba.js";
import istina from "./istina.js";
import procena from "./procena.js";
import ovoilionu from "./ovoilionu.js";
import nikadnisam from "./nikadnisam.js";
import kosamja from "./kosamja.js";
import nacelu from "./nacelu.js";
import pantomima from "./pantomima.js";
import tabu from "./tabu.js";
import istinaizazov from "./istinaizazov.js";
import spijun from "./spijun.js";
import paranoja from "./paranoja.js";
import kojenapisao from "./kojenapisao.js";
import jednarec from "./jednarec.js";
import geografija from "./geografija.js";
import pevaj from "./pevaj.js";
import imitacija from "./imitacija.js";
import petsekundi from "./petsekundi.js";

export const CONTENT = { words, pairs, questions, spectrums, kobipre, odgovori, bomba, istina, procena, ovoilionu, nikadnisam, kosamja, nacelu, pantomima, tabu, istinaizazov, spijun, paranoja, kojenapisao, jednarec, geografija, pevaj, imitacija, petsekundi };

export const SOURCES = {
  words: { label: "Reči", itemLabel: "reč", fields: ["word", "hints"] },
  pairs: { label: "Parovi reči", itemLabel: "par", fields: ["a", "b"] },
  questions: { label: "Pitanja", itemLabel: "pitanje", fields: ["a", "b"] },
  spectrums: { label: "Skale", itemLabel: "skala", fields: ["a", "b"] },
  kobipre: { label: "Pitanja", itemLabel: "pitanje", fields: ["text"] },
  odgovori: { label: "Teme", itemLabel: "tema", fields: ["text"] },
  procena: { label: "Pitanja sa brojem", itemLabel: "pitanje", fields: ["text", "answer", "unit"] },
  ovoilionu: { label: "Dileme", itemLabel: "dilema", fields: ["a", "b"] },
  nikadnisam: { label: "Izjave", itemLabel: "izjava", fields: ["text"] },
  kosamja: { label: "Likovi", itemLabel: "lik", fields: ["text"] },
  nacelu: { label: "Reči za čelo", itemLabel: "reč", fields: ["text"] },
  pantomima: { label: "Pantomima", itemLabel: "pojam", fields: ["text"] },
  tabu: { label: "Tabu kartice", itemLabel: "kartica", fields: ["word", "taboo"] },
  istinaizazov: { label: "Istine i izazovi", itemLabel: "zadatak", fields: ["kind", "text"] },
  spijun: { label: "Lokacije", itemLabel: "lokacija", fields: ["place", "roles"] },
  paranoja: { label: "Pitanja", itemLabel: "pitanje", fields: ["text"] },
  kojenapisao: { label: "Lična pitanja", itemLabel: "pitanje", fields: ["text"] },
  jednarec: { label: "Tajne reči", itemLabel: "reč", fields: ["text"] },
  pevaj: { label: "Pesme", itemLabel: "pesma", fields: ["text"] },
  imitacija: { label: "Imitacije", itemLabel: "pojam", fields: ["text"] },
  petsekundi: { label: "Zadaci za 5 sekundi", itemLabel: "zadatak", fields: ["text"] },
};

export const newCategories = (source) => (CONTENT[source] ?? []).filter((c) => c.from).map((c) => c.name);

export function addNewCategories(source, picked, seen = []) {
  const fresh = (CONTENT[source] ?? []).filter((c) => c.from && !seen.includes(c.name) && !picked.includes(c.name));
  return [...picked, ...fresh.filter((c) => c.from.some((x) => picked.includes(x))).map((c) => c.name)];
}

export function withCustom(base, custom = {}) {
  const out = {};
  for (const [key, cats] of Object.entries(base)) {
    out[key] = Array.isArray(cats) && cats.length && cats[0]?.items ? [...cats, ...(custom[key] ?? [])] : cats;
  }
  return out;
}
