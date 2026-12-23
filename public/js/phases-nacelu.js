import { buzz } from "./haptic.js";
import { html, useEffect, useLayoutEffect, useRef, useState } from "./lib.js";
import { Avatar, Button, Odo } from "./ui/kit.js";
import { useAuto } from "./motion.js";
import { Icon } from "./ui/icons.js";
import { wantLandscape, leaveLandscape, useLandscape, useTilt, useForehead, isLandscape, RotateGate, askMotion } from "./orient.js";
import { HIT, SKIP, END } from "./haptic.js";
import { TiltGuide, TiltFlash } from "./forehead.js";

export function tone(ref, freq, dur, type = "sine") {
  try {
    ref.current ??= new (window.AudioContext || window.webkitAudioContext)();
    const ctx = ref.current;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch {}
}

export function useWakeLock() {
  const lock = useRef(null);
  useEffect(() => () => lock.current?.release?.().catch(() => {}), []);
  return () => {
    navigator.wakeLock
      ?.request("screen")
      .then((l) => (lock.current = l))
      .catch(() => {});
  };
}

export function fitText(el, max) {
  const box = el?.parentElement;
  if (!el || !box) return;
  const longest = Math.max(4, ...el.textContent.split(/\s+/).map((p) => p.length));
  let size = Math.min(typeof max === "function" ? max() : max, innerWidth * 0.17, (innerWidth * 0.9) / (longest * 0.72), innerHeight * 0.34);
  el.style.fontSize = `${size}px`;
  for (let k = 0; k < 14 && (el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > box.clientHeight || box.scrollHeight > box.clientHeight + 1); k++) {
    size *= 0.9;
    el.style.fontSize = `${size}px`;
  }
}

export function useFit(dep, max = Infinity) {
  const ref = useRef(null);
  useLayoutEffect(() => fitText(ref.current, max), [dep]);
  useEffect(() => {
    const on = () => fitText(ref.current, max);
    addEventListener("resize", on);
    return () => removeEventListener("resize", on);
  }, []);
  return ref;
}

export function HeadPhase({ view, act, players }) {
  const guesser = players.find((p) => p.id === view.guesser);
  const room = !!view.live;
  const resumed = room && view.go;
  const [stage, setStage] = useState(resumed ? "play" : "ready");
  const [count, setCount] = useState(3);
  const [idx, setIdx] = useState(view.at ?? 0);
  const [flash, setFlash] = useState(null);
  const [left, setLeft] = useState(resumed ? Math.ceil(view.left / 1000) : view.seconds);
  const [hits, setHits] = useState(view.hits ?? 0);
  const st = useRef({ stage: resumed ? "play" : "ready", results: [], idx: view.at ?? 0, busy: false, armed: false, sent: false, end: resumed ? Date.now() + view.left : 0 });
  const audio = useRef(null);
  const auto = useRef(false);
  const wake = useWakeLock();
  const fit = useFit(`${stage}-${idx}-${flash}`);
  const placed = useForehead(stage === "ready" || stage === "rotate" || (stage === "count" && auto.current));

  const finish = () => {
    const s = st.current;
    if (s.stage === "end") return;
    s.stage = "end";
    setStage("end");
    setFlash(null);
    tone(audio, 196, 0.7, "triangle");
    buzz(END);
    setTimeout(() => {
      if (s.sent) return;
      s.sent = true;
      leaveLandscape();
      act(room ? { type: "done" } : { type: "done", results: s.results });
    }, 1800);
  };

  const mark = (ok) => {
    const s = st.current;
    if (s.stage !== "play" || s.busy) return;
    s.results.push({ i: s.idx, ok });
    if (room) act({ type: "mark", i: s.idx, r: ok ? "hit" : "skip" });
    s.busy = true;
    s.armed = false;
    if (ok) setHits((h) => h + 1);
    setFlash(ok ? "hit" : "skip");
    buzz(ok ? HIT : SKIP);
    tone(audio, ok ? 880 : 260, ok ? 0.22 : 0.3, ok ? "sine" : "square");
    setTimeout(() => {
      s.busy = false;
      if (s.stage !== "play") return;
      setFlash(null);
      s.idx += 1;
      if (s.idx >= view.deck.length) return finish();
      setIdx(s.idx);
    }, 750);
  };

  const sensor = useTilt(stage === "play", () => mark(true), () => mark(false));
  useEffect(() => () => leaveLandscape(), []);
  const land = useLandscape();
  useEffect(() => {
    if (stage === "rotate" && land) {
      st.current.stage = "count";
      setStage("count");
    }
  }, [stage, land]);

  useEffect(() => {
    if (stage !== "count") return;
    if (count === 0) {
      st.current.stage = "play";
      st.current.end = Date.now() + view.seconds * 1000;
      tone(audio, 988, 0.35);
      if (room) act({ type: "go" });
      setStage("play");
      return;
    }
    tone(audio, 523, 0.15);
    buzz(30);
    const id = setTimeout(() => setCount((c) => c - 1), 900);
    return () => clearTimeout(id);
  }, [stage, count]);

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
    wantLandscape();
    wake();
    askMotion();
    tone(audio, 440, 0.01);
    const next = isLandscape() ? "count" : "rotate";
    st.current.stage = next;
    setStage(next);
  };

  const autoStart = () => {
    wantLandscape();
    wake();
    tone(audio, 440, 0.01);
    auto.current = true;
    st.current.stage = "count";
    setCount(3);
    setStage("count");
  };

  const abortCount = () => {
    auto.current = false;
    st.current.stage = "ready";
    buzz(SKIP);
    setCount(3);
    setStage("ready");
  };

  useEffect(() => {
    if (placed && (stage === "ready" || stage === "rotate")) autoStart();
    else if (!placed && stage === "count" && auto.current) abortCount();
  }, [placed]);

  const skipRotate = () => {
    st.current.stage = "count";
    setStage("count");
  };

  if (stage === "rotate") return html`<${RotateGate} name="Na čelu" onSkip=${skipRotate} />`;

  if (stage === "ready") {
    return html`<${TiltGuide}
      onStart=${start}
      head=${html`<div class="tg-head">
        ${guesser && html`<${Avatar} name=${guesser.name} color=${guesser.color} size="l" />`}
        <div class="grow">
          ${!room && html`<div class="label">Potez ${view.turn} od ${view.turns}</div>`}
          <div class="tg-name" style=${{ color: guesser?.color }}>${view.name}</div>
        </div>
        ${view.team && html`<span class="hd-team" style=${{ "--tc": view.team.color }}>${view.team.name}</span>`}
      </div>`}
    />`;
  }

  const [word, extra] = (view.deck[idx] ?? "").split(" – ");
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return html`<div class=${`hd hd-${stage} ${flash ? `hd-${flash}` : ""}`} style=${{ "--tc": view.team?.color ?? "var(--accent)" }}>
    ${stage === "count" &&
    html`<div class="hd-center">
      <div class="hd-sub">${view.name}</div>
      <div class="hd-num" key=${count}>${count || "Kreni!"}</div>
    </div>`}
    ${stage === "play" &&
    html`
      <div class="hd-top">
        <span class=${`hd-time ${left <= 10 ? "low" : ""}`}>${mm}:${ss}</span>
        <span class="hd-score"><${Icon} name="check" /><${Odo} value=${hits} /></span>
      </div>
      <div class="hd-center">
        ${!flash && html`<div class="hd-word" key=${idx} ref=${fit}>${word}</div>`}
        ${!flash && extra && html`<div class="hd-sub" key=${`x${idx}`}>${extra}</div>`}
      </div>
      ${sensor === false &&
      html`<div class="hd-btns">
        <button class="hd-btn hd-bad" onPointerDown=${() => mark(false)} aria-label="Dalje"><${Icon} name="skip" /></button>
        <button class="hd-btn hd-good" onPointerDown=${() => mark(true)} aria-label="Pogođeno"><${Icon} name="check" /></button>
      </div>`}
      <${TiltFlash} kind=${flash} />
    `}
    ${stage === "end" &&
    html`<div class="hd-center">
      <div class="hd-word" style=${{ fontSize: "min(15vw, 26vh)" }}>${left > 0 ? "Kraj!" : "Vreme!"}</div>
      <div class="hd-sub">Pogođeno: ${hits}</div>
    </div>`}
  </div>`;
}

function TeamCol({ team, children }) {
  const [list] = useAuto({ leave: false });
  return html`<div class="tm-col auto" ref=${list} style=${{ "--tc": team.color }}>
    <div class="tm-head"><b>${team.name}</b><span>${team.members.length}</span></div>
    ${children}
  </div>`;
}

export function TeamsPhase({ view, act, host, players, error }) {
  const ok = view.teams.every((t) => t.members.length >= view.min);
  return html`
    <div class="middle tm">
      <div class="label center">Timovi</div>
      <div class="tm-cols">
        ${view.teams.map(
          (t, ti) => html`<${TeamCol} key=${t.name} team=${t}>
            ${t.members.map((pid) => {
              const p = players.find((x) => x.id === pid);
              return html`<button class=${`tm-p ${ti ? "tm-r" : ""}`} key=${pid} disabled=${!host} onClick=${() => act({ type: "move", pid })} aria-label=${`Prebaci ${p?.name ?? ""}`}>
                <${Avatar} name=${p?.name ?? "?"} color=${p?.color} />
                <span>${p?.name ?? "?"}</span>
                ${host && html`<${Icon} name="back" />`}
              </button>`;
            })}
          </${TeamCol}>`,
        )}
      </div>
    </div>
    <div class="dock"><div class="wrap">
      ${(error || (host && !ok)) && html`<div class="hint err">${error || (view.min > 1 ? `Bar ${view.min} igrača u timu` : "Svaki tim mora da ima igrača")}</div>`}
      ${host
        ? html`<div class="tm-btns">
            <${Button} kind="secondary" onClick=${() => act({ type: "shuffle" })}>Izmešaj</${Button}>
            <${Button} icon="play" disabled=${!ok} onClick=${() => act({ type: "next" })}>Kreni</${Button}>
          </div>`
        : html`<div class="hint">Domaćin deli timove.</div>`}
    </div></div>
  `;
}
