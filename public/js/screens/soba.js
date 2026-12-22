import { html, useEffect, useRef, useState } from "../lib.js";
import { gameById, playerProblem } from "../../shared/runner.js";
import { useStore, update, countPlay } from "../store.js";
import { useNet, send, act, leaveRoom, setRoomPublic } from "../net.js";
import { P2P, joinLink } from "../base.js";
import { back, go, home, setBackGuard } from "../nav.js";
import { Topbar, Button, IconButton, Avatar, Sheet, HoldButton, playersWord, toast } from "../ui/kit.js";
import { Icon } from "../ui/icons.js";
import { Qr } from "../ui/play.js";
import { PhaseView, WaitScreen, ResultView } from "../phases.js";
import { GameCard } from "./home.js";
import { ProfileSheet } from "./players.js";
import { PlayHeader, LeaveSheet } from "./play.js";
import { Options, optionChanges } from "./game.js";
import { BellButton } from "../ui/bell.js";
import { PublicSwitch } from "../ui/blizu-ui.js";
import { flood, morph, useRows } from "../motion.js";

const qrLink = (code) => (P2P ? joinLink(code) : joinLink(code).toUpperCase());

export function Lobby() {
  const n = useNet();
  const room = n.room;
  useEffect(() => {
    if (!room) home();
  }, [!room]);
  const live = !!room?.playing;
  const [playing, setPlaying] = useState(live);
  const want = useRef(live);
  want.current = live;
  useEffect(() => {
    if (!room || live === playing) return;
    const flip = () => setPlaying(want.current);
    if (!live) return morph("pop", flip);
    const go = document.querySelector(".dock .btn.primary");
    flood({ from: go?.getBoundingClientRect(), color: (room.gameId && gameById(room.gameId)?.color) || "#ffd23f", icon: document.querySelector(".game-card.wide .gc-ico"), change: flip, must: true });
  }, [live]);
  if (!room) return html`<div class="screen"><${Topbar} onBack=${back} /><div class="empty">Povezujem…</div></div>`;
  return playing ? html`<${NetPlay} net=${n} />` : html`<${LobbyView} net=${n} />`;
}

function LobbyView({ net }) {
  const s = useStore();
  const { room, you } = net;
  const [sheet, setSheet] = useState(null);
  const people = useRef(null);
  const asks = useRef(null);
  useRows(people);
  useRows(asks);
  const host = room.hostId === you;
  const game = room.gameId ? gameById(room.gameId) : null;
  const online = room.players.filter((p) => p.online);
  const problem = game ? playerProblem(game, online.length) : null;
  const me = room.players.find((p) => p.id === you);
  const hostP = room.players.find((p) => p.id === room.hostId);
  const link = joinLink(room.code);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast("Link je kopiran");
    } catch {
      toast(link);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: "KRUG", text: `Uđi u sobu ${room.code}`, url: link });
    } catch {}
  };
  return html`<div class="screen" style=${game ? { "--accent": game.color, "--brand-ink": "#0c0b16" } : {}}>
    <${Topbar} onBack=${back} title="Soba" right=${html`<div class="top-actions">${!host && hostP?.bell && html`<${BellButton} owner=${hostP.bell} name=${hostP.name} />`}<${IconButton} icon="door" label="Izađi iz sobe" onClick=${() => setSheet({ kind: "leave" })} /></div>`} />
    <div class="scroll"><div class="wrap">
      <div class="lobby-code fade-up">
        <div>
          <div class="label">Kod sobe</div>
          <div class="digits" aria-label=${room.code}>${[...room.code].map((c, i) => html`<span key=${i} style=${{ "--i": i }}>${c}</span>`)}</div>
        </div>
        <button class="icon-btn" style=${{ width: "56px", height: "56px", borderRadius: "18px" }} aria-label="Pozovi u sobu" onClick=${() => setSheet({ kind: "qr" })}><${Icon} name="share" size="24" /></button>
      </div>
      ${host && html`<div class="gap-m"></div><${PublicSwitch} pub=${room.pub !== false} onChange=${setRoomPublic} />`}

      <div class="section">
        <span class="label">${playersWord(online.length)}</span>
        <div class="panel" ref=${people}>
          ${room.players.map(
            (p) => html`<button class="item" key=${p.id} data-k=${p.id} disabled=${p.id !== you && !host} onClick=${() => (p.id === you ? setSheet({ kind: "me" }) : host ? setSheet({ kind: "kick", p }) : null)}>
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
      </div>

      ${host && room.suggestions?.length > 0 &&
      html`<div class="section">
        <span class="label">Predlozi</span>
        <div class="stack" ref=${asks}>
          ${room.suggestions.map((sg) => {
            const who = room.players.find((p) => p.id === sg.from);
            const g = gameById(sg.gameId);
            if (!who || !g) return null;
            const same = sg.gameId === room.gameId;
            const changes = optionChanges(g, sg.opts, same ? room.opts : null, room.custom);
            return html`<button class="sug" key=${sg.id} data-k=${sg.id} style=${{ "--gc": g.color }} onClick=${() => setSheet({ kind: "sug", sg })}>
              <${Avatar} name=${who.name} color=${who.color} />
              <div class="grow">
                <div class="sug-t"><b>${who.name}</b> ${same ? "predlaže podešavanja" : html`predlaže <b style=${{ color: g.color }}>${g.name}</b>`}</div>
                ${changes.length > 0 && html`<div class="note">${changes.slice(0, 2).join(" · ")}${changes.length > 2 ? ` · još ${changes.length - 2}` : ""}</div>`}
              </div>
              <${Icon} name="back" size="18" />
            </button>`;
          })}
        </div>
      </div>`}

      <div class="section">
        <span class="label">Igra</span>
        ${game
          ? html`<div class="stack">
              <${GameCard} wide game=${game} picked onClick=${() => go("game", { id: game.id })} />
              ${!host && html`<${Button} kind="secondary" small icon="sparkle" onClick=${() => go("home")}>Predloži drugu igru</${Button}>`}
            </div>`
          : host
            ? html`<${Button} kind="secondary" icon="list" onClick=${() => go("home")}>Izaberi igru</${Button}>`
            : html`<div class="stack">
                <div class="panel"><div class="empty">Domaćin bira igru.</div></div>
                <${Button} kind="secondary" small icon="sparkle" onClick=${() => go("home")}>Predloži igru</${Button}>
              </div>`}
        ${game && !host && html`<${Options} game=${game} opts=${room.opts} custom=${room.custom} readOnly onChange=${() => {}} />`}
      </div>

    </div></div>
    <div class="dock"><div class="wrap">
      ${host
        ? html`
            ${(problem || !game) && html`<div class="hint">${problem ?? "Izaberi igru."}</div>`}
            <${Button} icon="play" disabled=${!game || !!problem || room.playing} onClick=${() => {
              countPlay(room.gameId);
              send({ t: "start" });
            }}>Počni</${Button}>`
        : html`<div class="hint">Čeka se da domaćin počne.</div>`}
    </div></div>

    ${sheet?.kind === "qr" &&
    html`<${Sheet} title=${`Soba ${room.code}`} onClose=${() => setSheet(null)}>
      <${Qr} text=${qrLink(room.code)} />
      <div class="share-link">${link.replace(/^https?:\/\//, "")}</div>
      <div class="share-actions">
        <${Button} kind="secondary" onClick=${copy}>Kopiraj link</${Button}>
        ${navigator.share ? html`<${Button} icon="share" onClick=${share}>Pošalji</${Button}>` : html`<${Button} kind="secondary" onClick=${() => setSheet(null)}>Zatvori</${Button}>`}
      </div>
    </${Sheet}>`}
    ${sheet?.kind === "leave" &&
    html`<${Sheet} title="Izađi iz sobe?" onClose=${() => setSheet(null)}>
      <div class="btn-stack">
        <${Button} kind="danger" icon="door" onClick=${() => {
          setSheet(null);
          leaveRoom();
          home();
        }}>Izađi</${Button}>
        <${Button} kind="secondary" onClick=${() => setSheet(null)}>Ostani</${Button}>
      </div>
    </${Sheet}>`}
    ${sheet?.kind === "kick" &&
    html`<${Sheet} title=${`Izbaci igrača ${sheet.p.name}?`} onClose=${() => setSheet(null)}>
      <div class="btn-stack">
        <${HoldButton} onDone=${() => {
          send({ t: "kick", pid: sheet.p.id });
          setSheet(null);
        }}>Drži da izbaciš</${HoldButton}>
        <${Button} kind="secondary" onClick=${() => setSheet(null)}>Odustani</${Button}>
      </div>
    </${Sheet}>`}
    ${sheet?.kind === "sug" &&
    (() => {
      const sg = sheet.sg;
      const g = gameById(sg.gameId);
      const who = room.players.find((p) => p.id === sg.from);
      const same = sg.gameId === room.gameId;
      const changes = optionChanges(g, sg.opts, same ? room.opts : null, room.custom);
      const answer = (accept) => {
        send({ t: "answerSuggest", id: sg.id, accept });
        setSheet(null);
      };
      return html`<${Sheet} title=${`${who?.name ?? "Igrač"} predlaže`} onClose=${() => setSheet(null)}>
        <${GameCard} wide game=${g} picked=${same} onClick=${() => {}} />
        ${changes.length > 0 && html`<div class="panel" style=${{ marginTop: "var(--s3)" }}>${changes.map((c) => html`<div class="item" key=${c}><div class="grow">${c}</div></div>`)}</div>`}
        <div class="gap-m"></div>
        <div class="share-actions">
          <${Button} kind="secondary" onClick=${() => answer(false)}>Odbij</${Button}>
          <${Button} icon="check" onClick=${() => answer(true)}>Prihvati</${Button}>
        </div>
      </${Sheet}>`;
    })()}
    ${sheet?.kind === "rules" &&
    html`<${Sheet} title=${game.name} onClose=${() => setSheet(null)}>
      <ol class="rules" style=${{ padding: "0 0 var(--s4)" }}>${game.rules.map((r) => html`<li>${r}</li>`)}</ol>
      <${Button} kind="secondary" onClick=${() => setSheet(null)}>Važi</${Button}>
    </${Sheet}>`}
    ${sheet?.kind === "me" &&
    html`<${ProfileSheet}
      profile=${{ name: me?.name ?? s.profile.name, color: me?.color ?? s.profile.color }}
      taken=${room.players.filter((p) => p.id !== you).map((p) => ({ color: p.color, name: p.name }))}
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
  const { room, you } = net;
  const shown = useRef(net.view);
  if (net.view) shown.current = net.view;
  const view = net.view ?? (room.playing ? null : shown.current);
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
  if (!view) body = html`<div class="middle center"><span class="load-dots" role="status" aria-label="Učitavam"><i></i><i></i><i></i></span></div>`;
  else if (view.phase === "spectate") {
    body = html`<div class="middle waitbox"><h1 class="h-l">Igra je već počela</h1></div>`;
  } else if (view.phase === "result") {
    body = html`<${ResultView} key=${view.step} view=${view} players=${players}>
      ${host
        ? html`<${Button} icon="play" onClick=${() => send({ t: "again" })}>Nova runda</${Button}>
            <${Button} kind="secondary" onClick=${() => send({ t: "lobby" })}>Nazad u sobu</${Button}>`
        : html`<div class="hint">Domaćin bira šta dalje.</div>`}
    </${ResultView}>`;
  } else if (view.private && !view.waiting?.includes(you)) {
    body = html`<${WaitScreen} view=${view} players=${players.filter((p) => room.inGame?.includes(p.id))} me=${you} />`;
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
      title=${host ? "Vrati sve u sobu?" : "Izađi iz igre?"}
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
