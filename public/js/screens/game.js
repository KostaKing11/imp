import { html, useState } from "../lib.js";
import { gameById, defaultOptions, playerProblem } from "../../shared/runner.js";
import { CONTENT } from "../../shared/content/index.js";
import { awardRule } from "../../shared/scoring.js";
import { useStore, update, countPlay, toggleFav } from "../store.js";
import { useNet, send, createRoom } from "../net.js";
import { go, back, reset } from "../nav.js";
import { Topbar, Button, Toggle, Stepper, Odo, toast } from "../ui/kit.js";
import { GameIcon, TILE } from "../ui/art.js";
import { catLabel } from "./home.js";
import { rangeOf } from "../draw.js";
import { Icon } from "../ui/icons.js";
import { buzz } from "../haptic.js";

export function categoryNames(source, custom) {
  return [...(CONTENT[source] ?? []), ...(custom?.[source] ?? [])].map((c) => c.name);
}

export function Options({ game, opts, custom, onChange, readOnly, count }) {
  if (!game.options?.length) return null;
  const unfit = (count >= game.players.min && game.unfit?.(opts, count)) || [];
  const set = (key, v) => !readOnly && onChange({ ...opts, [key]: v });
  return html`<div class="section">
    <span class="label">Podešavanja</span>
    <div class="panel">
      ${game.options.map((o) => {
        const v = opts[o.key] ?? (o.type === "categories" ? null : o.def);
        if (o.type === "categories") {
          const names = categoryNames(o.source, custom);
          const on = v ? v.filter((x) => names.includes(x)) : names;
          const flip = (name) => {
            const next = on.includes(name) ? on.filter((x) => x !== name) : [...on, name];
            set(o.key, next.length === names.length ? null : next);
          };
          const all = on.length === names.length;
          return html`<div class="item" style=${{ flexDirection: "column", alignItems: "stretch", padding: "var(--s4) var(--s4)", gap: "var(--s3)" }} key=${o.key}>
            <div class="row"><div class="grow"><div style=${{ fontWeight: 650 }}>${o.label}</div><div class="note"><${Odo} value=${on.length} /> od ${names.length}</div></div>${!readOnly && names.length > 12 && html`<button class="chip" onClick=${() => set(o.key, all ? [] : null)}>${all ? "Isključi sve" : "Uključi sve"}</button>`}</div>
            <div class="chips">
              ${names.map((name) => html`<button class=${`chip ${on.includes(name) ? "on" : ""}`} key=${name} disabled=${readOnly} onClick=${() => flip(name)}><span class="dot"></span>${name}</button>`)}
            </div>
          </div>`;
        }
        if (o.type === "choice") {
          return html`<div class="item stacked" key=${o.key}>
            <div>
              <div style=${{ fontWeight: 650 }}>${o.label}</div>
              ${o.note && html`<div class="note">${o.note}</div>`}
            </div>
            <div class="choice-grid" style=${{ gridTemplateColumns: `repeat(${o.choices.length}, 1fr)` }}>
              ${o.choices.map(([cv, label]) => html`<button key=${cv} class=${`chip ${cv === v ? "on" : ""}`} disabled=${readOnly} onClick=${() => set(o.key, cv)}>${label}</button>`)}
            </div>
          </div>`;
        }
        return html`<div class="item" key=${o.key}>
          <div class="grow">
            <div style=${{ fontWeight: 650 }}>${o.label}</div>
            ${unfit.includes(o.key) ? html`<div class="note unfit">Treba više igrača</div>` : o.note && html`<div class="note">${o.note}</div>`}
          </div>
          ${o.type === "toggle" && html`<${Toggle} on=${!!v} label=${o.label} onChange=${(x) => set(o.key, x)} />`}
          ${o.type === "stepper" && html`<${Stepper} value=${v} min=${o.min} max=${o.max} onChange=${(x) => set(o.key, x)} />`}
        </div>`;
      })}
    </div>
  </div>`;
}

export function optionChanges(game, opts, base, custom) {
  const out = [];
  for (const o of game.options ?? []) {
    const v = opts?.[o.key] ?? (o.type === "categories" ? null : o.def);
    const b = base?.[o.key] ?? (o.type === "categories" ? null : o.def);
    if (JSON.stringify(v) === JSON.stringify(b)) continue;
    if (o.type === "categories") {
      const names = categoryNames(o.source, custom);
      out.push(`${o.label}: ${(v ? v.filter((x) => names.includes(x)) : names).length} od ${names.length}`);
    } else if (o.type === "toggle") out.push(`${o.label}: ${v ? "da" : "ne"}`);
    else if (o.type === "choice") out.push(`${o.label}: ${o.choices.find(([cv]) => cv === v)?.[1] ?? v}`);
    else out.push(`${o.label}: ${v}`);
  }
  return out;
}

export function emptyCategories(game, opts, custom) {
  return (game.options ?? []).some((o) => {
    if (o.type !== "categories" || !opts?.[o.key]) return false;
    const names = categoryNames(o.source, custom);
    return !opts[o.key].some((x) => names.includes(x));
  });
}

export function Rules({ game, multi }) {
  const list = (multi && game.roomRules) || game.rules;
  return html`<div class="section">
    <span class="label">Kako se igra</span>
    <div class="panel">
      <ol class="rules">${list.map((r) => html`<li>${r}</li>`)}</ol>
      <div class="rule-pts"><${Icon} name="trophy" size="18" /><span>${awardRule(game.id)}</span></div>
    </div>
  </div>`;
}

function FavButton({ on, onToggle }) {
  const [bump, setBump] = useState(0);
  return html`<button
    class=${`icon-btn fav-btn ${on ? "on" : ""}`}
    aria-label=${on ? "Ukloni iz omiljenih" : "Dodaj u omiljene"}
    aria-pressed=${on}
    onClick=${() => {
      buzz(on ? 8 : 14);
      setBump(Date.now());
      onToggle();
    }}
  >
    <span class=${`fav-ico ${bump ? "pop" : ""}`} key=${bump}><${Icon} name="star" fill=${on ? "currentColor" : "none"} /></span>
    ${on && bump > 0 && html`<span class="fav-burst" key=${`b${bump}`} aria-hidden="true">${[0, 1, 2, 3, 4, 5].map((i) => html`<i style=${{ "--a": `${i * 60 + 30}deg` }}></i>`)}</span>`}
  </button>`;
}

export function GamePage({ id }) {
  const s = useStore();
  const n = useNet();
  const game = gameById(id);
  const [err, setErr] = useState(null);
  const room0 = n.room;
  const [draft, setDraft] = useState(() => (game ? { ...defaultOptions(game), ...(room0?.gameId === id ? room0.opts : s.opts[id] ?? {}) } : {}));
  if (!game) return html`<div class="screen"><${Topbar} onBack=${back} /><div class="empty">Nema te igre.</div></div>`;
  const multi = s.mode === "multi";
  const room = n.room;
  const isHost = room && room.hostId === n.you;
  const opts = { ...defaultOptions(game), ...(s.opts[id] ?? {}) };
  const setOpts = (o) => update((st) => (st.opts[id] = o));
  const count = multi ? (room ? room.players.filter((p) => p.online).length : null) : s.players.length;
  const problem = (count == null ? null : playerProblem(game, count)) ?? (emptyCategories(game, multi && room && !isHost ? draft : opts, multi && room && !isHost ? room.custom : s.custom) ? "Uključi bar jednu kategoriju." : null);

  let dock;
  if (!multi) {
    dock = html`<${Button} icon="play" disabled=${!!problem} onClick=${() => {
      countPlay(id);
      go("play", { id });
    }}>Igraj</${Button}>`;
  } else if (!room) {
    dock = html`<${Button} onClick=${() => {
      if (!s.profile.name) return setErr("Prvo upiši ime na početnom ekranu.");
      createRoom({ gameId: id, opts, custom: s.custom });
    }}>Napravi sobu za ovu igru</${Button}>`;
  } else if (isHost && room.gameId === id) {
    dock = html`<div class="share-actions">
      <${Button} kind="secondary" disabled=${room.playing} onClick=${() => go("home")}>Promeni igru</${Button}>
      <${Button} disabled=${room.playing} onClick=${() => {
        send({ t: "setGame", gameId: id, opts, custom: s.custom });
        back();
      }}>Sačuvaj</${Button}>
    </div>`;
  } else if (isHost) {
    dock = html`<${Button} disabled=${room.playing} onClick=${() => {
      send({ t: "setGame", gameId: id, opts, custom: s.custom });
      reset([["lobby"]]);
    }}>Izaberi za sobu</${Button}>`;
  } else {
    const same = room.gameId === id;
    const changed = optionChanges(game, draft, same ? room.opts : defaultOptions(game), room.custom).length > 0;
    dock = html`<${Button} icon="sparkle" disabled=${room.playing || (same && !changed)} onClick=${() => {
      send({ t: "suggest", gameId: id, opts: draft });
      toast("Predlog je poslat domaćinu");
      reset([["lobby"]]);
    }}>${same ? "Predloži ova podešavanja" : "Predloži ovu igru"}</${Button}>`;
  }

  return html`<div class="screen" data-game=${game.id} style=${{ "--accent": game.color, "--brand-ink": "#0c0b16" }}>
    <${Topbar} onBack=${back} right=${html`<${FavButton} on=${(s.favs ?? []).includes(id)} onToggle=${() => toggleFav(id)} />`} />
    <div class="scroll"><div class="wrap">
      <div class="hero game-hero" style=${{ "--gc": (TILE[game.id] ?? [game.color])[0], "--gc2": (TILE[game.id] ?? [game.color, game.color])[1] }}>
        <div class="gh-ico"><${GameIcon} id=${game.id} size=${112} /></div>
        <h1 class="h-xl">${game.name}</h1>
        <p>${game.tagline}</p>
        <div class="gh-meta">
          <span class="gh-chip"><${Icon} name="users" size="16" />${rangeOf(game)} igrača</span>
          <span class="gh-chip">${catLabel(game.id)}</span>
        </div>
      </div>
      <${Rules} game=${game} multi=${multi} />
      ${(!multi || !room || isHost) && html`<${Options} game=${game} opts=${opts} custom=${s.custom} count=${count} onChange=${setOpts} />`}
      ${multi && room && !isHost && html`<${Options} game=${game} opts=${draft} custom=${room.custom} count=${count} onChange=${setDraft} />`}
    </div></div>
    <div class="dock"><div class="wrap">
      ${(problem || err) && html`<div class="hint err">${err || problem}</div>`}
      ${dock}
    </div></div>
  </div>`;
}
