import { html } from "../lib.js";

const INK = "#0c0b16";
const W = "#f4f2ff";

export const ART_G1 = {
  procena: (c) => html`
    <circle cx="54" cy="66" r="42" fill=${W} fill-opacity="0.14" />
    <circle cx="54" cy="66" r="29" fill=${W} fill-opacity="0.22" />
    <circle cx="54" cy="66" r="16" fill=${c} />
    <circle cx="54" cy="66" r="5" fill=${INK} />
    <path d="M60 60L96 24" stroke=${W} stroke-width="5" stroke-linecap="round" />
    <path d="M96 24l3-13M96 24l13-3" stroke=${c} stroke-width="5" stroke-linecap="round" />
    <path d="M89 31l3-11M89 31l11-3" stroke=${c} stroke-width="5" stroke-linecap="round" />
  `,
  ovoilionu: (c) => html`
    <rect x="56" y="24" width="8" height="84" rx="4" fill=${W} fill-opacity="0.3" />
    <path d="M54 28H24L10 41l14 13h30Z" fill=${W} fill-opacity="0.22" />
    <path d="M66 54h30l14 13-14 13H66Z" fill=${c} />
    <path d="M26 41h20" stroke=${W} stroke-opacity="0.55" stroke-width="5" stroke-linecap="round" />
    <path d="M74 67h20" stroke=${INK} stroke-width="5" stroke-linecap="round" />
    <circle cx="60" cy="20" r="6" fill=${W} fill-opacity="0.5" />
  `,
  nikadnisam: (c) => html`
    <circle cx="102" cy="24" r="12" fill=${W} fill-opacity="0.2" />
    <path d="M96 24h12" stroke=${W} stroke-width="4" stroke-linecap="round" />
    <rect x="27" y="56" width="12" height="34" rx="6" fill=${c} transform="rotate(-38 33 86)" />
    <rect x="36" y="32" width="12" height="40" rx="6" fill=${c} />
    <rect x="50" y="22" width="12" height="50" rx="6" fill=${c} />
    <rect x="64" y="52" width="12" height="20" rx="6" fill=${c} />
    <rect x="78" y="38" width="11" height="34" rx="5.5" fill=${c} />
    <rect x="34" y="58" width="56" height="46" rx="17" fill=${c} />
    <path d="M67 60h6" stroke=${INK} stroke-opacity="0.4" stroke-width="3" stroke-linecap="round" />
  `,
};
