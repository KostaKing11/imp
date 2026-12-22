import { html, useRef, useState } from "../lib.js";
import { useStore, update } from "../store.js";
import { back, go } from "../nav.js";
import { Topbar, Button, Sheet, HoldButton, Avatar, Segmented, Toggle, Count, toast } from "../ui/kit.js";
import { useNet } from "../net.js";
import { Icon } from "../ui/icons.js";
import { GAMES } from "../../shared/runner.js";
import { SOURCES, parseItems, itemsToText, countLabel } from "../ui/category-model.js";
import { CategorySheet } from "../ui/category-editor.js";
import { Art } from "../ui/art.js";
import { VERSION } from "../version.js";
import { asset } from "../base.js";
import { setRinging, unfollow } from "../zvono.js";
import { noteState, enableNotes, disableNotes } from "../notify.js";
import { enableGeo, disableGeo } from "../blizu.js";
import { morph, useRows } from "../motion.js";

const SOURCE_GAMES = { words: ["imp", "blef", "uskladi"], pairs: ["uljez"], questions: ["folirant"], kobipre: ["kobipre"], odgovori: ["odgovori"], spectrums: ["skala"], procena: ["procena"], ovoilionu: ["ovoilionu"], nikadnisam: ["nikadnisam"], kosamja: ["kosamja"], nacelu: ["nacelu"], pantomima: ["pantomima"], tabu: ["tabu"], istinaizazov: ["istinaizazov"], spijun: ["spijun"], paranoja: ["paranoja"], kojenapisao: ["kojenapisao"], jednarec: ["jednarec"], pevaj: ["pevaj"], imitacija: ["imitacija"], petsekundi: ["petsekundi"] };

function appVersion() {
  const a = window.KrugAndroid;
  if (!a) return null;
  try {
    return a.versionName?.() || `build ${a.versionCode?.() ?? "?"}`;
  } catch {
    return null;
  }
}

const THEMES = [
  ["noc", "Noć", "#0c0b16", "#2a1f5c"],
  ["ponoc", "Crna", "#000000", "#1a1a1a"],
  ["sljiva", "Šljiva", "#170a17", "#5c1f4d"],
  ["more", "More", "#06131a", "#0f4a5c"],
];

export { SOURCES, parseItems, itemsToText };

function pickTheme(id, e) {
  const r = e.currentTarget.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  morph(
    "theme",
    () => {
      document.documentElement.dataset.theme = id;
      update((st) => (st.theme = id));
    },
    { vars: { "--vx": `${x}px`, "--vy": `${y}px`, "--vr": `${reach}px` } },
  );
}

export function Settings() {
  const s = useStore();
  return html`<div class="screen">
    <${Topbar} onBack=${back} title="Podešavanja" />
    <div class="scroll"><div class="wrap">
      <div class="section" style=${{ marginTop: "var(--s2)" }}>
        <span class="label">Pozadina</span>
        <div class="opts">
          ${THEMES.map(
            ([id, name, bg, glow]) => html`<button key=${id} class=${`opt theme-opt ${s.theme === id ? "on" : ""}`} style=${{ minHeight: "84px", background: `radial-gradient(120% 90% at 50% 0%, ${glow}, ${bg} 70%)` }} onClick=${(e) => s.theme !== id && pickTheme(id, e)}>
              <span>${name}</span>
            </button>`,
          )}
        </div>
      </div>
      <div class="section">
        <span class="label">Svoje reči i pitanja</span>
        <div class="src-grid">
          ${SOURCES.map(([key, label]) => {
            const ids = SOURCE_GAMES[key] ?? [];
            const g = GAMES.find((x) => x.id === ids[0]);
            const n = s.custom[key]?.length ?? 0;
            const names = ids.map((id) => GAMES.find((x) => x.id === id)?.name).filter(Boolean);
            return html`<button class="src-tile" key=${key} onClick=${() => go("custom", { source: key })}>
              <span class="src-art">${g && html`<${Art} id=${g.id} color=${g.color} />`}</span>
              <span class="src-name">${label}</span>
              <span class="src-game">${names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0]}</span>
              ${n > 0 && html`<span class="src-n">${n}</span>`}
            </button>`;
          })}
        </div>
      </div>
      <${Notifications} z=${s.zvono ?? {}} />
      <div class="section">
        <span class="label">O aplikaciji</span>
        <div class="panel">
          <div class="item"><div class="grow"><div style=${{ fontWeight: 650 }}>Verzija</div></div><span class="dim">KRUG ${VERSION}</span></div>
          ${appVersion() &&
          html`<div class="item"><div class="grow"><div style=${{ fontWeight: 650 }}>Android aplikacija</div></div><span class="dim">${appVersion()}</span></div>`}
          ${!window.KrugAndroid &&
          html`<a class="item" href=${asset("KRUG.apk")} download style=${{ color: "inherit", textDecoration: "none" }}>
            <div class="grow"><div style=${{ fontWeight: 650 }}>Preuzmi Android aplikaciju</div></div>
            <${Icon} name="share" size="18" />
          </a>`}
        </div>
      </div>
    </div></div>
  </div>`;
}

function Notifications({ z }) {
  const s = useStore();
  const [ns, setNs] = useState(noteState);
  const geoOk = "geolocation" in navigator && !window.KrugAndroid;
  if (ns === "none" && !z.owner && !z.prati?.length) return null;
  const drop = async (owner) => {
    try {
      await unfollow(owner);
    } catch (e) {
      toast(e.message || "Nije uspelo, probaj opet.");
    }
  };
  return html`<div class="section">
    <span class="label">Obaveštenja</span>
    <div class="panel">
      ${ns !== "none" &&
      html`<div class="item">
        <div class="grow">
          <div style=${{ fontWeight: 650 }}>Javi mi šta se dešava u sobi</div>
          ${ns === "blocked" && html`<div class="note">Uključi obaveštenja za KRUG u podešavanjima telefona.</div>`}
        </div>
        <${Toggle} on=${ns === "on"} label="Javi mi šta se dešava u sobi" onChange=${async (on) => {
          if (!on) disableNotes();
          else if ((await enableNotes()) !== "on") toast("Telefon nije dozvolio obaveštenja");
          setNs(noteState());
        }} />
      </div>`}
      ${z.owner &&
      html`<div class="item">
        <div class="grow"><div style=${{ fontWeight: 650 }}>Javi drugarima kad pravim sobu</div></div>
        <${Toggle} on=${z.javi !== false} label="Javi drugarima kad pravim sobu" onChange=${setRinging} />
      </div>`}
      ${geoOk &&
      html`<div class="item">
        <div class="grow"><div style=${{ fontWeight: 650 }}>Traži sobe preko lokacije</div></div>
        <${Toggle} on=${!!s.blizuGeo} label="Traži sobe preko lokacije" onChange=${async (on) => {
          if (!on) return disableGeo();
          const st = await enableGeo();
          if (st === "denied") toast("Lokacija je blokirana za KRUG u podešavanjima pregledača.");
        }} />
      </div>`}
      ${(z.prati ?? []).map(
        (p) => html`<div class="item" key=${p.owner}>
          <div class="grow"><div style=${{ fontWeight: 650 }}>${p.name || "Drugar"} pravi sobu</div></div>
          <button class="icon-btn bell-btn on" aria-label=${`Ne javljaj mi za ${p.name}`} onClick=${() => drop(p.owner)}><${Icon} name="bell" fill="currentColor" /></button>
        </div>`,
      )}
    </div>
  </div>`;
}

export function CustomEditor({ source }) {
  const s = useStore();
  const meta = SOURCES.find(([k]) => k === source);
  const [edit, setEdit] = useState(null);
  const cats = s.custom[source] ?? [];
  const rows = useRef(null);
  useRows(rows);
  return html`<div class="screen">
    <${Topbar} onBack=${back} title=${meta[1]} />
    <div class="scroll"><div class="wrap">
      <div class="panel" ref=${rows}>
        ${cats.length === 0 && html`<div class="empty">Još nemaš svoje kategorije.</div>`}
        ${cats.map(
          (c, i) => html`<button class="item" key=${c.name} data-k=${c.name} onClick=${() => setEdit({ index: i, name: c.name, items: c.items })}>
            <div class="grow"><div style=${{ fontWeight: 650 }}>${c.name}</div><div class="note">${countLabel(source, c.items.length)}</div></div>
            <${Icon} name="edit" size="18" />
          </button>`,
        )}
      </div>
      <div class="gap-m"></div>
      <${Button} kind="secondary" icon="plus" onClick=${() => setEdit({ index: -1, name: "", items: [] })}>Nova kategorija</${Button}>
    </div></div>
    ${edit && html`<${CategorySheet} source=${source} meta=${meta} edit=${edit} onClose=${() => setEdit(null)} />`}
  </div>`;
}

function Board({ rows }) {
  if (rows.length === 0) return html`<div class="board-empty"><div class="board-cup"><${Icon} name="trophy" size="34" /></div><div class="dim">Još nema poena</div></div>`;
  const max = Math.max(1, ...rows.map((r) => r.points));
  const top = rows.slice(0, 3);
  const podium = [top[1], top[0], top[2]];
  return html`<div>
    <div class="podium">
      ${podium.map((r, i) => {
        if (!r) return html`<div class="pod empty" key=${i}></div>`;
        const place = i === 1 ? 1 : i === 0 ? 2 : 3;
        return html`<div class=${`pod p${place}`} key=${r.key} style=${{ "--c": r.color, "--d": `${[220, 420, 60][i]}ms` }}>
          ${place === 1 && html`<div class="pod-crown"><${Icon} name="crown" size="22" /></div>`}
          <${Avatar} name=${r.name} color=${r.color} size="l" />
          <div class="pod-name">${r.name}</div>
          <div class="pod-col"><span class="pod-pts"><${Count} value=${r.points} delay=${[260, 460, 100][i]} /></span><span class="pod-place">${place}</span></div>
        </div>`;
      })}
    </div>
    ${rows.length > 3 &&
    html`<div class="list-rows" style=${{ marginTop: "var(--s4)" }}>
      ${rows.slice(3).map(
        (r, i) => html`<div class="lrow board-row" key=${r.key} style=${{ "--d": `${460 + Math.min(i, 10) * 55}ms`, "--c": r.color }}>
          <span class="board-n">${i + 4}</span>
          <${Avatar} name=${r.name} color=${r.color} />
          <div class="grow">
            <div class="nm">${r.name}</div>
            <div class="board-bar"><i style=${{ width: `${(r.points / max) * 100}%` }}></i></div>
          </div>
          <span class="pts"><${Count} value=${r.points} delay=${500 + Math.min(i, 10) * 55} /></span>
        </div>`,
      )}
    </div>`}
  </div>`;
}

export function Scores() {
  const s = useStore();
  const n = useNet();
  const room = s.mode === "multi" ? n.room : null;
  const roomRows = room
    ? room.players.map((p) => ({ key: p.id, name: p.name, color: p.color, points: room.scores?.[p.id] ?? 0 })).filter((r) => r.points > 0 || Object.keys(room.scores ?? {}).length > 0).sort((a, b) => b.points - a.points)
    : [];
  const localRows = Object.entries(s.scores).map(([key, r]) => ({ key, ...r })).sort((a, b) => b.points - a.points);
  const [tab, setTab] = useState(room && roomRows.length ? "room" : "local");
  const showRoom = room && tab === "room";
  const rows = showRoom ? roomRows : localRows;
  return html`<div class="screen">
    <${Topbar} onBack=${back} title="Tabela" />
    <div class="scroll"><div class="wrap">
      ${room && html`<${Segmented} value=${tab} onChange=${setTab} options=${[["room", `Soba ${room.code}`], ["local", "Jedan telefon"]]} /><div class="gap-l"></div>`}
      <${Board} key=${tab} rows=${rows} />
      ${!showRoom &&
      localRows.length > 0 &&
      html`<div class="gap-l"></div><${HoldButton} onDone=${() => {
        update((st) => (st.scores = {}));
      }}>Drži da obrišeš tabelu</${HoldButton}>`}
    </div></div>
  </div>`;
}
