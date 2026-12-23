import { buzz } from "./haptic.js";
import { html, useEffect, useRef, useState } from "./lib.js";
import { Avatar, Button, Odo } from "./ui/kit.js";
import { Stamp } from "./forehead.js";
import { Icon } from "./ui/icons.js";
import { tone, useWakeLock, useFit } from "./phases-nacelu.js";

export function MimePhase({ view, act, players }) {
  const actor = players.find((p) => p.id === view.actor);
  const room = !!view.live;
  const resumed = room && view.go;
  const [stage, setStage] = useState(resumed ? "play" : "ready");
  const [idx, setIdx] = useState(view.at ?? 0);
  const [left, setLeft] = useState(resumed ? Math.ceil(view.left / 1000) : view.seconds);
  const [hits, setHits] = useState(view.hits ?? 0);
  const [skips, setSkips] = useState(view.skipped ?? 0);
  const [pop, setPop] = useState(null);
  const st = useRef({ stage: resumed ? "play" : "ready", results: [], idx: view.at ?? 0, skips: view.skipped ?? 0, sent: false, end: resumed ? Date.now() + view.left : 0, lock: 0 });
  const audio = useRef(null);
  const wake = useWakeLock();
  const fit = useFit(`${stage}-${idx}`, 42);

  const finish = () => {
    const s = st.current;
    if (s.stage === "end") return;
    s.stage = "end";
    setStage("end");
    tone(audio, 196, 0.7, "triangle");
    buzz([300, 120, 300]);
    setTimeout(() => {
      if (s.sent) return;
      s.sent = true;
      act(room ? { type: "done" } : { type: "done", results: s.results });
    }, 1600);
  };

  const mark = (ok) => {
    const s = st.current;
    if (s.stage !== "play" || Date.now() < s.lock) return;
    if (!ok && s.skips >= view.skips) return;
    s.lock = Date.now() + 350;
    s.results.push({ i: s.idx, ok });
    if (room) act({ type: "mark", i: s.idx, r: ok ? "hit" : "skip" });
    if (ok) setHits((h) => h + 1);
    else setSkips((++s.skips));
    setPop(ok ? "hit" : "skip");
    setTimeout(() => setPop(null), 400);
    buzz(ok ? 70 : 30);
    tone(audio, ok ? 880 : 300, 0.18, ok ? "sine" : "square");
    s.idx += 1;
    if (s.idx >= view.deck.length) return finish();
    setIdx(s.idx);
  };

  useEffect(() => {
    if (stage !== "play") return;
    let last = view.seconds;
    const id = setInterval(() => {
      const l = Math.max(0, Math.ceil((st.current.end - Date.now()) / 1000));
      if (l !== last) {
        last = l;
        setLeft(l);
        if (l > 0 && l <= 5) tone(audio, 1046, 0.06);
      }
      if (l <= 0) {
        clearInterval(id);
        finish();
      }
    }, 150);
    return () => clearInterval(id);
  }, [stage]);

  const start = () => {
    wake();
    tone(audio, 988, 0.3);
    st.current.stage = "play";
    st.current.end = Date.now() + view.seconds * 1000;
    setStage("play");
    if (room) act({ type: "go" });
  };

  const teamTag = html`<span class="hd-team" style=${{ "--tc": view.team.color }}>${view.team.name}</span>`;

  if (stage === "ready") {
    return html`
      <div class="middle pm-ready">
        <div class="label">Krug ${view.round} od ${view.rounds}</div>
        ${actor && html`<${Avatar} name=${actor.name} color=${actor.color} size="xl" />`}
        <h1 class="h-xl" style=${{ color: actor?.color }}>${view.name}</h1>
        ${teamTag}
        <div class="pm-score">
          ${view.score.map((t) => html`<div key=${t.name} style=${{ "--tc": t.color }}><span>${t.name}</span><b>${t.score}</b></div>`)}
        </div>
      </div>
      <div class="dock"><div class="wrap">
        <${Button} icon="play" onClick=${start}>Vidi reč i kreni</${Button}>
      </div></div>
    `;
  }

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  const skipLeft = view.skips - skips;
  const limited = view.skips < 50;
  return html`
    <div class="middle pm">
      <div class="pm-top">
        ${teamTag}
        <span class=${`hd-time ${left <= 10 ? "low" : ""}`}>${mm}:${ss}</span>
        <span class="hd-score"><${Icon} name="check" /><${Odo} value=${hits} /></span>
      </div>
      <div class="pm-bar"><i style=${{ "--v": left / view.seconds }}></i></div>
      <${Stamp} kind=${pop} n=${idx} />
      <div class="pm-card" key=${stage === "end" ? "end" : idx}>
        ${stage === "end"
          ? html`<div class="pm-word">${left > 0 ? "Kraj!" : "Vreme!"}</div><div class="dim">Pogođeno: ${hits}</div>`
          : html`<div class="pm-word" ref=${fit}>${view.deck[idx]}</div>`}
      </div>
    </div>
    <div class="dock"><div class="wrap pm-btns">
      <${Button} kind="secondary" disabled=${stage !== "play" || skipLeft <= 0} onClick=${() => mark(false)}>
        ${limited ? `Preskoči (${skipLeft})` : "Preskoči"}
      </${Button}>
      <${Button} icon="check" disabled=${stage !== "play"} onClick=${() => mark(true)}>Pogođeno</${Button}>
    </div></div>
  `;
}
