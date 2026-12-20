import { html } from "../lib.js";

const P = {
  gear: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z M19.4 13.5a7.7 7.7 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.6 7.6 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.7 7.7 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 2.6-1.5l2.4 1 2-3.4Z",
  back: "M15 5l-7 7 7 7",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7 M16 3.5a4 4 0 0 1 0 7.5 M22 21c0-3.3-2-6-5-6.8",
  up: "M12 19V5 M5 12l7-7 7 7",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  copy: "M9 9h11v11H9z M5 15H4V4h11v1",
  qr: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2v2h-2z M18 14h2v2h-2z M14 18h2v2h-2z M18 18h2v2h-2z",
  share: "M12 3v12 M7 8l5-5 5 5 M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6",
  trophy: "M7 4h10v5a5 5 0 0 1-10 0V4Z M7 6H4v1a4 4 0 0 0 4 4 M17 6h3v1a4 4 0 0 1-4 4 M12 14v4 M8 21h8 M9 18h6",
  play: "M8 5.5v13l11-6.5-11-6.5Z",
  crown: "M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8Z",
  edit: "M4 20h4L19 9l-4-4L4 16v4Z M13.5 6.5l4 4",
  trash: "M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3",
  door: "M14 4h5v16h-5 M10 8l-4 4 4 4 M6 12h11",
  skip: "M6 6l7 6-7 6V6Z M17 6v12",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  hand: "M8 13V5.5a1.5 1.5 0 0 1 3 0V11 M11 10V4a1.5 1.5 0 0 1 3 0v6 M14 10V5.5a1.5 1.5 0 0 1 3 0V13 M17 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.6-2.8L3.6 14.6a1.6 1.6 0 0 1 2.4-2l2 2",
  wifi: "M2 8.5a15 15 0 0 1 20 0 M5.5 12a10 10 0 0 1 13 0 M9 15.5a5 5 0 0 1 6 0 M12 19h.01",
  phone: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z M11 18h2",
  palette: "M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-1-.8-1.4-.8-2.3 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3Z M7.5 11.5h.01 M10 7.5h.01 M15 7.5h.01",
  sort: "M8 19V5 M4 9l4-4 4 4 M16 5v14 M12 15l4 4 4-4",
  filter: "M4 7h16 M7 12h10 M10 17h4",
  list: "M8 6h12 M8 12h12 M8 18h12 M4 6h.01 M4 12h.01 M4 18h.01",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z",
  sad: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M8.5 16c1-1.2 2.2-1.8 3.5-1.8s2.5.6 3.5 1.8 M9 10h.01 M15 10h.01",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z M20 20l-4.2-4.2",
  star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9-4.3-4.1 5.9-.8L12 3.5Z",
  mask: "M4 6c3 1.2 13 1.2 16 0 .5 6-2 12-8 12S3.5 12 4 6Z M8.5 11c.8-.6 1.7-.6 2.5 0 M13 11c.8-.6 1.7-.6 2.5 0",
};

export function Icon({ name, size, fill = "none" }) {
  const d = P[name] ?? "";
  return html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill=${fill} stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${d} /></svg>`;
}

const MARK = [
  ["#FFD23F", "M106 106A212 212 0 0 1 406 106L354 158A138 138 0 0 0 158 158Z", "M329 56A212 212 0 0 1 406 106L354 158A138 138 0 0 0 303 126Z", 380, 132],
  ["#FF5A5F", "M406 106A212 212 0 0 1 406 406L354 354A138 138 0 0 0 354 158Z", "M456 329A212 212 0 0 1 406 406L354 354A138 138 0 0 0 386 303Z", 380, 380],
  ["#9B5DE5", "M406 406A212 212 0 0 1 106 406L158 354A138 138 0 0 0 354 354Z", "M183 456A212 212 0 0 1 106 406L158 354A138 138 0 0 0 209 386Z", 132, 380],
  ["#4CC9F0", "M106 406A212 212 0 0 1 106 106L158 158A138 138 0 0 0 158 354Z", "M56 183A212 212 0 0 1 106 106L158 158A138 138 0 0 0 126 209Z", 132, 132],
];
const MARK_R = 37;
const MARK_CUT = 52;

export function Ring({ size = 26 }) {
  return html`<svg class="ring" viewBox="0 0 512 512" width=${size} height=${size} aria-hidden="true">
    <defs><mask id="krug-mark-cut"><rect width="512" height="512" fill="#fff" />${MARK.map(([, , , x, y]) => html`<circle cx=${x} cy=${y} r=${MARK_CUT} fill="#000" />`)}</mask></defs>
    <g mask="url(#krug-mark-cut)">${MARK.map(([c, d]) => html`<path d=${d} fill=${c} />`)}</g>
    ${MARK.map(([c, , d, x, y]) => html`<path d=${d} fill=${c} /><circle cx=${x} cy=${y} r=${MARK_R} fill=${c} />`)}
  </svg>`;
}
