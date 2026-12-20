import { html } from "../lib.js";
import { ART_G1 } from "./art-g1.js";
import { ART_TIKTAK } from "./art-tiktak.js";
import { ART_KOSAMJA } from "./art-kosamja.js";
import { ART_G3 } from "./art-g3.js";

const INK = "#0c0b16";
const W = "#f4f2ff";

const ART = {
  imp: (c) => html`
    <circle cx="34" cy="70" r="20" fill=${W} fill-opacity="0.18" />
    <circle cx="86" cy="70" r="20" fill=${W} fill-opacity="0.18" />
    <circle cx="27" cy="67" r="3" fill=${W} /><circle cx="41" cy="67" r="3" fill=${W} />
    <circle cx="79" cy="67" r="3" fill=${W} /><circle cx="93" cy="67" r="3" fill=${W} />
    <circle cx="60" cy="56" r="27" fill=${c} />
    <path d="M44 50l9 4M76 50l-9 4" stroke=${INK} stroke-width="4" stroke-linecap="round" />
    <circle cx="51" cy="58" r="4" fill=${INK} /><circle cx="69" cy="58" r="4" fill=${INK} />
    <path d="M50 70q10 6 20 0" stroke=${INK} stroke-width="4" fill="none" stroke-linecap="round" />
    <path d="M40 35l-6-12 13 7M80 35l6-12-13 7" fill=${c} />
  `,
  uljez: (c) => html`
    ${[0, 1, 2].flatMap((r) => [0, 1, 2].map((k) => (r === 1 && k === 2 ? null : html`<circle cx=${28 + k * 32} cy=${28 + r * 32} r="11" fill=${W} fill-opacity="0.22" />`)))}
    <rect x="80" y="48" width="24" height="24" rx="5" fill=${c} transform="rotate(18 92 60)" />
    <circle cx="88" cy="58" r="2.6" fill=${INK} /><circle cx="96" cy="61" r="2.6" fill=${INK} />
  `,
  folirant: (c) => html`
    <path d="M14 26h54a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8H34l-12 10V64h-8a8 8 0 0 1-8-8V34a8 8 0 0 1 8-8Z" fill=${W} fill-opacity="0.2" />
    <path d="M52 50h54a8 8 0 0 1 8 8v22a8 8 0 0 1-8 8h-8v10l-12-10H52a8 8 0 0 1-8-8V58a8 8 0 0 1 8-8Z" fill=${c} transform="rotate(-6 80 70)" />
    <path d="M60 64h36M60 74h24" stroke=${INK} stroke-width="5" stroke-linecap="round" transform="rotate(-6 80 70)" />
    <path d="M18 40h40M18 50h26" stroke=${W} stroke-opacity="0.5" stroke-width="5" stroke-linecap="round" />
  `,
  kobipre: (c) => html`
    <circle cx="60" cy="62" r="16" fill=${c} />
    <circle cx="55" cy="59" r="2.6" fill=${INK} /><circle cx="65" cy="59" r="2.6" fill=${INK} />
    <path d="M54 68q6 4 12 0" stroke=${INK} stroke-width="3" fill="none" stroke-linecap="round" />
    ${[[16, 22], [104, 22], [14, 98], [106, 98]].map(([x, y]) => html`
      <path d=${`M${x} ${y}L${x + (60 - x) * 0.42} ${y + (62 - y) * 0.42}`} stroke=${W} stroke-opacity="0.7" stroke-width="6" stroke-linecap="round" />
      <circle cx=${x} cy=${y} r="8" fill=${W} fill-opacity="0.25" />`)}
  `,
  odgovori: (c) => html`
    <rect x="14" y="30" width="56" height="64" rx="8" fill=${W} fill-opacity="0.16" transform="rotate(-10 42 62)" />
    <rect x="34" y="22" width="56" height="64" rx="8" fill=${W} fill-opacity="0.24" transform="rotate(4 62 54)" />
    <rect x="50" y="34" width="56" height="64" rx="8" fill=${c} transform="rotate(12 78 66)" />
    <path d="M77 50l4.5 9.5 10.5 1.2-7.8 7 2.3 10.3-9.5-5.4-9.2 5.6 2-10.4-8-6.8 10.5-1.4Z" fill=${INK} transform="rotate(12 78 66)" />
  `,
  istina: (c) => html`
    <rect x="10" y="34" width="32" height="46" rx="7" fill=${W} fill-opacity="0.22" transform="rotate(-12 26 57)" />
    <rect x="44" y="26" width="32" height="46" rx="7" fill=${W} fill-opacity="0.22" />
    <rect x="78" y="34" width="32" height="46" rx="7" fill=${c} transform="rotate(12 94 57)" />
    <path d="M20 54l5 5 9-10M54 46l5 5 9-10" stroke=${W} stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="rotate(0)" />
    <path d="M88 50l12 12M100 50 88 62" stroke=${INK} stroke-width="5" stroke-linecap="round" transform="rotate(12 94 57)" />
    <path d="M40 98q20 10 40 0" stroke=${c} stroke-width="5" fill="none" stroke-linecap="round" />
  `,
  skala: (c) => html`
    <path d="M14 86a46 46 0 0 1 92 0" fill="none" stroke=${W} stroke-opacity="0.2" stroke-width="16" />
    <path d="M60 40a46 46 0 0 1 32 13" fill="none" stroke=${c} stroke-width="16" />
    <path d="M60 86L86 52" stroke=${W} stroke-width="6" stroke-linecap="round" />
    <circle cx="60" cy="86" r="9" fill=${c} />
  `,
  uskladi: (c) => html`
    <circle cx="44" cy="60" r="28" fill=${W} fill-opacity="0.2" />
    <circle cx="76" cy="60" r="28" fill=${W} fill-opacity="0.2" />
    <path d="M60 36.6a28 28 0 0 1 0 46.8 28 28 0 0 1 0-46.8Z" fill=${c} />
    <circle cx="60" cy="60" r="5" fill=${INK} />
  `,
  mafija: (c) => html`
    <circle cx="88" cy="30" r="14" fill=${W} fill-opacity="0.85" />
    <circle cx="96" cy="26" r="12" fill=${INK} fill-opacity="0.9" />
    <path d="M24 74c0-6 16-9 36-9s36 3 36 9-16 8-36 8-36-2-36-8Z" fill=${c} />
    <path d="M38 70c2-18 6-28 22-28s20 10 22 28c-6 2-14 3-22 3s-16-1-22-3Z" fill=${c} />
    <path d="M38 64c6 2 14 3 22 3s16-1 22-3l1 6c-6 2-15 3-23 3s-17-1-23-3Z" fill=${INK} />
    <path d="M52 44q8-6 16 0" stroke=${INK} stroke-opacity="0.35" stroke-width="4" fill="none" stroke-linecap="round" />
  `,
  blef: (c) => html`
    <rect x="16" y="28" width="44" height="62" rx="9" fill=${W} fill-opacity="0.2" transform="rotate(-10 38 59)" />
    <rect x="60" y="28" width="44" height="62" rx="9" fill=${c} transform="rotate(10 82 59)" />
    <path d="M76 52a7 7 0 1 1 9 7c-2 .8-3 2-3 4v2M82 72h.01" stroke=${INK} stroke-width="5" fill="none" stroke-linecap="round" transform="rotate(10 82 59)" />
    <path d="M28 58h20M28 66h14" stroke=${W} stroke-opacity="0.6" stroke-width="5" stroke-linecap="round" transform="rotate(-10 38 59)" />
  `,
  bomba: (c) => html`
    <circle cx="54" cy="70" r="32" fill=${W} fill-opacity="0.92" />
    <circle cx="54" cy="70" r="32" fill=${INK} fill-opacity="0.82" />
    <circle cx="43" cy="60" r="8" fill=${W} fill-opacity="0.3" />
    <rect x="62" y="32" width="18" height="14" rx="3" fill=${W} fill-opacity="0.5" transform="rotate(40 71 39)" />
    <path d="M76 32q8-14 20-10" stroke=${W} stroke-opacity="0.7" stroke-width="4" fill="none" stroke-linecap="round" />
    <path d="M98 12l3 8 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z" fill=${c} />
  `,
  ...ART_G1,
  ...ART_TIKTAK,
  ...ART_KOSAMJA,
  ...ART_G3,
};

export function Art({ id, color }) {
  const draw = ART[id];
  return html`<svg viewBox="0 0 120 120" aria-hidden="true">${draw ? draw(color) : html`<circle cx="60" cy="60" r="34" fill=${color} />`}</svg>`;
}

export function BombArt({ color = "#FF6A2B" }) {
  return html`<svg viewBox="0 0 120 120" aria-hidden="true">${ART.bomba(color)}</svg>`;
}
