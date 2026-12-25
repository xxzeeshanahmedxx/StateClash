import { json, createSession, clearSessionCookie, getSessionUser, destroySession, findOrCreateGoogleUser } from "./auth.js";
import { MatchQueue } from "./rooms/queue.js";
import { GameRoom } from "./rooms/room.js";

export { MatchQueue, GameRoom };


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

      // ---- Auth (Google only) ----
      // Traditional email/password registration and login have been removed.

      // ---- Google OAuth ----
  if (path === "/api/auth/google" && request.method === "GET") {
    const clientId = env.GOOGLE_CLIENT_ID;
    const redirectUri = env.GOOGLE_REDIRECT_URI || new URL("/api/auth/google/callback", request.url).toString();
    if (!clientId) return json({ error: "Google sign-in is not configured" }, 503);
    const oauthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    oauthUrl.searchParams.set("client_id", clientId);
    oauthUrl.searchParams.set("redirect_uri", redirectUri);
    oauthUrl.searchParams.set("response_type", "code");
    oauthUrl.searchParams.set("scope", "openid email profile");
    oauthUrl.searchParams.set("state", crypto.randomUUID());
    oauthUrl.searchParams.set("prompt", "select_account");
    return Response.redirect(oauthUrl.toString(), 302);
  }

  if (path === "/api/auth/google/callback" && request.method === "GET") {
    const code = url.searchParams.get("code");
    const clientId = env.GOOGLE_CLIENT_ID;
    const clientSecret = env.GOOGLE_CLIENT_SECRET;
    const redirectUri = env.GOOGLE_REDIRECT_URI || new URL("/api/auth/google/callback", request.url).toString();
    if (!code || !clientId || !clientSecret) return json({ error: "Google sign-in is not configured" }, 503);
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code, client_id: clientId, client_secret: clientSecret,
        redirect_uri: redirectUri, grant_type: "authorization_code",
      }).toString(),
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenData.id_token) return json({ error: "Google sign-in failed" }, 400);
    const parts = tokenData.id_token.split(".");
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    const now = Math.floor(Date.now() / 1000);
    if (payload.iss !== "https://accounts.google.com" && payload.iss !== "accounts.google.com") return json({ error: "Bad issuer" }, 400);
    if (payload.aud !== clientId) return json({ error: "Bad audience" }, 400);
    if (!payload.exp || payload.exp < now) return json({ error: "Expired token" }, 400);
    if ((!payload.name || !payload.picture) && tokenData.access_token) {
      try {
        const uiRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
          headers: { Authorization: "Bearer " + tokenData.access_token },
        });
        const ui = await uiRes.json().catch(() => ({}));
        if (ui.name && !payload.name) payload.name = ui.name;
        if (ui.picture && !payload.picture) payload.picture = ui.picture;
      } catch {}
    }
    const u = await findOrCreateGoogleUser(env, { sub: payload.sub, email: payload.email, name: payload.name, picture: payload.picture });
    const cookie = await createSession(env, u.id);
    return new Response(null, { status: 302, headers: { Location: "/?dbg=1&n=" + encodeURIComponent(payload.name || "") + "&p=" + encodeURIComponent(payload.picture || ""), "Set-Cookie": cookie } });
  }

  // ---- Auth ----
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
