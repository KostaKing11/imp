import words from "./words.js";
import pairs from "./pairs.js";
import questions from "./questions.js";
import spectrums from "./spectrums.js";
import kobipre from "./kobipre.js";
import odgovori from "./odgovori.js";
import bomba from "./bomba.js";
import istina from "./istina.js";

export const CONTENT = { words, pairs, questions, spectrums, kobipre, odgovori, bomba, istina };

export const SOURCES = {
  words: { label: "Reči", itemLabel: "reč", fields: ["word", "hints"] },
  pairs: { label: "Parovi reči", itemLabel: "par", fields: ["a", "b"] },
  questions: { label: "Pitanja", itemLabel: "pitanje", fields: ["a", "b"] },
  spectrums: { label: "Skale", itemLabel: "skala", fields: ["a", "b"] },
  kobipre: { label: "Pitanja", itemLabel: "pitanje", fields: ["text"] },
  odgovori: { label: "Teme", itemLabel: "tema", fields: ["text"] },
};

export function withCustom(base, custom = {}) {
  const out = {};
  for (const [key, cats] of Object.entries(base)) {
    out[key] = Array.isArray(cats) && cats.length && cats[0]?.items ? [...cats, ...(custom[key] ?? [])] : cats;
  }
  return out;
}
