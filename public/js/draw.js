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

export function reelStrip(pool, start, target, length, rand = Math.random) {
  const strip = [start ?? pool[Math.floor(rand() * pool.length)]];
  while (strip.length < length - 1) {
    const prev = strip[strip.length - 1];
    const options = pool.length > 1 ? pool.filter((g) => g.id !== prev.id) : pool;
    strip.push(options[Math.floor(rand() * options.length)]);
  }
  if (pool.length > 1 && strip[strip.length - 1].id === target.id) {
    const options = pool.filter((g) => g.id !== target.id && g.id !== strip[strip.length - 2]?.id);
    strip[strip.length - 1] = (options.length ? options : pool.filter((g) => g.id !== target.id))[0];
  }
  strip.push(target);
  return strip;
}

export const rangeOf = (game) =>
  game.players.max >= 20 ? `${game.players.min}+` : game.players.min === game.players.max ? `${game.players.min}` : `${game.players.min}–${game.players.max}`;
