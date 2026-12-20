import { html, useState } from "../lib.js";
import { GAMES } from "/shared/runner.js";
import { useStore, update } from "../store.js";
import { useNet, connect, send, joinRoom, createRoom } from "../net.js";
import { go } from "../nav.js";
import { Segmented, IconButton, Faces, Avatar, Button, Sheet, playersWord, originOf } from "../ui/kit.js";
import { Icon, Ring } from "../ui/icons.js";
import { Art } from "../ui/art.js";
import { PlayersSheet, ProfileSheet } from "./players.js";

export function GameCard({ game, count, picked, onClick, index = 0 }) {
  const fits = count == null || (count >= game.players.min && count <= game.players.max);
  const range = game.players.max >= 20 ? `${game.players.min}+` : game.players.min === game.players.max ? `${game.players.min}` : `${game.players.min}–${game.players.max}`;
  return html`<button
    class=${`game-card ${fits ? "" : "off"} ${picked ? "picked" : ""}`}
    style=${{ "--gc": game.color, animationDelay: `${60 + index * 45}ms` }}
    onClick=${onClick}
  >
    <div class="txt">
      <div class="meta"><${Icon} name="users" size="14" /> ${range} igrača</div>
      <div class="name">${game.name}</div>
      <div class="tag">${fits || count == null ? game.tagline : count < game.players.min ? `Treba bar ${game.players.min} igrača.` : `Najviše ${game.players.max} igrača.`}</div>
    </div>
    <div class="art"><${Art} id=${game.id} color=${game.color} /></div>
  </button>`;
}

export const CATS = [
  ["uljez", "Ko je uljez", "Neko blefira, nađite ga"],
  ["pitanja", "Pitanja", "Odgovori, priznaj, izaberi"],
  ["pogadjanje", "Pogađanje", "Čitajte misli i procenjujte"],
  ["akcija", "Akcija", "Brzo, glasno, jedan telefon"],
];
const CAT_OF = {
  imp: "uljez",
  uljez: "uljez",
  folirant: "uljez",
  mafija: "uljez",
  blef: "uljez",
  tiktak: "uljez",
  kobipre: "pitanja",
  odgovori: "pitanja",
  istina: "pitanja",
  nikadnisam: "pitanja",
  ovoilionu: "pitanja",
  skala: "pogadjanje",
  uskladi: "pogadjanje",
  procena: "pogadjanje",
  kosamja: "pogadjanje",
  bomba: "akcija",
  nacelu: "akcija",
  pantomima: "akcija",
};
export const catOf = (id) => CAT_OF[id] ?? "pitanja";
const SORTS = [
  ["rec", "Preporučeno", "Po grupama"],
  ["plays", "Najigranije", "Vaše omiljene prve"],
  ["new", "Najnovije", "Nove igre prve"],
  ["az", "Po imenu", "Od A do Ž"],
];
function sortGames(list, sort, plays) {
  const order = new Map(GAMES.map((g, i) => [g.id, i]));
  const a = [...list];
  if (sort === "plays") a.sort((x, y) => (plays[y.id] ?? 0) - (plays[x.id] ?? 0) || order.get(x.id) - order.get(y.id));
  else if (sort === "new") a.sort((x, y) => order.get(y.id) - order.get(x.id));
  else if (sort === "az") a.sort((x, y) => x.name.localeCompare(y.name, "sr"));
  return a;
}

export function Home() {
  const s = useStore();
  const n = useNet();
  const [sheet, setSheet] = useState(null);
  const multi = s.mode === "multi";
  const room = n.room;
  const count = multi ? (room ? room.players.filter((p) => p.online).length : null) : s.players.length || null;
  const available = multi ? GAMES.filter((g) => !g.onePhoneOnly) : GAMES;
  const fits = (g) => count == null || (count >= g.players.min && count <= g.players.max);
  const cat = CATS.some(([k]) => k === s.homeCat) ? s.homeCat : "all";
  const sort = SORTS.some(([k]) => k === s.homeSort) ? s.homeSort : "rec";
  const fitOnly = !!s.fitOnly && count != null;
  const pool = available.filter((g) => (cat === "all" || catOf(g.id) === cat) && (!fitOnly || fits(g)));
  const sorted = sortGames(pool, sort, s.plays ?? {});
  const grouped = cat === "all" && sort === "rec";
  const games = grouped ? sorted : [...sorted.filter(fits), ...sorted.filter((g) => !fits(g))];
  const firstOff = grouped || count == null ? -1 : games.findIndex((g) => !fits(g));
  const hasScores = Object.keys(s.scores).length > 0 || (multi && Object.keys(room?.scores ?? {}).length > 0);

  const setMode = (m) => {
    update((st) => (st.mode = m));
    if (m === "multi") connect();
  };

  return html`<div class="screen">
    <header class="topbar">
      <div class="grow wordmark"><${Ring} />krug</div>
      ${hasScores && html`<${IconButton} icon="trophy" label="Tabela" onClick=${() => go("scores")} />`}
      <${IconButton} icon="gear" label="Podešavanja" onClick=${() => go("settings")} />
    </header>
    <div class="scroll"><div class="wrap">
      <${Segmented} value=${s.mode} onChange=${setMode} options=${[["one", "Jedan telefon"], ["multi", "Svako svoj"]]} />
      <div class="gap-m"></div>
      ${multi
        ? room
          ? html`<${RoomBar} room=${room} you=${n.you} />`
          : html`<${MultiStart} profile=${s.profile} status=${n.status} pending=${n.pendingJoin} openSheet=${setSheet} />`
        : html`<button class="players-bar" onClick=${(e) => setSheet({ kind: "players", origin: originOf(e) })}>
            ${s.players.length ? html`<${Faces} players=${s.players} />` : html`<div class="icon-btn" style=${{ background: "var(--accent)", color: "var(--brand-ink)" }}><${Icon} name="plus" /></div>`}
            <div class="grow">
              <div class="count">${s.players.length ? playersWord(s.players.length) : "Dodaj igrače"}</div>
              <div class="dim" style=${{ fontSize: "13px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                ${s.players.length ? s.players.map((p) => p.name).join(", ") : "Jedan telefon ide ukrug"}
              </div>
            </div>
            <${Icon} name="edit" size="20" />
          </button>`}
      <div class="gap-l"></div>
      <div class="list-head">
        <div class="sort-label">
          <small>${multi && room ? (room.hostId === n.you ? "Izaberi igru · poređaj po" : "Predloži igru · poređaj po") : "Poređaj po"}</small>
          <b>${SORTS.find(([k]) => k === sort)[1]}</b>
        </div>
        <button class="sq-btn" aria-label="Poređaj igre" onClick=${() => setSheet({ kind: "sort" })}><${Icon} name="sort" size="20" /></button>
        <button class=${`sq-btn ${cat !== "all" || fitOnly ? "on" : ""}`} aria-label="Filter" onClick=${() => setSheet({ kind: "filter" })}><${Icon} name="filter" size="20" /></button>
      </div>
      ${(cat !== "all" || fitOnly) &&
      html`<div class="active-filters">
        ${cat !== "all" && html`<button class="af" onClick=${() => update((st) => (st.homeCat = "all"))}>${CATS.find(([k]) => k === cat)[1]}<${Icon} name="close" size="14" /></button>`}
        ${fitOnly && html`<button class="af" onClick=${() => update((st) => (st.fitOnly = false))}>Za ${count} igrača<${Icon} name="close" size="14" /></button>`}
      </div>`}
      <div class="game-list">
        ${games.length === 0 && html`<div class="empty">Nijedna igra ne odgovara ovom filteru.</div>`}
        ${grouped
          ? [
              ...CATS.map(([k, label, note]) => {
                const list = games.filter((g) => catOf(g.id) === k && fits(g));
                if (!list.length) return null;
                return html`<div class="cat-head" key=${`h-${k}`}><span>${label}</span><small>${note}</small></div>
                  ${list.map((g, i) => html`<${GameCard} key=${g.id} index=${i} game=${g} count=${count} picked=${multi && room?.gameId === g.id} onClick=${() => go("game", { id: g.id })} />`)}`;
              }),
              (() => {
                const off = games.filter((g) => !fits(g));
                if (!off.length) return null;
                return html`<div class="cat-head" key="h-off"><span>Za drugi broj igrača</span><small>Ne može sa ${count}</small></div>
                  ${off.map((g, i) => html`<${GameCard} key=${g.id} index=${i} game=${g} count=${count} picked=${multi && room?.gameId === g.id} onClick=${() => go("game", { id: g.id })} />`)}`;
              })(),
            ]
          : games.map((g, i) => html`
          ${i === firstOff && firstOff > 0 && html`<div class="cat-head"><span>Za drugi broj igrača</span><small>Ne može sa ${count}</small></div>`}
          <${GameCard} key=${g.id} index=${i} game=${g} count=${count} picked=${multi && room?.gameId === g.id} onClick=${() => go("game", { id: g.id })} />`)}
      </div>
    </div></div>
    ${sheet?.kind === "players" && html`<${PlayersSheet} players=${s.players} onClose=${() => setSheet(null)} />`}
    ${sheet?.kind === "profile" &&
    html`<${ProfileSheet}
      profile=${s.profile}
      onClose=${() => setSheet(null)}
      onSave=${(p) => {
        update((st) => Object.assign(st.profile, p));
        send({ t: "profile", ...p });
        setSheet(sheet.then ? { kind: sheet.then } : null);
        if (sheet.then === "create") {
          createRoom();
          setSheet(null);
        }
      }}
    />`}
    ${sheet?.kind === "join" && html`<${JoinSheet} onClose=${() => setSheet(null)} />`}
    ${sheet?.kind === "sort" &&
    html`<${Sheet} title="Poređaj po" onClose=${() => setSheet(null)}>
      <div class="pick-grid">
        ${SORTS.map(([k, label, note]) => html`<button class=${`pick ${sort === k ? "on" : ""}`} key=${k} onClick=${() => {
          update((st) => (st.homeSort = k));
          setSheet(null);
        }}>
          <div class="grow"><div class="pick-t">${label}</div><div class="pick-n">${note}</div></div>
        </button>`)}
      </div>
    </${Sheet}>`}
    ${sheet?.kind === "filter" &&
    html`<${Sheet} title="Filter" onClose=${() => setSheet(null)}>
      <div class="label" style=${{ display: "block", margin: "0 var(--s1) var(--s2)" }}>Vrsta igre</div>
      <div class="pick-grid">
        ${[["all", "Sve igre", `${available.length} igara`], ...CATS].map(([k, label, note]) => {
          const n = k === "all" ? available.length : available.filter((g) => catOf(g.id) === k).length;
          return html`<button key=${k} class=${`pick ${cat === k ? "on" : ""}`} onClick=${() => update((st) => (st.homeCat = k))}>
            <div class="grow"><div class="pick-t">${label}</div><div class="pick-n">${n} ${n === 1 ? "igra" : n < 5 ? "igre" : "igara"}</div></div>
          </button>`;
        })}
      </div>
      ${count != null &&
      html`<div class="label" style=${{ display: "block", margin: "var(--s5) var(--s1) var(--s2)" }}>Broj igrača</div>
      <div class="pick-grid">
        ${[
          [false, "Svi brojevi", available.filter((g) => cat === "all" || catOf(g.id) === cat).length],
          [true, `Za ${count} igrača`, available.filter((g) => (cat === "all" || catOf(g.id) === cat) && fits(g)).length],
        ].map(([v, label, n]) => html`<button key=${String(v)} class=${`pick ${!!s.fitOnly === v ? "on" : ""}`} onClick=${() => update((st) => (st.fitOnly = v))}>
          <div class="grow"><div class="pick-t">${label}</div><div class="pick-n">${n} ${n === 1 ? "igra" : n < 5 && n > 0 ? "igre" : "igara"}</div></div>
        </button>`)}
      </div>`}
      <div class="gap-m"></div>
      <${Button} onClick=${() => setSheet(null)}>Prikaži ${games.length} ${games.length === 1 ? "igru" : games.length < 5 ? "igre" : "igara"}</${Button}>
    </${Sheet}>`}
  </div>`;
}

function MultiStart({ profile, status, openSheet, pending }) {
  const named = !!profile.name;
  const create = () => {
    if (!named) return openSheet({ kind: "profile", then: "create" });
    createRoom();
  };
  const join = () => openSheet(named ? { kind: "join" } : { kind: "profile", then: "join" });
  return html`<div class="stack fade-up">
    <button class="players-bar" onClick=${() => openSheet({ kind: "profile" })}>
      <${Avatar} name=${profile.name || "?"} color=${profile.color} size="l" />
      <div class="grow">
        <div class="count">${profile.name || "Tvoje ime"}</div>
      </div>
      <${Icon} name="edit" size="20" />
    </button>
    <div class="row" style=${{ gap: "var(--s3)" }}>
      <${Button} onClick=${create} busy=${status === "connecting"}>Napravi sobu</${Button}>
      <${Button} kind="secondary" onClick=${join}>Uđi u sobu</${Button}>
    </div>
    ${pending && html`<div class="dim center">Ulazim u sobu ${pending}…</div>`}
    ${status === "reconnecting" && html`<div class="dim center">Nema veze sa serverom, pokušavam ponovo…</div>`}
  </div>`;
}

function RoomBar({ room, you }) {
  const online = room.players.filter((p) => p.online);
  const host = room.hostId === you;
  return html`<button class="players-bar fade-up" onClick=${() => go("lobby")} style=${{ background: "color-mix(in srgb, var(--accent) 14%, var(--surface))" }}>
    <${Faces} players=${online} />
    <div class="grow">
      <div class="count">Soba ${room.code}</div>
      <div class="dim" style=${{ fontSize: "13px" }}>${playersWord(online.length)} · ${room.playing ? "igra je u toku" : host && room.suggestions?.length ? `${room.suggestions.length} ${room.suggestions.length === 1 ? "predlog" : "predloga"}` : host ? "ti si domaćin" : "u čekaonici"}</div>
    </div>
    <${Icon} name="back" size="20" />
  </button>`;
}

export function JoinSheet({ onClose, initial = "" }) {
  const [code, setCode] = useState(initial);
  const submit = (c) => {
    if (c.length !== 4) return;
    connect();
    joinRoom(c);
    onClose();
  };
  return html`<${Sheet} title="Uđi u sobu" onClose=${onClose}>
    <label class="code-boxes">
      ${[0, 1, 2, 3].map((i) => html`<div class=${`box ${code.length === i ? "cur" : ""} ${code[i] ? "full" : ""}`}>${code[i] ?? ""}</div>`)}
      <input
        autofocus
        inputmode="numeric"
        pattern="[0-9]*"
        maxlength="4"
        aria-label="Kod sobe"
        value=${code}
        onInput=${(e) => {
          const v = e.currentTarget.value.replace(/\D/g, "").slice(0, 4);
          setCode(v);
          if (v.length === 4) setTimeout(() => submit(v), 180);
        }}
      />
    </label>
    <div class="gap-m"></div>
    <${Button} disabled=${code.length !== 4} onClick=${() => submit(code)}>Uđi</${Button}>
  </${Sheet}>`;
}
