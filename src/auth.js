const ITER = 100000;
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

async function pbkdf2(password, saltHex) {
  const salt = new Uint8Array(saltHex.match(/.{2}/g).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, key, 256);
  return hex(bits);
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export async function createUser(env, username, password) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await pbkdf2(password, salt);
  try {
    const res = await env.DB.prepare("INSERT INTO users (username, pass_hash, salt, created_at) VALUES (?, ?, ?, ?)")
      .bind(username, hash, salt, Date.now()).run();
    return { id: res.meta.last_row_id, username };
  } catch (e) {
    if (String(e).includes("UNIQUE")) return { error: "Username taken", status: 409 };
    throw e;
  }
}

export async function verifyUser(env, username, password) {
  const row = await env.DB.prepare("SELECT * FROM users WHERE username = ?").bind(username).first();
  if (!row) return null;
  const hash = await pbkdf2(password, row.salt);
  if (hash !== row.pass_hash) return null;
  return { id: row.id, username: row.username };
}

export async function createSession(env, userId) {
  const token = hex(crypto.getRandomValues(new Uint8Array(24)));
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

export async function destroySession(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(/(?:^|;\s*)sc_sid=([a-f0-9]+)/);
  if (m) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(m[1]).run();
}
