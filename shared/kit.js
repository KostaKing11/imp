export function makeRng(seed = Date.now() ^ (Math.random() * 1e9)) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

export const randInt = (rng, n) => Math.floor(rng() * n);
export const pick = (rng, list) => list[randInt(rng, list.length)];

export function shuffle(rng, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function enabledItems(categories, enabledNames) {
  const on = categories.filter((c) => !enabledNames || enabledNames.includes(c.name));
  return on.flatMap((c) => c.items);
}

export function freshItem(rng, items, used, keyOf = (x) => JSON.stringify(x)) {
  const unused = items.filter((x) => !used.includes(keyOf(x)));
  const item = pick(rng, unused.length ? unused : items);
  used.push(keyOf(item));
  if (used.length > items.length * 0.8) used.splice(0, used.length - Math.floor(items.length / 2));
  return item;
}

export function freshItems(rng, items, used, count, keyOf = (x) => JSON.stringify(x)) {
  const out = [];
  let taken = new Set();
  for (let i = 0; i < count; i++) {
    let pool = items.filter((x) => !taken.has(keyOf(x)));
    if (!pool.length) {
      taken = new Set();
      pool = items;
    }
    const unused = pool.filter((x) => !used.includes(keyOf(x)));
    const item = pick(rng, unused.length ? unused : pool);
    taken.add(keyOf(item));
    used.push(keyOf(item));
    if (used.length > items.length * 0.8) used.splice(0, used.length - Math.floor(items.length / 2));
    out.push(item);
  }
  return out;
}

export function startPhase(state, phase, waiting = []) {
  state.phase = phase;
  state.waiting = [...waiting];
  state.phaseAt = Date.now();
  state.step = (state.step || 0) + 1;
}

export function finish(state, pid) {
  state.waiting = state.waiting.filter((p) => p !== pid);
  return state.waiting.length === 0;
}

export function isWaiting(state, pid) {
  return state.waiting.includes(pid);
}

export function playerById(state, pid) {
  return state.players.find((p) => p.id === pid);
}

export function nameOf(state, pid) {
  return playerById(state, pid)?.name ?? "?";
}

export function tally(votes) {
  const counts = {};
  for (const target of Object.values(votes)) {
    if (target == null) continue;
    counts[target] = (counts[target] || 0) + 1;
  }
  const max = Math.max(0, ...Object.values(counts));
  const top = Object.keys(counts).filter((k) => counts[k] === max && max > 0);
  return { counts, max, top, winner: top.length === 1 ? top[0] : null };
}

export function addPoints(state, pid, n) {
  state.points[pid] = (state.points[pid] || 0) + n;
}

export function playerOptions(state, exclude = []) {
  return state.players
    .filter((p) => !exclude.includes(p.id))
    .map((p) => ({ id: p.id, label: p.name, color: p.color }));
}

export function baseState(ctx) {
  return {
    game: ctx.gameId,
    mode: ctx.mode,
    players: ctx.players.map((p) => ({ id: p.id, name: p.name, color: p.color })),
    opts: ctx.opts,
    points: {},
    over: false,
    phase: null,
    waiting: [],
    step: 0,
  };
}

export class GameError extends Error {}
export function must(cond, msg = "Ne može sad.") {
  if (!cond) throw new GameError(msg);
}
