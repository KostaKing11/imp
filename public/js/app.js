import { html, render, useEffect, useLayoutEffect, useRef, useState } from "./lib.js";
import { gameById } from "../shared/runner.js";
import { BASE, asset } from "./base.js";
import { useStore, update, store } from "./store.js";
import { useNet, connect, send, joinRoom, net } from "./net.js";
import { useNav, go, reset, setMover } from "./nav.js";
import { morph, tag, inView } from "./motion.js";
import { ToastHost, toast, Sheet, Button } from "./ui/kit.js";
import { Icon } from "./ui/icons.js";
import { Home } from "./screens/home.js";
import { GamePage } from "./screens/game.js";
import { LocalPlay } from "./screens/play.js";
import { Lobby } from "./screens/soba.js";
import { Settings, CustomEditor, Scores } from "./screens/settings.js";
import { ProfileSheet } from "./screens/players.js";
import { FollowGate } from "./ui/bell.js";
import { following, myBell, canPush, inApk } from "./zvono.js";
import { startBlizu } from "./blizu.js";
import { RoomPopup, joinBus } from "./ui/blizu-ui.js";
import { note, clearNotes } from "./notify.js";

const SCREENS = {
  home: Home,
  game: GamePage,
  play: LocalPlay,
  lobby: Lobby,
  settings: Settings,
  custom: CustomEditor,
  scores: Scores,
};

const cardOf = (id) => {
  const el = document.querySelector(`.screen .game-card[data-k="${id}"]`);
  return inView(el) && !document.querySelector(".sheet-wrap:not(.sheet-ghost)") ? el : null;
};

function pair(box, icon) {
  if (!box) return null;
  const undo = [tag(box, "gcard"), tag(icon, "gicon")];
  return () => undo.forEach((f) => f());
}

const tagCard = (id) => {
  const el = cardOf(id);
  return pair(el, el?.querySelector(".gc-ico"));
};
const tagHero = () => pair(document.querySelector(".screen .game-hero"), document.querySelector(".screen .gh-ico"));

setMover((tell, { dir, from, to }) => {
  if (to.name === "play") return tell();
  if (dir !== "back" && to.name === "game" && cardOf(to.params?.id)) return morph("open", tell, { before: () => tagCard(to.params.id), after: tagHero });
  if (dir === "back" && from.name === "game" && inView(document.querySelector(".screen .game-hero"))) return morph("close", tell, { before: tagHero, after: () => tagCard(from.params?.id) });
  morph(dir === "back" ? "pop" : "push", tell);
});

function App() {
  const s = useStore();
  const n = useNet();
  const { top, dir, depth } = useNav();
  const [joinCode, setJoinCode] = useState(null);
  const [follow, setFollow] = useState(null);
  const lastErr = useRef(0);
  const lastNote = useRef(0);
  const hadRoom = useRef(null);
  const sawLobby = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = s.theme;
  }, [s.theme]);

  useEffect(() => {
    requestAnimationFrame(() => window.__krugReady?.());
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const owner = q.get("prati");
    if (owner && /^[0-9a-f]{32}$/.test(owner)) {
      history.replaceState(null, "", BASE);
      const name = (q.get("ime") ?? "").replace(/\s+/g, " ").trim().slice(0, 16) || "drugar";
      if (following(owner)) toast(`Već ti javljam kad ${name} pravi sobu`);
      else if (owner !== myBell()) setFollow({ owner, name });
    }
    const code = q.get("soba") ?? location.pathname.slice(BASE.length - 1).match(/^\/s\/(\d{4})\/?$/i)?.[1] ?? null;
    if (code && /^\d{4}$/.test(code)) {
      history.replaceState(null, "", BASE);
      update((st) => (st.mode = "multi"));
      setJoinCode(code);
    }
    if (s.mode === "multi" || code) connect();
  }, []);

  useEffect(() => {
    joinBus.fn = (code) => {
      if (!/^\d{4}$/.test(code)) return;
      if (store.state.mode !== "multi") update((st) => (st.mode = "multi"));
      setJoinCode(code);
    };
    startBlizu();
    return () => (joinBus.fn = null);
  }, []);

  useEffect(() => {
    const r = n.room;
    if (!r || r.hostId === n.you) return;
    const hostP = r.players.find((p) => p.id === r.hostId);
    const owner = hostP?.bell;
    if (!owner || owner === myBell() || following(owner) || inApk() || !canPush()) return;
    if (typeof Notification !== "undefined" && Notification.permission === "denied") return;
    if ((store.state.zvono?.pitano ?? []).includes(owner)) return;
    const t = setTimeout(() => {
      if (!net.room || net.room.code !== r.code) return;
      update((st) => {
        st.zvono ??= { prati: [], javi: true };
        st.zvono.pitano = [...(st.zvono.pitano ?? []).filter((o) => o !== owner), owner].slice(-40);
      });
      setFollow({ owner, name: hostP.name });
    }, 2500);
    return () => clearTimeout(t);
  }, [n.room?.code, n.room?.hostId]);

  useEffect(() => {
    if (n.error && n.error.at !== lastErr.current) {
      lastErr.current = n.error.at;
      if (!n.room || !n.room.playing) toast(n.error.msg);
    }
  }, [n.error]);

  useEffect(() => {
    if (n.note && n.note.at !== lastNote.current) {
      lastNote.current = n.note.at;
      toast(n.note.msg);
    }
  }, [n.note]);

  useEffect(() => {
    const code = n.room?.code ?? null;
    if (code && code !== hadRoom.current && top.name !== "lobby") go("lobby");
    hadRoom.current = code;
  }, [n.room?.code]);

  useEffect(() => {
    const playing = !!n.room?.playing;
    if (playing && sawLobby.current === n.room.code && top.name !== "lobby") reset([["lobby"]], "fwd");
    sawLobby.current = n.room && !playing ? n.room.code : playing ? sawLobby.current : null;
  }, [n.room?.code, n.room?.playing]);

  const seen = useRef({ players: null, gameId: null, playing: false, turn: false });
  useEffect(() => {
    const r = n.room;
    const was = seen.current;
    if (!r) {
      seen.current = { players: null, gameId: null, playing: false, turn: false };
      return;
    }
    const online = r.players.filter((p) => p.online);
    const ids = online.map((p) => p.id);
    const game = r.gameId ? gameById(r.gameId) : null;
    if (was.players && r.hostId === n.you) {
      const fresh = online.filter((p) => !was.players.includes(p.id) && p.id !== n.you);
      if (fresh.length) note(fresh.length === 1 ? `${fresh[0].name} je u sobi` : `${fresh.length} drugara je u sobi`, `Soba ${r.code}`, "krug-ulaz");
    }
    if (r.hostId !== n.you && r.gameId && r.gameId !== was.gameId && !r.playing && game) note(`Igramo ${game.name}`, "Domaćin je izabrao igru", "krug-igra");
    if (r.playing && !was.playing) note(game ? `${game.name} počinje` : "Igra počinje", "Uđi u KRUG", "krug-igra");
    const turn = !!(r.playing && n.view?.private && (n.view.waiting ?? []).includes(n.you));
    if (turn && !was.turn) note("Ti si na potezu", game?.name ?? "", "krug-red");
    seen.current = { players: ids, gameId: r.gameId, playing: !!r.playing, turn };
  }, [n.room, n.view]);

  useEffect(() => {
    const onVis = () => !document.hidden && clearNotes();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const topRef = useRef(top);
  topRef.current = top;
  const screenKey = `${depth}-${top.name}-${top.params?.id ?? ""}`;
  useEffect(() => {
    const onScroll = (e) => {
      const t = e.target;
      if (t.classList?.contains("scroll") && t.closest(".screen")) topRef.current.scrollY = t.scrollTop;
    };
    document.addEventListener("scroll", onScroll, true);
    return () => document.removeEventListener("scroll", onScroll, true);
  }, []);
  useLayoutEffect(() => {
    const y = top.scrollY;
    if (!y || dir !== "back") return;
    const box = document.querySelector(".screen .scroll");
    if (box) box.scrollTop = y;
  }, [screenKey]);

  const Screen = SCREENS[top.name] ?? Home;
  const game = top.params?.id ? gameById(top.params.id) : top.name === "lobby" && n.room?.gameId ? gameById(n.room.gameId) : null;

  return html`
    <div class="backdrop" style=${game ? { "--accent": game.color } : {}}></div>
    <div key=${screenKey} class=${dir === "back" ? "screen-host back" : "screen-host"} style=${{ display: "contents" }}>
      <${Screen} ...${top.params} />
    </div>
    <${RoomPopup} current=${n.room?.code ?? null} blocked=${!!n.room || !!joinCode || top.name === "play" || !!n.pendingJoin} />
    ${follow && !joinCode && html`<${FollowGate} owner=${follow.owner} name=${follow.name} onDone=${() => setFollow(null)} />`}
    ${joinCode &&
    html`<${JoinGate} code=${joinCode} profile=${s.profile} onDone=${() => setJoinCode(null)} />`}
    <${ScrollTop} screen=${`${depth}-${top.name}`} />
    <${UpdatePrompt} />
    <${ToastHost} />
  `;
}

function ScrollTop({ screen }) {
  const [el, setEl] = useState(null);
  const last = useRef(new WeakMap());
  useEffect(() => setEl(null), [screen]);
  useEffect(() => {
    const onScroll = (e) => {
      const t = e.target;
      if (!t.classList?.contains("scroll")) return;
      const y = t.scrollTop;
      const prev = last.current.get(t) ?? y;
      last.current.set(t, y);
      if (y < 360) setEl(null);
      else if (y - prev < -4) {
        const dock = t.closest(".screen")?.querySelector(":scope > .dock");
        document.documentElement.style.setProperty("--to-top-bottom", `${dock ? dock.offsetHeight + 12 : 24}px`);
        setEl(t);
      }
      else if (y - prev > 4) setEl(null);
    };
    document.addEventListener("scroll", onScroll, true);
    return () => document.removeEventListener("scroll", onScroll, true);
  }, []);
  return html`<button
    class=${`to-top ${el ? "on" : ""}`}
    aria-label="Na vrh"
    tabindex=${el ? 0 : -1}
    onClick=${() => {
      el?.scrollTo({ top: 0, behavior: "smooth" });
      setEl(null);
    }}
  ><${Icon} name="up" size="22" /></button>`;
}

function UpdatePrompt() {
  const [update, setUpdate] = useState(null);
  useEffect(() => {
    const bridge = window.KrugAndroid;
    if (!bridge) return;
    fetch(asset("apk.json"), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => {
        if (info && info.code > bridge.versionCode()) setUpdate({ ...info, url: new URL(info.url, location.origin + BASE).href });
      })
      .catch(() => {});
  }, []);
  if (!update) return null;
  return html`<${Sheet} title=${`Nova verzija ${update.name}`} onClose=${() => setUpdate(null)}>
    <div class="btn-stack">
      <${Button} icon="share" onClick=${() => {
        window.KrugAndroid.update(update.url);
        setUpdate(null);
      }}>Instaliraj</${Button}>
      <${Button} kind="secondary" onClick=${() => setUpdate(null)}>Kasnije</${Button}>
    </div>
  </${Sheet}>`;
}

function JoinGate({ code, profile, onDone }) {
  const named = !!profile.name;
  useEffect(() => {
    if (!named) return;
    connect();
    joinRoom(code);
    onDone();
  }, []);
  return named ? null : html`<${NameFirst} code=${code} onDone=${onDone} />`;
}

function NameFirst({ code, onDone }) {
  const s = useStore();
  return html`<${ProfileSheet}
    title=${`Soba ${code}: kako se zoveš?`}
    profile=${s.profile}
    onClose=${onDone}
    onSave=${(p) => {
      update((st) => Object.assign(st.profile, p));
      send({ t: "profile", ...p });
      joinRoom(code);
      onDone();
    }}
  />`;
}

function fitViewport() {
  const vv = window.visualViewport;
  const root = document.documentElement.style;
  const apply = () => {
    if (document.scrollingElement && document.scrollingElement.scrollTop) document.scrollingElement.scrollTop = 0;
    const h = vv ? vv.height : window.innerHeight;
    const top = vv ? vv.offsetTop : 0;
    root.setProperty("--app-h", `${Math.round(h)}px`);
    root.setProperty("--vv-top", `${Math.round(top)}px`);
  };
  apply();
  (vv ?? window).addEventListener("resize", apply);
  vv?.addEventListener("scroll", apply);
  let lastH = vv ? vv.height : window.innerHeight;
  const reveal = (delay) => {
    setTimeout(() => {
      const el = document.activeElement;
      if (!el?.matches?.("input, textarea") || el.closest(".search-box")) return;
      apply();
      if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
      const box = el.closest(".scroll, .play, .sheet");
      if (!box) return;
      const r = el.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const dock = box.classList.contains("sheet") ? null : box.closest(".screen")?.querySelector(":scope > .dock");
      const visible = Math.max(r.height, b.height - (dock ? dock.offsetHeight : 0));
      const target = box.scrollTop + (r.top - b.top) - (visible - r.height) / 2;
      box.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
    }, delay);
  };
  (vv ?? window).addEventListener("resize", () => {
    const h = vv ? vv.height : window.innerHeight;
    if (h < lastH - 80) reveal(60);
    lastH = h;
  });
  document.addEventListener("focusin", (e) => {
    if (e.target.matches?.("input, textarea")) reveal(320);
  });
  document.addEventListener("pointerup", (e) => {
    if (e.target.matches?.("input, textarea") && e.target === document.activeElement) {
      reveal(320);
      reveal(650);
    }
  });
}

fitViewport();
const blockPinch = (e) => e.touches.length > 1 && e.preventDefault();
document.addEventListener("touchmove", blockPinch, { passive: false });
document.addEventListener("gesturestart", (e) => e.preventDefault());

render(html`<${App} />`, document.getElementById("app"));

if ("serviceWorker" in navigator && location.protocol === "https:") {
  addEventListener("load", () => navigator.serviceWorker.register(asset("sw.js")).catch(() => {}));
}
