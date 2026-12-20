import { buzz } from "./haptic.js";
import { html, useState } from "./lib.js";
import { Button } from "./ui/kit.js";

export function DilemaPhase({ view, act, error }) {
  const [choice, setChoice] = useState(null);
  const [guess, setGuess] = useState(null);
  const options = view.options ?? [];
  const needGuess = !!view.guess;
  const ready = choice != null && (!needGuess || guess != null);
  const side = options.every((o) => o.label.length <= 12);
  const long = (view.prompt ?? "").length > 40;
  const send = () => ready && act({ type: "dilema", choice, guess: needGuess ? guess : undefined });
  const tile = (o, i) => html`<button
    key=${o.id}
    class=${`dg-opt ${choice === o.id ? "on" : choice != null ? "off" : ""}`}
    style=${{ "--dc": o.color ?? "var(--accent)", animationDelay: `${i * 70}ms` }}
    aria-pressed=${choice === o.id}
    onClick=${() => {
      setChoice(o.id);
      buzz(10);
    }}
  >${o.label}</button>`;
  return html`
    <div class="middle dg">
      <div class="dg-head">
        ${view.title && html`<div class="label">${view.title}</div>`}
        <h1 class=${`h-xl dg-q ${long ? "long" : ""}`}>${view.prompt}</h1>
        ${view.sub && html`<div class="dg-sub">${view.sub}</div>`}
      </div>
      <div class=${`dg-pair ${side ? "side" : ""}`}>
        ${options[0] && tile(options[0], 0)}
        <div class="dg-or"><span>${view.or ?? "ili"}</span></div>
        ${options[1] && tile(options[1], 1)}
      </div>
      ${needGuess &&
      html`<div class="dg-guess">
        <div class="label">${view.guess.prompt}</div>
        <div class="dg-chips">
          ${options.map(
            (o) => html`<button key=${o.id} class=${`dg-chip ${guess === o.id ? "on" : ""}`} style=${{ "--dc": o.color ?? "var(--accent)" }} aria-pressed=${guess === o.id} onClick=${() => setGuess(o.id)}>${o.label}</button>`,
          )}
        </div>
      </div>`}
    </div>
    <div class="dock"><div class="wrap">
      ${error && html`<div class="hint err">${error}</div>`}
      <${Button} disabled=${!ready} onClick=${send}>${view.button ?? "Potvrdi"}</${Button}>
    </div></div>
  `;
}
