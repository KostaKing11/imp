import { html, useEffect, useState } from "../lib.js";
import { gameById, playerProblem } from "/shared/runner.js";
import { useStore, update } from "../store.js";
import { useNet, send, act, leaveRoom } from "../net.js";
import { back, home, setBackGuard } from "../nav.js";
import { Topbar, Button, IconButton, Avatar, Sheet, HoldButton, playersWord } from "../ui/kit.js";
import { Icon } from "../ui/icons.js";
import { Qr } from "../ui/play.js";
import { PhaseView, WaitScreen, ResultView } from "../phases.js";
import { GameCard } from "./home.js";
import { ProfileSheet } from "./players.js";
import { PlayHeader, LeaveSheet } from "./play.js";
import { Options } from "./game.js";

const joinLink = (code) => `${location.origin}/?soba=${code}`;

export function Lobby() {
  const n = useNet();
  const room = n.room;
  useEffect(() => {
    if (!room) home();
  }, [!room]);
  if (!room) return html`<div class="screen"><${Topbar} onBack=${back} /><div class="empty">Povezujem…</div></div>`;
  return room.playing ? html`<${NetPlay} net=${n} />` : html`<${LobbyView} net=${n} />`;
}

function LobbyView({ net }) {
  const s = useStore();
  const { room, you } = net;
  const [sheet, setSheet] = useState(null);
  const host = room.hostId === you;
  const game = room.gameId ? gameById(room.gameId) : null;
  const online = room.players.filter((p) => p.online);
  const problem = game ? playerProblem(game, online.length) : null;
  const me = room.players.find((p) => p.id === you);
  const share = async () => {
    const url = joinLink(room.code);
    try {
      if (navigator.share) await navigator.share({ title: "KRUG", text: `Uđi u sobu ${room.code}`, url });
      else {
        await navigator.clipboard.writeText(url);
        setSheet({ kind: "copied" });
      }
    } catch {}
  };
  return html`<div class="screen" style=${game ? { "--accent": game.color, "--brand-ink": "#0c0b16" } : {}}>
    <${Topbar} onBack=${back} title="Soba" right=${html`<${IconButton} icon="share" label="Pošalji link" onClick=${share} />`} />
    <div class="scroll"><div class="wrap">
      <div class="lobby-code fade-up">
        <div>
          <div class="label">Kod sobe</div>
          <div class="digits">${room.code}</div>
        </div>
        <button class="icon-btn" style=${{ width: "64px", height: "64px", borderRadius: "18px" }} aria-label="Pokaži QR kod" onClick=${() => setSheet({ kind: "qr" })}><${Icon} name="qr" size="30" /></button>
      </div>

      <div class="section">
        <span class="label">${playersWord(online.length)}</span>
        <div class="panel">
          ${room.players.map(
            (p) => html`<button class="item" key=${p.id} onClick=${() => (p.id === you ? setSheet({ kind: "me" }) : host ? setSheet({ kind: "kick", p }) : null)}>
              <${Avatar} name=${p.name} color=${p.color} off=${!p.online} />
              <div class="grow">
                <div style=${{ fontWeight: 650 }}>${p.name}${p.id === you ? html` <span class="muted">(ti)</span>` : ""}</div>
                ${!p.online && html`<div class="note">nije povezan</div>`}
              </div>
              ${room.scores?.[p.id] ? html`<span class="pill-tag">${room.scores[p.id]} p</span>` : null}
              ${p.id === room.hostId && html`<span class="pill-tag" style=${{ color: "var(--accent)" }}>domaćin</span>`}
            </button>`,
          )}
        </div>
        <p class="muted" style=${{ fontSize: "13px", margin: "8px 4px 0" }}>${host ? "Dodirni sebe za ime i boju, nekog drugog da ga izbaciš." : "Dodirni sebe da promeniš ime ili boju."}</p>
      </div>

      <div class="section">
        <span class="label">Igra</span>
        ${game
          ? html`<div class="stack">
              <${GameCard} game=${game} count=${online.length} picked onClick=${() => (host ? home() : setSheet({ kind: "rules" }))} />
              ${host ? html`<${Button} kind="secondary" small onClick=${home}>Promeni igru</${Button}>` : null}
            </div>`
          : host
            ? html`<${Button} kind="secondary" icon="list" onClick=${home}>Izaberi igru</${Button}>`
            : html`<div class="panel"><div class="empty">Domaćin bira igru.</div></div>`}
        ${game && !host && html`<${Options} game=${game} opts=${room.opts} custom=${room.custom} readOnly onChange=${() => {}} />`}
      </div>

      <div class="gap-l"></div>
      <${HoldButton} onDone=${() => {
        leaveRoom();
        home();
      }}>Drži da izađeš iz sobe</${HoldButton}>
    </div></div>
    <div class="dock"><div class="wrap">
      ${host
        ? html`
            ${(problem || !game) && html`<div class="hint">${problem ?? "Izaberi igru."}</div>`}
            <${Button} icon="play" disabled=${!game || !!problem} onClick=${() => send({ t: "start" })}>Počni</${Button}>`
        : html`<div class="hint">Čeka se da domaćin počne.</div>`}
    </div></div>

    ${sheet?.kind === "qr" &&
    html`<${Sheet} title=${`Soba ${room.code}`} onClose=${() => setSheet(null)}>
      <${Qr} text=${joinLink(room.code)} />
      <p class="dim center">Skeniraj običnom kamerom telefona i otvoriće se soba.</p>
      <${Button} kind="secondary" onClick=${() => setSheet(null)}>Zatvori</${Button}>
    </${Sheet}>`}
    ${sheet?.kind === "copied" &&
    html`<${Sheet} title="Link je kopiran" onClose=${() => setSheet(null)}>
      <p class="dim">${joinLink(room.code)}</p>
      <${Button} kind="secondary" onClick=${() => setSheet(null)}>Važi</${Button}>
    </${Sheet}>`}
    ${sheet?.kind === "kick" &&
    html`<${Sheet} title=${sheet.p.name} onClose=${() => setSheet(null)}>
      <p class="dim" style=${{ marginTop: 0 }}>Izbaci iz sobe? Može ponovo da uđe sa kodom.</p>
      <div class="stack">
        <${HoldButton} onDone=${() => {
          send({ t: "kick", pid: sheet.p.id });
          setSheet(null);
        }}>Drži da izbaciš</${HoldButton}>
        <${Button} kind="secondary" onClick=${() => setSheet(null)}>Odustani</${Button}>
      </div>
    </${Sheet}>`}
    ${sheet?.kind === "rules" &&
    html`<${Sheet} title=${game.name} onClose=${() => setSheet(null)}>
      <ol class="rules" style=${{ padding: "0 0 14px" }}>${game.rules.map((r) => html`<li>${r}</li>`)}</ol>
      <${Button} kind="secondary" onClick=${() => setSheet(null)}>Važi</${Button}>
    </${Sheet}>`}
    ${sheet?.kind === "me" &&
    html`<${ProfileSheet}
      profile=${{ name: me?.name ?? s.profile.name, color: me?.color ?? s.profile.color }}
      taken=${room.players.filter((p) => p.id !== you).map((p) => p.color)}
      onClose=${() => setSheet(null)}
      onSave=${(p) => {
        update((st) => Object.assign(st.profile, p));
        send({ t: "profile", ...p });
        setSheet(null);
      }}
    />`}
  </div>`;
}

function NetPlay({ net }) {
  const { room, you, view } = net;
  const [ask, setAsk] = useState(null);
  const host = room.hostId === you;
  const game = gameById(view?.game ?? room.gameId);
  const players = room.players;
  useEffect(() => {
    setBackGuard(() => {
      setAsk("leave");
      return false;
    });
    return () => setBackGuard(null);
  }, []);
  const err = net.error && Date.now() - net.error.at < 6000 ? net.error.msg : null;

  let body;
  if (!view) body = html`<div class="middle center"><div class="dim">Učitavam…</div></div>`;
  else if (view.phase === "spectate") {
    body = html`<div class="middle waitbox"><h1 class="h-l">Igra je već počela</h1><p class="dim">Ulaziš kad počne sledeća runda.</p></div>`;
  } else if (view.phase === "result") {
    body = html`<${ResultView} key=${view.step} view=${view} players=${players}>
      ${host
        ? html`<${Button} icon="play" onClick=${() => send({ t: "again" })}>Nova runda</${Button}>
            <${Button} kind="secondary" onClick=${() => send({ t: "lobby" })}>Nazad u sobu</${Button}>`
        : html`<div class="hint">Domaćin bira šta dalje.</div>`}
    </${ResultView}>`;
  } else if (view.private && !view.waiting?.includes(you)) {
    body = html`<${WaitScreen} view=${view} players=${players} me=${you} />`;
  } else {
    body = html`<${PhaseView} key=${`${view.step}`} view=${view} act=${act} host=${host} me=${you} players=${players} error=${err} mode="multi" />`;
  }

  const menu = host
    ? html`<${IconButton} icon="list" label="Domaćin" onClick=${() => setAsk("host")} />`
    : null;

  return html`<div class="screen" style=${{ "--accent": game?.color, "--brand-ink": "#0c0b16" }}>
    <${PlayHeader} game=${game ?? { name: "", color: "#fff" }} onClose=${() => setAsk("leave")} right=${menu} />
    <div class="play"><div class="wrap">${body}</div></div>
    ${net.status !== "open" && html`<div class="toast" style=${{ animation: "none" }}>Veza je pala, vraćam te…</div>`}
    ${ask === "leave" &&
    html`<${LeaveSheet}
      text=${host ? "Ti si domaćin. Igra za sve ide nazad u sobu." : "Izaći ćeš iz igre. Ostali nastavljaju."}
      onStay=${() => setAsk(null)}
      onLeave=${() => {
        setAsk(null);
        setBackGuard(null);
        if (host) send({ t: "lobby" });
        else {
          leaveRoom();
          home();
        }
      }}
    />`}
    ${ask === "host" &&
    html`<${Sheet} title="Domaćin" onClose=${() => setAsk(null)}>
      <div class="stack">
        ${view?.waiting?.length > 0 &&
        html`<${Button} kind="secondary" icon="skip" onClick=${() => {
          send({ t: "force", step: view.step });
          setAsk(null);
        }}>Nastavi bez onih koji kasne</${Button}>`}
        <${Button} kind="danger" onClick=${() => {
          send({ t: "lobby" });
          setAsk(null);
        }}>Prekini igru za sve</${Button}>
        <${Button} kind="secondary" onClick=${() => setAsk(null)}>Zatvori</${Button}>
      </div>
    </${Sheet}>`}
  </div>`;
}
