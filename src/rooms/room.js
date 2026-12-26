import { createGame, income, attack, didWin } from "../../public/shared/rules.js";
import { botAct } from "../../public/shared/bots.js";
import { REACTION_EMOJIS, REACTION_COOLDOWN_MS } from "../../public/shared/reactions.js";
import { json } from "../auth.js";

const MAX_PLAYERS = 6;

// Durable Object: one game room (Custom Match lobby / Quick Match / live game).
export class GameRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.gs = null;
    this.sockets = new Set();
    this.online = new Map();
    this.timer = null;
    this.tickN = 0;
    this.reactAt = new Map();
    this.state.blockConcurrencyWhile(async () => {
      this.gs = (await this.state.storage.get("gs")) || null;
      if (this.gs && this.gs.status === "playing") this.ensureTimer();
    });
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/init" && request.method === "POST") return this.init(await request.json());
    if ((request.headers.get("Upgrade") || "").toLowerCase() === "websocket") return this.connect(request);
    return json({ error: "Not found" }, 404);
  }

  async init(b) {
    if (this.gs) return json({ ok: true });
    const players = (b.players || []).map((p) => ({ ...p }));
    if (!b.autostart && players.length === 0) {
      players.push({ id: b.hostId, name: b.hostName || "Host", team: b.mode === "teams" ? 0 : null });
    }
    this.gs = {
      status: b.autostart ? "playing" : "lobby",
      mode: b.mode, teamSize: b.mode === "teams" ? (b.teamSize || 2) : 0,
      theme: b.theme || "classic", map: b.map || "heartland", label: b.label || (b.autostart ? "Quick Match" : "Custom Match"),
      code: b.code || "", hostId: b.hostId, players,
      keyRegions: !!b.keyRegions,
      owners: {}, troops: {}, stats: {},
      lastTick: Date.now(), startedAt: 0, endedAt: 0, winner: null,
    };
    if (b.autostart) {
      this.gs = this.freshGame(players);
    }
    await this.persist();
    return json({ ok: true });
  }

  freshGame(players) {
    const g = createGame({ players, theme: this.gs.theme, map: this.gs.map, mode: this.gs.mode, label: this.gs.label, keyRegions: !!this.gs.keyRegions });
    g.code = this.gs.code;
    return g;
  }

  async connect(request) {
    const gs = this.gs;
    if (!gs) return new Response("Room not found", { status: 404 });
    const userId = "u" + request.headers.get("X-User-Id");
    const username = decodeURIComponent(request.headers.get("X-Username") || "Player");
    let player = gs.players.find((p) => p.id === userId);
    if (!player) {
      const max = gs.mode === "teams" ? gs.teamSize * 2 : MAX_PLAYERS;
      if (gs.status !== "lobby") return new Response("Game already started", { status: 403 });
      if (gs.players.length >= max) return new Response("Room is full", { status: 403 });
      player = { id: userId, name: username, team: gs.mode === "teams" ? gs.players.length % 2 : null };
      gs.players.push(player);
      await this.persist();
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    this.sockets.add(server);
    this.online.set(userId, (this.online.get(userId) || 0) + 1);
    let gone = false;
    const off = () => {
      if (gone) return;
      gone = true;
      this.sockets.delete(server);
      const n = (this.online.get(userId) || 1) - 1;
      if (n > 0) this.online.set(userId, n); else this.online.delete(userId);
      this.onGone();
    };
    server.addEventListener("close", off);
    server.addEventListener("error", off);
    server.addEventListener("message", (ev) => this.onMessage(userId, server, ev.data));
    this.send(server, { type: "state", state: gs, you: userId });
    this.broadcast();
    this.broadcastPresence();
    if (gs.status === "playing") this.ensureTimer();
    return new Response(null, { status: 101, webSocket: client });
  }

  // Someone dropped: hand the lobby to a live player if the host left, and
  // tell everyone who is still connected.
  onGone() {
    const gs = this.gs;
    if (gs && gs.status === "lobby" && gs.hostId && !this.online.has(gs.hostId)) {
      const next = gs.players.find((p) => !p.bot && this.online.has(p.id));
      if (next) {
        gs.hostId = next.id;
        this.persist().catch(() => {});
        this.broadcast();
      }
    }
    this.broadcastPresence();
  }

  broadcastPresence() {
    const data = JSON.stringify({ type: "presence", online: [...this.online.keys()] });
    for (const ws of this.sockets) { try { ws.send(data); } catch {} }
  }

  async onMessage(userId, ws, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (msg.type === "ping") return this.send(ws, { type: "pong" });
    const gs = this.gs;
    if (!gs) return;
    if (msg.type === "start") {
      if (userId !== gs.hostId) return this.send(ws, { type: "error", message: "Only the host can start" });
      if (gs.status !== "lobby") return;
      if (gs.players.length < 2) return this.send(ws, { type: "error", message: "Need at least 2 players" });
      if (gs.mode === "teams") {
        const max = gs.teamSize * 2;
        if (gs.players.length !== max) {
          return this.send(ws, { type: "error", message: `Need exactly ${max} players for ${gs.teamSize}v${gs.teamSize}` });
        }
        const counts = [0, 0];
        for (const p of gs.players) counts[p.team === 1 ? 1 : 0]++;
        if (counts[0] !== gs.teamSize || counts[1] !== gs.teamSize) {
          return this.send(ws, { type: "error", message: "Teams must be even" });
        }
      }
      gs.label = gs.mode === "teams" ? "Custom Team Up" : "Custom FFA";
      this.gs = this.freshGame(gs.players);
      await this.persist();
      this.broadcast();
      this.ensureTimer();
      return;
    }
    if (msg.type === "attack") {
      if (gs.status !== "playing") return;
      const from = Number(msg.from);
      const to = Number(msg.to);
      const n = Object.keys(gs.owners).length;
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= n || to >= n) {
        return this.send(ws, { type: "error", message: "Bad attack" });
      }
      income(gs, Date.now());
      const amount = msg.amount === undefined || msg.amount === null ? undefined : Number(msg.amount);
      const res = attack(gs, userId, from, to, amount);
      if (!res.ok) return this.send(ws, { type: "error", message: res.error });
      (this.pendingMoves || (this.pendingMoves = [])).push({ from, to });
      await this.afterChange();
      return;
    }
    if (msg.type === "react") {
      if (gs.status !== "playing") return;
      if (!(gs.players || []).some((p) => p.id === userId)) return;
      const emoji = String(msg.emoji || "");
      if (!REACTION_EMOJIS.includes(emoji)) return;
      const now = Date.now();
      const last = this.reactAt.get(userId) || 0;
      if (now - last < REACTION_COOLDOWN_MS) return;
      this.reactAt.set(userId, now);
      const player = gs.players.find((p) => p.id === userId);
      const data = JSON.stringify({ type: "reaction", id: userId, name: player ? player.name : "Player", emoji });
      for (const sock of this.sockets) { try { sock.send(data); } catch {} }
    }
  }

  send(ws, msg) {
    try { ws.send(JSON.stringify(msg)); } catch {}
  }

  broadcast() {
    if (!this.gs) return;
    const moves = this.pendingMoves || [];
    this.pendingMoves = null;
    const msg = { type: "state", state: this.gs };
    if (moves.length) msg.moves = moves;
    const data = JSON.stringify(msg);
    for (const ws of this.sockets) { try { ws.send(data); } catch {} }
  }

  async persist() {
    await this.state.storage.put("gs", this.gs);
  }

  ensureTimer() {
    if (this.timer) return;
    this.timer = setInterval(() => this.tick().catch(() => {}), 1000);
  }

  async tick() {
    const gs = this.gs;
    if (!gs || gs.status !== "playing") return;
    const holdBefore = JSON.stringify(gs.keyHold || {});
    let changed = income(gs, Date.now()) > 0;
    // Push the moment a key-region hold starts/finishes so the countdown appears on time.
    if (holdBefore !== JSON.stringify(gs.keyHold || {})) changed = true;
    this.tickN++;
    if (this.tickN % 3 === 0) {
      for (const p of gs.players) {
        if (!p.bot || gs.status !== "playing") continue;
        const r = botAct(gs, p.id, p.difficulty || "normal");
        if (r) {
          changed = true;
          (this.pendingMoves || (this.pendingMoves = [])).push({ from: r.from, to: r.to });
        }
      }
    }
    if (changed || gs.status !== "playing") await this.afterChange();
  }

  async afterChange() {
    try { await this.persist(); } catch {}
    this.broadcast();
    if (this.gs.status === "ended") await this.finish();
  }

  async finish() {
    const gs = this.gs;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (gs.saved) return;
    gs.saved = true;
    await this.persist();
    const duration = Math.max(0, (gs.endedAt || Date.now()) - gs.startedAt);
    for (const p of gs.players) {
      if (p.bot || !p.id.startsWith("u")) continue;
      const uid = Number(p.id.slice(1));
      if (!Number.isFinite(uid)) continue;
      const s = gs.stats[p.id] || { captured: 0, lost: 0 };
      await this.env.DB.prepare(
        "INSERT INTO matches (user_id, mode, theme, result, captured, lost, duration_ms, played_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(uid, gs.label || "Online", gs.theme, didWin(gs, p.id) ? "win" : "loss", s.captured, s.lost, duration, Date.now()).run().catch(() => {});
    }
    if (gs.code) await this.env.DB.prepare("DELETE FROM rooms WHERE code = ?").bind(gs.code).run().catch(() => {});
  }
}
