import { buzz, HIT, SKIP, END } from "./haptic.js";
import { html, useEffect, useRef, useState } from "./lib.js";
import { Avatar, Button, Odo } from "./ui/kit.js";
import { Stamp } from "./forehead.js";
import { Icon } from "./ui/icons.js";
import { tone, useWakeLock, useFit } from "./phases-nacelu.js";

const TABU = [90, 60, 90, 60, 260];

export function TabuPhase({ view, act, players }) {
  const actor = players.find((p) => p.id === view.actor);
  const room = !!view.live;
  const resumed = room && view.go;
  const [stage, setStage] = useState(resumed ? "play" : "ready");
  const [idx, setIdx] = useState(view.at ?? 0);
  const [left, setLeft] = useState(resumed ? Math.ceil(view.left / 1000) : view.seconds);
  const [hits, setHits] = useState(view.hits ?? 0);
  const [tabus, setTabus] = useState(view.fouls ?? 0);
  const [skips, setSkips] = useState(view.skipped ?? 0);
  const [pop, setPop] = useState(null);
  const st = useRef({ stage: resumed ? "play" : "ready", results: [], idx: view.at ?? 0, skips: view.skipped ?? 0, sent: false, end: resumed ? Date.now() + view.left : 0, lock: 0 });
  const audio = useRef(null);
  const wake = useWakeLock();
  const fit = useFit(`${stage}-${idx}`, 40);

  const finish = () => {
    const s = st.current;
    if (s.stage === "end") return;
    s.stage = "end";
    setStage("end");
    tone(audio, 196, 0.7, "triangle");
    buzz(END);
    setTimeout(() => {
      if (s.sent) return;
      s.sent = true;
      act(room ? { type: "done" } : { type: "done", results: s.results });
    }, 1600);
  };

  const mark = (r) => {
    const s = st.current;
    if (s.stage !== "play" || Date.now() < s.lock) return;
    if (r === "skip" && s.skips >= view.skips) return;
    s.lock = Date.now() + 350;
    s.results.push({ i: s.idx, r });
    if (room) act({ type: "mark", i: s.idx, r });
    if (r === "hit") setHits((h) => h + 1);
    else if (r === "tabu") setTabus((t) => t + 1);
    else setSkips(++s.skips);
    setPop(r);
    setTimeout(() => setPop(null), 400);
    buzz(r === "hit" ? HIT : r === "tabu" ? TABU : SKIP);
    if (r === "hit") tone(audio, 880, 0.18);
    else if (r === "tabu") tone(audio, 150, 0.35, "sawtooth");
    else tone(audio, 300, 0.18, "square");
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

  useEffect(() => {
    const s = st.current;
    if (!room || s.stage !== "play" || view.at <= s.idx) return;
    s.idx = view.at;
    s.lock = Date.now() + 350;
    setTabus(view.fouls);
    setPop("tabu");
    setTimeout(() => setPop(null), 400);
    buzz(TABU);
    tone(audio, 150, 0.35, "sawtooth");
    if (s.idx >= view.deck.length) return finish();
    setIdx(s.idx);
  }, [view.at]);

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
        <${Button} icon="play" onClick=${start}>Vidi kartu i kreni</${Button}>
      </div></div>
    `;
  }

  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  const skipLeft = view.skips - skips;
  const limited = view.skips < 50;
  const card = view.deck[idx];
  const off = stage !== "play";
  return html`
    <div class="middle pm">
      <div class="pm-top">
        ${teamTag}
        <span class=${`hd-time ${left <= 10 ? "low" : ""}`}>${mm}:${ss}</span>
        <span class="hd-score"><${Icon} name="check" /><${Odo} value=${hits} /></span>
        ${tabus > 0 && html`<span class="hd-score tb-minus"><${Icon} name="close" /><${Odo} value=${tabus} /></span>`}
      </div>
      <div class="pm-bar"><i style=${{ "--v": left / view.seconds }}></i></div>
      <${Stamp} kind=${pop} n=${idx} />
      <div class="pm-card tb-card" key=${stage === "end" ? "end" : idx}>
        ${stage === "end"
          ? html`<div class="pm-word">${left > 0 ? "Kraj!" : "Vreme!"}</div><div class="dim">Pogođeno ${hits}${tabus ? ` · Tabu ${tabus}` : ""}</div>`
          : html`
              <div class="tb-word"><div class="pm-word" ref=${fit}>${card.word}</div></div>
              <ul class="tb-ban">
                ${card.taboo.map((w, i) => html`<li key=${i}>${w}</li>`)}
              </ul>
            `}
      </div>
    </div>
    <div class="dock"><div class="wrap tb-btns">
      <${Button} kind="danger" disabled=${off} onClick=${() => mark("tabu")}>Tabu</${Button}>
      <${Button} kind="secondary" disabled=${off || skipLeft <= 0} onClick=${() => mark("skip")}>
        ${limited ? `Preskoči (${skipLeft})` : "Preskoči"}
      </${Button}>
      <${Button} icon="check" disabled=${off} onClick=${() => mark("hit")}>Pogođeno</${Button}>
    </div></div>
  `;
}
