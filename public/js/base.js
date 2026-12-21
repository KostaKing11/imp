const devP2P = () => {
  try {
    return localStorage.getItem("krug.p2p") === "1";
  } catch {
    return false;
  }
};

export const BASE = new URL("../", import.meta.url).pathname;
export const P2P = location.hostname.endsWith(".github.io") || devP2P();
export const asset = (path) => BASE + path;
export const joinLink = (code) => (P2P ? `${location.origin}${BASE}?soba=${code}` : `${location.origin}${BASE}s/${code}`);
