import { GAMES, gameById } from "./games/index.js";
import { makeRng, GameError } from "./kit.js";
import { matchAward } from "./scoring.js";

export { GAMES, gameById, GameError, matchAward };

export function defaultOptions(game) {
  const out = {};
  for (const o of game.options ?? []) out[o.key] = o.type === "categories" ? null : o.def;
  return out;
}

export function cleanOptions(game, opts = {}) {
  const out = defaultOptions(game);
  for (const o of game.options ?? []) {
    const v = opts[o.key];
    if (v === undefined) continue;
    if (o.type === "stepper" && Number.isFinite(v)) out[o.key] = Math.max(o.min, Math.min(o.max, Math.round(v)));
    else if (o.type === "toggle") out[o.key] = !!v;
    else if (o.type === "choice" && o.choices.some(([c]) => c === v)) out[o.key] = v;
    else if (o.type === "categories" && (v === null || (Array.isArray(v) && v.every((x) => typeof x === "string")))) out[o.key] = v;
  }
  return out;
}

export function playerProblem(game, count) {
  if (count < game.players.min) return `Treba bar ${game.players.min} igrača.`;
  if (count > game.players.max) return `Najviše ${game.players.max} igrača.`;
  return null;
}

export function createGame(gameId, { players, opts, content, memory = {}, mode, seed }) {
  const game = gameById(gameId);
  if (!game) throw new GameError("Nepoznata igra.");
  if (mode === "multi" && game.onePhoneOnly) throw new GameError("Ova igra je samo za jedan telefon.");
  const problem = playerProblem(game, players.length);
  if (problem) throw new GameError(problem);
  const state = game.setup({ gameId, mode, players, opts: cleanOptions(game, opts), content, memory, rng: makeRng(seed) });
  state.game = gameId;
  Object.defineProperty(state, "memory", { value: memory, enumerable: false, writable: true });
  return state;
}

export function viewFor(state, pid) {
  const v = gameById(state.game).view(state, pid);
  return { ...v, step: state.step, phaseAt: state.phaseAt, game: state.game, over: state.over, points: state.over ? state.points : undefined, award: state.over ? matchAward(state) : undefined };
}

export function applyAction(state, pid, action, host) {
  const game = gameById(state.game);
  if (!action || typeof action.type !== "string") throw new GameError("Loša akcija.");
  if (action.step != null && action.step !== state.step) throw new GameError("Ekran se promenio.");
  if (action.type === "force") {
    if (!host) throw new GameError("Samo domaćin.");
    if (state.over) return;
    game.advance(state);
    return;
  }
  if (state.over) throw new GameError("Igra je gotova.");
  game.act(state, pid, action, host);
}

export function dropPlayer(state, pid) {
  if (state.over || !state.waiting.includes(pid)) return false;
  state.waiting = state.waiting.filter((p) => p !== pid);
  if (state.waiting.length === 0) gameById(state.game).advance(state);
  return true;
}
