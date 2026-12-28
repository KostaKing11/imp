import { buzz } from "./haptic.js";
import { html, useEffect, useLayoutEffect, useRef, useState } from "./lib.js";
import { Avatar, Button, Confetti, Faces, Odo } from "./ui/kit.js";
import { reduced } from "./motion.js";
import { Icon } from "./ui/icons.js";
import { CardFace, FlipCard, Meter, Arc, Timer, Rows, toneColor } from "./ui/play.js";
import { BombArt } from "./ui/art.js";
import { PALETTE } from "../shared/palette.js";
import { BombLive, BoomIntro } from "./phases-bomba.js";
import { WatchPhase } from "./phases-gledaj.js";
import { DilemaPhase } from "./phases-g1.js";
import { StopwatchPhase } from "./phases-tiktak.js";
import { ForeheadPhase } from "./phases-kosamja.js";
import { HeadPhase, TeamsPhase } from "./phases-nacelu.js";
import { MimePhase } from "./phases-pantomima.js";
import { TabuPhase } from "./phases-tabu.js";
import { RushPhase } from "./phases-petsekundi.js";
import { Fallen, LinkPhase } from "./phases-mafija.js";

function Dock({ children, hint, err }) {
  return html`<div class="dock"><div class="wrap">
    ${(hint || err) && html`<div class=${`hint ${err ? "err" : ""}`}>${err || hint}</div>`}
    ${children}
  </div></div>`;
}

export function CardPhase(props) {
  const { view, act } = props;
  const [seen, setSeen] = useState(false);
  const [linking, setLinking] = useState(false);
  useLayoutEffect(toTop, [linking]);
  if (linking) return html`<${LinkPhase} ...${props} />`;
  return html`
    <div class="middle">
      <${FlipCard} card=${view.card} onSeen=${() => setSeen(true)} />
    </div>
    <${Dock}>
      <${Button} disabled=${!seen} onClick=${() => (view.link ? setLinking(true) : act({ type: "ready" }))}>${view.link ? "Spoji dvoje" : "Važi, sakrij kartu"}</${Button}>
    </${Dock}>
  `;
}

export function WritePhase({ view, act, error }) {
  const fields = view.fields ?? [{}];
  const [values, setValues] = useState(() => fields.map(() => ""));
  const [mark, setMark] = useState(null);
  const first = useRef(null);
  const form = useRef(null);
  const setAt = (i, v) => setValues((old) => old.map((x, j) => (j === i ? v : x)));
  const needMark = !!view.mark;
  const filled = needMark ? values.every((v) => v.trim()) : view.allowEmpty || values.some((v) => v.trim());
  const onKey = (i) => (e) => {
    if (e.key !== "Enter" || i >= fields.length - 1) return;
    e.preventDefault();
    form.current?.querySelectorAll("input.field")[i + 1]?.focus();
  };
  const ready = filled && (!needMark || mark != null);
  const submit = (e) => {
    e?.preventDefault();
    if (!ready) return;
    act({ type: "write", values: values.map((v) => v.trim()), mark: needMark ? mark : undefined });
  };
  return html`
    <form class="middle" ref=${form} onSubmit=${submit} style=${{ justifyContent: "flex-start", paddingTop: "var(--s1)" }}>
      ${view.card && html`<${CardFace} card=${view.card} />`}
      ${view.prompt && html`<p class="h-l" style=${{ margin: "var(--s2) 0 var(--s1)" }}>${view.prompt}</p>`}
      ${view.used?.length > 0 && html`<div class="dim" style=${{ fontSize: "13px" }}>Već bilo: ${view.used.join(", ")}</div>`}
      ${needMark && html`<div class="label">${view.mark.label}</div>`}
      ${fields.map(
        (f, i) => html`<div class=${view.labeled ? "field-labeled" : "row"} key=${i} style=${{ gap: view.labeled ? "var(--s1)" : "var(--s2)" }}>
          ${view.labeled && f.label && html`<label class="label" for=${`wf-${i}`}>${f.label}</label>`}
          ${needMark &&
          html`<button type="button" class=${`chip ${mark === i ? "on" : ""}`} style=${{ height: "58px", minWidth: "58px", justifyContent: "center", "--accent": "var(--bad)" }} onClick=${() => setMark(i)} aria-label="Ovo je laž">
            ${mark === i ? "LAŽ" : i + 1}
          </button>`}
          <input
            ref=${i === 0 ? first : null}
            id=${`wf-${i}`}
            class=${`field ${needMark && mark === i ? "marked" : ""}`}
            placeholder=${f.placeholder ?? f.label ?? ""}
            maxlength=${f.max ?? 80}
            value=${values[i]}
            inputmode=${f.inputmode ?? null}
            enterkeyhint=${i === fields.length - 1 ? "done" : "next"}
            autocomplete="off"
            onKeyDown=${onKey(i)}
            onInput=${(e) => setAt(i, e.currentTarget.value)}
          />
        </div>`,
      )}
      <button type="submit" hidden></button>
    </form>
    <${Dock} err=${error}>
      <${Button} disabled=${!ready} onClick=${submit}>${view.button ?? "Potvrdi"}</${Button}>
    </${Dock}>
  `;
}

export function PickPhase({ view, act, host, error }) {
  const [choice, setChoice] = useState(undefined);
  const textual = view.options.some((o) => !o.color);
  const canAct = view.group ? host || view.can : true;
  return html`
    <div class="middle" style=${{ justifyContent: "flex-start", paddingTop: "var(--s1)" }}>
      ${view.card && html`<${CardFace} card=${view.card} />`}
      <div class="center">
        <h1 class="h-xl" style=${{ fontSize: "24px", textWrap: "balance" }}>${view.prompt}</h1>
        ${view.sub && html`<p class="dim" style=${{ margin: "var(--s2) 0 0" }}>${view.sub}</p>`}
      </div>
      <div class=${`opts ${textual ? "text" : ""}`}>
        ${view.options.map(
          (o, i) => html`<button
            key=${o.id}
            class=${`opt ${choice === o.id ? "on" : choice !== undefined ? "rest" : ""}`}
            style=${{ "--oc": o.color ?? "var(--accent)", "--i": i }}
            disabled=${o.disabled || !canAct}
            onClick=${() => {
              setChoice(o.id);
              buzz(8);
            }}
          >
            ${o.color && html`<${Avatar} name=${o.label} color=${o.color} />`}
            <span>${o.label}${o.note && html`<div class="muted" style=${{ fontSize: "12.5px", fontWeight: 500 }}>${o.note}</div>`}</span>
          </button>`,
        )}
      </div>
      ${view.skip &&
      html`<button class=${`chip ${choice === null ? "on" : ""}`} style=${{ alignSelf: "center" }} disabled=${!canAct} onClick=${() => setChoice(null)}>${view.skip}</button>`}
    </div>
    <${Dock} err=${error} hint=${!canAct ? "Domaćin bira." : null}>
      ${canAct && html`<${Button} disabled=${choice === undefined} onClick=${() => act({ type: "pick", choice })}>${view.button ?? "Potvrdi"}</${Button}>`}
    </${Dock}>
  `;
}

export function DialPhase({ view, act, error }) {
  const [value, setValue] = useState(50);
  const [touched, setTouched] = useState(false);
  return html`
    <div class="middle">
      ${view.card && html`<${CardFace} card=${view.card} />`}
      <div class="center">
        ${view.prompt && html`<div class="label">${view.prompt}</div>`}
        ${view.clue && html`<div class="h-xl" style=${{ marginTop: "var(--s2)" }}>„${view.clue}“</div>`}
      </div>
      <${Arc} left=${view.left} right=${view.right} value=${value} onChange=${(v) => {
        setValue(v);
        setTouched(true);
      }} />
    </div>
    <${Dock} err=${error}>
      <${Button} disabled=${!touched} onClick=${() => act({ type: "dial", value })}>${view.button ?? "Potvrdi"}</${Button}>
    </${Dock}>
  `;
}

export function InfoPhase({ view, act, host, players, error }) {
  const may = host || view.can;
  const starter = view.starter ? players.find((p) => p.id === view.starter) : null;
  return html`
    ${view.boom && html`<${BoomIntro} />`}
    <div class=${`middle ${view.alt && host ? "two-btns" : ""}`} style=${{ justifyContent: view.list?.length ? "flex-start" : "center" }}>
      ${view.coin && html`<${Coin} side=${view.coin} />`}
      <div class=${`center ${view.coin ? "after-coin" : ""}`}>
        ${view.fallen && html`<${Fallen} ids=${view.fallen} players=${players} />`}
        ${view.title && html`<div class="label">${view.title}</div>`}
        ${starter && html`<div style=${{ margin: "var(--s4) 0 var(--s2)", display: "flex", justifyContent: "center" }}><${Avatar} name=${starter.name} color=${starter.color} size="xl" /></div>`}
        ${view.big && html`<h1 class="h-xl" style=${{ marginTop: "var(--s2)" }}>${view.big}</h1>`}
        ${view.sub && html`<p class="dim" style=${{ margin: "var(--s2) 0 0" }}>${view.sub}</p>`}
      </div>
      ${view.meter && html`<${Meter} ...${view.meter} />`}
      ${view.lines?.length > 0 && html`<div class="stack dim center" style=${{ gap: "var(--s2)" }}>${view.lines.map((l) => html`<div>${l}</div>`)}</div>`}
      ${view.timer > 0 && html`<div style=${{ marginTop: "var(--s2)" }}><${Timer} seconds=${view.timer} left=${view.left} key=${view.step} /></div>`}
      ${view.list?.length > 0 && html`<${Rows} rows=${view.list} players=${players} />`}
    </div>
    <${Dock} err=${error} hint=${may ? null : view.hint ?? "Domaćin nastavlja."}>
      ${may && html`<${Button} onClick=${() => act({ type: "next" })}>${view.next ?? "Dalje"}</${Button}>`}
      ${host && view.alt && html`<${Button} kind="secondary" onClick=${() => act({ type: view.alt.type })}>${view.alt.label}</${Button}>`}
    </${Dock}>
  `;
}

function Coin({ side }) {
  const heads = side === "glava";
  useEffect(() => {
    if (reduced()) return;
    const id = setTimeout(() => buzz(26), 1050);
    return () => clearTimeout(id);
  }, []);
  return html`<div class=${`coin ${heads ? "heads" : "tails"}`} aria-hidden="true"><div class="coin-toss"><div class="coin-spin">
    <span class="coin-side"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#F0B81C" /><circle cx="50" cy="50" r="41" fill="#FFD23F" /><path d="M35 72V28h17a14 14 0 0 1 0 28H35" fill="none" stroke="#A66A00" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
    <span class="coin-side other"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#F0B81C" /><circle cx="50" cy="50" r="41" fill="#FFD23F" /><circle cx="50" cy="41" r="14" fill="#A66A00" /><path d="M25 76c1-14 11-20 25-20s24 6 25 20a41 41 0 0 1-50 0Z" fill="#A66A00" /></svg></span>
  </div></div></div>`;
}

const HALO = ["#FFD23F", "#FF5A5F", "#9B5DE5", "#4CC9F0"];

function Halo() {
  return html`<svg class="halo" viewBox="-120 -120 240 240" aria-hidden="true">${HALO.map((c, i) => html`<path key=${c} d="M-52 -52A74 74 0 0 1 52 -52" stroke=${c} style=${{ rotate: `${i * 90}deg`, animationDelay: `${60 + i * 45}ms` }} />`)}</svg>`;
}

const words = (text = "") => text.split(" ").flatMap((w, i) => [i ? " " : null, html`<span key=${i} style=${{ "--i": i }}>${w}</span>`]);

export function ResultView({ view, players, after, children }) {
  const tc = toneColor(view.tone === "win" ? "good" : view.tone === "lose" ? "bad" : view.tone);
  useLayoutEffect(toTop, []);
  useEffect(() => {
    if (view.tone === "win") buzz([24, 60, 24, 60, 50]);
  }, []);
  const award = view.award ?? {};
  const awardRows = Object.keys(award).length > 0 && !view.list?.some((r) => r.pid);
  return html`
    ${view.tone === "win" && html`<${Confetti} colors=${PALETTE} />`}
    <div class="middle result" style=${{ justifyContent: "flex-start" }}>
      <div class="result-head" style=${{ "--tc": tc }}>
        <${Halo} />
        <h1 class=${`h-xl ${view.title?.length > 16 ? "long" : ""}`}>${words(view.title)}</h1>
        ${view.sub && html`<p class="dim" style=${{ margin: 0 }}>${view.sub}</p>`}
      </div>
      ${view.big &&
      html`<div class="reveal-word">
        ${view.bigLabel && html`<div class="label">${view.bigLabel}</div>`}
        <div class="h-l" style=${{ marginTop: "var(--s2)", fontSize: view.big.length > 24 ? "16px" : "22px" }}>${view.big}</div>
      </div>`}
      ${view.meter && html`<${Meter} ...${view.meter} />`}
      ${view.lines?.length > 0 && html`<div class="stack dim center" style=${{ gap: "var(--s1)" }}>${view.lines.map((l) => html`<div>${l}</div>`)}</div>`}
      ${view.list?.length > 0 && html`<${Rows} rows=${view.list} players=${players} award=${award} delay=${view.big ? 620 : 420} />`}
      ${awardRows && html`<${Rows} rows=${Object.keys(award).map((pid) => ({ pid, label: players.find((p) => p.id === pid)?.name ?? "?" }))} players=${players} award=${award} delay=${view.big ? 620 : 420} />`}
      ${after}
    </div>
    <${Dock}>${children}</${Dock}>
  `;
}

export function BombPhase({ view, act, host }) {
  const [left, setLeft] = useState(view.fuseMs);
  const [boom, setBoom] = useState(false);
  const audio = useRef(null);
  useEffect(() => {
    const end = Date.now() + view.fuseMs;
    let lastTick = 0;
    const id = setInterval(() => {
      const l = end - Date.now();
      setLeft(l);
      const gap = l < 5000 ? 220 : l < 12000 ? 450 : 900;
      if (Date.now() - lastTick > gap) {
        lastTick = Date.now();
        beep(audio, l < 5000 ? 1200 : 900, 0.04);
      }
      if (l <= 0) {
        clearInterval(id);
        setBoom(true);
        beep(audio, 80, 0.6, "sawtooth");
        buzz([400, 80, 400]);
        setTimeout(() => act({ type: "boom" }), 1200);
      }
    }, 60);
    return () => clearInterval(id);
  }, [view.step]);
  const speed = left < 5000 ? "faster" : left < 12000 ? "fast" : "";
  return html`
    ${boom && html`<div class="boom-flash"></div>`}
    ${boom && html`<div class="shock"></div>`}
    <div class=${`bomb ${speed} ${boom ? "boom" : ""}`}>
      <div class="label">Runda ${view.round} od ${view.rounds}</div>
      <h1 class="h-xl">${view.prompt}</h1>
      <${BombArt} />
    </div>
    <${Dock}>
      ${host && !boom && html`<${Button} kind="ghost" onClick=${() => act({ type: "boom" })}>Prekini rundu</${Button}>`}
    </${Dock}>
  `;
}

function beep(ref, freq, dur, type = "sine") {
  try {
    ref.current ??= new (window.AudioContext || window.webkitAudioContext)();
    const ctx = ref.current;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.18, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch {}
}

export function WaitScreen({ view, players, me }) {
  const waiting = new Set(view.waiting ?? []);
  const total = players.length;
  const quiet = view.pending != null;
  const done = quiet ? total - view.pending : players.filter((p) => !waiting.has(p.id)).length;
  const meDone = !waiting.has(me);
  const left = total - done;
  return html`<div class="middle wait">
    <div class="wait-head">
      <div>
        <div class="label"><${Odo} value=${done} /> od ${total} gotovo</div>
        <h1 class="h-l">${meDone ? view.waitText ?? (left === 1 ? "Čekamo još jednog" : `Čekamo još ${left}`) : "Sačekaj"}</h1>
      </div>
    </div>
    <div class="wait-bar"><i style=${{ "--v": done / Math.max(1, total) }}></i></div>
    <div class="wait-grid">
      ${players.map((p, i) => {
        const ready = quiet || !waiting.has(p.id);
        return html`<div class=${`wait-p ${ready ? "ready" : ""}`} key=${p.id} style=${{ "--c": p.color, animationDelay: `${i * 40}ms` }}>
          <div class="wait-av">
            <${Avatar} name=${p.name} color=${p.color} size="l" />
            ${ready && !quiet && html`<span class="wait-check"><${Icon} name="check" /></span>`}
          </div>
          <div class="wait-name">${p.id === me ? "Ti" : p.name}</div>
        </div>`;
      })}
    </div>
  </div>`;
}

export function PassScreen({ player, onGo, verb = "Ja sam" }) {
  return html`
    <div class="middle pass" key=${player.id}>
      <button class="pass-card" style=${{ "--c": player.color }} onClick=${() => {
        buzz(10);
        onGo();
      }}>
        <${Avatar} name=${player.name} color=${player.color} size="xl" />
        <span class="h-xl" style=${{ color: player.color }}>${player.name}</span>
        <span class="pass-go">${verb} ${player.name}</span>
      </button>
    </div>
  `;
}

const toTop = () => document.querySelectorAll(".play").forEach((el) => (el.scrollTop = 0));

export function PhaseView(props) {
  const { view } = props;
  useLayoutEffect(toTop, []);
  switch (view.phase) {
    case "card":
      return html`<${CardPhase} ...${props} />`;
    case "write":
      return html`<${WritePhase} ...${props} />`;
    case "pick":
      return html`<${PickPhase} ...${props} />`;
    case "dial":
      return html`<${DialPhase} ...${props} />`;
    case "bomb":
      return view.live ? html`<${BombLive} ...${props} />` : html`<${BombPhase} ...${props} />`;
    case "watch":
      return html`<${WatchPhase} ...${props} />`;
    case "dilema":
      return html`<${DilemaPhase} ...${props} />`;
    case "stopwatch":
      return html`<${StopwatchPhase} ...${props} />`;
    case "forehead":
      return html`<${ForeheadPhase} ...${props} />`;
    case "head":
      return html`<${HeadPhase} ...${props} />`;
    case "mime":
      return html`<${MimePhase} ...${props} />`;
    case "tabu":
      return html`<${TabuPhase} ...${props} />`;
    case "rush":
      return html`<${RushPhase} ...${props} />`;
    case "timovi":
      return html`<${TeamsPhase} ...${props} />`;
    default:
      return html`<${InfoPhase} ...${props} />`;
  }
}
