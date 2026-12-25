export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export async function createSession(env, userId, secure = true) {
  const token = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const maxAge = 30 * 86400;
  await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(token, userId, Date.now() + maxAge * 1000).run();
  return `sc_sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

export function clearSessionCookie(secure = true) {
  return `sc_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}

export async function getSessionUser(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(/(?:^|;\s*)sc_sid=([a-f0-9]+)/);
  if (!m) return null;
  try {
    const row = await env.DB.prepare(
      "SELECT u.id, u.username, u.avatar_url FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?"
    ).bind(m[1], Date.now()).first();
    return row || null;
  } catch {
    const row = await env.DB.prepare(
      "SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?"
    ).bind(m[1], Date.now()).first();
    return row ? { ...row, avatar_url: null } : null;
  }
}

export async function destroySession(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(/(?:^|;\s*)sc_sid=([a-f0-9]+)/);
  if (m) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(m[1]).run();
}

export async function findOrCreateGoogleUser(env, profile) {
  const email = profile.email || ("google_" + profile.sub);
  const preferred = (profile.name || email).trim() || email;

  // Find existing by email-username or preferred name.
  let existing = null;
  try {
    existing = await env.DB.prepare("SELECT id, username, avatar_url FROM users WHERE username = ?").bind(email).first();
  } catch {
    existing = await env.DB.prepare("SELECT id, username FROM users WHERE username = ?").bind(email).first();
    if (existing) existing.avatar_url = null;
  }
  if (!existing) {
    try {
      existing = await env.DB.prepare("SELECT id, username, avatar_url FROM users WHERE username = ?").bind(preferred).first();
    } catch {
      existing = await env.DB.prepare("SELECT id, username FROM users WHERE username = ?").bind(preferred).first();
      if (existing) existing.avatar_url = null;
    }
  }

  if (existing) {
    // Upgrade username to the Google display name when possible.
    if (preferred && preferred !== existing.username) {
      try {
        await env.DB.prepare("UPDATE users SET username = ? WHERE id = ?").bind(preferred, existing.id).run();
        existing.username = preferred;
      } catch {}
    }
    if (profile.picture && profile.picture !== existing.avatar_url) {
      try {
        await env.DB.prepare("UPDATE users SET avatar_url = ? WHERE id = ?").bind(profile.picture, existing.id).run();
        existing.avatar_url = profile.picture;
      } catch {}
    }
    return existing;
  }

  // Create new user with the Google display name.
  const candidates = [preferred, preferred + "_" + String(profile.sub).slice(0, 6), email];
  for (const username of candidates) {
    try {
      const res = await env.DB.prepare(
        "INSERT INTO users (username, pass_hash, salt, created_at, avatar_url) VALUES (?, ?, ?, ?, ?)"
      ).bind(username, "", "", Date.now(), profile.picture || null).run();
      return { id: res.meta.last_row_id, username, avatar_url: profile.picture || null };
    } catch (e) {
      if (String(e).includes("no such column")) {
        const res = await env.DB.prepare(
          "INSERT INTO users (username, pass_hash, salt, created_at) VALUES (?, ?, ?, ?)"
        ).bind(username, "", "", Date.now()).run();
        return { id: res.meta.last_row_id, username, avatar_url: null };
      }
      if (!String(e).includes("UNIQUE")) throw e;
    }
  }
  throw new Error("Could not create Google user");
}