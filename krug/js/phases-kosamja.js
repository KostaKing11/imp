import { buzz } from "./haptic.js";
import { html, useEffect, useRef, useState } from "./lib.js";
import { Button, Odo } from "./ui/kit.js";
import { wantLandscape, leaveLandscape, useLandscape, useTilt, useForehead, isLandscape, RotateGate, askMotion } from "./orient.js";
import { HIT, SKIP, END } from "./haptic.js";
import { TiltGuide, TiltFlash } from "./forehead.js";
import { tone, useFit, useWakeLock } from "./phases-nacelu.js";

export function ForeheadPhase({ view, act, players }) {
  const land = useLandscape();
  const room = !!view.live;
  const resumed = useRef(room && view.go).current;
  const [idx, setIdx] = useState(view.at ?? 0);
  const [go, setGo] = useState(resumed);
  const [skipRot, setSkipRot] = useState(() => resumed || isLandscape());
  const ready = go && (land || skipRot);
  const audio = useRef(null);
  const wake = useWakeLock();
  useEffect(() => () => leaveLandscape(), []);
  const begin = () => {
    wantLandscape();
    askMotion();
    wake();
    tone(audio, 440, 0.01);
    setSkipRot(isLandscape());
    setGo(true);
  };
  const [count, setCount] = useState(resumed ? 0 : 3);
  const auto = useRef(false);
  const placed = useForehead(!go || !ready || (count > 0 && auto.current));
  useEffect(() => {
    if (placed && !ready) {
      if (!go) {
        wantLandscape();
        wake();
        tone(audio, 440, 0.01);
        setGo(true);
      }
      auto.current = true;
      setSkipRot(true);
      setCount(3);
    } else if (!placed && ready && count > 0 && auto.current) {
      auto.current = false;
      buzz(SKIP);
      setCount(3);
      setGo(false);
    }
  }, [placed]);
  const [left, setLeft] = useState(resumed ? Math.ceil(view.left / 1000) : view.seconds);
  const [flash, setFlash] = useState(null);
  const [hits, setHits] = useState(room ? view.hits : 0);
  const over = useRef(false);
  const last = useRef(0);
  const flashT = useRef(0);
  useEffect(() => () => clearTimeout(flashT.current), []);

  useEffect(() => {
    if (!ready || count <= 0) return;
    buzz(20);
    const id = setTimeout(() => setCount((c) => c - 1), 900);
    return () => clearTimeout(id);
  }, [count, ready]);

  const live = count <= 0;
  useEffect(() => {
    if (!live) return;
    if (room && !resumed) act({ type: "go" });
    const end = Date.now() + (resumed ? view.left : view.seconds * 1000);
    let after = null;
    const id = setInterval(() => {
      const l = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(l);
      if (l === 0 && !over.current) {
        over.current = true;
        clearInterval(id);
        buzz(END);
        tone(audio, 196, 0.7, "triangle");
        after = setTimeout(() => act({ type: room ? "done" : "timeup" }), 1400);
      }
    }, 200);
    return () => {
      clearInterval(id);
      clearTimeout(after);
    };
  }, [live]);

  const tap = (type) => {
    if (!live || over.current || Date.now() - last.current < 450) return;
    last.current = Date.now();
    buzz(type === "hit" ? HIT : SKIP);
    tone(audio, type === "hit" ? 880 : 260, type === "hit" ? 0.22 : 0.3, type === "hit" ? "sine" : "square");
    setFlash(type);
    clearTimeout(flashT.current);
    flashT.current = setTimeout(() => setFlash(null), 650);
    if (!room) return act({ type, card: view.card });
    act({ type: "mark", i: idx, r: type });
    if (type === "hit") setHits((h) => h + 1);
    setIdx(idx + 1);
  };

  const card = room ? view.deck[idx] : { t: view.char, c: view.cat };
  const spent = room && !card;
  useEffect(() => {
    if (!spent || over.current) return;
    over.current = true;
    const id = setTimeout(() => act({ type: "done" }), 1400);
    return () => clearTimeout(id);
  }, [spent]);
  const ended = live && (left === 0 || spent);
  const fit = useFit(`${live}-${ended}-${ready}-${land}-${card?.t}`, 96);
  const sensor = useTilt(live && !ended, () => tap("hit"), () => tap("skip"));
  if (!go) {
    const me = players?.find((p) => p.id === view.who);
    return html`<${TiltGuide}
      onStart=${begin}
      head=${html`<div class="tg-head">
        <div class="grow">
          <div class="tg-name" style=${{ color: me?.color }}>${view.name}</div>
        </div>
      </div>`}
    />`;
  }
  if (!ready) return html`<${RotateGate} name="Ko sam ja?" onSkip=${() => setSkipRot(true)} />`;
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return html`<div class=${`middle kj-head ${flash ?? ""} ${ended ? "ended" : ""}`}>
    <div class="kj-bar"><i style=${{ transform: `scaleX(${live ? left / view.seconds : 1})` }}></i></div>
    <div class="kj-top">
      <span>${view.name}</span>
      <span class=${`kj-clock ${live && left > 0 && left <= 10 ? "low" : ""}`}>${mm}:${ss}</span>
      <span class="kj-score"><${Odo} value=${room ? hits : view.hits} /></span>
    </div>
    <div class="kj-stage">
      ${!live
        ? html`<div class="kj-count" key=${count}>${count}</div>`
        : ended
          ? html`<div class="kj-name" ref=${fit}>${spent ? "Kraj!" : "Vreme!"}</div>`
          : html`<div class="label kj-label">${card.c}</div><div class="kj-name" ref=${fit} key=${room ? idx : view.card}>${card.t}</div>`}
    </div>
    <${TiltFlash} kind=${flash} />
  </div>
  ${sensor === false &&
  html`<div class="dock"><div class="wrap kj-btns">
    <button class="kj-b skip" disabled=${!live || ended} onClick=${() => tap("skip")}>Dalje</button>
    <button class="kj-b hit" disabled=${!live || ended} onClick=${() => tap("hit")}>Pogodio/la</button>
  </div></div>`}`;
}
