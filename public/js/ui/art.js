import { html } from "../lib.js";

const INK = "#0c0b16";
const W = "#fff";
const S = { stroke: W, "stroke-width": 7, "stroke-linecap": "round", "stroke-linejoin": "round", fill: "none" };
const K = { ...S, stroke: INK };

const ART = {
  imp: () => html`
    <path d="M37 52 31 27l19 13Z M83 52l6-25-19 13Z" fill=${W} />
    <circle cx="60" cy="64" r="26" fill=${W} />
    <path d="M46 58l9 4 M74 58l-9 4" ...${K} stroke-width="6" />
    <path d="M50 74q10 7 20 0" ...${K} stroke-width="5" />
  `,
  uljez: () => html`
    ${[0, 1, 2].flatMap((r) => [0, 1, 2].map((k) => (r === 2 && k === 2 ? null : html`<circle cx=${34 + k * 26} cy=${34 + r * 26} r="8.5" fill=${W} />`)))}
    <rect x="77" y="77" width="16" height="16" rx="4" fill=${INK} transform="rotate(20 85 85)" />
  `,
  folirant: () => html`
    <path d="M36 28h28a10 10 0 0 1 10 10v14a10 10 0 0 1-10 10H45l-11 9v-9.4A10 10 0 0 1 26 52V38a10 10 0 0 1 10-10Z" fill=${W} />
    <path d="M56 50h28a10 10 0 0 1 10 10v14a10 10 0 0 1-8 9.8V93l-11-9H56a10 10 0 0 1-10-10V60a10 10 0 0 1 10-10Z" fill=${INK} />
    <path d="M57 64h26 M57 73h15" ...${S} stroke-width="5" />
  `,
  kobipre: () => html`
    ${[0, 90, 180, 270].map((a) => html`<g transform=${`rotate(${a} 60 60)`}><path d="M28 28l17 17 M45 33v12H33" ...${S} /></g>`)}
    <circle cx="60" cy="60" r="10" fill=${INK} />
  `,
  odgovori: () => html`
    <rect x="35" y="30" width="44" height="60" rx="10" fill=${W} fill-opacity="0.4" transform="rotate(-12 57 60)" />
    <rect x="41" y="28" width="44" height="62" rx="10" fill=${W} transform="rotate(8 63 59)" />
    <path d="M60.0 44.0L64.1 54.3L75.2 55.1L66.7 62.2L69.4 72.9L60.0 67.0L50.6 72.9L53.3 62.2L44.8 55.1L55.9 54.3Z" fill=${INK} transform="rotate(8 63 59) translate(3 0)" />
  `,
  istina: () => html`
    ${[22, 49].map((x) => html`<rect x=${x} y="38" width="22" height="44" rx="7" fill=${W} /><path d=${`M${x + 6} 60l4 4 7-8`} ...${K} stroke-width="4.5" />`)}
    <rect x="76" y="38" width="22" height="44" rx="7" fill=${INK} />
    <path d="M82 54l10 12 M92 54 82 66" ...${S} stroke-width="4.5" />
  `,
  skala: () => html`
    <path d="M28 78a32 32 0 0 1 64 0" ...${S} stroke-width="10" stroke-opacity="0.4" />
    <path d="M78 51.5A32 32 0 0 1 92 78" ...${K} stroke-width="10" />
    <path d="M60 78l17-24" ...${S} />
    <circle cx="60" cy="78" r="8" fill=${W} />
  `,
  uskladi: () => html`
    <circle cx="48" cy="60" r="22" ...${S} stroke-width="6" />
    <circle cx="72" cy="60" r="22" ...${S} stroke-width="6" />
    <path d="M60 41.6A22 22 0 0 1 60 78.4 22 22 0 0 1 60 41.6Z" fill=${W} />
  `,
  mafija: () => html`
    <path d="M22 72c0-6 17-9 38-9s38 3 38 9-17 9-38 9-38-3-38-9Z" fill=${W} />
    <path d="M38 68c2-17 7-28 22-28s20 11 22 28c-6 2-14 3-22 3s-16-1-22-3Z" fill=${W} />
    <path d="M38 61c6 2 14 3 22 3s16-1 22-3l1 7c-7 2-15 3-23 3s-16-1-23-3Z" fill=${INK} />
  `,
  blef: () => html`
    <rect x="30" y="30" width="40" height="58" rx="9" fill=${W} fill-opacity="0.4" transform="rotate(-12 50 59)" />
    <rect x="44" y="28" width="40" height="60" rx="9" fill=${W} transform="rotate(10 64 58)" />
    <path d="M57 50a7.5 7.5 0 1 1 10 7c-2 .8-3 2.2-3 4.4v1.6 M64 72v.1" ...${K} stroke-width="6.5" transform="rotate(10 64 58)" />
  `,
  bomba: () => html`
    <circle cx="54" cy="70" r="25" fill=${INK} />
    <circle cx="46" cy="61" r="6" fill=${W} fill-opacity="0.35" />
    <rect x="61" y="37" width="16" height="13" rx="3" fill=${INK} transform="rotate(40 69 43.5)" />
    <path d="M74 36q7-12 16-9" ...${S} stroke-width="5" />
    <path d="M94 16l2.6 6.4 6.9.5-5.3 4.4 1.7 6.7L94 30.4 88.1 34l1.7-6.7-5.3-4.4 6.9-.5Z" fill=${W} />
  `,
  procena: () => html`
    <circle cx="56" cy="64" r="30" fill=${W} fill-opacity="0.35" />
    <circle cx="56" cy="64" r="20" fill=${W} />
    <circle cx="56" cy="64" r="9" fill=${INK} />
    <path d="M57 63 91 29" ...${K} stroke-width="6" />
    <path d="M84 24v12h12" ...${S} stroke-width="6" />
  `,
  ovoilionu: () => html`
    <rect x="56" y="28" width="8" height="66" rx="4" fill=${W} />
    <path d="M58 36H34l-9 9 9 9h24Z" fill=${W} />
    <path d="M62 60h24l9 9-9 9H62Z" fill=${INK} />
  `,
  nikadnisam: () => html`
    <rect x="38" y="30" width="11" height="40" rx="5.5" fill=${W} />
    <rect x="51" y="24" width="11" height="44" rx="5.5" fill=${W} />
    <rect x="64" y="46" width="11" height="24" rx="5.5" fill=${INK} />
    <rect x="77" y="36" width="11" height="34" rx="5.5" fill=${W} />
    <rect x="22" y="56" width="11" height="28" rx="5.5" fill=${W} transform="rotate(-38 27.5 70)" />
    <rect x="36" y="56" width="52" height="40" rx="16" fill=${W} />
  `,
  tiktak: () => html`
    <rect x="53" y="22" width="14" height="10" rx="3" fill=${W} />
    <rect x="82" y="36" width="10" height="8" rx="3" fill=${W} transform="rotate(45 87 40)" />
    <circle cx="60" cy="66" r="30" fill=${W} />
    <circle cx="60" cy="66" r="21" fill=${INK} />
    <path d="M60 66V51 M60 66l9 6" ...${S} stroke-width="5" />
  `,
  kosamja: () => html`
    <circle cx="60" cy="76" r="24" fill=${W} />
    <circle cx="51" cy="80" r="3.2" fill=${INK} /><circle cx="69" cy="80" r="3.2" fill=${INK} />
    <rect x="42" y="26" width="36" height="30" rx="8" fill=${INK} transform="rotate(-8 60 41)" />
    <path d="M54.5 37a5.5 5.5 0 1 1 7.5 5.1c-1.4.6-2 1.6-2 3.1v.8 M60 51v.1" ...${S} stroke-width="4.5" transform="rotate(-8 60 41)" />
  `,
  nacelu: () => html`
    <circle cx="60" cy="78" r="22" fill=${W} />
    <circle cx="52" cy="82" r="3" fill=${INK} /><circle cx="68" cy="82" r="3" fill=${INK} />
    <rect x="36" y="36" width="48" height="24" rx="7" fill=${INK} />
    <rect x="42" y="41" width="36" height="14" rx="3.5" fill=${W} fill-opacity="0.85" />
    <path d="M27 38q-7 12 0 24 M93 38q7 12 0 24" ...${S} stroke-width="5" stroke-opacity="0.6" />
  `,
  pantomima: () => html`
    <circle cx="64" cy="30" r="9" fill=${W} />
    <path d="M61 42 56 70 M58 50 40 40 M58 50l20 8 6-14 M56 70 45 92 M56 70l16 20" ...${S} />
    <path d="M24 46h8 M22 58h10 M88 72h8" ...${S} stroke-width="5" stroke-opacity="0.55" />
  `,
};

function Tile({ color, children }) {
  return html`<svg viewBox="0 0 120 120" aria-hidden="true" class="tile-art">
    <defs>
      <linearGradient id="tile-hi" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0.3" />
        <stop offset="0.5" stop-color="#fff" stop-opacity="0" />
        <stop offset="1" stop-color="#000" stop-opacity="0.22" />
      </linearGradient>
    </defs>
    <rect x="6" y="6" width="108" height="108" rx="30" fill=${color} />
    <rect x="6" y="6" width="108" height="108" rx="30" fill="url(#tile-hi)" />
    ${children}
  </svg>`;
}

export function Art({ id, color }) {
  const draw = ART[id];
  return html`<${Tile} color=${color}>${draw ? draw() : html`<circle cx="60" cy="60" r="20" fill=${W} />`}</${Tile}>`;
}

export function BombArt({ color = "#FF6A2B" }) {
  return html`<svg viewBox="0 0 120 120" aria-hidden="true">${BOMB(color)}</svg>`;
}

const BOMB = (c) => html`
    <circle cx="54" cy="70" r="32" fill=${W} fill-opacity="0.92" />
    <circle cx="54" cy="70" r="32" fill=${INK} fill-opacity="0.82" />
    <circle cx="43" cy="60" r="8" fill=${W} fill-opacity="0.3" />
    <rect x="62" y="32" width="18" height="14" rx="3" fill=${W} fill-opacity="0.5" transform="rotate(40 71 39)" />
    <path d="M76 32q8-14 20-10" stroke=${W} stroke-opacity="0.7" stroke-width="4" fill="none" stroke-linecap="round" />
    <path d="M98 12l3 8 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z" fill=${c} />
  `;
