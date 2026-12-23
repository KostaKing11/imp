import { gameById, createGame, viewFor, applyAction, dropPlayer, expire, cleanOptions, playerProblem, GameError, matchAward } from "./runner.js";
import { CONTENT, withCustom } from "./content/index.js";
import { PALETTE } from "./palette.js";

const MAX_PLAYERS = 20;
const HOST_GRACE_MS = 12_000;
const DROP_FROM_ROUND_MS = 60_000;
const DROP_FROM_TURN_MS = 20_000;
const FORGET_OFFLINE_MS = 15 * 60_000;
const ROOM_IDLE_MS = 45 * 60_000;

const cleanName = (s) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 16);
const isColor = (c) => typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c);
const cleanBell = (b) => (typeof b === "string" && /^[0-9a-f]{32}$/.test(b) ? b : null);

export class Rooms {
  constructor({ send, now = () => Date.now() }) {
    this.send = send;
    this.now = now;
    this.rooms = new Map();
    this.byToken = new Map();
    this.timers = new Map();
    this.nextId = 1;
  }

  arm(room) {
    clearTimeout(this.timers.get(room.code));
    this.timers.delete(room.code);
    const at = room.state?.over ? null : room.state?.deadline;
    if (at == null || this.rooms.get(room.code) !== room) return;
    const timer = setTimeout(() => this.ring(room), Math.max(0, at - Date.now()) + 10);
    timer.unref?.();
    this.timers.set(room.code, timer);
  }

  ring(room) {
    if (this.rooms.get(room.code) !== room || !room.state) return;
    if (expire(room.state)) this.broadcastViews(room);
    else this.arm(room);
  }

  stop() {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  noteAway(room) {
    if (room.state) room.state.away = room.players.filter((p) => !p.online).map((p) => p.id);
  }

  newCode() {
    for (let i = 0; i < 1000; i++) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      if (!this.rooms.has(code)) return code;
    }
    throw new GameError("Nema slobodnih soba.");
  }

  handle(conn, msg) {
    try {
      this.dispatch(conn, msg);
    } catch (e) {
      if (e instanceof GameError) this.send(conn, { t: "err", msg: e.message });
      else {
        console.error(e);
        this.send(conn, { t: "err", msg: "Nešto je puklo. Probaj ponovo." });
      }
    }
  }

  dispatch(conn, msg) {
    if (!msg || typeof msg.t !== "string") return;
    if (msg.t === "hello") return this.hello(conn, msg);
    if (!conn.token) throw new GameError("Nisi povezan.");
    const where = this.byToken.get(conn.token);
    switch (msg.t) {
      case "create":
        return this.create(conn, msg);
      case "join":
        return this.join(conn, String(msg.code ?? ""));
      case "profile":
        return this.profile(conn, msg);
    }
    if (!where) return this.send(conn, { t: "gone" });
    const room = this.rooms.get(where.code);
    if (!room) return this.send(conn, { t: "gone" });
    const me = room.players.find((p) => p.token === conn.token);
    if (!me) return this.send(conn, { t: "gone" });
    room.lastActive = this.now();
    const host = room.hostId === me.id;
    const needHost = () => {
      if (!host) throw new GameError("To može samo domaćin.");
    };
    switch (msg.t) {
      case "leave":
        return this.leave(room, me);
      case "kick": {
        needHost();
        const target = room.players.find((p) => p.id === msg.pid);
        if (!target || target.id === me.id) return;
        for (const c of target.conns) this.send(c, { t: "kicked" });
        return this.leave(room, target);
      }
      case "setPublic": {
        needHost();
        room.pub = msg.pub === true;
        return this.broadcastRoom(room);
      }
      case "setGame": {
        needHost();
        if (room.state && !room.state.over) throw new GameError("Igra je u toku.");
        const game = gameById(msg.gameId);
        if (!game) throw new GameError("Nema te igre.");
        room.gameId = game.id;
        room.opts = cleanOptions(game, msg.opts ?? {});
        room.custom = cleanCustom(msg.custom);
        return this.broadcastRoom(room);
      }
      case "suggest": {
        if (host) throw new GameError("Domaćin bira sam.");
        const game = gameById(msg.gameId);
        if (!game) throw new GameError("Nema te igre.");
        room.suggestions = (room.suggestions ?? []).filter((x) => x.from !== me.id);
        room.suggestSeq = (room.suggestSeq ?? 0) + 1;
        room.suggestions.push({ id: `${me.id}-${room.suggestSeq}`, from: me.id, gameId: game.id, opts: cleanOptions(game, msg.opts ?? {}) });
        return this.broadcastRoom(room);
      }
      case "answerSuggest": {
        needHost();
        const sug = (room.suggestions ?? []).find((x) => x.id === msg.id);
        if (!sug) return this.broadcastRoom(room);
        if (msg.accept && room.state && !room.state.over) throw new GameError("Igra je u toku.");
        room.suggestions = room.suggestions.filter((x) => x !== sug);
        if (msg.accept) {
          if (sug.gameId !== room.gameId) room.custom = {};
          room.gameId = sug.gameId;
          room.opts = sug.opts;
        }
        return this.broadcastRoom(room);
      }
      case "start":
      case "again": {
        needHost();
        if (room.state && !room.state.over) throw new GameError("Igra je u toku.");
        return this.start(room);
      }
      case "lobby": {
        needHost();
        room.state = null;
        room.inGame = [];
        this.arm(room);
        this.broadcastRoom(room);
        return;
      }
      case "force": {
        needHost();
        if (!room.state) return;
        applyAction(room.state, me.id, { type: "force", step: msg.step }, true);
        return this.broadcastViews(room);
      }
      case "act": {
        if (!room.state) throw new GameError("Igra nije počela.");
        if (!room.inGame.includes(me.id)) throw new GameError("Ulaziš u sledeću rundu.");
        if (msg.action?.step != null && msg.action.step !== room.state.step) return this.send(conn, { t: "view", view: this.viewOf(room, me) });
        applyAction(room.state, me.id, msg.action, host);
        return this.broadcastViews(room);
      }
      case "ping":
        return this.send(conn, { t: "pong" });
    }
  }

  hello(conn, msg) {
    const token = String(msg.token ?? "");
    if (!/^[a-zA-Z0-9_-]{12,64}$/.test(token)) throw new GameError("Loš token.");
    conn.token = token;
    conn.name = cleanName(msg.name) || "Igrač";
    conn.color = isColor(msg.color) ? msg.color : PALETTE[0];
    conn.bell = cleanBell(msg.bell);
    const where = this.byToken.get(token);
    const room = where && this.rooms.get(where.code);
    const me = room?.players.find((p) => p.token === token);
    if (!room || !me) {
      this.byToken.delete(token);
      return this.send(conn, { t: "hello", room: null });
    }
    me.conns.add(conn);
    me.online = true;
    me.offlineAt = null;
    me.bell = conn.bell;
    this.noteAway(room);
    this.send(conn, { t: "hello", room: room.code });
    this.broadcastRoom(room);
    if (room.state) this.send(conn, { t: "view", view: this.viewOf(room, me) });
  }

  viewOf(room, p) {
    return room.inGame.includes(p.id) ? viewFor(room.state, p.id) : { phase: "spectate", game: room.state.game };
  }

  profile(conn, msg) {
    conn.name = cleanName(msg.name) || conn.name;
    if (isColor(msg.color)) conn.color = msg.color;
    const where = this.byToken.get(conn.token);
    const room = where && this.rooms.get(where.code);
    const me = room?.players.find((p) => p.token === conn.token);
    if (!me) return;
    if (room.state && !room.state.over && room.inGame.includes(me.id)) {
      return this.send(conn, { t: "err", msg: "Ime i boju menjaš između rundi." });
    }
    me.name = uniqueName(room, conn.name, me.id);
    if (isColor(msg.color)) me.color = freeColor(room, msg.color, me.id);
    this.broadcastRoom(room);
  }

  create(conn, msg = {}) {
    this.detach(conn);
    const code = this.newCode();
    const room = { code, pub: msg.pub !== false, players: [], hostId: null, gameId: null, opts: {}, custom: {}, state: null, inGame: [], memory: {}, scores: {}, lastActive: this.now() };
    this.rooms.set(code, room);
    const me = this.addPlayer(room, conn);
    room.hostId = me.id;
    this.broadcastRoom(room);
  }

  join(conn, code) {
    const room = this.rooms.get(code);
    if (!room) return this.send(conn, { t: "err", msg: "Nema sobe sa tim kodom.", code: "noroom" });
    const existing = room.players.find((p) => p.token === conn.token);
    if (existing) {
      existing.conns.add(conn);
      existing.online = true;
      existing.offlineAt = null;
      this.noteAway(room);
      this.broadcastRoom(room);
      if (room.state) this.send(conn, { t: "view", view: this.viewOf(room, existing) });
      return;
    }
    if (room.players.length >= MAX_PLAYERS) return this.send(conn, { t: "err", msg: "Soba je puna." });
    this.detach(conn);
    const me = this.addPlayer(room, conn);
    if (!room.hostId) room.hostId = room.players[0].id;
    this.broadcastRoom(room);
    if (room.state) this.send(conn, { t: "view", view: this.viewOf(room, me) });
  }

  addPlayer(room, conn) {
    const id = `u${this.nextId++}`;
    const p = {
      id,
      token: conn.token,
      name: uniqueName(room, conn.name, id),
      color: freeColor(room, conn.color, id),
      bell: conn.bell ?? null,
      online: true,
      offlineAt: null,
      joinedAt: this.now(),
      conns: new Set([conn]),
    };
    room.players.push(p);
    if (room.pastScores?.[conn.token]) {
      room.scores[id] = room.pastScores[conn.token];
      delete room.pastScores[conn.token];
    }
    this.byToken.set(conn.token, { code: room.code });
    return p;
  }

  detach(conn) {
    const where = this.byToken.get(conn.token);
    const room = where && this.rooms.get(where.code);
    const me = room?.players.find((p) => p.token === conn.token);
    if (me) this.leave(room, me);
  }

  leave(room, p) {
    room.players = room.players.filter((x) => x !== p);
    this.byToken.delete(p.token);
    for (const c of p.conns) this.send(c, { t: "left" });
    p.conns.clear();
    if (room.suggestions) room.suggestions = room.suggestions.filter((x) => x.from !== p.id);
    if (room.scores[p.id]) {
      (room.pastScores ??= {})[p.token] = room.scores[p.id];
      delete room.scores[p.id];
    }
    if (room.state && room.inGame.includes(p.id)) {
      dropPlayer(room.state, p.id, true);
      room.inGame = room.inGame.filter((id) => id !== p.id);
    }
    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      this.arm(room);
      return;
    }
    if (room.hostId === p.id) this.passHost(room);
    this.broadcastRoom(room);
    if (room.state) this.broadcastViews(room);
  }

  passHost(room) {
    const next = [...room.players].sort((a, b) => a.joinedAt - b.joinedAt).find((p) => p.online) ?? room.players[0];
    room.hostId = next?.id ?? null;
    if (next && room.suggestions) room.suggestions = room.suggestions.filter((x) => x.from !== next.id);
    if (next) for (const p of room.players) for (const c of p.conns) this.send(c, { t: "note", msg: p.id === next.id ? "Ti si sada domaćin." : `${next.name} je sada domaćin.` });
  }

  start(room) {
    if (!room.gameId) throw new GameError("Izaberi igru.");
    const game = gameById(room.gameId);
    const players = room.players.filter((p) => p.online);
    const problem = playerProblem(game, players.length);
    if (problem) throw new GameError(problem);
    room.memory[game.id] ??= {};
    const content = withCustom(CONTENT, room.custom);
    room.state = createGame(game.id, {
      players: players.map((p) => ({ id: p.id, name: p.name, color: p.color })),
      opts: room.opts,
      content,
      memory: room.memory[game.id],
      mode: "multi",
    });
    room.inGame = players.map((p) => p.id);
    room.scored = false;
    this.broadcastRoom(room);
    this.broadcastViews(room);
  }

  disconnect(conn) {
    const where = conn.token && this.byToken.get(conn.token);
    const room = where && this.rooms.get(where.code);
    const me = room?.players.find((p) => p.token === conn.token);
    if (!me) return;
    me.conns.delete(conn);
    if (me.conns.size === 0) {
      me.online = false;
      me.offlineAt = this.now();
      this.noteAway(room);
      this.broadcastRoom(room);
    }
  }

  tick() {
    const now = this.now();
    for (const room of [...this.rooms.values()]) {
      if (room.state && expire(room.state)) this.broadcastViews(room);
      for (const p of [...room.players]) {
        if (p.online) continue;
        if (room.hostId === p.id && now - p.offlineAt > HOST_GRACE_MS && room.players.some((x) => x.online)) {
          this.passHost(room);
          this.broadcastRoom(room);
        }
        if (room.state && !room.state.over && room.state.waiting.includes(p.id) && now - p.offlineAt > (room.state.turnOf === p.id ? DROP_FROM_TURN_MS : DROP_FROM_ROUND_MS)) {
          dropPlayer(room.state, p.id);
          this.broadcastViews(room);
        }
        if (now - p.offlineAt > FORGET_OFFLINE_MS) this.leave(room, p);
      }
      if (this.rooms.has(room.code) && !room.players.some((p) => p.online) && now - room.lastActive > ROOM_IDLE_MS) {
        for (const p of room.players) this.byToken.delete(p.token);
        this.rooms.delete(room.code);
        this.arm(room);
      }
    }
  }

  snapshot(code) {
    const room = this.rooms.get(code);
    if (!room) return null;
    const players = room.players.map(({ conns, ...p }) => p);
    return JSON.parse(JSON.stringify({ nextId: this.nextId, room: { ...room, players } }));
  }

  restore(snap) {
    if (!snap?.room?.code || !Array.isArray(snap.room.players)) return false;
    const now = this.now();
    const room = { ...snap.room, players: snap.room.players.map((p) => ({ ...p, online: false, offlineAt: now, conns: new Set() })), lastActive: now };
    this.rooms.set(room.code, room);
    for (const p of room.players) this.byToken.set(p.token, { code: room.code });
    this.nextId = Math.max(this.nextId, Number(snap.nextId) || 1);
    this.noteAway(room);
    this.arm(room);
    return true;
  }

  roomInfo(room) {
    if (room.state?.over && !room.scored) {
      room.scored = true;
      for (const [pid, n] of Object.entries(matchAward(room.state))) room.scores[pid] = (room.scores[pid] || 0) + n;
    }
    return {
      code: room.code,
      pub: room.pub !== false,
      hostId: room.hostId,
      gameId: room.gameId,
      opts: room.opts,
      custom: room.custom,
      playing: !!room.state,
      inGame: room.inGame,
      scores: room.scores,
      suggestions: (room.suggestions ?? []).filter((x) => room.players.some((p) => p.id === x.from)),
      players: room.players.map((p) => ({ id: p.id, name: p.name, color: p.color, online: p.online, ...(p.bell ? { bell: p.bell } : {}) })),
    };
  }

  broadcastRoom(room) {
    const info = this.roomInfo(room);
    for (const p of room.players) for (const c of p.conns) this.send(c, { t: "room", you: p.id, room: info });
  }

  broadcastViews(room) {
    this.arm(room);
    if (!room.state) return;
    if (room.state.over && !room.scored) this.broadcastRoom(room);
    for (const p of room.players) {
      const view = this.viewOf(room, p);
      for (const c of p.conns) this.send(c, { t: "view", view });
    }
  }

  resendTo(conn) {
    const where = this.byToken.get(conn.token);
    const room = where && this.rooms.get(where.code);
    if (!room) return;
    const me = room.players.find((p) => p.token === conn.token);
    if (!me) return;
    this.send(conn, { t: "room", you: me.id, room: this.roomInfo(room) });
    if (room.state) this.send(conn, { t: "view", view: room.inGame.includes(me.id) ? viewFor(room.state, me.id) : { phase: "spectate", game: room.state.game } });
  }
}

function uniqueName(room, name, selfId) {
  const taken = new Set(room.players.filter((p) => p.id !== selfId).map((p) => p.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let i = 2; i < 99; i++) {
    const n = `${name.slice(0, 13)} ${i}`;
    if (!taken.has(n.toLowerCase())) return n;
  }
  return name;
}

function freeColor(room, wanted, selfId) {
  const taken = new Set(room.players.filter((p) => p.id !== selfId).map((p) => p.color.toLowerCase()));
  if (isColor(wanted) && !taken.has(wanted.toLowerCase())) return wanted;
  return PALETTE.find((c) => !taken.has(c.toLowerCase())) ?? wanted;
}

function cleanCustom(custom) {
  const out = {};
  if (!custom || typeof custom !== "object") return out;
  for (const [key, cats] of Object.entries(custom)) {
    if (!(key in CONTENT) || !Array.isArray(cats)) continue;
    out[key] = cats.slice(0, 30).filter((c) => c && typeof c.name === "string" && Array.isArray(c.items)).map((c) => ({
      name: c.name.slice(0, 40),
      items: c.items.slice(0, 300).filter((it) => JSON.stringify(it).length < 600),
      custom: true,
    }));
  }
  return out;
}
