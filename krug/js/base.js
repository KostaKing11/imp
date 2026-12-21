const ROOM_SERVER = "https://krug.kosat.dpdns.org";

export const BASE = new URL("../", import.meta.url).pathname;
export const ROOM_ORIGIN = location.hostname.endsWith(".github.io") ? ROOM_SERVER : location.origin;
export const asset = (path) => BASE + path;
