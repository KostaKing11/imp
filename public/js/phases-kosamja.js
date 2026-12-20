import { html, useEffect, useRef, useState } from "./lib.js";
import { Avatar, Button } from "./ui/kit.js";
import { wantLandscape, leaveLandscape, useLandscape, useTilt, isLandscape, RotateGate } from "./orient.js";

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

export function ForeheadPhase({ view, act }) {
  const land = useLandscape();
  const [skipRot, setSkipRot] = useState(isLandscape);
  const ready = land || skipRot;
  useEffect(() => {
    wantLandscape();
    return () => leaveLandscape();
  }, []);
  const [count, setCount] = useState(3);
  const [left, setLeft] = useState(view.seconds);
  const [flash, setFlash] = useState(null);
  const over = useRef(false);
  const last = useRef(0);

  useEffect(() => {
    if (!ready || count <= 0) return;
    navigator.vibrate?.(20);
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
        navigator.vibrate?.([300, 100, 300]);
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
    navigator.vibrate?.(type === "hit" ? [30, 40, 30] : 15);
    setFlash(type);
    setTimeout(() => setFlash(null), 380);
    act({ type, card: view.card });
  };

  const ended = live && left === 0;
  useTilt(live && !ended, () => tap("hit"), () => tap("skip"));
  if (!ready) return html`<${RotateGate} name="Ko sam ja?" onSkip=${() => setSkipRot(true)} />`;
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return html`<div class=${`middle kj-head ${flash ?? ""} ${ended ? "ended" : ""}`}>
    <div class="kj-bar"><i style=${{ transform: `scaleX(${live ? left / view.seconds : 1})` }}></i></div>
    <div class="kj-top">
      <span>${view.name}</span>
      <span class="kj-clock">${mm}:${ss}</span>
      <span class="kj-score">${view.hits}</span>
    </div>
    <div class="kj-stage">
      ${!live
        ? html`<div class="kj-count" key=${count}>${count}</div><div class="label">Telefon na čelo</div>`
        : ended
          ? html`<div class="kj-name">Vreme!</div>`
          : html`<div class="label kj-label">${view.cat}</div><div class="kj-name" key=${view.card}>${view.char}</div>`}
    </div>
  </div>
  <div class="dock"><div class="wrap kj-btns">
    <button class="kj-b skip" disabled=${!live || ended} onClick=${() => tap("skip")}>Dalje</button>
    <button class="kj-b hit" disabled=${!live || ended} onClick=${() => tap("hit")}>Pogodio/la</button>
  </div></div>`;
}
