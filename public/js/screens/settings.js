import { html, useState } from "../lib.js";
import { useStore, update } from "../store.js";
import { back, go } from "../nav.js";
import { Topbar, Button, Sheet, HoldButton, Avatar, Segmented } from "../ui/kit.js";
import { useNet } from "../net.js";
import { Icon } from "../ui/icons.js";

const THEMES = [
  ["noc", "Noć", "#0c0b16", "#2a1f5c"],
  ["ponoc", "Crna", "#000000", "#1a1a1a"],
  ["sljiva", "Šljiva", "#170a17", "#5c1f4d"],
  ["more", "More", "#06131a", "#0f4a5c"],
];

export const SOURCES = [
  ["words", "Reči", "IMP i Blef", "Jedna reč po redu, pa dvotačka i tragovi odvojeni zarezom.", "Kišobran: kiša, vetar, sklapa se"],
  ["pairs", "Parovi", "Uljez", "Dve slične reči po redu, odvojene crtom |", "Kafa | Čaj"],
  ["questions", "Pitanja", "Folirant", "Pitanje za sve | pitanje za foliranta", "Najbolja igrica? | Najgora igrica?"],
  ["kobipre", "Ko bi pre", "Ko bi pre?", "Jedno pitanje po redu.", "Ko bi pre zaboravio sopstveni rođendan?"],
  ["odgovori", "Teme", "Najbolji odgovor", "Jedna tema po redu. ___ je prazno mesto.", "Moj tajni talenat je ___."],
  ["spectrums", "Skale", "Skala", "Dva suprotna kraja odvojena crtom |", "Dosadno | Zanimljivo"],
];

export function parseItems(source, text) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const out = [];
  for (const line of lines) {
    if (source === "words") {
      const [word, rest = ""] = line.split(":");
      const hints = rest.split(",").map((h) => h.trim()).filter(Boolean);
      if (word.trim() && hints.length) out.push({ word: word.trim().slice(0, 40), hints: hints.slice(0, 10).map((h) => h.slice(0, 40)) });
    } else if (["pairs", "questions", "spectrums"].includes(source)) {
      const [a, b] = line.split("|").map((x) => x?.trim());
      if (a && b) out.push([a.slice(0, 120), b.slice(0, 120)]);
    } else out.push(line.slice(0, 140));
  }
  return out;
}

export function itemsToText(source, items) {
  if (source === "words") return items.map((i) => `${i.word}: ${i.hints.join(", ")}`).join("\n");
  if (["pairs", "questions", "spectrums"].includes(source)) return items.map(([a, b]) => `${a} | ${b}`).join("\n");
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
            ([id, name, bg, glow]) => html`<button key=${id} class=${`opt ${s.theme === id ? "on" : ""}`} style=${{ minHeight: "84px", background: `radial-gradient(120% 90% at 50% 0%, ${glow}, ${bg} 70%)` }} onClick=${() => update((st) => (st.theme = id))}>
              <span>${name}</span>
            </button>`,
          )}
        </div>
      </div>
      <div class="section">
        <span class="label">Moje kategorije</span>
        <div class="panel">
          ${SOURCES.map(
            ([key, label, game]) => html`<button class="item" key=${key} onClick=${() => go("custom", { source: key })}>
              <div class="grow"><div style=${{ fontWeight: 650 }}>${label}</div><div class="note">${game}</div></div>
              <span class="pill-tag">${s.custom[key]?.length ?? 0}</span>
            </button>`,
          )}
        </div>
      </div>
      <div class="section">
        <span class="label">O aplikaciji</span>
        <div class="panel">
          <div class="item"><div class="grow"><div style=${{ fontWeight: 650 }}>KRUG 1.0</div></div></div>
          ${!window.KrugAndroid &&
          html`<a class="item" href="/KRUG.apk" download style=${{ color: "inherit", textDecoration: "none" }}>
            <div class="grow"><div style=${{ fontWeight: 650 }}>Android aplikacija</div></div>
            <${Icon} name="share" size="18" />
          </a>`}
        </div>
      </div>
    </div></div>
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

function CategorySheet({ source, meta, edit, onClose }) {
  const [name, setName] = useState(edit.name);
  const [text, setText] = useState(edit.text);
  const items = parseItems(source, text);
  const save = () => {
    update((st) => {
      const list = (st.custom[source] ??= []);
      const cat = { name: name.trim().slice(0, 40), items };
      if (edit.index >= 0) list[edit.index] = cat;
      else list.push(cat);
    });
    onClose();
  };
  return html`<${Sheet} title=${edit.index >= 0 ? "Izmeni kategoriju" : "Nova kategorija"} onClose=${onClose}>
    <div class="stack">
      <input class="field" placeholder="Naziv kategorije" value=${name} maxlength="40" onInput=${(e) => setName(e.currentTarget.value)} />
      <div class="dim" style=${{ fontSize: "13px" }}>${meta[3]} Primer: <b>${meta[4]}</b></div>
      <textarea class="field" placeholder=${meta[4]} value=${text} onInput=${(e) => setText(e.currentTarget.value)}></textarea>
      <div class="muted" style=${{ fontSize: "13px" }}>${items.length} ispravnih stavki</div>
      <${Button} disabled=${!name.trim() || items.length === 0} onClick=${save}>Sačuvaj</${Button}>
      ${edit.index >= 0 &&
      html`<${HoldButton} onDone=${() => {
        update((st) => st.custom[source].splice(edit.index, 1));
        onClose();
      }}>Drži da obrišeš</${HoldButton}>`}
    </div>
  </${Sheet}>`;
}

function Board({ rows }) {
  if (rows.length === 0) return html`<div class="board-empty"><div class="board-cup"><${Icon} name="trophy" size="34" /></div><div class="dim">Odigrajte rundu i ovde se pojave poeni.</div></div>`;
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
