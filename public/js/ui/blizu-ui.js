import { html, useEffect, useRef, useState } from "../lib.js";
import { useBlizu, enableGeo } from "../blizu.js";
import { shouldPop } from "../blizu-core.js";
import { gameById } from "../../shared/runner.js";
import { Avatar, toast, plural } from "./kit.js";
import { Icon } from "./icons.js";
import { buzz } from "../haptic.js";
import { useAuto } from "../motion.js";

export const joinBus = { fn: null };
export const askJoin = (code) => joinBus.fn?.(code);

const POPPED = "krug.blizu.popped";
const SHOW_MS = 20_000;

function popped() {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(POPPED) || "[]"));
  } catch {
    return new Set();
  }
}

function markPopped(code) {
  try {
    const set = popped();
    set.add(code);
    sessionStorage.setItem(POPPED, JSON.stringify([...set].slice(-40)));
  } catch {}
}

function roomLine(r) {
  const game = r.game ? gameById(r.game) : null;
  const who = `${r.n} ${plural(r.n, "igrač", "igrača", "igrača")}`;
  if (r.playing) return `${game?.name ?? "Igra"} je u toku · ${who}`;
  return game ? `${game.name} · ${who}` : who;
}

export function NearbyRooms({ onJoin = askJoin, limit = 6 }) {
  const b = useBlizu();
  const rooms = b.rooms.slice(0, limit);
  const [list] = useAuto({ enter: false });
  if (!rooms.length) return null;
  return html`<div class="near-list auto" ref=${list}>
    ${rooms.map(
      (r, i) => html`<button class="near-row fade-up" key=${r.code} style=${{ animationDelay: `${i * 40}ms` }} onClick=${() => onJoin(r.code)}>
        <${Avatar} name=${r.name} color=${r.color} />
        <div class="grow">
          <div class="nm">${r.name}${r.friend && html`<span class="near-tag">drugar</span>`}</div>
          <div class="note">${roomLine(r)}</div>
        </div>
        <span class="near-code">${r.code}</span>
      </button>`,
    )}
  </div>`;
}

export function NearbySection({ onJoin = askJoin, showGeo = true }) {
  const b = useBlizu();
  const [busy, setBusy] = useState(false);
  const geoOff = showGeo && (b.geo === "off" || b.geo === "denied" || b.geo === "error");
  const turnOn = async () => {
    setBusy(true);
    const st = await enableGeo();
    setBusy(false);
    if (st === "denied") toast("Lokacija je blokirana za KRUG u podešavanjima pregledača.");
    else if (st === "error") toast("Ne mogu da nađem lokaciju, probaj napolju ili uključi GPS.");
  };
  if (!b.rooms.length && !geoOff) return null;
  return html`<div class="near-sec">
    <div class="near-head">
      <span class="label">Sobe u blizini</span>
      ${b.geo === "on" && html`<span class="near-geo on" aria-label="Lokacija uključena"><${Icon} name="pin" size="16" /></span>`}
    </div>
    <${NearbyRooms} onJoin=${onJoin} />
    ${!b.rooms.length && html`<div class="near-empty"><span class="radar" aria-hidden="true"><i></i><i></i></span><span class="dim">Nema javnih soba u blizini</span></div>`}
    ${geoOff &&
    html`<button class=${`near-loc ${busy ? "busy" : ""}`} disabled=${busy} onClick=${turnOn}>
      <${Icon} name="pin" size="20" /><span>Traži i preko lokacije</span>
    </button>`}
  </div>`;
}

export function RoomPopup({ blocked, current = null, onJoin = askJoin }) {
  const b = useBlizu();
  const [cur, setCur] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const drag = useRef(null);
  const [dy, setDy] = useState(0);

  useEffect(() => {
    if (current) markPopped(current);
  }, [current]);

  useEffect(() => {
    if (cur || blocked || document.visibilityState !== "visible") return;
    const done = popped();
    const next = b.rooms.find((r) => !done.has(r.code) && shouldPop(r));
    if (!next) return;
    markPopped(next.code);
    setLeaving(false);
    setDy(0);
    setCur(next);
    buzz([14, 70, 14]);
  }, [b.rooms, blocked, cur]);

  useEffect(() => {
    if (!cur) return;
    const t = setTimeout(close, SHOW_MS);
    return () => clearTimeout(t);
  }, [cur?.code]);

  useEffect(() => {
    if (cur && blocked) close();
  }, [blocked]);

  useEffect(() => {
    if (cur && !b.rooms.some((r) => r.code === cur.code)) close();
  }, [b.rooms]);

  function close() {
    setLeaving(true);
    setTimeout(() => {
      setCur(null);
      setLeaving(false);
      setDy(0);
    }, 260);
  }

  if (!cur) return null;
  const live = b.rooms.find((r) => r.code === cur.code) ?? cur;
  const join = () => {
    buzz(10);
    close();
    onJoin(live.code);
  };
  const down = (e) => {
    if (e.target.closest("button")) return;
    drag.current = { y: e.clientY, id: e.pointerId };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    if (!drag.current) return;
    setDy(Math.min(24, e.clientY - drag.current.y));
  };
  const up = () => {
    if (!drag.current) return;
    drag.current = null;
    if (dy < -36) close();
    else setDy(0);
  };
  return html`<div class=${`room-pop ${leaving ? "out" : ""}`} role="alert" style=${dy ? { transform: `translateY(${dy}px)`, transition: "none" } : {}} onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${up}>
    <${Avatar} name=${live.name} color=${live.color} size="l" />
    <div class="grow">
      <div class="nm">${live.name} pravi sobu</div>
      <div class="note">${live.game ? gameById(live.game)?.name ?? `Soba ${live.code}` : `Soba ${live.code}`}</div>
    </div>
    <button class="btn primary small room-pop-go" onClick=${join}><span>Uđi</span></button>
    <button class="room-pop-x" aria-label="Zatvori" onClick=${close}><${Icon} name="close" size="18" /></button>
  </div>`;
}

export function PublicSwitch({ pub, onChange }) {
  return html`<div class=${`pub-switch ${pub ? "" : "right"}`} role="radiogroup" aria-label="Ko može da uđe">
    ${[
      [true, "globe", "Javna"],
      [false, "lock", "Privatna"],
    ].map(
      ([v, icon, label]) => html`<button key=${label} role="radio" aria-checked=${pub === v} class=${`pub-opt ${pub === v ? "on" : ""}`} onClick=${() => pub !== v && onChange(v)}>
        <${Icon} name=${icon} size="18" /><span>${label}</span>
      </button>`,
    )}
  </div>`;
}
