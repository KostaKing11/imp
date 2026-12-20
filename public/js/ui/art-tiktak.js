import { html } from "../lib.js";

const INK = "#0c0b16";
const W = "#f4f2ff";

export const ART_TIKTAK = {
  tiktak: (c) => html`
    <path d="M22 44a44 44 0 0 1 14-18M98 44a44 44 0 0 0-14-18" stroke=${W} stroke-opacity="0.35" stroke-width="5" fill="none" stroke-linecap="round" />
    <rect x="51" y="12" width="18" height="11" rx="4" fill=${W} fill-opacity="0.55" />
    <rect x="56" y="20" width="8" height="10" fill=${W} fill-opacity="0.55" />
    <rect x="84" y="28" width="10" height="8" rx="3" fill=${W} fill-opacity="0.45" transform="rotate(45 89 32)" />
    <circle cx="60" cy="70" r="38" fill=${W} fill-opacity="0.2" />
    <circle cx="60" cy="70" r="30" fill=${c} />
    ${[0, 90, 180, 270].map((a) => html`<path d="M60 44v6" stroke=${INK} stroke-opacity="0.5" stroke-width="4" stroke-linecap="round" transform=${`rotate(${a} 60 70)`} />`)}
    <path d="M60 70V52" stroke=${INK} stroke-width="5" stroke-linecap="round" />
    <path d="M60 70l11 7" stroke=${INK} stroke-width="5" stroke-linecap="round" />
    <circle cx="60" cy="70" r="5" fill=${INK} />
  `,
};
