import { json, createUser, verifyUser, createSession, clearSessionCookie, getSessionUser, destroySession } from "./auth.js";
import { MatchQueue } from "./rooms/queue.js";
import { GameRoom } from "./rooms/room.js";

export { MatchQueue, GameRoom };

const USER_RE = /^[A-Za-z0-9_]{3,20}$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Mobile UI at /m (desktop UI at /)
    if (path === "/m" || path === "/m/") {
      const idx = await env.ASSETS.fetch(new Request(new URL("/", url).toString()));
      return new Response(idx.body, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }

    if (!path.startsWith("/api/")) return env.ASSETS.fetch(request);

    try {
      // ---- WebSockets ----
      if (path === "/api/ws/queue" || path.startsWith("/api/ws/room/")) {
        const user = await getSessionUser(request, env);
        if (!user) return json({ error: "Sign in first" }, 401);
        const headers = new Headers(request.headers);
        headers.set("X-User-Id", String(user.id));
        headers.set("X-Username", encodeURIComponent(user.username));
        const target = path === "/api/ws/queue"
          ? env.MATCH_QUEUE.get(env.MATCH_QUEUE.idFromName("global"))
          : env.GAME_ROOM.get(env.GAME_ROOM.idFromName(path.slice("/api/ws/room/".length)));
        return target.fetch(new Request("https://do/ws", { headers }));
      }

      // ---- Auth ----
      if (path === "/api/register" && request.method === "POST") {
        const { username, password } = await request.json().catch(() => ({}));
        if (!USER_RE.test(username || "")) return json({ error: "Username: 3-20 letters, numbers, _" }, 400);
        if (typeof password !== "string" || password.length < 8) return json({ error: "Password must be 8+ characters" }, 400);
        const u = await createUser(env, username, password);
        if (u.error) return json({ error: u.error }, u.status);
        const cookie = await createSession(env, u.id);
        return json({ user: u }, 200, { "Set-Cookie": cookie });
      }
      if (path === "/api/login" && request.method === "POST") {
        const { username, password } = await request.json().catch(() => ({}));
        const u = await verifyUser(env, username || "", password || "");
        if (!u) return json({ error: "Wrong username or password" }, 401);
        const cookie = await createSession(env, u.id);
        return json({ user: u }, 200, { "Set-Cookie": cookie });
      }
      if (path === "/api/logout" && request.method === "POST") {
        await destroySession(request, env);
        return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
      }

      const user = await getSessionUser(request, env);
      if (path === "/api/me") return json({ user: user || null });
      if (!user) return json({ error: "Sign in first" }, 401);

      // ---- History ----
      if (path === "/api/history" && request.method === "GET") {
        const { results } = await env.DB.prepare(
          "SELECT mode, theme, result, captured, lost, duration_ms, played_at FROM matches WHERE user_id = ? ORDER BY played_at DESC LIMIT 50"
        ).bind(user.id).all();
        const stats = await env.DB.prepare(
          "SELECT COUNT(*) AS games, COALESCE(SUM(result = 'win'), 0) AS wins, COALESCE(SUM(captured), 0) AS captured, COALESCE(SUM(lost), 0) AS lost FROM matches WHERE user_id = ?"
        ).bind(user.id).first();
        return json({ history: results, stats });
      }
      if (path === "/api/history" && request.method === "POST") {
        const b = await request.json().catch(() => ({}));
        if (!["win", "loss"].includes(b.result)) return json({ error: "Bad result" }, 400);
        await env.DB.prepare(
          "INSERT INTO matches (user_id, mode, theme, result, captured, lost, duration_ms, played_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(user.id, String(b.mode || "Solo").slice(0, 40), String(b.theme || "classic").slice(0, 20), b.result,
          Math.max(0, b.captured | 0), Math.max(0, b.lost | 0), Math.max(0, b.duration | 0), Date.now()).run();
        return json({ ok: true });
      }

      // ---- Custom match ----
      if (path === "/api/custom/create" && request.method === "POST") {
        const b = await request.json().catch(() => ({}));
        const mode = b.mode === "teams" ? "teams" : "ffa";
        const teamSize = [2, 3].includes(b.teamSize) ? b.teamSize : 2;
        const theme = ["classic", "desert", "arctic"].includes(b.theme) ? b.theme : "classic";
        const map = ["heartland", "wilds", "isles"].includes(b.map) ? b.map : "heartland";
        const roomId = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
        const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join("");
        await env.DB.prepare("INSERT INTO rooms (code, room_id, created_at) VALUES (?, ?, ?)").bind(code, roomId, Date.now()).run();
        const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(roomId));
        await stub.fetch("https://do/init", {
          method: "POST",
          body: JSON.stringify({ roomId, code, mode, teamSize, theme, map, hostId: "u" + user.id, hostName: user.username }),
        });
        return json({ roomId, code });
      }
      if (path === "/api/custom/join" && request.method === "POST") {
        const b = await request.json().catch(() => ({}));
        const code = String(b.code || "").trim().toUpperCase();
        const row = await env.DB.prepare("SELECT room_id FROM rooms WHERE code = ?").bind(code).first();
        if (!row) return json({ error: "Room code not found" }, 404);
        return json({ roomId: row.room_id });
      }

      return json({ error: "Not found" }, 404);
    } catch (e) {
      return json({ error: "Server error" }, 500);
    }
  },
};
