import { createGame, viewFor, applyAction, matchAward } from "../shared/runner.js";
import { CONTENT, withCustom } from "../shared/content/index.js";
import { store, addScores } from "./store.js";

const MEMORY_KEY = "krug-memory";
const memory = loadMemory();

function loadMemory() {
  try {
    const raw = JSON.parse(localStorage.getItem(MEMORY_KEY) ?? "null");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

function saveMemory() {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
  } catch {}
}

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
  saveMemory();
  return { state, players, scored: false };
}

export function localView(session, pid) {
  return viewFor(session.state, pid);
}

export function localAct(session, pid, action) {
  applyAction(session.state, pid, action, true);
  saveMemory();
  if (session.state.over && !session.scored) {
    session.scored = true;
    addScores(matchAward(session.state), session.players);
  }
}
