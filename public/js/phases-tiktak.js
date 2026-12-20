import { buzz } from "./haptic.js";
import { html, useEffect, useRef, useState } from "./lib.js";
import { CardFace } from "./ui/play.js";

const MAX_MS = 60000;

export function StopwatchPhase({ view, act, error }) {
  const [mode, setMode] = useState("idle");
  const started = useRef(0);
  const sent = useRef(false);

  const stop = () => {
    const ms = performance.now() - started.current;
    if (ms < 300 || sent.current) return;
    sent.current = true;
    buzz([12, 40, 12]);
    setMode("done");
    act({ type: "time", ms: Math.min(MAX_MS, Math.round(ms)) });
  };

  useEffect(() => {
    if (mode !== "run") return;
    const id = setTimeout(stop, MAX_MS);
    return () => clearTimeout(id);
  }, [mode]);

  useEffect(() => {
    if (error && mode === "done") {
      sent.current = false;
      setMode("idle");
    }
  }, [error]);

  const press = () => {
    if (mode === "idle") {
      started.current = performance.now();
      sent.current = false;
      buzz(15);
      setMode("run");
    } else if (mode === "run") stop();
  };

  return html`
    <div class="middle tt">
      ${mode === "idle"
        ? html`<${CardFace} card=${view.card} />`
        : html`<div class="tt-say"><div class="label">${mode === "run" ? "Broji u glavi" : "Zapisano"}</div></div>`}
      <div class="tt-stage">
        <button class=${`tt-btn ${mode}`} onClick=${press} disabled=${mode === "done"} aria-label=${mode === "run" ? "Stop" : "Start"}>
          <span class="tt-orb" aria-hidden="true"><i></i><i></i><i></i></span>
          <b>${mode === "idle" ? "Start" : mode === "run" ? "Stop" : "Gotovo"}</b>
        </button>
      </div>
    </div>
    <div class="dock"><div class="wrap">${error && html`<div class="hint err">${error}</div>`}</div></div>
  `;
}
