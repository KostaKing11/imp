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

const USED_CAP = 5000;

export function markUsed(used, keys) {
  for (const key of keys) {
    const at = used.indexOf(key);
    if (at >= 0) used.splice(at, 1);
    used.push(key);
  }
  if (used.length > USED_CAP) used.splice(0, used.length - USED_CAP);
}

function restartCycle(used, keys) {
  const recent = used.filter((k) => keys.has(k)).slice(-Math.floor(keys.size / 3));
  const others = used.filter((k) => !keys.has(k));
  used.length = 0;
  used.push(...others, ...recent);
}

function unusedOf(items, used, keyOf) {
  const keys = new Set(items.map(keyOf));
  let seen = new Set(used);
  if ([...keys].every((k) => seen.has(k))) {
    restartCycle(used, keys);
    seen = new Set(used);
  }
  return items.filter((x) => !seen.has(keyOf(x)));
}

export function freshOrder(rng, items, used, keyOf = (x) => x, weightOf = null) {
  const fresh = unusedOf(items, used, keyOf);
  const freshKeys = new Set(fresh.map(keyOf));
  const age = new Map(used.map((k, i) => [k, i]));
  const stale = items.filter((x) => !freshKeys.has(keyOf(x))).sort((a, b) => (age.get(keyOf(a)) ?? -1) - (age.get(keyOf(b)) ?? -1));
  return [...(weightOf ? weightedShuffle(rng, fresh, weightOf) : shuffle(rng, fresh)), ...stale];
}

export function mixedOrder(rng, groups, used, keyOf = (x) => x) {
  const order = freshOrder(rng, groups.flat(), used, keyOf);
  const seen = new Set(used);
  const groupOf = new Map(groups.flatMap((g, i) => g.map((x) => [x, i])));
  const fresh = order.filter((x) => !seen.has(keyOf(x)));
  const lines = groups.map(() => []);
  fresh.forEach((x) => lines[groupOf.get(x)].push(x));
  const next = lines.map(() => 0);
  const weights = groups.map((g) => Math.sqrt(g.length));
  const out = [];
  let last = -1;
  while (out.length < fresh.length) {
    const open = lines.map((_, i) => i).filter((i) => next[i] < lines[i].length);
    const others = open.filter((i) => i !== last);
    const from = others.length ? others : open;
    let roll = rng() * from.reduce((n, i) => n + weights[i], 0);
    last = from.find((i) => (roll -= weights[i]) < 0) ?? from[from.length - 1];
    out.push(lines[last][next[last]++]);
  }
  return [...out, ...order.slice(fresh.length)];
}

export function weightedShuffle(rng, list, weightOf) {
  return list
    .map((x) => [x, Math.pow(Math.max(rng(), 1e-12), 1 / Math.max(weightOf(x), 1e-6))])
    .sort((a, b) => b[1] - a[1])
    .map(([x]) => x);
}

export const FAVORITE_BOOST = 6;

export function favoriteWeights(categories, enabledNames) {
  const out = new Map();
  for (const c of categories) {
    if (!c.top || (enabledNames && !enabledNames.includes(c.name))) continue;
    c.items.slice(0, c.top).forEach((x, i) => {
      const w = 1 + (FAVORITE_BOOST - 1) * (1 - i / c.top);
      out.set(x, Math.max(out.get(x) ?? 1, w));
    });
  }
  return out;
}

export function freshItem(rng, items, used, keyOf = (x) => JSON.stringify(x)) {
  const item = pick(rng, unusedOf(items, used, keyOf));
  markUsed(used, [keyOf(item)]);
  return item;
}

export function freshItems(rng, items, used, count, keyOf = (x) => JSON.stringify(x)) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const taken = new Set(out.map(keyOf));
    let pool = unusedOf(items, used, keyOf).filter((x) => !taken.has(keyOf(x)));
    if (!pool.length) pool = items.filter((x) => !taken.has(keyOf(x)));
    if (!pool.length) pool = items;
    const item = pick(rng, pool);
    markUsed(used, [keyOf(item)]);
    out.push(item);
  }
  return out;
}

export function startPhase(state, phase, waiting = []) {
  state.phase = phase;
  state.waiting = [...waiting];
  state.phaseAt = Date.now();
  state.deadline = null;
  state.turnOf = null;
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

export function plural(n, one, few, many) {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
}

export function votesText(n = 0) {
  return n ? `${n} ${plural(n, "glas", "glasa", "glasova")}` : "";
}
