import { html, useRef } from "../lib.js";

const CREAM = "#FFF8EC";
const INK = "#16122a";
const YEL = "#FFD23F";
const RED = "#FF4D5E";
const GAP = 7;

export function HeartArrow() {
  return html`<svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M32 55C15 43 7 33 7 22.5A13.5 13.5 0 0 1 32 15.5A13.5 13.5 0 0 1 57 22.5C57 33 49 43 32 55Z" fill=${RED} />
    <path d="M15 23c.6-4 3.2-6.4 7-6.8" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4.5" stroke-linecap="round" />
    <path d="M9 48L52 17" fill="none" stroke=${CREAM} stroke-width="5" stroke-linecap="round" />
    <path d="M43.5 14.5L58.5 12L53 26.5Z" fill=${YEL} stroke=${YEL} stroke-width="3" stroke-linejoin="round" />
    <path d="M4 44.5L13 45L15.5 53.5" fill="none" stroke=${CREAM} stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>`;
}

export const TILE = {
  imp: ["#FF6B6B", "#E02442"],
  uljez: ["#FFC23D", "#F47B0B"],
  folirant: ["#55C2FF", "#1F7AE8"],
  mafija: ["#B07CFF", "#6A2CDB"],
  blef: ["#35E0C0", "#0B958A"],
  tiktak: ["#62E08D", "#16A34A"],
  spijun: ["#6F7DFF", "#3A3FD1"],
  kobipre: ["#FFC93C", "#F08200"],
  odgovori: ["#FF72A6", "#E0306B"],
  istina: ["#4FD7FF", "#168CD6"],
  nikadnisam: ["#FFA84D", "#F2621A"],
  ovoilionu: ["#FF79CB", "#D22D8E"],
  istinaizazov: ["#5F7DFF", "#2D3EDB"],
  paranoja: ["#FF5D7B", "#CF1B4B"],
  kojenapisao: ["#2ED8C3", "#0A8A80"],
  skala: ["#A9E63B", "#4F9E10"],
  procena: ["#FF8A5C", "#E5402A"],
  kosamja: ["#FF5FC6", "#BE168A"],
  uskladi: ["#6E8EFF", "#3A4FE0"],
  jednarec: ["#DB7BFF", "#9A35DE"],
  geografija: ["#42DB98", "#0E9466"],
  bomba: ["#FF8A3D", "#EC4616"],
  nacelu: ["#4BE09B", "#109B63"],
  pantomima: ["#5DB8FF", "#2B6FEF"],
  tabu: ["#A07BFF", "#6334E0"],
  pevaj: ["#FF6FB7", "#D52B83"],
  imitacija: ["#FFB648", "#EE7410"],
  petsekundi: ["#FF5D6E", "#D61C45"],
};

const FALLBACK = ["#8A8AA8", "#4A4A66"];

const s = (t, a, o = {}) => ({ t, a, ...o });
const circ = (cx, cy, r, fill, o) => s("circle", { cx, cy, r, fill }, o);
const ell = (cx, cy, rx, ry, fill, transform, o) => s("ellipse", { cx, cy, rx, ry, fill, ...(transform ? { transform } : {}) }, o);
const rect = (x, y, w, h, rx, fill, transform, o) => s("rect", { x, y, width: w, height: h, rx, fill, ...(transform ? { transform } : {}) }, o);
const path = (d, fill, o) => s("path", { d, fill }, o);
const line = (d, stroke, sw, o) => s("path", { d, fill: "none", stroke, "stroke-width": sw, "stroke-linecap": "round", "stroke-linejoin": "round" }, { sw, ...o });
const nc = { nc: true };
const at = (sh, transform) => ({ ...sh, a: { ...sh.a, transform } });
const rot = (deg, x, y) => `rotate(${deg} ${x} ${y})`;

function star(cx, cy, ro, ri, n = 5, r0 = -90) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = ((r0 + (i * 180) / n) * Math.PI) / 180;
    const r = i % 2 ? ri : ro;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}

const pt = (cx, cy, r, a) => `${(cx + r * Math.cos((a * Math.PI) / 180)).toFixed(2)} ${(cy + r * Math.sin((a * Math.PI) / 180)).toFixed(2)}`;

function ring(cx, cy, r1, r2, a0, a1) {
  const big = a1 - a0 > 180 ? 1 : 0;
  return `M${pt(cx, cy, r2, a0)}A${r2} ${r2} 0 ${big} 1 ${pt(cx, cy, r2, a1)}L${pt(cx, cy, r1, a1)}A${r1} ${r1} 0 ${big} 0 ${pt(cx, cy, r1, a0)}Z`;
}

function pie(cx, cy, r, a0, a1) {
  return `M${cx} ${cy}L${pt(cx, cy, r, a0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${pt(cx, cy, r, a1)}Z`;
}

function arrow(tx, ty, deg, len, col, half, o) {
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux;
  const head = half * 2.6, wide = half * 2.3;
  const p = (back, side) => `${(tx - ux * back + px * side).toFixed(2)} ${(ty - uy * back + py * side).toFixed(2)}`;
  const d = `M${p(0, 0)}L${p(head, wide)}L${p(head, half)}L${p(len, half)}L${p(len, -half)}L${p(head, -half)}L${p(head, -wide)}Z`;
  return s("path", { d, fill: col, stroke: col, "stroke-width": 4, "stroke-linejoin": "round" }, { sw: 4, ...o });
}

function qmark(cx, cy, k, col) {
  const hook = `M${cx - 9 * k} ${cy - 9 * k}a${9.5 * k} ${9.5 * k} 0 1 1 ${13 * k} ${8.8 * k}c${-3 * k} ${1.6 * k} ${-4 * k} ${3.4 * k} ${-4 * k} ${6.4 * k}v${1 * k}`;
  return [line(hook, col, 7.5 * k, nc), circ(cx, cy + 17 * k, 4.4 * k, col, nc)];
}

function bubble(x, y, w, h, r, tail, col, o) {
  const [tx, side] = tail;
  const b = y + h;
  const d = side === "l"
    ? `M${x + r} ${y}H${x + w - r}a${r} ${r} 0 0 1 ${r} ${r}V${b - r}a${r} ${r} 0 0 1 ${-r} ${r}H${tx + 16}L${tx} ${b + 13}V${b}H${x + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${y + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`
    : `M${x + r} ${y}H${x + w - r}a${r} ${r} 0 0 1 ${r} ${r}V${b - r}a${r} ${r} 0 0 1 ${-r} ${r}H${tx}V${b + 13}L${tx - 16} ${b}H${x + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${y + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  return path(d, col, o);
}

const bombParts = (body, cap, shine) => [
  [line("M76 40c2-9 8-15 17-17", CREAM, 7)],
  [
    rect(62, 34, 20, 15, 5, cap, rot(40, 72, 41.5)),
    circ(54, 70, 28, body),
    line("M38 64a17 17 0 0 1 11-13", shine, 7, nc),
  ],
  [path(star(95, 22, 12, 5, 8), YEL)],
];

const ART = {
  imp: () => [
    [
      path("M38 56C27 49 22 36 26 20c5 10 15 15 28 20Z", CREAM),
      path("M82 56C93 49 98 36 94 20c-5 10-15 15-28 20Z", CREAM),
    ],
    [
      circ(60, 66, 30, CREAM),
      path("M40 57l16 7c-1 6-5 9-9 8-5-1-8-7-7-15Z", INK, nc),
      path("M80 57l-16 7c1 6 5 9 9 8 5-1 8-7 7-15Z", INK, nc),
      path("M42 77c9 4 27 4 36 0-4 11-11 16-18 16s-14-5-18-16Z", INK, nc),
      path("M53 80.5h6l-3 6Z", CREAM, nc),
    ],
  ],

  uljez: () => [
    [
      ...[[41, 41], [79, 41], [41, 79]].flatMap(([x, y]) => [
        circ(x, y, 16, CREAM),
        circ(x - 5.5, y - 1, 3, INK, nc),
        circ(x + 5.5, y - 1, 3, INK, nc),
      ]),
    ],
    [
      circ(79, 79, 16, INK),
      circ(80, 77, 3.4, CREAM, nc),
      circ(91, 77, 3.4, CREAM, nc),
    ],
  ],

  folirant: () => [
    [
      circ(56, 64, 32, CREAM),
      ell(48, 60, 4, 5.5, INK, null, nc),
      ell(66, 60, 4, 5.5, INK, null, nc),
      line("M44 47.5l9-3M70 46l-8-4", INK, 5.5, nc),
      line("M45 79c5-3 9 2 14-1s9-2 12 1", INK, 6, nc),
    ],
    [path("M92 28c6 9 9 14 9 19a9 9 0 0 1-18 0c0-5 3-10 9-19Z", "#BDF2FF")],
  ],

  mafija: () => [
    [
      path("M35 66C35 47 39 34 50 31c4-1 7 4 10 4s6-5 10-4c11 3 15 16 15 35Z", CREAM),
      path("M35.6 54c16 4 33 4 48.8 0L85 65c-16 4-34 4-50 0Z", RED, nc),
    ],
    [path("M15 64c4 12 21 18 45 18s41-6 45-18c-13 5-28 7-45 7s-32-2-45-7Z", CREAM)],
  ].map((layer) => layer.map((sh) => at(sh, "translate(60 62) scale(1.12) translate(-60 -56)"))),

  blef: () => [
    [
      rect(24, 30, 42, 60, 10, RED, rot(-15, 45, 60)),
    ],
    [
      rect(50, 30, 42, 60, 10, CREAM, rot(10, 71, 60)),
      ...qmark(72, 56, 1.05, INK).map((sh) => at(sh, rot(10, 71, 60))),
    ],
  ],

  tiktak: () => [
    [
      rect(51, 14, 18, 12, 5, CREAM),
      rect(83, 27, 14, 11, 4.5, CREAM, rot(45, 90, 32.5)),
    ],
    [
      circ(60, 66, 33, CREAM),
      path(pie(60, 66, 23, -90, 40), RED, nc),
      line("M60 66V46", INK, 7, nc),
      circ(60, 66, 6, INK, nc),
    ],
  ],

  spijun: () => [
    [
      path("M34 47c0-14 11-22 26-22s26 8 26 22Z", CREAM),
      rect(20, 46, 80, 11, 5.5, CREAM),
    ],
    [
      path("M18 72c0-8 6-12 14-12h56c8 0 14 4 14 12 0 10-8 18-19 18-8 0-13-4-16-9h-14c-3 5-8 9-16 9-11 0-19-8-19-18Z", INK),
      line("M28 70c1-3 4-4 8-4", CREAM, 4.5, nc),
      line("M72 70c1-3 4-4 8-4", CREAM, 4.5, nc),
    ],
  ],

  kobipre: () => [
    [
      path("M46 44h47.5a8.5 8.5 0 0 1 0 17H74v12a17 17 0 0 1-17 17H45a17 17 0 0 1-17-17V61a17 17 0 0 1 17-17Z", CREAM),
      line("M57 67h11M56 79h10", INK, 5.5, nc),
    ],
    [rect(14, 52, 16, 36, 6, RED)],
  ].map((layer) => layer.map((sh) => at(sh, "translate(62 60) scale(1.1) rotate(-18) translate(-58 -66)"))),

  odgovori: () => [
    [path("M38 36l3-20 10 10 9-13 9 13 10-10 3 20Z", YEL)],
    [
      bubble(22, 42, 76, 46, 15, [40, "l"], CREAM),
      line("M37 59h46M37 72h28", INK, 7, nc),
    ],
  ],

  istina: () => [
    [
      rect(18, 38, 30, 44, 9, CREAM, rot(-14, 33, 60)),
      at(line("M26 60l5 5 9-10", INK, 6.5, nc), rot(-14, 33, 60)),
    ],
    [
      rect(72, 38, 30, 44, 9, RED, rot(14, 87, 60)),
      at(line("M81 54l12 12M93 54 81 66", CREAM, 6.5, nc), rot(14, 87, 60)),
    ],
    [
      rect(44, 32, 32, 48, 10, CREAM),
      line("M52 56l6 6 10-11", INK, 6.5, nc),
    ],
  ],

  nikadnisam: () => [
    [rect(36, 56, 52, 44, 18, CREAM)],
    [
      rect(37, 28, 13, 40, 6.5, CREAM),
      rect(53, 20, 13, 48, 6.5, CREAM),
      rect(69, 48, 13, 20, 6.5, YEL),
      rect(85, 36, 13, 34, 6.5, CREAM),
    ],
    [rect(21, 58, 14, 34, 7, CREAM, rot(-36, 28, 75))],
  ],

  ovoilionu: () => [
    [
      line("M60 100V64", CREAM, 14),
      arrow(28, 26, 225, 42, CREAM, 7),
    ],
    [arrow(92, 26, 315, 42, YEL, 7)],
  ],

  istinaizazov: () => [
    [
      path(ring(60, 61, 39, 48, 150, 192), CREAM),
      path(`M${pt(60, 61, 43.5, 210)}L${pt(60, 61, 31, 190)}L${pt(60, 61, 56, 190)}Z`, CREAM),
      path(ring(60, 61, 39, 48, 330, 372), CREAM),
      path(`M${pt(60, 61, 43.5, 30)}L${pt(60, 61, 31, 10)}L${pt(60, 61, 56, 10)}Z`, CREAM),
    ],
    [
      ...[
        rect(45, 52, 32, 44, 13, CREAM),
        rect(54, 30, 14, 26, 6, CREAM),
        rect(52, 21, 18, 12, 4.5, RED),
        rect(45, 64, 32, 13, 0, INK, null, nc),
      ].map((sh) => at(sh, `${rot(-40, 61, 61)} translate(0 -2)`)),
    ],
  ],

  paranoja: () => [
    [
      line("M46 52c0-16 11-26 25-26s23 11 23 25c0 12-8 17-13 22-5 6-4 14-11 19-7 4-14 1-16-5", CREAM, 13),
      line("M64 52c0-6 3-9 8-9s8 4 8 8c0 5-4 7-7 10", CREAM, 9),
    ],
    [
      line("M31 50c-4 7-4 14 0 21", YEL, 8),
      line("M18 42c-7 12-7 26 0 38", YEL, 8),
    ],
  ],

  kojenapisao: () => [
    [
      rect(22, 20, 58, 76, 13, CREAM, rot(-8, 51, 58)),
      ...qmark(50, 50, 1.25, INK).map((sh) => at(sh, rot(-8, 51, 58))),
    ],
    [
      ...[
        rect(58, 66, 46, 17, 4, YEL),
        path("M58 66l-15 8.5 15 8.5Z", CREAM),
        path("M48 71.2l-5 2.8 5 2.8Z", INK, nc),
        rect(97, 66, 9, 17, 3.5, "#FF7B9B", null, nc),
      ].map((sh) => at(sh, rot(-40, 74, 74.5))),
    ],
  ],

  skala: () => [
    [
      path(ring(60, 78, 26, 44, 180, 223), CREAM),
      path(ring(60, 78, 26, 44, 227, 268), CREAM),
      path(ring(60, 78, 26, 44, 272, 313), INK),
      path(ring(60, 78, 26, 44, 317, 360), CREAM),
    ],
    [
      line("M60 78L82 44", CREAM, 9),
      circ(60, 78, 11, CREAM),
      circ(60, 78, 4.5, INK, nc),
    ],
  ],

  procena: () => [
    [
      s("circle", { cx: 54, cy: 66, r: 30, fill: "none", stroke: CREAM, "stroke-width": 11 }, { sw: 11 }),
      circ(54, 66, 15, CREAM),
      circ(54, 66, 7, RED, nc),
    ],
    [
      ...[
        rect(54, 62, 36, 8, 4, CREAM),
        path("M80 66l12-13h11l-9 13 9 13H92Z", YEL),
      ].map((sh) => at(sh, rot(-45, 54, 66))),
    ],
  ],

  kosamja: () => [
    [path("M26 102c0-18 15-30 34-30s34 12 34 30Z", CREAM)],
    [circ(60, 54, 24, CREAM)],
    [
      rect(43, 22, 34, 30, 7, YEL, rot(-8, 60, 37)),
      ...qmark(60, 35, 0.6, INK).map((sh) => at(sh, rot(-8, 60, 37))),
    ],
  ],

  nacelu: () => [
    [
      path("M22 130V108c0-22 17-38 38-38s38 16 38 38v22Z", CREAM),
      line("M44 96q5-5 10 0M66 96q5-5 10 0", INK, 5.5, nc),
    ],
    [
      ...[
        rect(23, 22, 74, 38, 11, INK),
        rect(31, 29, 58, 24, 5, YEL, null, nc),
        line("M42 41h36", INK, 6, nc),
      ].map((sh) => at(sh, `translate(0 10) ${rot(-9, 60, 41)}`)),
    ],
  ],

  pantomima: () => [
    [
      circ(60, 68, 29, CREAM),
      ell(49, 66, 4.5, 6.5, INK, null, nc),
      ell(71, 66, 4.5, 6.5, INK, null, nc),
      line("M42 54q7-5 14 0M64 54q7-5 14 0", INK, 5, nc),
      path("M71 76c3 4 4.5 6.5 4.5 8.5a4.5 4.5 0 0 1-9 0c0-2 1.5-4.5 4.5-8.5Z", INK, nc),
      ell(57, 86, 5, 4, INK, null, nc),
    ],
    [
      path("M30 42c2-12 15-19 31-18 16 1 27 8 28 16 1 5-4 7-10 7H40c-7 0-11-1-10-5Z", RED),
      circ(64, 21, 5.5, RED),
    ],
  ],

  bomba: () => bombParts(INK, INK, CREAM),

  tabu: () => [
    [
      bubble(16, 24, 72, 50, 16, [34, "l"], CREAM),
      line("M31 43h42M31 56h26", INK, 7, nc),
    ],
    [
      circ(84, 80, 21, CREAM),
      s("circle", { cx: 84, cy: 80, r: 17, fill: "none", stroke: RED, "stroke-width": 8 }, { sw: 8, ...nc }),
      line("M72.5 91.5l23-23", RED, 8, nc),
    ],
  ],

  uskladi: () => [
    [circ(44, 60, 28, CREAM)],
    [circ(76, 60, 28, CREAM)],
    [
      path("M60 37a28 28 0 0 1 0 46 28 28 0 0 1 0-46Z", YEL),
    ],
  ],

  jednarec: () => [
    [rect(30, 30, 54, 70, 13, CREAM, rot(8, 57, 65))],
    [
      rect(36, 20, 54, 70, 13, CREAM),
      line("M57 41l9-6v40", INK, 10, nc),
    ],
  ],

  geografija: () => [
    [ell(60, 99, 22, 7, YEL)],
    [
      path("M60 99C48 85 29 70 29 49a31 31 0 0 1 62 0c0 21-19 36-31 50Z", CREAM),
      line("M47 62l13-29 13 29M51.5 53h17", INK, 7.5, nc),
    ],
  ],

  pevaj: () => [
    [
      path("M46 34l46-12v14l-46 12Z", CREAM),
      rect(42, 34, 10, 50, 5, CREAM),
      rect(82, 24, 10, 50, 5, CREAM),
    ],
    [
      ell(38, 84, 14, 11, CREAM, rot(-22, 38, 84)),
      ell(78, 74, 14, 11, CREAM, rot(-22, 78, 74)),
    ],
    [path(star(28, 36, 8, 3, 4), YEL)],
  ],

  imitacija: () => [
    [
      circ(60, 62, 34, CREAM),
      circ(46, 52, 10, INK, nc),
      circ(74, 52, 10, INK, nc),
      circ(46, 52, 5, CREAM, nc),
      circ(74, 52, 5, CREAM, nc),
      line("M54 52h12", INK, 5, nc),
    ],
    [
      path("M60 78c-6-8-18-8-24-2-4 4-10 4-14 0 2 10 12 14 22 12 7-1 12-5 16-10 4 5 9 9 16 10 10 2 20-2 22-12-4 4-10 4-14 0-6-6-18-6-24 2Z", INK),
      ell(60, 68, 8, 7, RED, null, nc),
    ],
  ],

  petsekundi: () => [
    [line("M79 30H52l-4 25c4-3 9-4 14-4 11 0 19 8 19 19 0 12-9 20-20 20-8 0-15-4-18-11", CREAM, 14)],
    [path("M34 18 20 44h11l-5 20 19-29H34l6-17Z", YEL)],
  ],
};

const SQUIRCLE = (() => {
  const n = 5;
  const pts = [];
  for (let i = 0; i < 128; i++) {
    const t = (i / 128) * Math.PI * 2;
    const c = Math.cos(t), sn = Math.sin(t);
    const x = 60 + 60 * Math.sign(c) * Math.abs(c) ** (2 / n);
    const y = 60 + 60 * Math.sign(sn) * Math.abs(sn) ** (2 / n);
    pts.push(`${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
})();

function Shape({ sh, cut, shade }) {
  const a = { ...sh.a };
  const stroked = a.stroke && a.stroke !== "none";
  if (shade) {
    if (a.fill && a.fill !== "none") a.fill = "#000";
    if (stroked) a.stroke = "#000";
    return html`<${sh.t} ...${a} />`;
  }
  if (!cut) return html`<${sh.t} ...${sh.a} />`;
  if (a.fill && a.fill !== "none") a.fill = "#000";
  a.stroke = "#000";
  a["stroke-width"] = stroked ? (sh.sw || 0) + GAP : GAP;
  a["stroke-linejoin"] = "round";
  a["stroke-linecap"] = "round";
  return html`<${sh.t} ...${a} />`;
}

function Glyph({ uid, layers, shadow }) {
  const masks = layers.map((_, i) => {
    const later = layers.slice(i + 1).flat().filter((sh) => !sh.nc);
    return later.length ? { id: `${uid}m${i}`, later } : null;
  });
  const wrap = (i, body) => (masks[i] ? html`<g mask=${`url(#${masks[i].id})`}>${body}</g>` : html`<g>${body}</g>`);
  return html`
    <defs>
      ${masks.map((m) => m && html`<mask id=${m.id} maskUnits="userSpaceOnUse" x="-20" y="-20" width="160" height="160">
        <rect x="-20" y="-20" width="160" height="160" fill="#fff" />
        ${m.later.map((sh) => html`<${Shape} sh=${sh} cut />`)}
      </mask>`)}
    </defs>
    ${shadow && html`<g opacity="0.2" transform="translate(0 3)">
      ${layers.map((layer, i) => wrap(i, layer.filter((sh) => !sh.nc).map((sh) => html`<${Shape} sh=${sh} shade />`)))}
    </g>`}
    ${layers.map((layer, i) => wrap(i, layer.map((sh) => html`<${Shape} sh=${sh} />`)))}`;
}

let seq = 0;
function useUid() {
  const r = useRef("");
  if (!r.current) r.current = `gi${(++seq).toString(36)}`;
  return r.current;
}

function fallbackLayers() {
  return [[circ(60, 60, 26, CREAM), circ(60, 60, 10, INK, nc)]];
}

export function GameIcon({ id, size = 64, flat = false }) {
  const uid = useUid();
  const [top, bottom] = TILE[id] ?? FALLBACK;
  const draw = ART[id] ?? fallbackLayers;
  return html`<svg viewBox="0 0 120 120" width=${size} height=${size} aria-hidden="true" class="game-icon">
    <defs>
      <linearGradient id=${`${uid}t`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color=${top} />
        <stop offset="1" stop-color=${bottom} />
      </linearGradient>
      ${!flat && html`<radialGradient id=${`${uid}g`} cx="0.5" cy="-0.08" r="0.62" fx="0.42" fy="-0.04">
        <stop offset="0" stop-color="#fff" stop-opacity="0.42" />
        <stop offset="0.55" stop-color="#fff" stop-opacity="0.12" />
        <stop offset="1" stop-color="#fff" stop-opacity="0" />
      </radialGradient>`}
      ${!flat && html`<linearGradient id=${`${uid}b`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0.6" stop-color="#000" stop-opacity="0" />
        <stop offset="1" stop-color="#000" stop-opacity="0.14" />
      </linearGradient>`}
    </defs>
    <path d=${SQUIRCLE} fill=${`url(#${uid}t)`} />
    ${!flat && html`<path d=${SQUIRCLE} fill=${`url(#${uid}b)`} />`}
    ${!flat && html`<path d=${SQUIRCLE} fill=${`url(#${uid}g)`} />`}
    <clipPath id=${`${uid}c`}><path d=${SQUIRCLE} /></clipPath>
    <g clip-path=${`url(#${uid}c)`}><${Glyph} uid=${uid} layers=${draw()} shadow=${!flat} /></g>
  </svg>`;
}

export function Art({ id }) {
  return html`<${GameIcon} id=${id} size="100%" />`;
}

export function BombArt() {
  const uid = useUid();
  return html`<svg viewBox="0 0 120 120" aria-hidden="true">
    <${Glyph} uid=${uid} layers=${bombParts("#FF6A2B", "#9B5DE5", CREAM)} />
  </svg>`;
}
