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
  const email = profile.email || ("google_" + profile.sub);
  const existing = await env.DB.prepare("SELECT id, username FROM users WHERE username = ?").bind(email).first();
  if (existing) return existing;
  try {
    const res = await env.DB.prepare(
      "INSERT INTO users (username, pass_hash, salt, created_at) VALUES (?, ?, ?, ?)"
    ).bind(email, "", "", Date.now()).run();
    return { id: res.meta.last_row_id, username: email };
  } catch (e) {
    if (String(e).includes("UNIQUE")) {
      const row = await env.DB.prepare("SELECT id, username FROM users WHERE username = ?").bind(email).first();
      if (row) return row;
    }
    throw e;
  }
}
export async function destroySession(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(/(?:^|;\s*)sc_sid=([a-f0-9]+)/);
  if (m) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(m[1]).run();
}