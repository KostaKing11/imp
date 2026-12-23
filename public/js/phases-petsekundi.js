import { html, useEffect, useRef, useState } from "./lib.js";
import { Avatar } from "./ui/kit.js";
import { buzz, HIT, SKIP, END } from "./haptic.js";
import { TiltFlash } from "./forehead.js";
import { Icon } from "./ui/icons.js";
import { useLandscape } from "./orient.js";
import { tone, useWakeLock } from "./phases-nacelu.js";

function Votes({ judges, players }) {
  return html`<div class="votes">
    ${judges.map((j) => {
      const p = players.find((x) => x.id === j.pid);
      return html`<div class=${`vote ${j.vote == null ? "" : j.vote ? "yes" : "no"}`} key=${j.pid}>
        <${Avatar} name=${p?.name} color=${p?.color} />
        ${j.vote != null && html`<span class="vote-ico"><${Icon} name=${j.vote ? "check" : "close"} size="14" /></span>`}
      </div>`;
    })}
  </div>`;
}

export function RushPhase({ view, act, players, error }) {
  const total = view.seconds * 1000;
  const room = !!view.live;
  const [left, setLeft] = useState(room ? view.left : total);
  const [verdict, setVerdict] = useState(null);
  const audio = useRef(null);
  const sent = useRef(false);
  const wake = useWakeLock();
  const who = players.find((p) => p.id === view.who);
  const land = useLandscape();

  useEffect(() => {
    wake();
    const end = Date.now() + (room ? view.left : total);
    let shown = view.seconds;
    tone(audio, 988, 0.12);
    const id = setInterval(() => {
      const l = Math.max(0, end - Date.now());
      setLeft(l);
      const sec = Math.ceil(l / 1000);
      if (sec !== shown) {
        shown = sec;
        if (sec > 0) {
          tone(audio, sec <= 2 ? 1175 : 880, 0.07);
          buzz(18);
        }
      }
      if (l <= 0) {
        clearInterval(id);
        tone(audio, 196, 0.6, "triangle");
        buzz(END);
      }
    }, 50);
    return () => clearInterval(id);
  }, [view.step]);

  useEffect(() => {
    if (error) {
      sent.current = false;
      setVerdict(null);
    }
  }, [error]);

  const judge = (ok) => {
    if (sent.current) return;
    sent.current = true;
    setVerdict(ok ? "hit" : "skip");
    if (room) {
      buzz(12);
      return act({ type: "judge", ok });
    }
    buzz(ok ? HIT : SKIP);
    tone(audio, ok ? 880 : 260, ok ? 0.22 : 0.3, ok ? "sine" : "square");
    setTimeout(() => act({ type: "judge", ok }), 650);
  };

  const sec = Math.ceil(left / 1000);
  const ring = land ? "min(30vw, 40vh)" : "min(56vw, 34vh)";
  const over = left <= 0;
  const buttons = html`<div class="wrap kj-btns">
    <button class="kj-b skip" disabled=${!!verdict} onClick=${() => judge(false)}>Nije</button>
    <button class="kj-b hit" disabled=${!!verdict} onClick=${() => judge(true)}>Uspeo/la</button>
  </div>`;
  return html`
    <div class="middle" style=${land ? { flexDirection: "row", alignItems: "center", justifyContent: "space-around" } : { justifyContent: "space-evenly" }}>
      <div class="center stack" style=${{ gap: "var(--s3)", alignItems: "center" }}>
        <div class="row" style=${{ gap: "var(--s2)", justifyContent: "center" }}>
          <${Avatar} name=${view.name} color=${who?.color} />
          <b style=${{ color: who?.color }}>${view.name}</b>
        </div>
        <h1 class="h-xl" key=${view.task} style=${{ animation: "fade-up .45s var(--ease-out) both" }}>
          <span style=${{ color: "var(--accent)" }}>Nabroj 3</span><br />${view.task}
        </h1>
      </div>
      <div class=${`timer ${over ? "done" : ""}`} style=${{ "--p": left / total, width: ring, height: ring, flexShrink: 0 }} role="timer" aria-live="off">
        <div class="t" style=${{ fontSize: over ? "clamp(20px, 5vmin, 34px)" : "clamp(48px, 16vmin, 96px)" }}>${over ? "Vreme!" : sec}</div>
      </div>
    </div>
    <div class="dock">${room ? html`<div class="wrap"><${Votes} judges=${view.judges} players=${players} />${view.judge && buttons}</div>` : buttons}</div>
    ${!room && html`<${TiltFlash} kind=${verdict} text=${verdict === "hit" ? "Uspeo/la!" : verdict ? "Nije" : null} />`}
  `;
}
