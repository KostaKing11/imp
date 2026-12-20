import { html } from "../lib.js";

const INK = "#0c0b16";
const W = "#f4f2ff";

export const ART_KOSAMJA = {
  kosamja: (c) => html`
    <circle cx="60" cy="76" r="34" fill=${W} fill-opacity="0.2" />
    <circle cx="48" cy="84" r="3.4" fill=${W} /><circle cx="72" cy="84" r="3.4" fill=${W} />
    <path d="M51 96q9 6 18 0" stroke=${W} stroke-width="4" fill="none" stroke-linecap="round" />
    <path d="M27 62q33-10 66 0" stroke=${W} stroke-opacity="0.45" stroke-width="5" fill="none" stroke-linecap="round" />
    <rect x="42" y="18" width="36" height="48" rx="7" fill=${c} transform="rotate(-8 60 42)" />
    <path d="M53 35a7 7 0 1 1 9 7c-2 .8-3 2-3 4v2M59 54h.01" stroke=${INK} stroke-width="5" fill="none" stroke-linecap="round" transform="rotate(-8 60 42)" />
    <path d="M16 30q-6 8 0 16M104 30q6 8 0 16" stroke=${W} stroke-opacity="0.4" stroke-width="4" fill="none" stroke-linecap="round" />
  `,
};
