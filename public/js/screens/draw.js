import { html, useState, useRef, useLayoutEffect, useEffect } from "../lib.js";
import { Sheet, Button } from "../ui/kit.js";
import { Icon } from "../ui/icons.js";
import { Art } from "../ui/art.js";
import { buzz } from "../haptic.js";
import { pickGame, wheelOrder, spinTo, wrap } from "../draw.js";

const TILE = 104;
const STEP = 112;
const MIN_STEPS = 20;
const SIDE = 3;
const SPIN_MS = 2100;
const WINDUP_PX = 16;
const OVERSHOOT_PX = 22;
const EASE_WINDUP = "cubic-bezier(0.45, 0, 0.55, 1)";
const EASE_SPIN = "cubic-bezier(0.2, 0.55, 0.12, 1)";
const EASE_SETTLE = "cubic-bezier(0.3, 0, 0.2, 1)";
const TICK_GAP_MS = 45;

let recent = [];
let audio = null;

function tone(freq, dur, gain, type = "triangle", delay = 0) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime + delay;
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + dur);
  } catch {}
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function newRound(order, from, n) {
  const game = pickGame(order, recent);
  const to = spinTo(from, order.indexOf(game), order.length, MIN_STEPS);
  return { n, from, to, game };
}

export function DrawSheet({ pool, origin, action, describe, onOpen, onClose }) {
  const [order] = useState(() => wheelOrder(pool));
  const [round, setRound] = useState(() => newRound(order, Math.floor(Math.random() * order.length), 0));
  const [done, setDone] = useState(false);
  const reel = useRef(null);
  const strip = useRef(null);
  const roll = useRef(null);
  const base = round.from - SIDE;
  const tiles = Array.from({ length: round.to - round.from + 1 + SIDE * 2 }, (_, k) => base + k);
  const last = round.to - base;
  const game = round.game;

  const again = () => {
    if (!done) return;
    setDone(false);
    setRound((r) => newRound(order, r.to, r.n + 1));
  };

  useLayoutEffect(() => {
    const el = strip.current;
    const box = reel.current;
    recent = [...recent, game.id].slice(-4);
    const at = (i) => (box.clientWidth - TILE) / 2 - i * STEP;
    const land = () => (el.style.transform = `translateX(${at(last)}px)`);
    const settle = () => {
      if (!roll.current) return;
      roll.current.getAnimations().forEach((a) => a.cancel());
      roll.current.textContent = game.name;
    };
    if (reducedMotion()) {
      settle();
      land();
      setDone(true);
      return;
    }
    const x0 = at(SIDE);
    const x1 = at(last);
    el.style.transform = `translateX(${x0}px)`;
    const spin = el.animate(
      [
        { transform: `translateX(${x0}px)`, easing: EASE_WINDUP },
        { transform: `translateX(${x0 + WINDUP_PX}px)`, offset: 0.07, easing: EASE_SPIN },
        { transform: `translateX(${x1 - OVERSHOOT_PX}px)`, offset: 0.9, easing: EASE_SETTLE },
        { transform: `translateX(${x1}px)` },
      ],
      { duration: SPIN_MS, fill: "forwards" },
    );
    let raf = 0;
    let passed = 0;
    let shown = -1;
    const name = roll.current;
    const show = (i) => {
      if (!name || i === shown) return;
      shown = i;
      name.textContent = order[wrap(base + SIDE + i, order.length)].name;
      name.animate([{ transform: "translateY(10px)", opacity: 0.25 }, { transform: "none", opacity: 1 }], { duration: 100, easing: "ease-out" });
    };
    show(0);
    let lastTick = 0;
    const watch = () => {
      const x = new DOMMatrix(getComputedStyle(el).transform).m41;
      const i = Math.round((x0 - x) / STEP);
      const now = performance.now();
      show(i);
      if (i !== passed && now - lastTick > TICK_GAP_MS) {
        passed = i;
        lastTick = now;
        buzz(4);
        tone(1700, 0.025, 0.035);
      }
      raf = requestAnimationFrame(watch);
    };
    raf = requestAnimationFrame(watch);
    spin.finished
      .then(() => {
        cancelAnimationFrame(raf);
        settle();
        land();
        spin.cancel();
        buzz(26);
        tone(660, 0.14, 0.09, "sine");
        tone(990, 0.22, 0.08, "sine", 0.09);
        box.animate([{ transform: "scale(1)" }, { transform: "scale(1.03)", offset: 0.3 }, { transform: "scale(1)" }], { duration: 360, easing: "ease-out" });
        setDone(true);
      })
      .catch(() => {});
    return () => {
      cancelAnimationFrame(raf);
      spin.cancel();
    };
  }, [round.n]);

  useEffect(() => {
    const fit = () => done && strip.current && reel.current && (strip.current.style.transform = `translateX(${(reel.current.clientWidth - TILE) / 2 - last * STEP}px)`);
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, [done, last]);

  return html`<${Sheet} title="Šta da igramo?" origin=${origin} onClose=${onClose}>
    <div class="reel" ref=${reel}>
      <div class="reel-strip" ref=${strip}>
        ${tiles.map((idx, i) => {
          const g = order[wrap(idx, order.length)];
          return html`<div class=${`reel-tile ${done && i === last ? "lit" : ""}`} key=${`${round.n}-${i}`} style=${{ "--gc": g.color }}><${Art} id=${g.id} color=${g.color} /></div>`;
        })}
      </div>
    </div>
    <button class=${`draw-res ${done ? "show" : ""}`} key=${round.n} disabled=${!done} style=${{ "--gc": game.color }} onClick=${() => onOpen(game)}>
      <div class="grow">
        <div class="draw-meta">${describe(game)}</div>
        <div class=${`draw-name ${done ? "lit" : "rolling"}`}><span ref=${roll}></span></div>
        <div class="draw-tag">${game.tagline}</div>
      </div>
      <span class="draw-go"><${Icon} name="back" size="20" /></span>
    </button>
    <div class="share-actions">
      <${Button} kind="secondary" icon="dice" disabled=${!done} onClick=${again}>Ponovo</${Button}>
      <${Button} icon=${action.icon} disabled=${!done} onClick=${(e) => action.run(game, e)}>${action.label}</${Button}>
    </div>
  </${Sheet}>`;
}
