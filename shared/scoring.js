const PLACES_MANY = [3, 2, 1];
const PLACES_FEW = [2, 1];
const TEAM_WIN = 2;
const DRAW = 1;

const WIN_RULES = {
  imp: "Imposter 2, pomoćnik 1 ako ga ne izglasaju, nevini po 1 kad uhvate impostera, džoker 3 samo ako njega izglasaju.",
  uljez: "Uljez 2 ako pobegne, ostali po 1 kad ga uhvate.",
  folirant: "Folirant 2 ako pobegne, ostali po 1 kad ga uhvate.",
  mafija: "Mafija, dama i Kupidon po 2, grad po 1, džoker 3. Narator 0. Kad ispadne sveštenik, svi 0.",
  blef: "Ko pogodi šta drugi ima, dobija 1.",
  tiktak: "Uljez 2 ako pobegne, ostali po 1 kad ga uhvate. Najbliži svom vremenu još 1.",
  spijun: "Svake runde: špijun 2 ako pobedi, ostali po 1 kad ga uhvate.",
};

export const SCORING = {
  imp: "win",
  uljez: "win",
  folirant: "win",
  mafija: "win",
  blef: "win",
  tiktak: "win",
  spijun: "win",
  kobipre: "rank",
  odgovori: "rank",
  istina: "rank",
  nikadnisam: "rank",
  ovoilionu: "rank",
  istinaizazov: "rank",
  paranoja: "none",
  kojenapisao: "rank",
  skala: "rank",
  procena: "rank",
  kosamja: "rank",
  uskladi: "coop",
  jednarec: "coop",
  geografija: "rank",
  bomba: "rank",
  nacelu: "rank",
  pevaj: "rank",
  imitacija: "rank",
  petsekundi: "rank",
  pantomima: "team",
  tabu: "team",
};

export const scoringOf = (gameId) => SCORING[gameId] ?? "rank";

export function placeAward(points, ids) {
  const score = (id) => points?.[id] || 0;
  const scores = ids.map(score);
  if (!scores.some((n) => n > 0)) return {};
  if (scores.every((n) => n === scores[0])) return Object.fromEntries(ids.map((id) => [id, DRAW]));
  const table = ids.length >= 4 ? PLACES_MANY : PLACES_FEW;
  const out = {};
  for (const id of ids) {
    const n = score(id);
    if (n <= 0) continue;
    const award = table[scores.filter((x) => x > n).length] ?? 0;
    if (award) out[id] = award;
  }
  return out;
}

function teamAward(state) {
  const teams = state.teams ?? [];
  if (!teams.some((t) => t.score > 0)) return {};
  const winners = state.result?.winners ?? [];
  if (winners.length) return Object.fromEntries(winners.map((id) => [id, TEAM_WIN]));
  return Object.fromEntries(teams.flatMap((t) => t.members).map((id) => [id, DRAW]));
}

export function matchAward(state) {
  if (!state?.over) return {};
  const ids = state.players.map((p) => p.id);
  const kind = scoringOf(state.game);
  if (kind === "none") return {};
  if (kind === "team" || (kind === "rank" && state.teams)) return teamAward(state);
  if (kind === "rank") return placeAward(state.points, ids);
  if (kind === "coop") return state.result?.winners?.length ? Object.fromEntries(ids.map((id) => [id, 1])) : {};
  return Object.fromEntries(Object.entries(state.points ?? {}).filter(([, n]) => n > 0));
}

export function awardRule(gameId) {
  const kind = scoringOf(gameId);
  if (kind === "none") return "Ova igra ne daje poene za tabelu.";
  if (kind === "team") return `Svako u pobedničkom timu ${TEAM_WIN}, nerešeno po ${DRAW}.`;
  if (kind === "coop") return "Ako uspete zajedno, svako dobija 1.";
  if (kind === "win") return WIN_RULES[gameId];
  const teams = ["nacelu", "pevaj", "imitacija"].includes(gameId) ? ` U timovima: pobednički tim po ${TEAM_WIN}.` : "";
  return `1. mesto 3, 2. mesto 2, 3. mesto 1. Kad igra troje: 2 i 1.${teams}`;
}
