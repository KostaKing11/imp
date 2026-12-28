import { html, useCallback, useState } from "../lib.js";
import { Sheet, Avatar, Button, Swatches, IconButton } from "../ui/kit.js";
import { Icon } from "../ui/icons.js";
import { update, newPlayerId, nextFreeColor } from "../store.js";
import { useAuto, useReorder } from "../motion.js";
import { buzz } from "../haptic.js";

const MAX = 30;

const movePlayer = (from, to) =>
  update((s) => {
    const [p] = s.players.splice(from, 1);
    s.players.splice(to, 0, p);
  });

export function PlayersSheet({ players, onClose }) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(null);
  const [list, skip] = useAuto({ size: true });
  const [rows, grab] = useReorder(players.length, (from, to) => {
    skip.current = true;
    movePlayer(from, to);
  });
  const attach = useCallback((el) => {
    list.current = el;
    rows.current = el;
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
    buzz(10);
    requestAnimationFrame(() => {
      const box = list.current?.closest(".sheet");
      box?.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
    });
  };
  const nudge = (i) => (e) => {
    const to = i + (e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0);
    if (to === i || to < 0 || to >= players.length) return;
    e.preventDefault();
    movePlayer(i, to);
  };
  if (editing) {
    const p = players.find((x) => x.id === editing);
    if (!p) return null;
    return html`<${EditPlayer} key="edit" player=${p} players=${players} onClose=${() => setEditing(null)} />`;
  }
  return html`<${Sheet} key="list" title=${`Igrači · ${players.length}`} onClose=${onClose}>
    <div class="panel auto" ref=${attach}>
      ${players.length === 0 && html`<div class="empty">Još nema igrača</div>`}
      ${players.map(
        (p, i) => html`<div class="item" key=${p.id}>
          <${Avatar} name=${p.name} color=${p.color} />
          <button class="grow" style=${{ textAlign: "left", minHeight: "60px", fontWeight: 650 }} onClick=${() => setEditing(p.id)}>${p.name}</button>
          ${players.length > 1 &&
          html`<button class="grip" type="button" aria-label=${`Pomeri ${p.name}`} onTouchStart=${(e) => e.stopPropagation()} onPointerDown=${grab(i)} onKeyDown=${nudge(i)} onContextMenu=${(e) => e.preventDefault()}><${Icon} name="grip" /></button>`}
          <${IconButton} icon="close" label=${`Ukloni ${p.name}`} onClick=${() => update((s) => (s.players = s.players.filter((x) => x.id !== p.id)))} />
        </div>`,
      )}
    </div>
    <form class="row" style=${{ marginTop: "var(--s4)", gap: "var(--s3)" }} onSubmit=${add}>
      <input class="field" placeholder=${players.length >= MAX ? `Najviše ${MAX} igrača` : "Ime igrača"} maxlength="16" value=${name} onInput=${(e) => setName(e.currentTarget.value)} disabled=${players.length >= MAX} enterkeyhint="done" />
      <button class="icon-btn" style=${{ width: "58px", height: "58px", background: "var(--accent)", color: "var(--brand-ink)" }} aria-label="Dodaj" type="submit"><${Icon} name="plus" /></button>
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
  return html`<${Sheet} title="Izmeni igrača" onClose=${onClose}>
    <div class="stack">
      <div class="row"><${Avatar} name=${name || "?"} color=${color} size="l" /><input class="field" value=${name} maxlength="16" onInput=${(e) => setName(e.currentTarget.value)} /></div>
      <div class="label">Boja</div>
      <${Swatches} value=${color} onChange=${setColor} taken=${players.filter((p) => p.id !== player.id).map((p) => ({ color: p.color, name: p.name }))} />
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
