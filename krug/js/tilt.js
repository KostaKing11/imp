export const UPRIGHT_MIN = 0.82;
export const FACE_MAX = 0.5;
export const HOLD_MS = 600;
export const DROP_MS = 350;

const rad = (d) => (d * Math.PI) / 180;

export function gravity(beta, gamma) {
  const b = rad(beta);
  const g = rad(gamma);
  return { x: -Math.sin(g) * Math.cos(b), y: Math.sin(b), z: Math.cos(b) * Math.cos(g) };
}

export function onForehead(beta, gamma, landscape = true) {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return false;
  const { x, y, z } = gravity(beta, gamma);
  const upright = Math.abs(landscape ? x : y);
  return upright >= UPRIGHT_MIN && Math.abs(z) <= FACE_MAX;
}
