import { html, useEffect, useRef, useState } from "./lib.js";
import { Avatar, Button, Odo } from "./ui/kit.js";
import { BoardRow } from "./ui/board.js";
import { Stamp } from "./forehead.js";
import { useFit } from "./phases-nacelu.js";
import { useAuto } from "./motion.js";
import { buzz, HIT, SKIP } from "./haptic.js";

const DRIFT_MS = 1200;

export function useCountdown(left, total) {
  const [ms, setMs] = useState(left ?? total);
  const end = useRef(null);
  const running = left != null;
  useEffect(() => {
    if (!running) {
      end.current = null;
      return setMs(total);
    }
    const next = Date.now() + left;
    if (end.current == null || Math.abs(end.current - next) > DRIFT_MS) end.current = next;
  }, [left]);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setMs(Math.max(0, end.current - Date.now())), 120);
    return () => clearInterval(id);
  }, [running]);
  return ms;
}

export const clockText = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

function usePop(last) {
  const [pop, setPop] = useState(null);
  const seen = useRef(last?.n ?? 0);
  useEffect(() => {
    if (!last || last.n === seen.current) return;
    seen.current = last.n;
    setPop(last);
    buzz(last.r === "hit" ? HIT : SKIP);
    const id = setTimeout(() => setPop(null), 420);
    return () => clearTimeout(id);
  }, [last?.n]);
  return pop;
}

function Standings({ board, who, players, me }) {
  const [list] = useAuto({ enter: false });
  const rows = board
    .map((r) => {
      const p = players.find((x) => x.id === r.pid);
      return { key: r.pid, name: p?.name ?? "?", color: p?.color, off: p?.online === false, points: r.points };
    })
    .sort((a, b) => b.points - a.points);
  return html`<div class="list-rows people auto" ref=${list}>
    ${rows.map((r) => html`<${BoardRow} key=${r.key} row=${r} hot=${r.key === who} me=${r.key === me} bar=${false} roll=${false} />`)}
  </div>`;
}

const watchSize = () => (matchMedia("(orientation: landscape) and (max-height: 540px)").matches ? Math.min(25, Math.max(19, innerWidth * 0.03)) : 34);

function Card({ card, over, turn }) {
  const fit = useFit(`${card?.word}-${over}`, watchSize);
  if (!turn.go) return null;
  if (over) return html`<div class="w-card" key="end"><div class="pm-word">Vreme!</div></div>`;
  if (!card) return turn.rival === false ? html`<div class="w-card" key="guess"><div class="pm-word">Pogađajte!</div></div>` : null;
  return html`<div class=${`w-card ${card.taboo ? "with-ban" : ""}`} key=${turn.at}>
    <div class="tb-word"><div class="pm-word" ref=${fit}>${card.word}</div></div>
    ${card.sub && html`<div class="w-sub">${card.sub}</div>`}
    ${card.taboo && html`<ul class="tb-ban">${card.taboo.map((w, i) => html`<li key=${i}>${w}</li>`)}</ul>`}
  </div>`;
}

export function WatchPhase({ view, act, force, host, players, me, error }) {
  const total = view.seconds * 1000;
  const ms = useCountdown(view.go ? view.left : null, total);
  const sec = Math.ceil(ms / 1000);
  const over = view.go && ms <= 0;
  const actor = players.find((p) => p.id === view.who);
  const away = actor?.online === false;
  const pop = usePop(view.last);
  const next = players.find((p) => p.id === view.nextUp);
  const foul = () => act({ type: "mark", i: view.at, r: "tabu" });
  const dock = view.foul || (host && away) || next;
  return html`
    <div class=${`middle watch ${view.go ? "on" : "soon"}`} style=${{ "--c": actor?.color, "--tc": view.team?.color ?? actor?.color }}>
      <div class="w-top">
        <${Avatar} name=${view.name} color=${actor?.color} off=${away} />
        <span class="w-name">${view.name}</span>
        ${view.team && html`<span class="hd-team" style=${{ "--tc": view.team.color }}>${view.team.name}</span>`}
        <span class=${`hd-time ${view.go && sec <= 10 ? "low" : ""}`}>${clockText(sec)}</span>
      </div>
      <div class="w-stage">
        <div class="w-dial" style=${{ "--p": ms / total }} role="status" aria-label=${`Pogođeno: ${view.hits}`}>
          ${view.go ? html`<span class="w-n"><${Odo} value=${view.hits} /></span>` : html`<${Avatar} name=${view.name} color=${actor?.color} size="xl" off=${away} />`}
          <${Stamp} kind=${pop?.r} n=${pop?.n} />
        </div>
        <${Card} card=${view.card} over=${over} turn=${view} />
      </div>
      ${view.score
        ? html`<div class="pm-score">${view.score.map((t) => html`<div key=${t.name} style=${{ "--tc": t.color }}><span>${t.name}</span><b><${Odo} value=${t.score} /></b></div>`)}</div>`
        : html`<${Standings} board=${view.board} who=${view.who} players=${players} me=${me} />`}
    </div>
    ${dock &&
    html`<div class="dock"><div class="wrap">
      ${error && html`<div class="hint err">${error}</div>`}
      ${host && away
        ? html`<${Button} kind="secondary" icon="skip" onClick=${force}>Preskoči: ${view.name}</${Button}>`
        : view.foul
          ? html`<${Button} kind="danger" disabled=${!view.card || over} onClick=${foul}>Tabu!</${Button}>`
          : html`<div class=${`w-next ${next.id === me ? "me" : ""}`}><${Avatar} name=${next.name} color=${next.color} /><span>${next.id === me ? "Posle si ti" : `Posle: ${next.name}`}</span></div>`}
    </div></div>`}
  `;
}
