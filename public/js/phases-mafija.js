import { buzz } from "./haptic.js";
import { html, useEffect, useState } from "./lib.js";
import { Avatar, Button } from "./ui/kit.js";
import { HeartArrow } from "./ui/art.js";
import { reduced } from "./motion.js";

const PAIR = 2;

function Seat({ player }) {
  return html`<div class="ln-seat">
    ${player
      ? html`<div class="ln-in" key=${player.id}><${Avatar} name=${player.label} color=${player.color} size="xl" /></div>`
      : html`<div class="ln-empty"></div>`}
    <span>${player?.label}</span>
  </div>`;
}

export function LinkPhase({ view, act, mode, error }) {
  const [pair, setPair] = useState([]);
  const { options, button } = view.link;
  const tap = (id) => {
    if (mode !== "one") buzz(8);
    setPair((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old.slice(0, PAIR - 1), id]));
  };
  const seat = (i) => options.find((o) => o.id === pair[i]);
  const full = pair.length === PAIR;
  return html`
    <div class="middle ln">
      <h1 class="h-xl ln-title">Koga spajaš?</h1>
      <div class=${`ln-pair ${full ? "full" : ""}`}>
        <${Seat} player=${seat(0)} />
        <div class="ln-heart"><${HeartArrow} /></div>
        <${Seat} player=${seat(1)} />
      </div>
      <div class="opts ln-opts">
        ${options.map(
          (o, i) => html`<button key=${o.id} class=${`opt ${pair.includes(o.id) ? "on" : ""}`} style=${{ "--oc": o.color, "--i": i }} aria-pressed=${pair.includes(o.id)} onClick=${() => tap(o.id)}>
            <${Avatar} name=${o.label} color=${o.color} />
            <span>${o.label}</span>
          </button>`,
        )}
      </div>
    </div>
    <div class="dock"><div class="wrap">
      ${error && html`<div class="hint err">${error}</div>`}
      <${Button} disabled=${!full} onClick=${() => act({ type: "ready", pair })}>${button}</${Button}>
    </div></div>
  `;
}

export function Fallen({ ids, players }) {
  const [first, second] = ids.map((id) => players.find((p) => p.id === id));
  useEffect(() => {
    if (!second || reduced()) return;
    const id = setTimeout(() => buzz([18, 70, 40]), 620);
    return () => clearTimeout(id);
  }, []);
  const face = (p) => p && html`<${Avatar} name=${p.name} color=${p.color} size="xl" />`;
  return html`<div class=${`fl ${second ? "both" : ""}`} aria-hidden="true">
    <div class="fl-a">${face(first)}</div>
    ${second && html`<div class="fl-heart"><${HeartArrow} /></div>`}
    ${second && html`<div class="fl-b">${face(second)}</div>`}
  </div>`;
}
