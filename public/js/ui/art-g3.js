import { html } from "../lib.js";

const INK = "#0c0b16";
const W = "#f4f2ff";

export const ART_G3 = {
  nacelu: (c) => html`
    <circle cx="60" cy="80" r="30" fill=${W} fill-opacity="0.2" />
    <circle cx="50" cy="84" r="5" fill=${W} /><circle cx="70" cy="84" r="5" fill=${W} />
    <circle cx="50" cy="81.5" r="2.4" fill=${INK} /><circle cx="70" cy="81.5" r="2.4" fill=${INK} />
    <path d="M52 98q8 5 16 0" stroke=${W} stroke-opacity="0.7" stroke-width="4" fill="none" stroke-linecap="round" />
    <rect x="34" y="26" width="52" height="40" rx="7" fill=${c} transform="rotate(-6 60 46)" />
    <path d="M54 39a7 7 0 1 1 9 7c-2 .8-3 2-3 4v2M60 59h.01" stroke=${INK} stroke-width="5" fill="none" stroke-linecap="round" transform="rotate(-6 60 46)" />
    <path d="M22 28q-7 11 0 22M98 28q7 11 0 22" stroke=${W} stroke-opacity="0.5" stroke-width="4" fill="none" stroke-linecap="round" />
  `,
  pantomima: (c) => html`
    <ellipse cx="60" cy="104" rx="26" ry="5" fill=${W} fill-opacity="0.15" />
    <path d="M80 10h24a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6h-14l-7 6v-6h-3a6 6 0 0 1-6-6V16a6 6 0 0 1 6-6Z" fill=${W} fill-opacity="0.22" />
    <path d="M84 30L106 12" stroke=${W} stroke-opacity="0.75" stroke-width="4" stroke-linecap="round" />
    <path d="M60 46v28M60 54L38 36M60 54l20 10 8-14M60 74l-14 26M60 74l16 24" stroke=${c} stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="60" cy="33" r="12" fill=${c} />
    <circle cx="56" cy="31" r="2.2" fill=${INK} /><circle cx="64" cy="31" r="2.2" fill=${INK} />
    <circle cx="60" cy="38" r="2.4" fill=${INK} />
    <path d="M26 26q-6 7-2 15M18 30q-4 5-1 10" stroke=${W} stroke-opacity="0.5" stroke-width="4" fill="none" stroke-linecap="round" />
  `,
};
