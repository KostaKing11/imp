import { html, useEffect, useRef, useState } from "./lib.js";
import { Avatar, Button } from "./ui/kit.js";
import { BombArt } from "./ui/art.js";
import { buzz } from "./haptic.js";
import { tone, useWakeLock } from "./phases-nacelu.js";

const GAPS = [900, 450, 220];
const SPEED = ["", "fast", "faster"];
const LOCK_MS = 500;

export function BombLive({ view, act, force, host, players, error }) {
  const holder = players.find((p) => p.id === view.holder);
  const next = players.find((p) => p.id === view.to);
  const [thrown, setThrown] = useState(-1);
  const [ready, setReady] = useState(false);
  const audio = useRef(null);
  const wake = useWakeLock();
  useEffect(() => wake(), []);
  useEffect(() => {
    if (!view.mine) return;
    setReady(false);
    buzz([60, 40, 90]);
    const id = setTimeout(() => setReady(true), LOCK_MS);
    return () => clearTimeout(id);
  }, [view.hop, view.mine]);
  useEffect(() => {
    if (!view.mine) return;
    const id = setInterval(() => tone(audio, view.heat === 2 ? 1200 : 900, 0.04), GAPS[view.heat]);
    return () => clearInterval(id);
  }, [view.mine, view.heat]);
  const pass = () => {
    if (!ready || thrown === view.hop) return;
    setThrown(view.hop);
    buzz(14);
    tone(audio, 520, 0.12, "triangle");
    act({ type: "pass", hop: view.hop });
  };
  const away = holder?.online === false;
  const flying = view.mine && thrown === view.hop;
  return html`
    <div class=${`bomb live ${SPEED[view.heat]} ${view.mine ? "mine" : ""}`} style=${{ "--c": holder?.color }}>
      <div>
        <div class="label">Runda ${view.round} od ${view.rounds}</div>
        <h1 class="h-xl">${view.prompt}</h1>
      </div>
      <div class=${`b-hold ${flying ? "out" : ""}`} key=${view.hop}>
        <${BombArt} />
        <div class="b-who">
          <${Avatar} name=${holder?.name} color=${holder?.color} size="l" off=${away} />
          <span class="b-name">${view.mine ? "Kod tebe!" : holder?.name}</span>
        </div>
      </div>
    </div>
    ${(view.mine || (host && away)) &&
    html`<div class="dock"><div class="wrap">
      ${error && html`<div class="hint err">${error}</div>`}
      ${view.mine
        ? html`<button class="b-pass" style=${{ "--c": next?.color }} disabled=${!ready || flying} onClick=${pass}>
            <span>Dodaj</span><${Avatar} name=${next?.name} color=${next?.color} /><b>${next?.name}</b>
          </button>`
        : html`<${Button} kind="secondary" icon="skip" onClick=${force}>Preskoči: ${holder?.name}</${Button}>`}
    </div></div>`}
  `;
}

export function BoomIntro() {
  const audio = useRef(null);
  useEffect(() => {
    tone(audio, 80, 0.6, "sawtooth");
    buzz([400, 80, 400]);
  }, []);
  return html`<div class="boom-flash"></div><div class="shock"></div>`;
}
