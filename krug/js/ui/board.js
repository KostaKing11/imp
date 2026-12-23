import { html } from "../lib.js";
import { Icon } from "./icons.js";
import { Avatar, Odo } from "./kit.js";

export const roomRows = (room) =>
  room.players.map((p) => ({ key: p.id, name: p.name, color: p.color, off: !p.online, points: room.scores?.[p.id] ?? 0 })).sort((a, b) => b.points - a.points);

export const hasPoints = (room) => Object.values(room?.scores ?? {}).some((n) => n > 0);

export function BoardRow({ row, place, max, delay = 0, roll = true, bar = true, me = false, tag, hot = false, onClick }) {
  const El = onClick ? "button" : "div";
  return html`<${El} class=${`lrow board-row ${hot ? "hi" : ""} ${row.off ? "away" : ""}`} style=${{ animationDelay: `${delay}ms`, "--c": row.color }} onClick=${onClick}>
    ${place != null && html`<span class="board-n">${place}</span>`}
    <${Avatar} name=${row.name} color=${row.color} off=${row.off} />
    <div class="grow">
      <div class="board-who">
        <span class="nm">${row.name}${me && html`<span class="muted"> (ti)</span>`}</span>
        ${tag && html`<span class="rtag">${tag}</span>`}
      </div>
      ${bar && html`<div class="board-bar"><i style=${{ width: `${(row.points / Math.max(1, max)) * 100}%` }}></i></div>`}
    </div>
    <span class="pts"><${Odo} value=${row.points} roll=${roll} delay=${delay + 100} /></span>
  </${El}>`;
}

export function Board({ rows }) {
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
          <div class="pod-col"><span class="pod-pts"><${Odo} value=${r.points} roll delay=${[260, 140, 360][i]} /></span><span class="pod-place">${place}</span></div>
        </div>`;
      })}
    </div>
    ${rows.length > 3 &&
    html`<div class="list-rows" style=${{ marginTop: "var(--s4)" }}>
      ${rows.slice(3).map((r, i) => html`<${BoardRow} key=${r.key} row=${r} place=${i + 4} max=${max} delay=${300 + i * 50} />`)}
    </div>`}
  </div>`;
}
