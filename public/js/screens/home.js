import { html, useState, useRef, useEffect, useLayoutEffect } from "../lib.js";
import { GAMES, playerProblem, defaultOptions } from "../../shared/runner.js";
import { useStore, update, store } from "../store.js";
import { noteState, enableNotes } from "../notify.js";
import { useNet, connect, send, joinRoom, createRoom } from "../net.js";
import { NearbySection, NearbyRooms, askJoin } from "../ui/blizu-ui.js";
import { go, reset, openLayer, closeLayer } from "../nav.js";
import { Segmented, IconButton, Faces, Avatar, Button, Sheet, playersWord, originOf, plural, toast } from "../ui/kit.js";
import { Icon, Ring } from "../ui/icons.js";
import { GameIcon, TILE } from "../ui/art.js";
import { PlayersSheet, ProfileSheet } from "./players.js";
import { DrawSheet } from "./draw.js";
import { emptyCategories } from "./game.js";
import { drawPool, rangeOf } from "../draw.js";
import { useFlip } from "../motion.js";
import { playGame } from "../launch.js";

export function GameCard({ game, count, picked, fav, onClick, index = 0, wide = false }) {
  const fits = count == null || (count >= game.players.min && count <= game.players.max);
  const range = rangeOf(game);
  const [c1, c2] = TILE[game.id] ?? [game.color, game.color];
  return html`<button
    data-k=${game.id}
    class=${`game-card ${wide ? "wide" : ""} ${fits ? "" : "off"} ${picked ? "picked" : ""}`}
    style=${{ "--gc": c1, "--gc2": c2, animationDelay: `${40 + Math.min(index, 12) * 35}ms` }}
    onClick=${onClick}
  >
    <div class="gc-ico"><${GameIcon} id=${game.id} size=${wide ? 64 : 56} />${picked && html`<span class="gc-check"><${Icon} name="check" size="14" /></span>`}</div>
    <div class="txt">
      <div class="name">${game.name}</div>
      <div class="tag">${game.tagline}</div>
      <div class="meta"><span class="gc-pl"><${Icon} name="users" size="14" />${range}</span>${fav && html`<span class="fav-star" role="img" aria-label="Omiljena"><${Icon} name="star" size="14" fill="currentColor" /></span>`}</div>
    </div>
  </button>`;
}

export const CATS = [
  ["uljez", "Uljezi i blef"],
  ["pitanja", "Pitanja"],
  ["pogadjanje", "Pogađanje"],
  ["reci", "Reči"],
  ["akcija", "Akcija"],
];
const CAT_OF = {
  imp: "uljez",
  uljez: "uljez",
  folirant: "uljez",
  mafija: "uljez",
  blef: "uljez",
  tiktak: "uljez",
  spijun: "uljez",
  kobipre: "pitanja",
  odgovori: "pitanja",
  istina: "pitanja",
  nikadnisam: "pitanja",
  ovoilionu: "pitanja",
  istinaizazov: "pitanja",
  paranoja: "pitanja",
  kojenapisao: "pogadjanje",
  skala: "pogadjanje",
  procena: "pogadjanje",
  kosamja: "pogadjanje",
  uskladi: "reci",
  jednarec: "reci",
  geografija: "reci",
  pevaj: "pogadjanje",
  imitacija: "akcija",
  petsekundi: "reci",
  bomba: "akcija",
  nacelu: "akcija",
  pantomima: "akcija",
  tabu: "akcija",
};
export const catOf = (id) => CAT_OF[id] ?? "pitanja";
const catName = (id) => CATS.find(([k]) => k === catOf(id))[1];
export const catLabel = catName;

const KEYWORDS = {
  imp: "uljez imposter impostor tajna reč laž glumi blef",
  uljez: "uljez undercover druga reč tajna reč blef",
  folirant: "uljez laž pitanje fake odgovor ne zna blef",
  mafija: "uljez uloge werewolf vukodlak mafia noć grad ubica doktor detektiv",
  blef: "uljez blef bluff laž dvoboj dvoje trag",
  tiktak: "uljez vreme sekunde brojanje sat tajmer",
  spijun: "uljez špijun spy spyfall lokacija mesto",
  kobipre: "most likely ko bi pre glasanje prst upiri",
  odgovori: "quiplash smešno odgovor glasanje pisanje najbolji",
  istina: "dve istine laž two truths and a lie priče o sebi",
  nikadnisam: "never have i ever nikad nisam prsti priznanje",
  ovoilionu: "would you rather ovo ili ono dilema izbor većina",
  skala: "wavelength skala talas spektar čitanje misli",
  uskladi: "reči isto ista reč sinhronizacija same word misli",
  procena: "procena broj estimation koliko blizu",
  kosamja: "ko sam ja who am i poznati lik ličnost",
  nacelu: "heads up čelo reč pogađanje nagib",
  pantomima: "charades pantomima gluma pokreti bez reči",
  bomba: "bomba hot potato vreme brzo fitilj eksplozija",
  tabu: "taboo tabu zabranjene reči objašnjavanje",
  istinaizazov: "truth or dare istina izazov",
  paranoja: "paranoia paranoja šapat tajno pitanje",
  kojenapisao: "ko je napisao who wrote it odgovor pogodi rukopis",
  jednarec: "just one jedna reč trag saradnja",
  geografija: "zanimljiva geografija scattergories slovo država grad reka",
  pevaj: "pevanje pesma muzika pevušenje melodija čelo pogađanje na na na hum",
  imitacija: "imitiranje gluma zvukovi pokreti životinje likovi čelo pogađanje",
  petsekundi: "5 sekundi pet nabroj tri brzo tajmer pritisak 5 second rule",
};

const SORTS = [
  ["rec", "Grupe"],
  ["plays", "Najigranije"],
  ["new", "Najnovije"],
  ["az", "Po imenu"],
];
function sortGames(list, sort, plays) {
  const order = new Map(GAMES.map((g, i) => [g.id, i]));
  const a = [...list];
  if (sort === "plays") a.sort((x, y) => (plays[y.id] ?? 0) - (plays[x.id] ?? 0) || order.get(x.id) - order.get(y.id));
  else if (sort === "new") a.sort((x, y) => order.get(y.id) - order.get(x.id));
  else if (sort === "az") a.sort((x, y) => x.name.localeCompare(y.name, "sr"));
  return a;
}

const fold = (s = "") =>
  s
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const forms = (s) => {
  const f = fold(s);
  return f.includes("dj") ? [f, f.replace(/dj/g, "d")] : [f];
};

const INDEX = new Map();
function indexOf(g) {
  if (!INDEX.has(g.id)) {
    const name = forms(g.name);
    const tags = [...name, ...forms(KEYWORDS[g.id] ?? ""), ...forms(catName(g.id))].join(" ");
    INDEX.set(g.id, { name, tags, all: [tags, ...forms(g.tagline ?? "")].join(" ") });
  }
  return INDEX.get(g.id);
}

function rank(g, q, words) {
  const x = indexOf(g);
  if (x.name.some((n) => n.startsWith(q))) return 0;
  if (x.name.some((n) => ` ${n}`.includes(` ${q}`))) return 1;
  if (x.name.some((n) => n.includes(q))) return 2;
  if (words.every((w) => x.tags.includes(w))) return 3;
  if (words.every((w) => x.all.includes(w))) return 4;
  return -1;
}

export function searchGames(list, text, fits) {
  const q = fold(text);
  if (!q) return [];
  const words = q.split(" ");
  return list
    .map((g) => [g, rank(g, q, words)])
    .filter(([, r]) => r >= 0)
    .sort(([a, ra], [b, rb]) => fits(b) - fits(a) || ra - rb)
    .map(([g]) => g);
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let query = "";

function useSearch() {
  const [q, setQ] = useState(query);
  const [state, setState] = useState(query.trim() ? "shown" : "off");
  const [vars, setVars] = useState(null);
  const btn = useRef(null);
  const input = useRef(null);
  const set = (v) => {
    query = v;
    setQ(v);
  };
  const measure = () => {
    const b = btn.current;
    if (!b?.offsetParent) return;
    setVars({ "--l": `${b.offsetLeft}px`, "--r": `${b.offsetParent.clientWidth - b.offsetLeft - b.offsetWidth}px` });
  };
  const open = () => {
    measure();
    setState("opening");
  };
  const close = () => {
    set("");
    if (reducedMotion()) return setState("off");
    measure();
    setState("closing");
  };
  const live = state === "opening" || state === "shown";
  useEffect(() => {
    if (!live) return;
    const id = openLayer(close);
    return () => closeLayer(id);
  }, [live]);
  useEffect(() => {
    if (state !== "closing") return;
    const t = setTimeout(() => setState("off"), 180);
    return () => clearTimeout(t);
  }, [state]);
  useLayoutEffect(() => {
    if (state !== "opening") return;
    input.current?.focus({ preventScroll: true });
    const box = input.current?.closest(".scroll");
    const head = input.current?.closest(".list-head");
    if (box && head) box.scrollTo({ top: Math.max(0, box.scrollTop + head.getBoundingClientRect().top - box.getBoundingClientRect().top - 8), behavior: reducedMotion() ? "auto" : "smooth" });
  }, [state]);
  return { q, set, state, live, vars, btn, input, open, close };
}

function SearchBox({ search }) {
  const { q, set, state, vars, input, close } = search;
  return html`<div class=${`search-box ${state}`} style=${vars}>
    <span class="sx-ico"><${Icon} name="search" size="20" /></span>
    <input
      ref=${input}
      type="search"
      enterkeyhint="search"
      placeholder="Traži igru"
      aria-label="Traži igru"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      spellcheck="false"
      value=${q}
      onInput=${(e) => set(e.currentTarget.value)}
      onKeyDown=${(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") close();
      }}
      onBlur=${() => !query.trim() && close()}
    />
    <button class="sx-x" aria-label="Zatvori pretragu" onClick=${close}><${Icon} name="close" size="20" /></button>
  </div>`;
}

const gamesWord = (n) => `${n} ${plural(n, "igra", "igre", "igara")}`;

const sheetLabel = (text, first) => html`<div class="label" style=${{ display: "block", margin: `${first ? "0" : "var(--s5)"} var(--s1) var(--s2)` }}>${text}</div>`;

function Pick({ on, title, note, onClick }) {
  return html`<button class=${`pick ${note ? "" : "one"} ${on ? "on" : ""}`} onClick=${onClick}>
    <div class="grow"><div class="pick-t">${title}</div>${note && html`<div class="pick-n">${note}</div>`}</div>
  </button>`;
}

const catHead = (key, label, note) => html`<div class="cat-head" key=${key} data-k=${key}><span>${label}</span>${note && html`<small>${note}</small>`}</div>`;

export function Home() {
  const s = useStore();
  const n = useNet();
  const [sheet, setSheet] = useState(null);
  const search = useSearch();
  const multi = s.mode === "multi";
  const room = n.room;
  const total = multi ? (room ? room.players.filter((p) => p.online).length : 0) : s.players.length;
  const count = total > 1 ? total : null;
  const available = multi ? GAMES.filter((g) => !g.onePhoneOnly) : GAMES;
  const fits = (g) => count == null || (count >= g.players.min && count <= g.players.max);
  const favs = s.favs ?? [];
  const isFav = (g) => favs.includes(g.id);
  const favOnly = !!s.favOnly;
  const cats = CATS.map(([k]) => k).filter((k) => (Array.isArray(s.homeCats) ? s.homeCats : [s.homeCat]).includes(k));
  const sort = SORTS.some(([k]) => k === s.homeSort) ? s.homeSort : "rec";
  const fitOnly = !!s.fitOnly && count != null;
  const inCat = (g) => !cats.length || cats.includes(catOf(g.id));
  const setCats = (list) => update((st) => {
    st.homeCats = CATS.map(([k]) => k).filter((k) => list.includes(k));
    st.homeCat = "all";
  });
  const flipCat = (k) => setCats(cats.includes(k) ? cats.filter((x) => x !== k) : [...cats, k]);
  const shown = favOnly ? available.filter(isFav) : available;
  const pool = shown.filter((g) => inCat(g) && (!fitOnly || fits(g)));
  const sorted = sortGames(pool, sort, s.plays ?? {});
  const grouped = sort === "rec";
  const games = grouped ? sorted : [...sorted.filter(fits), ...sorted.filter((g) => !fits(g))];
  const firstOff = grouped || count == null ? -1 : games.findIndex((g) => !fits(g));
  const filtered = cats.length > 0 || fitOnly || favOnly;
  const term = search.q.trim();
  const found = term ? searchGames(available, term, fits) : null;
  const drawable = drawPool(available, pool, fits);
  const hasScores = Object.keys(s.scores).length > 0 || (multi && Object.keys(room?.scores ?? {}).length > 0);

  const setMode = (m) => {
    update((st) => (st.mode = m));
    if (m === "multi") connect();
  };

  const card = (g, i) => html`<${GameCard} key=${g.id} index=${i} game=${g} count=${count} fav=${isFav(g)} picked=${multi && room?.gameId === g.id} onClick=${() => go("game", { id: g.id })} />`;
  const offHead = () => catHead("h-off", "Za drugi broj igrača");
  const groups = () => {
    const off = games.filter((g) => !fits(g));
    return [
      ...CATS.map(([k, label]) => {
        const list = games.filter((g) => catOf(g.id) === k && fits(g));
        return list.length ? [catHead(`h-${k}`, label), ...list.map(card)] : null;
      }),
      off.length ? [offHead(), ...off.map(card)] : null,
    ];
  };
  const list = found ?? games;
  const listBox = useRef(null);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setStill(true), 3200);
    return () => clearTimeout(t);
  }, []);
  useFlip(listBox, `${term}|${grouped}|${filtered}|${multi}|${!!room}|${list.map((g) => `${g.id}${fits(g) ? "" : "-"}`).join(",")}`);
  const empty = found ? `Nema igre za „${term}“` : favOnly && !shown.length ? "Još nema omiljenih igara" : "Nijedna igra ne odgovara ovom filteru.";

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
              ${s.players.length > 0 && html`<div class="dim" style=${{ fontSize: "13px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>${s.players.map((p) => p.name).join(", ")}</div>`}
            </div>
            <${Icon} name="edit" size="20" />
          </button>`}
      <div class="gap-l"></div>
      <div class=${`list-head ${search.live ? "searching" : ""}`}>
        <button class="sq-btn" ref=${search.btn} aria-label="Traži igru" onClick=${search.open}><${Icon} name="search" size="20" /></button>
        <span class="grow"></span>
        <button class=${`sq-btn ${sort !== "rec" ? "on" : ""}`} aria-label="Poređaj igre" onClick=${() => setSheet({ kind: "sort" })}><${Icon} name="sort" size="20" /></button>
        <button class=${`sq-btn ${filtered ? "on" : ""}`} aria-label="Filter" onClick=${() => setSheet({ kind: "filter" })}><${Icon} name="filter" size="20" /></button>
        ${search.state !== "off" && html`<${SearchBox} search=${search} />`}
      </div>
      ${filtered &&
      !found &&
      html`<div class="active-filters">
        ${favOnly && html`<button class="af" onClick=${() => update((st) => (st.favOnly = false))}>Omiljene<${Icon} name="close" size="14" /></button>`}
        ${cats.map((k) => html`<button class="af" key=${k} onClick=${() => flipCat(k)}>${CATS.find(([x]) => x === k)[1]}<${Icon} name="close" size="14" /></button>`)}
        ${fitOnly && html`<button class="af" onClick=${() => update((st) => (st.fitOnly = false))}>Za ${count} igrača<${Icon} name="close" size="14" /></button>`}
      </div>`}
      <div ref=${listBox} class=${`game-list ${search.live ? "searching" : ""} ${still ? "still" : ""}`}>
        ${list.length === 0 && html`<div class="empty fade-up">${empty}</div>`}
        ${found
          ? found.map(card)
          : grouped
            ? groups()
            : games.map((g, i) => [i === firstOff && firstOff > 0 ? offHead() : null, card(g, i)])}
      </div>
    </div></div>
    ${drawable.length > 1 &&
    html`<button class="fab-draw" aria-label="Šta da igramo?" onClick=${(e) => setSheet({ kind: "draw", origin: originOf(e) })}><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5" fill="none" stroke="currentColor" stroke-width="2.4" /><g fill="currentColor"><circle cx="8.4" cy="8.4" r="1.75" /><circle cx="15.6" cy="8.4" r="1.75" /><circle cx="12" cy="12" r="1.75" /><circle cx="8.4" cy="15.6" r="1.75" /><circle cx="15.6" cy="15.6" r="1.75" /></g></svg></button>`}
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
    ${sheet?.kind === "draw" &&
    html`<${DrawSheet}
      pool=${drawable}
      origin=${sheet.origin}
      action=${closing(drawAction(s, multi, room, n.you), () => setSheet(null))}
      describe=${(g) => `${rangeOf(g)} igrača · ${catName(g.id)}`}
      onOpen=${(g) => {
        setSheet(null);
        go("game", { id: g.id });
      }}
      onClose=${() => setSheet(null)}
    />`}
    ${sheet?.kind === "join" && html`<${JoinSheet} onClose=${() => setSheet(null)} />`}
    ${sheet?.kind === "sort" &&
    html`<${Sheet} title="Poređaj po" onClose=${() => setSheet(null)}>
      <div class="pick-grid">
        ${SORTS.map(([k, label]) => html`<${Pick} key=${k} on=${sort === k} title=${label} onClick=${() => {
          update((st) => (st.homeSort = k));
          setSheet(null);
        }} />`)}
      </div>
    </${Sheet}>`}
    ${sheet?.kind === "filter" &&
    html`<${Sheet} title="Filter" onClose=${() => setSheet(null)}>
      ${sheetLabel("Prikaz", true)}
      <div class="pick-grid">
        ${[
          [false, "Sve igre", available.length],
          [true, "Omiljene", available.filter(isFav).length],
        ].map(([v, label, c]) => html`<${Pick} key=${String(v)} on=${favOnly === v} title=${label} note=${gamesWord(c)} onClick=${() => update((st) => (st.favOnly = v))} />`)}
      </div>
      ${sheetLabel("Vrsta igre")}
      <div class="pick-grid">
        ${[["all", "Sve vrste"], ...CATS].map(([k, label]) => {
          const c = k === "all" ? shown.length : shown.filter((g) => catOf(g.id) === k).length;
          return html`<${Pick} key=${k} on=${k === "all" ? !cats.length : cats.includes(k)} title=${label} note=${gamesWord(c)} onClick=${() => (k === "all" ? setCats([]) : flipCat(k))} />`;
        })}
      </div>
      ${count != null &&
      html`${sheetLabel("Broj igrača")}
      <div class="pick-grid">
        ${[
          [false, "Svi brojevi", shown.filter(inCat).length],
          [true, `Za ${count} igrača`, shown.filter((g) => inCat(g) && fits(g)).length],
        ].map(([v, label, c]) => html`<${Pick} key=${String(v)} on=${!!s.fitOnly === v} title=${label} note=${gamesWord(c)} onClick=${() => update((st) => (st.fitOnly = v))} />`)}
      </div>`}
      <div class="gap-m"></div>
      <${Button} onClick=${() => setSheet(null)}>Prikaži ${games.length} ${plural(games.length, "igru", "igre", "igara")}</${Button}>
    </${Sheet}>`}
  </div>`;
}

const closing = (action, close) => ({ ...action, run: (g, e) => (close(), action.run(g, e)) });

function drawAction(s, multi, room, you) {
  const optsOf = (g) => ({ ...defaultOptions(g), ...(s.opts[g.id] ?? {}) });
  const open = { label: "Otvori igru", icon: null, run: (g) => go("game", { id: g.id }) };
  if (!multi) {
    return {
      label: "Igraj",
      icon: "play",
      run: (g, e) => {
        if (playerProblem(g, s.players.length) || emptyCategories(g, optsOf(g), s.custom)) return go("game", { id: g.id });
        playGame(g.id, e, document.querySelector(".reel-tile.lit"));
      },
    };
  }
  if (!room || room.playing) return open;
  if (room.hostId === you) {
    return {
      label: "Izaberi za sobu",
      icon: null,
      run: (g) => {
        send({ t: "setGame", gameId: g.id, opts: optsOf(g), custom: s.custom });
        reset([["lobby"]]);
      },
    };
  }
  return {
    label: "Predloži",
    icon: "sparkle",
    run: (g) => {
      send({ t: "suggest", gameId: g.id, opts: optsOf(g) });
      toast("Predlog je poslat domaćinu");
      reset([["lobby"]]);
    },
  };
}

function MultiStart({ profile, status, openSheet, pending }) {
  const named = !!profile.name;
  const offerNotes = () => noteState() === "ask" && store.state.noteOn == null && enableNotes();
  const create = () => {
    offerNotes();
    if (!named) return openSheet({ kind: "profile", then: "create" });
    createRoom();
  };
  const join = () => {
    offerNotes();
    openSheet(named ? { kind: "join" } : { kind: "profile", then: "join" });
  };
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
    <${NearbySection} />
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
    <span class="go-ico"><${Icon} name="back" size="20" /></span>
  </button>`;
}

export function JoinSheet({ onClose, initial = "" }) {
  const [code, setCode] = useState(initial);
  const field = useRef(null);
  const sent = useRef(false);
  useLayoutEffect(() => field.current?.focus({ preventScroll: true }), []);
  const submit = (c) => {
    if (c.length !== 4 || sent.current) return;
    sent.current = true;
    connect();
    joinRoom(c);
    onClose();
  };
  return html`<${Sheet} title="Uđi u sobu" onClose=${onClose}>
    <label class="code-boxes">
      ${[0, 1, 2, 3].map((i) => html`<div class=${`box ${code.length === i ? "cur" : ""} ${code[i] ? "full" : ""} ${code.length === 4 ? "sent" : ""}`} style=${{ "--i": i }}>${code[i] ? html`<span key=${code[i]}>${code[i]}</span>` : ""}</div>`)}
      <input
        ref=${field}
        inputmode="numeric"
        pattern="[0-9]*"
        maxlength="4"
        aria-label="Kod sobe"
        value=${code}
        onInput=${(e) => {
          const v = e.currentTarget.value.replace(/\D/g, "").slice(0, 4);
          setCode(v);
          if (v.length === 4) setTimeout(() => submit(v), 260);
        }}
      />
    </label>
    <div class="gap-m"></div>
    <${Button} disabled=${code.length !== 4} onClick=${() => submit(code)}>Uđi</${Button}>
    <${NearbyRooms} limit=${4} onJoin=${(c) => {
      onClose();
      askJoin(c);
    }} />
  </${Sheet}>`;
}
