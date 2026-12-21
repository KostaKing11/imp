export function drawPool(available, visible, fits) {
  const narrowed = visible.filter(fits);
  return narrowed.length ? narrowed : available.filter(fits);
}

export function pickGame(pool, recent = [], rand = Math.random) {
  if (!pool.length) return null;
  const keep = Math.min(2, pool.length - 1);
  const avoid = new Set(keep > 0 ? recent.slice(-keep) : []);
  const fresh = pool.filter((g) => !avoid.has(g.id));
  return fresh[Math.floor(rand() * fresh.length)];
}

export function wheelOrder(pool, rand = Math.random) {
  const a = [...pool];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const wrap = (i, n) => ((i % n) + n) % n;

export function spinTo(from, target, n, minSteps) {
  const delta = wrap(target - from, n);
  const loops = Math.max(0, Math.ceil((minSteps - delta) / n));
  return from + delta + loops * n;
}

export const rangeOf = (game) =>
  game.players.max >= 20 ? `${game.players.min}+` : game.players.min === game.players.max ? `${game.players.min}` : `${game.players.min}–${game.players.max}`;
