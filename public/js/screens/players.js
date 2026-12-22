import { html, useLayoutEffect, useRef, useState } from "../lib.js";
import { Sheet, Avatar, Button, Swatches, IconButton } from "../ui/kit.js";
import { Icon } from "../ui/icons.js";
import { useRows } from "../motion.js";
import { update, newPlayerId, nextFreeColor } from "../store.js";

const MAX = 20;

export function PlayersSheet({ players, onClose }) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(null);
  const rows = useRef(null);
  const field = useRef(null);
  useRows(rows);
  useLayoutEffect(() => {
    if (!players.length) field.current?.focus({ preventScroll: true });
  }, []);
  const n = name.replace(/\s+/g, " ").trim().slice(0, 16);
  const dup = sameName(players, n);
  const add = (e) => {
    e.preventDefault();
    if (!n || dup || players.length >= MAX) return;
    update((s) => {
      s.players.push({ id: newPlayerId(), name: n, color: nextFreeColor(s.players) });
    });
    setName("");
  };
  if (editing) {
    const p = players.find((x) => x.id === editing);
    if (!p) return null;
    return html`<${EditPlayer} player=${p} players=${players} onClose=${() => setEditing(null)} />`;
  }
  return html`<${Sheet} title=${`Igrači · ${players.length}`} onClose=${onClose}>
    <div class="panel" ref=${rows}>
      ${players.length === 0 && html`<div class="empty">Još nema igrača</div>`}
      ${players.map(
        (p) => html`<div class="item" key=${p.id} data-k=${p.id}>
          <${Avatar} name=${p.name} color=${p.color} />
          <button class="grow" style=${{ textAlign: "left", minHeight: "60px", fontWeight: 650 }} onClick=${() => setEditing(p.id)}>${p.name}</button>
          <${IconButton} icon="close" label=${`Ukloni ${p.name}`} onClick=${() => update((s) => (s.players = s.players.filter((x) => x.id !== p.id)))} />
        </div>`,
      )}
    </div>
    <form class="row" style=${{ marginTop: "var(--s4)", gap: "var(--s3)" }} onSubmit=${add}>
      <input ref=${field} class="field" placeholder=${players.length >= MAX ? "Najviše 20 igrača" : "Ime igrača"} maxlength="16" value=${name} onInput=${(e) => setName(e.currentTarget.value)} disabled=${players.length >= MAX} enterkeyhint="done" />
      <button class=${`icon-btn add-btn ${n && !dup ? "ready" : ""}`} style=${{ width: "58px", height: "58px", background: "var(--accent)", color: "var(--brand-ink)" }} aria-label="Dodaj" type="submit"><${Icon} name="plus" /></button>
    </form>
    ${dup && html`<div class="muted" style=${{ fontSize: "13px", color: "#ff9aa4", marginTop: "var(--s2)" }}>${n} je već u igri.</div>`}
    <div class="gap-m"></div>
    <${Button} kind="secondary" onClick=${onClose}>Gotovo</${Button}>
  </${Sheet}>`;
}

function EditPlayer({ player, players, onClose }) {
  const [name, setName] = useState(player.name);
  const [color, setColor] = useState(player.color);
  const n = name.replace(/\s+/g, " ").trim().slice(0, 16);
  const dup = sameName(players.filter((p) => p.id !== player.id), n);
  const save = () => {
    if (dup) return;
    update((s) => {
      const p = s.players.find((x) => x.id === player.id);
      if (!p) return;
      if (n) p.name = n;
      p.color = color;
    });
    onClose();
  };
  const move = (d) =>
    update((s) => {
      const i = s.players.findIndex((x) => x.id === player.id);
      const j = i + d;
      if (j < 0 || j >= s.players.length) return;
      [s.players[i], s.players[j]] = [s.players[j], s.players[i]];
    });
  return html`<${Sheet} title="Izmeni igrača" onClose=${onClose}>
    <div class="stack">
      <div class="row"><${Avatar} name=${name || "?"} color=${color} size="l" /><input class="field" value=${name} maxlength="16" onInput=${(e) => setName(e.currentTarget.value)} /></div>
      <div class="label">Boja</div>
      <${Swatches} value=${color} onChange=${setColor} taken=${players.filter((p) => p.id !== player.id).map((p) => ({ color: p.color, name: p.name }))} />
      <div class="row" style=${{ marginTop: "var(--s2)" }}>
        <${Button} kind="secondary" small onClick=${() => move(-1)}>Pomeri gore</${Button}>
        <${Button} kind="secondary" small onClick=${() => move(1)}>Pomeri dole</${Button}>
      </div>
      ${dup && html`<div class="muted" style=${{ fontSize: "13px", color: "#ff9aa4" }}>${n} je već u igri.</div>`}
      <${Button} disabled=${dup} onClick=${save}>Sačuvaj</${Button}>
    </div>
  </${Sheet}>`;
}

function sameName(players, n) {
  const key = n.toLowerCase();
  return !!key && players.some((p) => p.name.toLowerCase() === key);
}

export function ProfileSheet({ profile, taken = [], onSave, onClose, title = "Ti" }) {
  const [name, setName] = useState(profile.name);
  const [color, setColor] = useState(profile.color);
  const n = name.replace(/\s+/g, " ").trim().slice(0, 16);
  return html`<${Sheet} title=${title} onClose=${onClose}>
    <div class="stack">
      <div class="row"><${Avatar} name=${n || "?"} color=${color} size="l" /><input class="field" placeholder="Tvoje ime" value=${name} maxlength="16" onInput=${(e) => setName(e.currentTarget.value)} /></div>
      <div class="label">Boja</div>
      <${Swatches} value=${color} onChange=${setColor} taken=${taken} />
      <${Button} disabled=${!n} onClick=${() => onSave({ name: n, color })}>Sačuvaj</${Button}>
    </div>
  </${Sheet}>`;
}
