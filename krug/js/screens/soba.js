import { html, useEffect, useState } from "../lib.js";
import { gameById, playerProblem } from "../../shared/runner.js";
import { useStore, update, countPlay } from "../store.js";
import { useNet, send, act, leaveRoom, setRoomPublic } from "../net.js";
import { P2P, joinLink } from "../base.js";
import { back, go, home, setBackGuard } from "../nav.js";
import { Topbar, Button, IconButton, Avatar, Sheet, HoldButton, Loader, playersWord, toast } from "../ui/kit.js";
import { Icon } from "../ui/icons.js";
import { Qr } from "../ui/play.js";
import { PhaseView, WaitScreen, ResultView } from "../phases.js";
import { GameCard } from "./home.js";
import { ProfileSheet } from "./players.js";
import { PlayHeader, LeaveSheet } from "./play.js";
import { Options, optionChanges } from "./game.js";
import { Board, BoardRow, roomRows, hasPoints } from "../ui/board.js";
import { BellButton } from "../ui/bell.js";
import { PublicSwitch } from "../ui/blizu-ui.js";
import { useAuto } from "../motion.js";
import { useAwake } from "../awake.js";

const qrLink = (code) => (P2P ? joinLink(code) : joinLink(code).toUpperCase());

export function Lobby() {
  const n = useNet();
  const room = n.room;
  useEffect(() => {
    if (!room) home();
  }, [!room]);
  if (!room) return html`<div class="screen"><${Topbar} onBack=${back} /><${Loader} label="Povezujem" /></div>`;
  return room.playing ? html`<${NetPlay} net=${n} />` : html`<${LobbyView} net=${n} />`;
}

function LobbyView({ net }) {
  const s = useStore();
  const { room, you } = net;
  const [sheet, setSheet] = useState(null);
  const [people] = useAuto({ size: true });
  const host = room.hostId === you;
  const game = room.gameId ? gameById(room.gameId) : null;
  const online = room.players.filter((p) => p.online);
  const problem = game ? playerProblem(game, online.length) : null;
  const me = room.players.find((p) => p.id === you);
  const hostP = room.players.find((p) => p.id === room.hostId);
  const scored = hasPoints(room);
  const rows = scored ? roomRows(room) : room.players.map((p) => ({ key: p.id, name: p.name, color: p.color, off: !p.online, points: 0 }));
  const most = Math.max(1, ...rows.map((r) => r.points));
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
    <${Topbar} onBack=${back} title="Soba" right=${html`<div class="top-actions">${scored && html`<${IconButton} icon="trophy" label="Tabela" onClick=${() => go("scores")} />`}${!host && hostP?.bell && html`<${BellButton} owner=${hostP.bell} name=${hostP.name} />`}<${IconButton} icon="door" label="Izađi iz sobe" onClick=${() => setSheet({ kind: "leave" })} /></div>`} />
    <div class="scroll"><div class="wrap">
      <div class="lobby-code fade-up">
        <div>
          <div class="label">Kod sobe</div>
          <div class="digits" aria-label=${room.code}>${[...room.code].map((d, i) => html`<span key=${i} style=${{ "--i": i }} aria-hidden="true">${d}</span>`)}</div>
        </div>
        <button class="icon-btn" style=${{ width: "56px", height: "56px", borderRadius: "18px" }} aria-label="Pozovi u sobu" onClick=${() => setSheet({ kind: "qr" })}><${Icon} name="share" size="24" /></button>
      </div>
      ${host && html`<div class="gap-m"></div><${PublicSwitch} pub=${room.pub !== false} onChange=${setRoomPublic} />`}

      ${host && room.suggestions?.length > 0 &&
      html`<div class="section">
        <span class="label">Predlozi</span>
        <div class="stack">
          ${room.suggestions.map((sg) => {
            const who = room.players.find((p) => p.id === sg.from);
            const g = gameById(sg.gameId);
            if (!who || !g) return null;
            const same = sg.gameId === room.gameId;
            const changes = optionChanges(g, sg.opts, same ? room.opts : null, room.custom);
            return html`<button class="sug fade-up" key=${sg.id} style=${{ "--gc": g.color }} onClick=${() => setSheet({ kind: "sug", sg })}>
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
        <span class="label">${playersWord(online.length)}</span>
        <div class=${`list-rows people auto ${scored ? "" : "plain"}`} ref=${people}>
          ${rows.map(
            (r, i) => html`<${BoardRow}
              key=${r.key}
              row=${r}
              place=${scored ? i + 1 : null}
              max=${most}
              delay=${i * 40}
              bar=${scored}
              me=${r.key === you}
              tag=${r.off ? "van veze" : r.key === room.hostId ? "domaćin" : null}
              onClick=${() => (r.key === you ? setSheet({ kind: "me" }) : host ? setSheet({ kind: "kick", p: room.players.find((p) => p.id === r.key) }) : null)}
            />`,
          )}
        </div>
      </div>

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
        ${game && !host && html`<${Options} game=${game} opts=${room.opts} custom=${room.custom} count=${room.players.filter((p) => p.online).length} readOnly onChange=${() => {}} />`}
      </div>

    </div></div>
    <div class="dock"><div class="wrap">
      ${host
        ? html`
            ${(problem || !game) && html`<div class="hint">${problem ?? "Izaberi igru."}</div>`}
            <${Button} icon="play" disabled=${!game || !!problem} onClick=${() => {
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
    html`<${Sheet} title=${`Izbaci ${sheet.p.name}?`} onClose=${() => setSheet(null)}>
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
  const { room, you, view } = net;
  const [ask, setAsk] = useState(null);
  const host = room.hostId === you;
  const game = gameById(view?.game ?? room.gameId);
  const players = room.players;
  useAwake();
  useEffect(() => {
    setBackGuard(() => {
      setAsk("leave");
      return false;
    });
    return () => setBackGuard(null);
  }, []);
  const actNow = (action) => act({ step: view?.step, ...action });
  const force = () => send({ t: "force", step: view.step });
  const turnP = players.find((p) => p.id === view?.turnOf);
  const err = net.error && Date.now() - net.error.at < 6000 ? net.error.msg : null;

  let body;
  if (!view) body = html`<div class="middle"><${Loader} /></div>`;
  else if (view.phase === "spectate") {
    body = html`<div class="middle waitbox"><h1 class="h-l">Igra je već počela</h1></div>`;
  } else if (view.phase === "result") {
    body = html`<${ResultView} key=${view.step} view=${view} players=${players} after=${hasPoints(room) && html`<div class="room-board"><div class="label">Tabela</div><${Board} rows=${roomRows(room)} /></div>`}>
      ${host
        ? html`<${Button} icon="play" onClick=${() => send({ t: "again" })}>Nova runda</${Button}>
            <${Button} kind="secondary" onClick=${() => send({ t: "lobby" })}>Nazad u sobu</${Button}>`
        : html`<div class="hint">Domaćin bira šta dalje.</div>`}
    </${ResultView}>`;
  } else if (view.private && !view.waiting?.includes(you)) {
    body = html`<${WaitScreen} view=${view} players=${players.filter((p) => room.inGame?.includes(p.id))} me=${you} />`;
  } else {
    body = html`<${PhaseView} key=${`${view.step}`} view=${view} act=${actNow} force=${force} host=${host} me=${you} players=${players} error=${err} mode="multi" />`;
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
        ${(view?.pending ?? view?.waiting?.length) > 0 &&
        html`<${Button} kind="secondary" icon="skip" onClick=${() => {
          force();
          setAsk(null);
        }}>${turnP ? `Preskoči: ${turnP.name}` : "Nastavi bez onih koji kasne"}</${Button}>`}
        <${Button} kind="danger" onClick=${() => {
          send({ t: "lobby" });
          setAsk(null);
        }}>Prekini igru za sve</${Button}>
        <${Button} kind="secondary" onClick=${() => setAsk(null)}>Zatvori</${Button}>
      </div>
    </${Sheet}>`}
  </div>`;
}
