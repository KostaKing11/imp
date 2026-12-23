import { useEffect } from "./lib.js";

export function useAwake() {
  useEffect(() => {
    let lock = null;
    let alive = true;
    const ask = () => {
      if (document.hidden || !navigator.wakeLock) return;
      navigator.wakeLock
        .request("screen")
        .then((l) => {
          if (alive) lock = l;
          else l.release().catch(() => {});
        })
        .catch(() => {});
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", ask);
      lock?.release().catch(() => {});
    };
  }, []);
}
