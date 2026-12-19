import { createGame, viewFor, applyAction } from "/shared/runner.js";
import { CONTENT, withCustom } from "/shared/content/index.js";
import { store, addScores } from "./store.js";

const memory = {};

export function startLocal(gameId, players) {
  const s = store.state;
  memory[gameId] ??= {};
  const state = createGame(gameId, {
    players,
    opts: s.opts[gameId] ?? {},
    content: withCustom(CONTENT, s.custom),
    memory: memory[gameId],
    mode: "one",
  });
  return { state, players, scored: false };
}

export function localView(session, pid) {
  return viewFor(session.state, pid);
}

export function localAct(session, pid, action) {
  applyAction(session.state, pid, action, true);
  if (session.state.over && !session.scored) {
    session.scored = true;
    addScores(session.state.points, session.players);
  }
}
