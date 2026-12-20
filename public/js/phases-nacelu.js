import { html, useEffect, useLayoutEffect, useRef, useState } from "./lib.js";
import { Avatar, Button } from "./ui/kit.js";
import { Icon } from "./ui/icons.js";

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

function goLandscape() {
  const el = document.documentElement;
  const lock = () => screen.orientation?.lock?.("landscape").catch(() => {});
  if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: "hide" }).then(lock, () => {});
  else lock();
}

function leaveLandscape() {
  try {
    screen.orientation?.unlock?.();
  } catch {}
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}

function fitText(el, max) {
  const box = el?.parentElement;
  if (!el || !box) return;
  const longest = Math.max(4, ...el.textContent.split(/\s+/).map((p) => p.length));
  let size = Math.min(max, innerWidth * 0.17, (innerWidth * 0.9) / (longest * 0.72), innerHeight * 0.34);
  el.style.fontSize = `${size}px`;
  for (let k = 0; k < 14 && (el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > box.clientHeight); k++) {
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
  const [stage, setStage] = useState("ready");
  const [count, setCount] = useState(3);
  const [idx, setIdx] = useState(0);
  const [flash, setFlash] = useState(null);
  const [left, setLeft] = useState(view.seconds);
  const [hits, setHits] = useState(0);
  const st = useRef({ stage: "ready", results: [], idx: 0, busy: false, armed: false, sent: false, end: 0 });
  const audio = useRef(null);
  const wake = useWakeLock();
  const fit = useFit(`${stage}-${idx}-${flash}`);

  const finish = () => {
    const s = st.current;
    if (s.stage === "end") return;
    s.stage = "end";
    setStage("end");
    setFlash(null);
    tone(audio, 196, 0.7, "triangle");
    navigator.vibrate?.([300, 120, 300]);
    setTimeout(() => {
      if (s.sent) return;
      s.sent = true;
      leaveLandscape();
      act({ type: "done", results: s.results });
    }, 1800);
  };

  const mark = (ok) => {
    const s = st.current;
    if (s.stage !== "play" || s.busy) return;
    s.results.push({ i: s.idx, ok });
    s.busy = true;
    s.armed = false;
    if (ok) setHits((h) => h + 1);
    setFlash(ok ? "hit" : "skip");
    navigator.vibrate?.(ok ? 90 : [40, 60, 40]);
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

  useEffect(() => {
    const onTilt = (e) => {
      if (e.beta == null || e.gamma == null) return;
      const s = st.current;
      const up = Math.cos((e.beta * Math.PI) / 180) * Math.cos((e.gamma * Math.PI) / 180);
      if (Math.abs(up) < 0.35) s.armed = true;
      else if (s.armed && up < -0.6) mark(true);
      else if (s.armed && up > 0.6) mark(false);
    };
    window.addEventListener("deviceorientation", onTilt);
    return () => {
      window.removeEventListener("deviceorientation", onTilt);
      leaveLandscape();
    };
  }, []);

  useEffect(() => {
    if (stage !== "count") return;
    if (count === 0) {
      st.current.stage = "play";
      st.current.end = Date.now() + view.seconds * 1000;
      tone(audio, 988, 0.35);
      setStage("play");
      return;
    }
    tone(audio, 523, 0.15);
    navigator.vibrate?.(30);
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
    goLandscape();
    wake();
    tone(audio, 440, 0.01);
    const go = () => {
      st.current.stage = "count";
      setStage("count");
    };
    const ask = window.DeviceOrientationEvent?.requestPermission;
    if (typeof ask === "function") ask.call(DeviceOrientationEvent).then(go, go);
    else go();
  };

  if (stage === "ready") {
    return html`
      <div class="middle hd-ready">
        <div class="label">Potez ${view.turn} od ${view.turns}</div>
        ${guesser && html`<${Avatar} name=${guesser.name} color=${guesser.color} size="xl" />`}
        <h1 class="h-xl" style=${{ color: guesser?.color }}>${view.name}</h1>
        ${view.team && html`<span class="hd-team" style=${{ "--tc": view.team.color }}>${view.team.name}</span>`}
        <p class="dim" style=${{ margin: 0 }}>Telefon na čelo, ekranom ka ostalima.</p>
        <div class="hd-tilts">
          <div class="hd-tilt hd-good"><${Icon} name="check" /><b>Napred</b><span>pogođeno</span></div>
          <div class="hd-tilt hd-bad"><${Icon} name="skip" /><b>Nazad</b><span>dalje</span></div>
        </div>
      </div>
      <div class="dock"><div class="wrap">
        <${Button} icon="play" onClick=${start}>Kreni</${Button}>
      </div></div>
    `;
  }

  const word = view.deck[idx] ?? "";
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return html`<div class=${`hd hd-${stage} ${flash ? `hd-${flash}` : ""}`} style=${{ "--tc": view.team?.color ?? "var(--accent)" }}>
    ${stage === "count" &&
    html`<div class="hd-center">
      <div class="hd-sub">${view.name}</div>
      <div class="hd-count" key=${count}>${count || "Kreni!"}</div>
    </div>`}
    ${stage === "play" &&
    html`
      <div class="hd-top">
        <span class=${`hd-time ${left <= 10 ? "low" : ""}`}>${mm}:${ss}</span>
        <span class="hd-score"><${Icon} name="check" />${hits}</span>
      </div>
      <div class="hd-center">
        ${flash
          ? html`<div class="hd-word" key=${`f${idx}`}>${flash === "hit" ? "Pogođeno!" : "Dalje"}</div>`
          : html`<div class="hd-word" key=${idx} ref=${fit}>${word}</div>`}
      </div>
      <div class="hd-btns">
        <button class="hd-btn hd-bad" onPointerDown=${() => mark(false)} aria-label="Dalje"><${Icon} name="skip" /></button>
        <button class="hd-btn hd-good" onPointerDown=${() => mark(true)} aria-label="Pogođeno"><${Icon} name="check" /></button>
      </div>
    `}
    ${stage === "end" &&
    html`<div class="hd-center">
      <div class="hd-word" style=${{ fontSize: "min(15vw, 26vh)" }}>${left > 0 ? "Kraj!" : "Vreme!"}</div>
      <div class="hd-sub">Pogođeno: ${hits}</div>
    </div>`}
  </div>`;
}

export function TeamsPhase({ view, act, host, players, error }) {
  const ok = view.teams.every((t) => t.members.length >= view.min);
  return html`
    <div class="middle tm">
      <div class="label center">Timovi</div>
      <div class="tm-cols">
        ${view.teams.map(
          (t, ti) => html`<div class="tm-col" key=${t.name} style=${{ "--tc": t.color }}>
            <div class="tm-head"><b>${t.name}</b><span>${t.members.length}</span></div>
            ${t.members.map((pid) => {
              const p = players.find((x) => x.id === pid);
              return html`<button class=${`tm-p ${ti ? "tm-r" : ""}`} key=${pid} disabled=${!host} onClick=${() => act({ type: "move", pid })} aria-label=${`Prebaci ${p?.name ?? ""}`}>
                <${Avatar} name=${p?.name ?? "?"} color=${p?.color} />
                <span>${p?.name ?? "?"}</span>
                <${Icon} name="back" />
              </button>`;
            })}
          </div>`,
        )}
      </div>
    </div>
    <div class="dock"><div class="wrap">
      ${(error || !ok) && html`<div class="hint err">${error || (view.min > 1 ? `Bar ${view.min} igrača u timu` : "Svaki tim mora da ima igrača")}</div>`}
      <div class="tm-btns">
        <${Button} kind="secondary" disabled=${!host} onClick=${() => act({ type: "shuffle" })}>Izmešaj</${Button}>
        <${Button} icon="play" disabled=${!host || !ok} onClick=${() => act({ type: "next" })}>Kreni</${Button}>
      </div>
    </div></div>
  `;
}
