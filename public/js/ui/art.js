import { html } from "../lib.js";

const K = "#0c0b16";
const W = "#f4f2ff";
const Y = "#FFD23F";
const R = "#FF5A5F";
const P = "#9B5DE5";
const C = "#4CC9F0";
const G = "#3DDC97";
const O = "#FF9F1C";
const GAP = 9;

const s = (t, a, o = {}) => ({ t, a, ...o });
const circ = (cx, cy, r, fill, o) => s("circle", { cx, cy, r, fill }, o);
const rect = (x, y, w, h, rx, fill, transform, o) => s("rect", { x, y, width: w, height: h, rx, fill, ...(transform ? { transform } : {}) }, o);
const path = (d, fill, o) => s("path", { d, fill }, o);
const line = (d, stroke, sw, o) => s("path", { d, fill: "none", stroke, "stroke-width": sw, "stroke-linecap": "round", "stroke-linejoin": "round" }, { sw, ...o });
const nc = { nc: true };
const at = (sh, transform) => ({ ...sh, a: { ...sh.a, transform } });

function star(cx, cy, ro, ri, n = 5, rot = -90) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const r = i % 2 ? ri : ro;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}

function arcSeg(cx, cy, r1, r2, a0, a1) {
  const p = (r, a) => `${(cx + r * Math.cos((a * Math.PI) / 180)).toFixed(2)} ${(cy + r * Math.sin((a * Math.PI) / 180)).toFixed(2)}`;
  const big = a1 - a0 > 180 ? 1 : 0;
  return `M${p(r2, a0)}A${r2} ${r2} 0 ${big} 1 ${p(r2, a1)}L${p(r1, a1)}A${r1} ${r1} 0 ${big} 0 ${p(r1, a0)}Z`;
}

function pie(cx, cy, r, a0, a1) {
  const p = (a) => `${(cx + r * Math.cos((a * Math.PI) / 180)).toFixed(2)} ${(cy + r * Math.sin((a * Math.PI) / 180)).toFixed(2)}`;
  return `M${cx} ${cy}L${p(a0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${p(a1)}Z`;
}

function mix(a, b, t) {
  const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const [x, y] = [h(a), h(b)];
  return `#${x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, "0")).join("")}`;
}

const Q = (x, y, k = 1) => `M${x - 5 * k} ${y - 6 * k}a${5.5 * k} ${5.5 * k} 0 1 1 ${7.5 * k} ${5.2 * k}c${-1.8 * k} ${0.9 * k} ${-2.5 * k} ${2 * k} ${-2.5 * k} ${4 * k}v${1.4 * k}`;

const ART = {
  imp: () => [
    [
      circ(28, 72, 17, P), circ(23, 70, 2.6, W, nc), circ(33, 70, 2.6, W, nc),
      circ(92, 72, 17, C), circ(87, 70, 2.6, K, nc), circ(97, 70, 2.6, K, nc),
    ],
    [
      path("M43 48C38 42 37 35 39 27c5 4 10 7.5 14 12Z", Y),
      path("M77 48C82 42 83 35 81 27c-5 4-10 7.5-14 12Z", Y),
      circ(60, 64, 26, "#FF4D5E"),
      path("M45 57.5c3.5-3 9-3.4 13 .5-4 3-9.5 3-13-.5Z", W, nc),
      path("M75 57.5c-3.5-3-9-3.4-13 .5 4 3 9.5 3 13-.5Z", W, nc),
      circ(54.5, 58.2, 2.8, K, nc), circ(71, 58.2, 2.8, K, nc),
      line("M44 51l13 3.5M76 51l-13 3.5", K, 4.5, nc),
      path("M48 70c7 7 17 7 24 0-2 8-6.5 11-12 11s-10-3-12-11Z", K, nc),
      path("M53 72.5l2 4 2-3.4ZM67 72.5l-2 4-2-3.4Z", W, nc),
    ],
  ],

  uljez: () => [
    [0, 1, 2].flatMap((r) => [0, 1, 2].flatMap((k) => {
      if (r === 2 && k === 2) return [];
      const x = 32 + k * 26, y = 32 + r * 26;
      return [circ(x, y, 10.5, C), circ(x - 3.6, y - 1, 1.9, K, nc), circ(x + 3.6, y - 1, 1.9, K, nc)];
    })),
    [
      rect(72, 72, 28, 28, 8, "#FFB020", "rotate(16 86 86)"),
      circ(81, 84, 2.6, K, nc), circ(91, 87, 2.6, K, nc),
      line("M82 93.5q5 2.5 9-.5", K, 3, nc),
    ],
  ],

  folirant: () => [
    [
      path("M30 24h36a11 11 0 0 1 11 11v18a11 11 0 0 1-11 11H44L31 74V64h-1a11 11 0 0 1-11-11V35a11 11 0 0 1 11-11Z", Y),
      line("M31 39h32M31 49h20", K, 5.5, nc),
    ],
    [
      path("M54 48h36a11 11 0 0 1 11 11v18a11 11 0 0 1-11 11h-1v10L76 88H54a11 11 0 0 1-11-11V59a11 11 0 0 1 11-11Z", "#4DA3FF"),
      line("M56 63h32M56 73h14", W, 5.5, nc),
      circ(82, 73, 3.4, R, nc),
    ],
  ],

  kobipre: () => [
    [Y, R, C, G].flatMap((col, i) => {
      const t = `rotate(${i * 90} 60 60)`;
      return [at(line("M22 22l14 14", col, 9), t), at(path("M45 31l1 15-15-1Z", col), t)];
    }),
    [
      circ(60, 53, 10, W),
      path("M44 77c0-9 7-14 16-14s16 5 16 14Z", "#7C7CFF"),
    ],
  ],

  odgovori: () => [
    [rect(26, 32, 42, 56, 10, P, "rotate(-16 47 60)")],
    [rect(52, 32, 42, 56, 10, C, "rotate(14 73 60)")],
    [
      rect(38, 26, 44, 62, 11, "#FFE45C"),
      path(star(60, 55, 15, 6.6), R, nc),
      line("M48 77h24", K, 5, nc),
    ],
  ],

  istina: () => [
    [
      rect(17, 38, 30, 44, 9, "#5CE1FF", "rotate(-12 32 60)"),
      at(line("M25 60l5 5 9-10", K, 5, nc), "rotate(-12 32 60)"),
    ],
    [
      rect(45, 32, 30, 44, 9, G),
      line("M53 54l5 5 9-10", K, 5, nc),
    ],
    [
      rect(73, 38, 30, 44, 9, R, "rotate(12 88 60)"),
      at(line("M82 54l12 12M94 54 82 66", W, 5, nc), "rotate(12 88 60)"),
    ],
  ],

  skala: () => [
    [
      path(arcSeg(60, 82, 28, 46, 180, 222), C),
      path(arcSeg(60, 82, 28, 46, 226, 268), P),
      path(arcSeg(60, 82, 28, 46, 272, 314), "#A3E635"),
      path(arcSeg(60, 82, 28, 46, 318, 360), R),
    ],
    [
      line("M60 82L77 55", W, 7),
      circ(60, 82, 10, W),
      circ(60, 82, 4, K, nc),
    ],
  ],

  uskladi: () => [
    [circ(42, 60, 28, P)],
    [circ(78, 60, 28, C)],
    [
      path("M60 39.2A28 28 0 0 1 60 80.8 28 28 0 0 1 60 39.2Z", "#FF8FD8"),
      path(star(60, 60, 9, 2.6, 4), W, nc),
    ],
  ],

  mafija: () => [
    [
      path("M90 16a17 17 0 1 0 14 27 14 14 0 1 1-14-27Z", Y),
      path(star(28, 28, 5, 2, 4), W, nc),
      path(star(40, 16, 3, 1.2, 4), W, nc),
    ],
    [
      path("M36 70C37 54 40 40 50 37c4-1 7 3 10 3s6-4 10-3c10 3 13 17 14 33-8 2.5-16 3.5-24 3.5S44 72.5 36 70Z", "#9D4EDD"),
      path("M14 66c3 10 20 17 46 17s43-7 46-17c-10 4-26 6.5-46 6.5S24 70 14 66Z", "#9D4EDD"),
      path("M37.4 61c7 2.2 14.6 3.2 22.6 3.2s15.6-1 22.6-3.2l.7 7.8c-7 2.4-15 3.4-23.3 3.4s-16.3-1-23.3-3.4Z", R, nc),
      path("M47 94c2.5-3 7.5-3 10 0-2.5 2.6-7.5 2.6-10 0ZM63 94c2.5-3 7.5-3 10 0-2.5 2.6-7.5 2.6-10 0Z", Y, nc),
    ],
  ],

  blef: () => [
    [
      rect(20, 30, 42, 60, 10, R, "rotate(-14 41 60)"),
      at(line("M30 52h22M30 62h14", W, 5, nc), "rotate(-14 41 60)"),
    ],
    [
      rect(58, 30, 42, 60, 10, "#2EE6C5", "rotate(12 79 60)"),
      at(line(Q(79, 58, 1.3), K, 5.5, nc), "rotate(12 79 60)"),
      at(circ(79, 73, 3.4, K, nc), "rotate(12 79 60)"),
    ],
  ],

  bomba: () => [
    [line("M80 42c1-9 7-16 17-19", W, 4.5)],
    [
      rect(65, 40, 20, 14, 4, P, "rotate(40 75 47)"),
      circ(54, 74, 29, "#FF6A2B"),
      line("M37 68a19 19 0 0 1 13-16", W, 5, nc),
    ],
    [
      path(star(101, 20, 11, 4.8, 8), Y),
      circ(101, 20, 3.5, R, nc),
    ],
  ],

  tiktak: () => [
    [
      rect(52, 13, 16, 11, 4, Y),
      rect(85, 28, 12, 10, 3.5, R, "rotate(45 91 33)"),
    ],
    [
      circ(60, 66, 36, "#4ADE80"),
      circ(60, 66, 27, W, nc),
      path(pie(60, 66, 21, -90, 30), "#4ADE80", nc),
      line("M60 66V49M60 66l11 7", K, 5, nc),
      circ(60, 66, 4.5, R, nc),
    ],
  ],

  kosamja: () => [
    [
      circ(60, 78, 25, C),
      circ(51, 81, 3.4, K, nc), circ(69, 81, 3.4, K, nc),
      circ(52.2, 79.6, 1.2, W, nc), circ(70.2, 79.6, 1.2, W, nc),
      circ(60, 92, 3.6, K, nc),
    ],
    [
      rect(37, 24, 46, 36, 10, "#F72585", "rotate(-7 60 42)"),
      at(line(Q(60, 41, 1.35), W, 5.5, nc), "rotate(-7 60 42)"),
      at(circ(60, 52.5, 3.3, W, nc), "rotate(-7 60 42)"),
    ],
    [
      path(star(96, 28, 7, 2.4, 4), Y),
      path(star(22, 48, 5, 1.8, 4), Y),
    ],
  ],

  nacelu: () => [
    [
      circ(60, 80, 24, Y),
      line("M50 82q3-3 6 0M64 82q3-3 6 0", K, 3.6, nc),
      path("M53 90c4 4.5 10 4.5 14 0Z", K, nc),
    ],
    [
      rect(33, 32, 54, 32, 9, G),
      rect(38.5, 37.5, 43, 21, 5, "#1b3b31", null, nc),
      line("M45 45h30M50 52h20", W, 4, nc),
    ],
    [
      line("M20 40c-5 9-5 19 0 28", R, 6),
      path("M14 64l7 9 4-11Z", R, nc),
      line("M100 40c5 9 5 19 0 28", C, 6),
      path("M106 44l-7-9-4 11Z", C, nc),
    ],
  ],

  nikadnisam: () => [
    [rect(30, 60, 58, 44, 17, "#FDBA74")],
    [
      rect(31, 34, 12, 40, 6, Y),
      rect(47, 24, 12, 48, 6, R),
      rect(63, 50, 12, 22, 6, P),
      rect(79, 36, 12, 38, 6, C),
      rect(19, 64, 12, 26, 6, G, "rotate(-38 25 77)"),
    ],
  ],

  ovoilionu: () => [
    [
      path("M60 24A36 36 0 0 0 60 96Z", C),
      line("M48 60H32m6-7-7 7 7 7", K, 5, nc),
    ],
    [
      path("M60 24A36 36 0 0 1 60 96Z", O),
      line("M72 60h16m-6-7 7 7-7 7", K, 5, nc),
    ],
    [
      rect(49, 49, 22, 22, 6, "#F15BB5", "rotate(45 60 60)"),
      circ(60, 60, 3.4, W, nc),
    ],
  ],

  pantomima: () => [
    [
      circ(60, 66, 29, W),
      line("M45 63q5-4 10 0M65 63q5-4 10 0", K, 3.8, nc),
      path("M50 70c2 4 4 6.5 4 9a4 4 0 0 1-8 0c0-2.5 2-5 4-9Z", "#5B8CFF", nc),
      path("M53 80.5c4 3 10 3 14 0-1.5 5-12.5 5-14 0Z", R, nc),
    ],
    [
      path("M31 46c0-13 13-22 29-22s30 7 30 17c0 4-4 6-9 6H38c-4 0-7 0-7-1Z", "#F15BB5"),
      circ(62, 21, 5, "#F15BB5"),
    ],
    [
      path("M60 101 44 93v16ZM60 101l16-8v16Z", Y),
      circ(60, 101, 5, Y),
    ],
  ],

  procena: () => [
    [circ(54, 64, 38, C)],
    [circ(54, 64, 25, P)],
    [circ(54, 64, 12, Y)],
    [
      line("M58 60L92 26", W, 6),
      path("M92 26l2-14 6 8 8 6-14 2Z", R),
    ],
  ],
};

function Shape({ sh, cut }) {
  if (!cut) return html`<${sh.t} ...${sh.a} />`;
  const a = { ...sh.a };
  const stroked = a.stroke && a.stroke !== "none";
  if (a.fill && a.fill !== "none") a.fill = "#000";
  a.stroke = "#000";
  a["stroke-width"] = stroked ? (sh.sw || 0) + GAP : GAP;
  a["stroke-linejoin"] = "round";
  a["stroke-linecap"] = "round";
  return html`<${sh.t} ...${a} />`;
}

function Glyph({ id, layers }) {
  return layers.map((layer, i) => {
    const later = layers.slice(i + 1).flat().filter((sh) => !sh.nc);
    const body = layer.map((sh) => html`<${Shape} sh=${sh} />`);
    if (!later.length) return html`<g>${body}</g>`;
    const mid = `k-${id}-${i}`;
    return html`
      <mask id=${mid} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
        <rect width="120" height="120" fill="#fff" />
        ${later.map((sh) => html`<${Shape} sh=${sh} cut />`)}
      </mask>
      <g mask=${`url(#${mid})`}>${body}</g>`;
  });
}

function Tile({ id, color }) {
  const gid = `t-${id}`;
  return html`
    <defs>
      <radialGradient id=${gid} cx="0.32" cy="0.22" r="0.95">
        <stop offset="0" stop-color=${mix(color, "#241f42", 0.26)} />
        <stop offset="1" stop-color=${mix(color, "#0c0b16", 0.07)} />
      </radialGradient>
    </defs>
    <rect x="4" y="4" width="112" height="112" rx="27" fill=${`url(#${gid})`} />`;
}

export function Art({ id, color = "#9B5DE5", tile = true }) {
  const draw = ART[id];
  return html`<svg viewBox="0 0 120 120" aria-hidden="true">
    ${tile && html`<${Tile} id=${id} color=${color} />`}
    ${draw ? html`<${Glyph} id=${id} layers=${draw()} />` : html`<circle cx="60" cy="60" r="30" fill=${color} />`}
  </svg>`;
}

export function BombArt() {
  return html`<${Art} id="bomba" color="#FF6A2B" tile=${false} />`;
}
