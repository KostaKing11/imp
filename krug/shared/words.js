const LATIN = { č: "c", ć: "c", š: "s", ž: "z", đ: "d" };
const CYR = "абвгдђежзијклљмнњопрстћуфхцчџш";
const CYR_LAT = ["a","b","v","g","d","dj","e","z","z","i","j","k","l","lj","m","n","nj","o","p","r","s","t","c","u","f","h","c","c","dz","s"];
const ENDINGS = ["ima", "ama", "ovi", "evi", "ost", "an", "na", "no", "ni", "ne", "og", "eg", "om", "em", "im", "ih", "ju", "a", "e", "i", "o", "u", "s"];

export function normalizeWord(text) {
  return String(text ?? "")
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'()\-\u2013\u2014]/g, "")
    .replace(/\s+/g, " ");
}

export function wordKey(text) {
  let t = [...normalizeWord(text)].map((ch) => {
    const i = CYR.indexOf(ch);
    return i >= 0 ? CYR_LAT[i] : ch;
  }).join("").replace(/dj/g, "d");
  t = [...t].map((ch) => LATIN[ch] ?? ch).join("").replace(/[^a-z0-9]/g, "");
  if (t.length <= 3) return t;
  for (const end of ENDINGS) {
    if (t.endsWith(end) && t.length - end.length >= 3) return t.slice(0, -end.length);
  }
  return t;
}

export const sameWord = (a, b) => wordKey(a) !== "" && wordKey(a) === wordKey(b);
