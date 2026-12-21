import { html } from "../lib.js";

const K = "#0c0b16";
const W = "#f4f2ff";
const Y = "#FFD23F";
const R = "#FF5A5F";
const P = "#9B5DE5";
const C = "#4CC9F0";
const G = "#3DDC97";
const O = "#FF9F1C";
const R2 = "#FF4D5E";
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

function figure(cx, base, k, col) {
  return [circ(cx, base - 34 * k, 11 * k, col), path(`M${cx - 19 * k} ${base}a${19 * k} ${19 * k} 0 0 1 ${38 * k} 0Z`, col)];
}

function polar(cx, cy, a, d) {
  const rad = (a * Math.PI) / 180;
  return `${(cx + d * Math.cos(rad)).toFixed(2)} ${(cy + d * Math.sin(rad)).toFixed(2)}`;
}

function horns(cx, cy, r, len, col) {
  const one = (m) => {
    const a = (v) => -90 + m * v;
    return `M${polar(cx, cy, a(58), r * 0.78)}Q${polar(cx, cy, a(78), r + len * 0.5)} ${polar(cx, cy, a(50), r + len)}Q${polar(cx, cy, a(46), r + len * 0.45)} ${polar(cx, cy, a(30), r * 0.78)}Z`;
  };
  return s("path", { d: one(-1) + one(1), fill: col, stroke: col, "stroke-width": 1.5, "stroke-linejoin": "round" }, { sw: 1.5 });
}

function arrow(tx, ty, deg, len, col, half) {
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux;
  const head = half * 2.9, wide = half * 2.3;
  const pt = (back, side) => `${(tx - ux * back + px * side).toFixed(2)} ${(ty - uy * back + py * side).toFixed(2)}`;
  const d = `M${pt(0, 0)}L${pt(head, wide)}L${pt(head, half)}L${pt(len, half)}L${pt(len, -half)}L${pt(head, -half)}L${pt(head, -wide)}Z`;
  return s("path", { d, fill: col, stroke: col, "stroke-width": 3, "stroke-linejoin": "round" }, { sw: 3 });
}

const Q = (x, y, k = 1) => `M${x - 5 * k} ${y - 6 * k}a${5.5 * k} ${5.5 * k} 0 1 1 ${7.5 * k} ${5.2 * k}c${-1.8 * k} ${0.9 * k} ${-2.5 * k} ${2 * k} ${-2.5 * k} ${4 * k}v${1.4 * k}`;

const ART = {
  imp: () => [
    [
      ...figure(71, 103, 1.75, R2),
      horns(71, 43.5, 19.25, 13, R2),
      line("M63 41l7 3M83 41l-7 3", W, 4, nc),
    ],
    [
      ...figure(41, 103, 1.3, C),
      circ(36.5, 58.8, 2.6, K, nc), circ(45.5, 58.8, 2.6, K, nc),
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
    [
      circ(60, 50, 10.5, W),
      path("M42 78a18 15 0 0 1 36 0Z", "#7C7CFF"),
    ],
    [45, 135, 225, 315].map((d, i) => {
      const a = (d * Math.PI) / 180;
      return arrow(60 - 32 * Math.cos(a), 63 - 32 * Math.sin(a), d, 25, [Y, R, C, G][i], 4.5);
    }),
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
      circ(60, 74, 29, C),
      circ(50, 79, 3.4, K, nc), circ(70, 79, 3.4, K, nc),
      circ(51.2, 77.6, 1.2, W, nc), circ(71.2, 77.6, 1.2, W, nc),
      circ(60, 91, 3.6, K, nc),
    ],
    [
      rect(37, 16, 46, 40, 11, "#F72585"),
      line(Q(60, 36.5, 1.3), W, 5.5, nc),
      circ(60, 48, 3.3, W, nc),
    ],
    [
      path(star(20, 34, 6.5, 2.2, 4), Y),
      path(star(100, 34, 6.5, 2.2, 4), Y),
    ],
  ],

  nacelu: () => [
    [
      circ(60, 78, 26, Y),
      line("M47 78q4-4 8 0M65 78q4-4 8 0", K, 3.6, nc),
      path("M51 87c5 6 13 6 18 0Z", K, nc),
    ],
    [
      rect(28, 20, 64, 38, 10, G),
      rect(34, 26, 52, 26, 5, "#1b3b31", null, nc),
      line("M44 35h32M50 43.5h20", W, 4.2, nc),
    ],
    [
      line("M16 28q-6 11 0 22", R, 5.5),
      line("M104 28q6 11 0 22", C, 5.5),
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
      line("M60 98V73", W, 12),
      circ(60, 57, 10, "#F15BB5"),
      arrow(25, 22, 225, 34, C, 6.5),
      arrow(95, 22, 315, 34, O, 6.5),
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
  tabu: () => [
    [
      path("M26 18h56a12 12 0 0 1 12 12v32a12 12 0 0 1-12 12H52L37 86V74H26a12 12 0 0 1-12-12V30a12 12 0 0 1 12-12Z", "#6BF24F"),
      line("M30 37h46M30 52h28", K, 6, nc),
    ],
    [
      circ(86, 84, 20, W),
      s("circle", { cx: 86, cy: 84, r: 20, fill: "none", stroke: R, "stroke-width": 7.5 }, { sw: 7.5 }),
      line("M72.5 97.5l27-27", R, 7.5),
    ],
  ],

  istinaizazov: () => [
    [
      circ(46, 48, 30, "#4A6BFF"),
      line(Q(46, 46, 1.4), W, 6, nc),
      circ(46, 60.5, 3.8, W, nc),
    ],
    [
      circ(80, 80, 27, Y),
      path("M85 60 69 84h11l-4 16 17-25H82Z", K, nc),
    ],
  ],

  spijun: () => [
    [
      path("M60 108C47 92 30 77 30 54a30 30 0 0 1 60 0c0 23-17 38-30 54Z", "#8F6BFF"),
      rect(33, 43, 54, 17, 8.5, K, null, nc),
      circ(48, 51.5, 3.6, W, nc), circ(72, 51.5, 3.6, W, nc),
    ],
  ],

  paranoja: () => [
    [
      path("M14 56Q60 14 106 56 60 98 14 56Z", W),
      circ(60, 56, 17, "#FF3366", nc),
      circ(60, 56, 7.5, K, nc),
      circ(65, 51, 3, W, nc),
    ],
    [
      circ(92, 92, 17, Y),
      circ(92, 92, 10, "#F2B705", nc),
    ],
  ],

  kojenapisao: () => [
    [
      rect(20, 16, 58, 76, 11, W, "rotate(-8 49 54)"),
      at(line("M32 36h32M32 50h32M32 64h18", K, 5.5, nc), "rotate(-8 49 54)"),
    ],
    [
      s("circle", { cx: 79, cy: 78, r: 17, fill: "none", stroke: "#14B8A6", "stroke-width": 8 }, { sw: 8 }),
      line("M92 91l12 12", "#14B8A6", 10),
    ],
  ],

  jednarec: () => [
    [path("M22 16h32a10 10 0 0 1 10 10v16a10 10 0 0 1-10 10H34l-9 8v-8h-3a10 10 0 0 1-10-10V26a10 10 0 0 1 10-10Z", "#7C7CFF")],
    [line("M12 58 64 14", R, 6.5)],
    [
      path("M56 54h40a12 12 0 0 1 12 12v22a12 12 0 0 1-12 12h-2v10l-12-10H56a12 12 0 0 1-12-12V66a12 12 0 0 1 12-12Z", "#E879F9"),
      line("M60 77h32", W, 7, nc),
    ],
  ],

  geografija: () => [
    [
      path("M14 36 42 27v68l-28 9Z", "#D4A72C"),
      path("M42 27l28 9v68l-28-9Z", "#F2C94C"),
      path("M70 36l28-9v68l-28 9Z", "#D4A72C"),
      s("path", { d: "M24 86c8-14 18-6 26-18s16-6 22-14", fill: "none", stroke: K, "stroke-width": 4, "stroke-linecap": "round", "stroke-dasharray": "1 8" }, nc),
    ],
    [
      circ(88, 36, 19, R),
      line("M80.5 45.5 88 26l7.5 19.5M83 39h10", W, 4.6, nc),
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

export function Art({ id, color = "#9B5DE5" }) {
  const draw = ART[id];
  return html`<svg viewBox="0 0 120 120" aria-hidden="true">
    ${draw ? html`<${Glyph} id=${id} layers=${draw()} />` : html`<circle cx="60" cy="60" r="30" fill=${color} />`}
  </svg>`;
}

export function BombArt() {
  return html`<${Art} id="bomba" color="#FF6A2B" />`;
}
