import { html, useEffect, useRef, useState } from "../lib.js";
import { gameById, GameError } from "../../shared/runner.js";
import { useStore } from "../store.js";
import { startLocal, localView, localAct } from "../local.js";
import { back, reset, setBackGuard } from "../nav.js";
import { Button, IconButton, Sheet } from "../ui/kit.js";
import { PhaseView, PassScreen, ResultView } from "../phases.js";
import { flood } from "../motion.js";
import { rectOf } from "../launch.js";

export function LeaveSheet({ onStay, onLeave, title = "Prekinuti igru?" }) {
  return html`<${Sheet} title=${title} onClose=${onStay}>
    <div class="btn-stack">
      <${Button} kind="danger" onClick=${onLeave}>Prekini</${Button}>
      <${Button} kind="secondary" onClick=${onStay}>Nastavi igru</${Button}>
    </div>
  </${Sheet}>`;
}

export function PlayHeader({ game, onClose, right }) {
  return html`<header class="topbar">
    <${IconButton} icon="close" label="Prekini" onClick=${onClose} />
    <div class="grow center"><div class="title-s" style=${{ color: game.color, fontSize: "15px" }}>${game.name}</div></div>
    ${right ?? html`<div style=${{ width: "44px" }}></div>`}
  </header>`;
}

export function LocalPlay({ id }) {
  const s = useStore();
  const game = gameById(id);
  const [session, setSession] = useState(() => {
    try {
      return startLocal(id, s.players);
    } catch (e) {
      return { error: e.message };
    }
  });
  const [holder, setHolder] = useState(null);
  const [error, setError] = useState(null);
  const [, setTick] = useState(0);
  const [askLeave, setAskLeave] = useState(false);

  const alive = useRef(true);
  useEffect(() => () => (alive.current = false), []);

  const over = session.state?.over;
  useEffect(() => {
    setBackGuard(() => {
      if (over) return true;
      setAskLeave(true);
      return false;
    });
    return () => setBackGuard(null);
  }, [over]);

  if (session.error) {
    return html`<div class="screen"><${PlayHeader} game=${game} onClose=${back} /><div class="empty">${session.error}</div></div>`;
  }

  const st = session.state;
  const act = (pid) => (action) => {
    if (!alive.current) return;
    try {
      localAct(session, pid, { ...action, step: st.step });
      setError(null);
      setHolder(null);
      setTick((t) => t + 1);
    } catch (e) {
      if (e instanceof GameError) setError(e.message);
      else throw e;
    }
  };

  let body;
  if (st.waiting.length > 0) {
    const next = st.players.find((p) => st.waiting.includes(p.id));
    if (holder !== next.id) {
      body = html`<${PassScreen} player=${next} onGo=${() => setHolder(next.id)} />`;
    } else {
      const view = localView(session, next.id);
      body = html`<${PhaseView} key=${`${st.step}-${next.id}`} view=${view} act=${act(next.id)} host=${true} me=${next.id} players=${st.players} error=${error} mode="one" />`;
    }
  } else {
    const view = localView(session, null);
    if (view.phase === "result") {
      body = html`<${ResultView} key=${st.step} view=${view} players=${st.players}>
        <${Button} icon="play" onClick=${(e) =>
          flood({
            from: rectOf(e),
            color: game.color,
            still: () => alive.current,
            change: () => {
              setSession(startLocal(id, s.players));
              setHolder(null);
              setError(null);
            },
          })}>Nova runda</${Button}>
        <${Button} kind="secondary" onClick=${() => reset([])}>Druga igra</${Button}>
      </${ResultView}>`;
    } else {
      body = html`<${PhaseView} key=${st.step} view=${view} act=${act(null)} host=${true} me=${null} players=${st.players} error=${error} mode="one" />`;
    }
  }

  return html`<div class="screen" style=${{ "--accent": game.color, "--brand-ink": "#0c0b16" }}>
    <${PlayHeader} game=${game} onClose=${() => (over ? reset([["game", { id }]]) : setAskLeave(true))} />
    <div class="play"><div class="wrap">${body}</div></div>
    ${askLeave &&
    html`<${LeaveSheet}
      onStay=${() => setAskLeave(false)}
      onLeave=${() => {
        setAskLeave(false);
        setBackGuard(null);
        reset([["game", { id }]]);
      }}
    />`}
  </div>`;
}
