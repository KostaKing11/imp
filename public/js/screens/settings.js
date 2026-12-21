import { html, useState } from "../lib.js";
import { useStore, update } from "../store.js";
import { back, go } from "../nav.js";
import { Topbar, Button, Sheet, HoldButton, Avatar, Segmented, Toggle, toast } from "../ui/kit.js";
import { useNet } from "../net.js";
import { Icon } from "../ui/icons.js";
import { GAMES } from "../../shared/runner.js";
import { CONTENT } from "../../shared/content/index.js";
import { parseNumber, formatNumber } from "../../shared/games/procena.js";
import { Art } from "../ui/art.js";
import { VERSION } from "../version.js";
import { asset } from "../base.js";
import { setRinging, unfollow } from "../zvono.js";
import { noteState, enableNotes, disableNotes } from "../notify.js";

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

export const SOURCES = [
  ["words", "Reči", "IMP, Blef i Uskladi se", "Jedna reč po redu, pa dvotačka i tragovi odvojeni zarezom.", "Kišobran: kiša, vetar, sklapa se"],
  ["pairs", "Parovi", "Uljez", "Dve slične reči po redu, odvojene crtom |", "Kafa | Čaj"],
  ["questions", "Pitanja", "Folirant", "Pitanje za sve | pitanje za foliranta", "Najbolja igrica? | Najgora igrica?"],
  ["kobipre", "Ko bi pre", "Ko bi pre?", "Jedno pitanje po redu.", "Ko bi pre zaboravio sopstveni rođendan?"],
  ["odgovori", "Teme", "Najbolji odgovor", "Jedna tema po redu. ___ je prazno mesto.", "Moj tajni talenat je ___."],
  ["spectrums", "Skale", "Skala", "Dva suprotna kraja odvojena crtom |", "Dosadno | Zanimljivo"],
  ["procena", "Pitanja sa brojem", "Proceni", "Pitanje | tačan broj | jedinica (može bez nje)", "Koliko je visok Burj Khalifa? | 828 | m"],
  ["ovoilionu", "Dileme", "Ovo ili ono", "Dve opcije odvojene crtom |", "Pica | Burek"],
  ["nikadnisam", "Izjave", "Nikad nisam", "Jedna izjava po redu.", "Nikad nisam zaspao/la u bioskopu."],
  ["kosamja", "Likovi", "Ko sam ja?", "Jedan lik ili poznata osoba po redu.", "Nikola Tesla"],
  ["nacelu", "Reči za čelo", "Na čelu", "Jedna reč po redu.", "Spider-Man"],
  ["pantomima", "Pojmovi za pantomimu", "Pantomima", "Jedan pojam po redu.", "Pecanje"],
  ["tabu", "Tabu kartice", "Tabu", "Reč, pa dvotačka i zabranjene reči odvojene zarezom.", "Kišobran: kiša, mokar, otvoriti, oluja, nositi"],
  ["istinaizazov", "Istine i izazovi", "Istina ili izazov", "Istina ili Izazov, pa crta | i tekst.", "Izazov | Imitiraj nekog iz ekipe"],
  ["spijun", "Lokacije", "Špijun", "Mesto, pa dvotačka i uloge odvojene zarezom.", "Bazen: spasilac, trener, plivač"],
  ["paranoja", "Paranoja", "Paranoja", "Jedno pitanje po redu.", "Ko od nas bi prvi pobegao od kuće?"],
  ["kojenapisao", "Lična pitanja", "Ko je napisao?", "Jedno pitanje po redu.", "Šta bi prvo kupio sa milion evra?"],
  ["jednarec", "Tajne reči", "Jedna reč", "Jedna reč po redu.", "Lubenica"],
  ["pevaj", "Pesme", "Pevaj", "Jedna pesma po redu.", "Waka Waka – Shakira"],
  ["imitacija", "Imitacije", "Imitacija", "Jedan pojam po redu.", "Pingvin"],
  ["petsekundi", "Zadaci za 5 sekundi", "5 sekundi", "Šta da nabroji, posle „Nabroj 3“.", "marke automobila"],
];

export function parseItems(source, text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const out = [];
  for (const line of lines) {
    if (source === "words") {
      const [word, rest = ""] = line.split(":");
      const hints = rest.split(",").map((h) => h.trim()).filter(Boolean);
      if (word.trim() && hints.length) out.push({ word: word.trim().slice(0, 40), hints: hints.slice(0, 10).map((h) => h.slice(0, 40)) });
    } else if (source === "procena") {
      const [text, num, unit = ""] = line.split("|").map((x) => x.trim());
      const answer = parseNumber(num);
      if (text && answer != null) out.push({ text: text.slice(0, 140), answer, ...(unit ? { unit: unit.slice(0, 12) } : {}) });
    } else if (source === "tabu" || source === "spijun") {
      const [head, rest = ""] = line.split(":");
      const list = rest.split(",").map((h) => h.trim()).filter(Boolean).slice(0, source === "tabu" ? 5 : 12).map((h) => h.slice(0, 40));
      if (head.trim()) out.push(source === "tabu" ? { word: head.trim().slice(0, 40), taboo: list } : { place: head.trim().slice(0, 40), roles: list });
    } else if (source === "istinaizazov") {
      const [k = "", t = ""] = line.split("|").map((x) => x.trim());
      const kind = k.toLowerCase();
      if (t && (kind === "istina" || kind === "izazov")) out.push({ kind, text: t.slice(0, 140) });
    } else if (["pairs", "questions", "spectrums", "ovoilionu"].includes(source)) {
      const [a, b] = line.split("|").map((x) => x?.trim());
      if (a && b) out.push([a.slice(0, 120), b.slice(0, 120)]);
    } else out.push(line.slice(0, 140));
  }
  return out;
}

export function itemsToText(source, items) {
  if (source === "words") return items.map((i) => `${i.word}: ${i.hints.join(", ")}`).join("\n");
  if (source === "tabu") return items.map((i) => `${i.word}: ${(i.taboo ?? []).join(", ")}`).join("\n");
  if (source === "spijun") return items.map((i) => (typeof i === "string" ? i : i.roles?.length ? `${i.place}: ${i.roles.join(", ")}` : i.place)).join("\n");
  if (source === "istinaizazov") return items.map((i) => `${i.kind === "izazov" ? "Izazov" : "Istina"} | ${i.text}`).join("\n");
  if (source === "procena") return items.map((i) => [i.text, formatNumber(i.answer), i.unit].filter(Boolean).join(" | ")).join("\n");
  if (["pairs", "questions", "spectrums", "ovoilionu"].includes(source)) return items.map(([a, b]) => `${a} | ${b}`).join("\n");
  return items.join("\n");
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
            ([id, name, bg, glow]) => html`<button key=${id} class=${`opt theme-opt ${s.theme === id ? "on" : ""}`} style=${{ minHeight: "84px", background: `radial-gradient(120% 90% at 50% 0%, ${glow}, ${bg} 70%)` }} onClick=${() => update((st) => (st.theme = id))}>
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
  const [ns, setNs] = useState(noteState);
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
  return html`<div class="screen">
    <${Topbar} onBack=${back} title=${meta[1]} />
    <div class="scroll"><div class="wrap">
      <div class="panel">
        ${cats.length === 0 && html`<div class="empty">Još nemaš svoje kategorije.</div>`}
        ${cats.map(
          (c, i) => html`<button class="item" key=${i} onClick=${() => setEdit({ index: i, name: c.name, text: itemsToText(source, c.items) })}>
            <div class="grow"><div style=${{ fontWeight: 650 }}>${c.name}</div><div class="note">${c.items.length} stavki</div></div>
            <${Icon} name="edit" size="18" />
          </button>`,
        )}
      </div>
      <div class="gap-m"></div>
      <${Button} kind="secondary" icon="plus" onClick=${() => setEdit({ index: -1, name: "", text: "" })}>Nova kategorija</${Button}>
    </div></div>
    ${edit && html`<${CategorySheet} source=${source} meta=${meta} edit=${edit} onClose=${() => setEdit(null)} />`}
  </div>`;
}

function renameInOpts(st, source, from, to) {
  for (const g of GAMES) {
    for (const o of g.options ?? []) {
      if (o.type !== "categories" || o.source !== source) continue;
      const list = st.opts[g.id]?.[o.key];
      if (!Array.isArray(list)) continue;
      const next = from == null ? [...list, to] : list.flatMap((x) => (x === from ? (to == null ? [] : [to]) : [x]));
      st.opts[g.id][o.key] = next.length ? [...new Set(next)] : null;
    }
  }
}

function CategorySheet({ source, meta, edit, onClose }) {
  const s = useStore();
  const [name, setName] = useState(edit.name);
  const [text, setText] = useState(edit.text);
  const items = parseItems(source, text);
  const clean = name.trim().slice(0, 40);
  const taken = [...(CONTENT[source] ?? []), ...(s.custom[source] ?? []).filter((_, i) => i !== edit.index)].some((c) => c.name.toLowerCase() === clean.toLowerCase());
  const save = () => {
    update((st) => {
      const list = (st.custom[source] ??= []);
      const cat = { name: clean, items };
      if (edit.index >= 0) {
        if (list[edit.index].name !== clean) renameInOpts(st, source, list[edit.index].name, clean);
        list[edit.index] = cat;
      } else {
        list.push(cat);
        renameInOpts(st, source, null, clean);
      }
    });
    onClose();
  };
  return html`<${Sheet} title=${edit.index >= 0 ? "Izmeni kategoriju" : "Nova kategorija"} onClose=${onClose}>
    <div class="stack">
      <input class="field" placeholder="Naziv kategorije" value=${name} maxlength="40" onInput=${(e) => setName(e.currentTarget.value)} />
      <div class="dim" style=${{ fontSize: "13px" }}>${meta[3]} Primer: <b>${meta[4]}</b></div>
      <textarea class="field" placeholder=${meta[4]} value=${text} onInput=${(e) => setText(e.currentTarget.value)}></textarea>
      <div class="muted" style=${{ fontSize: "13px", color: taken ? "#ff9aa4" : undefined }}>${taken ? "Već postoji kategorija sa tim imenom." : `${items.length} ispravnih stavki`}</div>
      <${Button} disabled=${!clean || taken || items.length === 0} onClick=${save}>Sačuvaj</${Button}>
      ${edit.index >= 0 &&
      html`<${HoldButton} onDone=${() => {
        update((st) => {
          const [gone] = st.custom[source].splice(edit.index, 1);
          if (gone) renameInOpts(st, source, gone.name, null);
        });
        onClose();
      }}>Drži da obrišeš</${HoldButton}>`}
    </div>
  </${Sheet}>`;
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
        return html`<div class=${`pod p${place}`} key=${r.key} style=${{ "--c": r.color, animationDelay: `${[120, 0, 220][i]}ms` }}>
          ${place === 1 && html`<div class="pod-crown"><${Icon} name="crown" size="22" /></div>`}
          <${Avatar} name=${r.name} color=${r.color} size="l" />
          <div class="pod-name">${r.name}</div>
          <div class="pod-col"><span class="pod-pts">${r.points}</span><span class="pod-place">${place}</span></div>
        </div>`;
      })}
    </div>
    ${rows.length > 3 &&
    html`<div class="list-rows" style=${{ marginTop: "var(--s4)" }}>
      ${rows.slice(3).map(
        (r, i) => html`<div class="lrow board-row" key=${r.key} style=${{ animationDelay: `${300 + i * 50}ms`, "--c": r.color }}>
          <span class="board-n">${i + 4}</span>
          <${Avatar} name=${r.name} color=${r.color} />
          <div class="grow">
            <div class="nm">${r.name}</div>
            <div class="board-bar"><i style=${{ width: `${(r.points / max) * 100}%` }}></i></div>
          </div>
          <span class="pts">${r.points}</span>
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
