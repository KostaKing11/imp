import { html } from "./lib.js";
import { Button } from "./ui/kit.js";
import { Icon } from "./ui/icons.js";

function Nod() {
  return html`<svg class="nod" viewBox="0 0 200 150" aria-hidden="true">
    <path d="M52 150c0-26 20-42 48-42s48 16 48 42Z" fill="#9B5DE5" />
    <g class="nod-head">
      <rect x="88" y="92" width="24" height="24" rx="8" fill="#4CC9F0" />
      <circle cx="100" cy="66" r="34" fill="#4CC9F0" />
      <circle cx="132" cy="72" r="7" fill="#4CC9F0" />
      <circle cx="117" cy="60" r="4.2" fill="#0c0b16" />
      <path d="M112 84q7 4 13 0" stroke="#0c0b16" stroke-width="3.6" fill="none" stroke-linecap="round" />
      <g transform="rotate(-50 124.5 37)">
        <rect x="120.5" y="17" width="8" height="40" rx="3.5" fill="#0c0b16" />
        <rect x="124" y="20" width="3" height="34" rx="1.5" fill="#3DDC97" />
      </g>
    </g>
    <g class="nod-ok">
      <circle cx="168" cy="104" r="18" fill="#3DDC97" />
      <path d="M160 104l6 6 11-12" stroke="#0c0b16" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </g>
    <g class="nod-skip">
      <circle cx="166" cy="26" r="18" fill="#FF9F1C" />
      <path d="M159 18l9 8-9 8M168 18l9 8-9 8" stroke="#0c0b16" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </g>
  </svg>`;
}

export function TiltGuide({ head, onStart }) {
  return html`
    <div class="middle tg">
      ${head}
      <${Nod} />
      <div class="tg-steps">
        <div class="tg-step"><span>1</span><p>Okreni telefon <b>položeno</b></p></div>
        <div class="tg-step"><span>2</span><p>Stavi ga na <b>čelo</b>, ekranom ka drugima</p></div>
      </div>
      <div class="tg-tilts">
        <div class="tg-tilt ok"><${Icon} name="check" /><b>Nagni napred</b><span>pogodio/la</span></div>
        <div class="tg-tilt skip"><${Icon} name="skip" /><b>Nagni nazad</b><span>dalje</span></div>
      </div>
    </div>
    <div class="dock"><div class="wrap">
      <${Button} icon="play" onClick=${onStart}>Kreni</${Button}>
    </div></div>
  `;
}

const STAMPS = { hit: ["check", "var(--good)"], skip: ["skip", "#ff9f1c"], tabu: ["close", "var(--bad)"] };

export function Stamp({ kind, n }) {
  if (!kind) return null;
  const [icon, color] = STAMPS[kind];
  return html`<div class="stamp" key=${`${kind}${n}`} style=${{ "--sc": color }} aria-hidden="true"><${Icon} name=${icon} /></div>`;
}

export function TiltFlash({ kind, text }) {
  if (!kind) return null;
  const ok = kind === "hit";
  return html`<div class=${`tflash ${ok ? "ok" : "skip"}`} key=${text ?? kind}>
    <div class="tflash-ico"><${Icon} name=${ok ? "check" : "skip"} /></div>
    <div class="tflash-t">${text ?? (ok ? "Pogođeno!" : "Dalje")}</div>
  </div>`;
}
