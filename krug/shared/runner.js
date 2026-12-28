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
  const problem = playerProblem(game, players.length);
  if (problem) throw new GameError(problem);
  const state = game.setup({ gameId, mode, players, opts: cleanOptions(game, opts), content, memory, rng: makeRng(seed) });
  state.game = gameId;
  Object.defineProperty(state, "memory", { value: memory, enumerable: false, writable: true });
  return state;
}

function ownView(state, pid) {
  const raw = gameById(state.game).view(state, pid);
  if (state.mode !== "multi") return raw;
  const v = raw.private && raw.quiet ? { ...raw, waiting: state.waiting.filter((p) => p === pid), pending: state.waiting.length } : raw;
  if (v.private && !state.waiting.includes(pid)) return { phase: v.phase, private: true, waiting: v.waiting, waitText: v.waitText, pending: v.pending };
  const left = v.timer > 0 ? Math.max(0, v.timer * 1000 - (Date.now() - state.phaseAt)) : v.left;
  return { ...v, left, turnOf: state.turnOf };
}

export function viewFor(state, pid) {
  const v = ownView(state, pid);
  return { ...v, step: state.step, phaseAt: state.phaseAt, game: state.game, over: state.over, points: state.over ? state.points : undefined, award: state.over ? matchAward(state) : undefined };
}

export function applyAction(state, pid, action, host) {
  const game = gameById(state.game);
  if (!action || typeof action.type !== "string") throw new GameError("Loša akcija.");
  if (action.step != null && action.step !== state.step) throw new GameError("Ekran se promenio.");
  if (action.type === "force") {
    if (!host) throw new GameError("Samo domaćin.");
    if (state.over) return;
    if (game.skip) game.skip(state);
    else game.advance(state);
    settle(state);
    return;
  }
  if (state.over) throw new GameError("Igra je gotova.");
  game.act(state, pid, action, host);
  settle(state);
}

function release(state, pid) {
  if (state.over || !state.waiting.includes(pid)) return false;
  const game = gameById(state.game);
  state.waiting = state.waiting.filter((p) => p !== pid);
  if (state.waiting.length > 0) return true;
  if (game.skip) game.skip(state);
  else game.advance(state);
  return true;
}

function settle(state) {
  for (let k = 0; k < 500; k++) {
    const pid = state.waiting.find((p) => state.gone?.includes(p));
    if (pid == null || !release(state, pid)) return;
  }
}

export function dropPlayer(state, pid, forGood = false) {
  if (forGood && !state.gone?.includes(pid)) (state.gone ??= []).push(pid);
  const moved = release(state, pid);
  settle(state);
  return moved;
}

export function expire(state, now = Date.now()) {
  if (state.over || state.deadline == null || now < state.deadline) return false;
  const game = gameById(state.game);
  state.deadline = null;
  if (game.expire) game.expire(state, now);
  else game.advance(state);
  settle(state);
  return true;
}
