import { buzz } from "./haptic.js";
import { html, useEffect, useRef, useState } from "./lib.js";
import { Avatar, Button, Odo } from "./ui/kit.js";
import { wantLandscape, leaveLandscape, useLandscape, useTilt, useForehead, isLandscape, RotateGate, askMotion } from "./orient.js";
import { HIT, SKIP, END } from "./haptic.js";
import { TiltGuide, TiltFlash } from "./forehead.js";
import { tone, useWakeLock } from "./phases-nacelu.js";

function useConfirm() {
  const [armed, setArmed] = useState(null);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(null), 2500);
    return () => clearTimeout(id);
  }, [armed]);
  return [armed, (key, run) => (armed === key ? (setArmed(null), run()) : setArmed(key))];
}

export function KosamjaPhase({ view, act, host, players, error }) {
  const [armed, confirm] = useConfirm();
  const me = players.find((p) => p.id === view.me);
  return html`
    <div class="middle kj-room">
      <div class=${`kj-me ${view.mine ? "open" : ""}`} style=${{ "--c": me?.color ?? "var(--accent)" }}>
        <${Avatar} name=${me?.name ?? "?"} color=${me?.color ?? "#888"} size="l" />
        <div class="grow">
          <div class="label">${view.mine ? "Tvoj lik" : "Ti si"}</div>
          <div class="kj-me-name">${view.mine ? view.mine.char : "???"}</div>
        </div>
        ${view.place && html`<span class="kj-place">${view.place}.</span>`}
      </div>
      <div class="kj-grid">
        ${view.cards.map(
          (c, i) => html`<div class=${`kj-tile ${c.place ? "done" : ""} ${c.out ? "out" : ""}`} key=${c.pid} style=${{ "--c": c.color, animationDelay: `${i * 45}ms` }}>
            <div class="kj-who">
              <${Avatar} name=${c.name} color=${c.color} />
              <span class="grow">${c.name}</span>
              ${c.place && html`<span class="kj-place">${c.place}.</span>`}
            </div>
            <div class="kj-char">${c.char}</div>
            <div class="kj-cat">${c.cat}</div>
          </div>`,
        )}
      </div>
    </div>
    <div class="dock"><div class="wrap">
      ${(error || !view.canGuess) && html`<div class=${`hint ${error ? "err" : ""}`}>${error || (view.place ? `${view.place}. mesto. Sad samo odgovaraš sa da ili ne.` : "Odgovaraš sa da ili ne.")}</div>`}
      ${view.canGuess && html`<${Button} onClick=${() => confirm("got", () => act({ type: "got" }))}>${armed === "got" ? "Sigurno? Dodirni opet" : "Pogodio/la sam"}</${Button}>`}
      ${host && html`<${Button} kind="ghost" onClick=${() => confirm("end", () => act({ type: "end" }))}>${armed === "end" ? "Dodirni opet za kraj" : "Završi rundu"}</${Button}>`}
    </div></div>
  `;
}

export function ForeheadPhase({ view, act, players }) {
  const land = useLandscape();
  const [go, setGo] = useState(false);
  const [skipRot, setSkipRot] = useState(isLandscape);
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
  const [count, setCount] = useState(3);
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
  const [left, setLeft] = useState(view.seconds);
  const [flash, setFlash] = useState(null);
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
    const end = Date.now() + view.seconds * 1000;
    let after = null;
    const id = setInterval(() => {
      const l = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(l);
      if (l === 0 && !over.current) {
        over.current = true;
        clearInterval(id);
        buzz(END);
        tone(audio, 196, 0.7, "triangle");
        after = setTimeout(() => act({ type: "timeup" }), 1400);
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
    act({ type, card: view.card });
  };

  const ended = live && left === 0;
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
      <span class="kj-score"><${Odo} value=${view.hits} /></span>
    </div>
    <div class="kj-stage">
      ${!live
        ? html`<div class="kj-count" key=${count}>${count}</div>`
        : ended
          ? html`<div class="kj-name">Vreme!</div>`
          : html`<div class="label kj-label">${view.cat}</div><div class="kj-name" key=${view.card}>${view.char}</div>`}
    </div>
    <${TiltFlash} kind=${flash} />
  </div>
  ${sensor === false &&
  html`<div class="dock"><div class="wrap kj-btns">
    <button class="kj-b skip" disabled=${!live || ended} onClick=${() => tap("skip")}>Dalje</button>
    <button class="kj-b hit" disabled=${!live || ended} onClick=${() => tap("hit")}>Pogodio/la</button>
  </div></div>`}`;
}
