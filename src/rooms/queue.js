const WAIT_MS = 15000;
const BOTS = [
  { id: "b1", name: "Bot Rex", bot: true, difficulty: "normal", team: null },
  { id: "b2", name: "Bot Nova", bot: true, difficulty: "hard", team: null },
  { id: "b3", name: "Bot Ash", bot: true, difficulty: "easy", team: null },
];

// Durable Object: global Quick Match queue. Pairs 2-4 players; bots fill to 4 after ~15s.
export class MatchQueue {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.waiting = [];
  }

  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected WebSocket", { status: 426 });
    }
    const userId = "u" + request.headers.get("X-User-Id");
    const username = decodeURIComponent(request.headers.get("X-Username") || "Player");
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const entry = { ws: server, userId, username };
    this.waiting.push(entry);
    server.addEventListener("close", () => {
      this.waiting = this.waiting.filter((w) => w !== entry);
    });
    server.addEventListener("error", () => {
      this.waiting = this.waiting.filter((w) => w !== entry);
    });
    this.send(server, { type: "waiting", count: this.waiting.length });
    if (this.waiting.length >= 4) {
      await this.startMatch();
    } else if (!(await this.state.storage.getAlarm())) {
      await this.state.storage.setAlarm(Date.now() + WAIT_MS);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async alarm() {
    await this.startMatch();
    if (this.waiting.length > 0) await this.state.storage.setAlarm(Date.now() + WAIT_MS);
  }

  send(ws, msg) {
    try { ws.send(JSON.stringify(msg)); } catch {}
  }

  async startMatch() {
    if (!this.waiting.length) return;
    const group = this.waiting.splice(0, 4);
    const humans = group.map((g) => ({ id: g.userId, name: g.username, team: null }));
    const players = humans.concat(BOTS.slice(0, Math.max(1, 4 - humans.length)));
    const roomId = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    const themes = ["classic", "desert", "arctic"];
    const theme = themes[Math.floor(Math.random() * themes.length)];
    const maps = ["heartland", "wilds", "isles"];
    const map = maps[Math.floor(Math.random() * maps.length)];
    const stub = this.env.GAME_ROOM.get(this.env.GAME_ROOM.idFromName(roomId));
    await stub.fetch("https://do/init", {
      method: "POST",
      body: JSON.stringify({ roomId, mode: "ffa", theme, map, hostId: humans[0].id, players, autostart: true, label: "Quick Match" }),
    });
    for (const g of group) {
      this.send(g.ws, { type: "matched", roomId });
      try { g.ws.close(1000, "matched"); } catch {}
    }
  }
}
