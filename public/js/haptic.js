export const HIT = [35, 55, 35, 55, 140];
export const SKIP = [220];
export const END = [300, 120, 300];

export function buzz(p) {
  const a = (Array.isArray(p) ? p : [p]).map((n) => Math.max(0, Math.round(n)));
  try {
    if (typeof window.KrugAndroid?.vibrate === "function") {
      window.KrugAndroid.vibrate(a.join(","));
      return;
    }
  } catch {}
  try {
    navigator.vibrate?.(a);
  } catch {}
}
