export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export async function createSession(env, userId) {
  const token = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const maxAge = 30 * 86400;
  await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(token, userId, Date.now() + maxAge * 1000).run();
  return `sc_sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
}

export function clearSessionCookie() {
  return "sc_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0";
}

export async function getSessionUser(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(/(?:^|;\s*)sc_sid=([a-f0-9]+)/);
  if (!m) return null;
  const row = await env.DB.prepare(
    "SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?"
  ).bind(m[1], Date.now()).first();
  return row || null;
}

export async function findOrCreateGoogleUser(env, profile) {
  const existing = await env.DB.prepare("SELECT id, username FROM users WHERE google_sub = ?").bind(profile.sub).first();
  if (existing) return existing;
  const base = (profile.email || ("google_" + profile.sub)).slice(0, 180);
  const candidates = [base, base + "_" + String(profile.sub).slice(0, 8)];
  for (const username of candidates) {
    try {
      const res = await env.DB.prepare(
        "INSERT INTO users (username, pass_hash, salt, created_at, google_sub) VALUES (?, ?, ?, ?, ?)"
      ).bind(username, "", "", Date.now(), profile.sub).run();
      return { id: res.meta.last_row_id, username };
    } catch (e) {
      if (!String(e).includes("UNIQUE")) throw e;
    }
  }
  throw new Error("Could not create Google user");
}
export async function destroySession(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(/(?:^|;\s*)sc_sid=([a-f0-9]+)/);
  if (m) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(m[1]).run();
}