import { getMap, DEFAULT_MAP } from "./maps.js";

export const INCOME_MS = 5000;
export const OWNED_START = 3;
export const NEUTRAL_START = 2;

// Key regions objective: hold any 3 of the 5 marked regions for 30 seconds.
export const KEY_REGION_COUNT = 5;
export const KEY_REGIONS_NEEDED = 3;
export const KEY_HOLD_MS = 30000;

export function createGame({ players, theme = "classic", mode = "ffa", label = "", map = DEFAULT_MAP, keyRegions = false }) {
  const m = getMap(map);
  const count = m.states.length;
  const owners = {}, troops = {}, stats = {};
  const order = [...Array(count).keys()];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  players.forEach((p) => { stats[p.id] = { captured: 0, lost: 0 }; });
  const share = Math.floor(count / players.length);
  order.forEach((state, i) => {
    const p = i < share * players.length ? players[Math.floor(i / share)] : null;
    owners[state] = p ? p.id : null;
    troops[state] = p ? OWNED_START : NEUTRAL_START;
  });
  return {
    status: "playing", mode, label, theme, map: m.key, players,
    owners, troops, stats,
    keyRegions: !!keyRegions, keyHold: {},
    lastTick: Date.now(), startedAt: Date.now(), endedAt: 0, winner: null,
  };
}

// Troops that can leave a division while keeping the 1-troop garrison behind.
export function maxSend(troops) {
  return Math.max(0, Math.floor(Number(troops) || 0) - 1);
}

// Mirrors the combat rule in attack(): a capture needs strictly more attackers
// than defenders; otherwise the defender keeps the state with whatever is left.
export function attackOutcome(send, defenders) {
  const s = Math.max(0, Math.floor(Number(send) || 0));
  const d = Math.max(0, Math.floor(Number(defenders) || 0));
  return s > d ? { captured: true, left: s - d } : { captured: false, left: d - s };
}

const keyCache = new Map();

// Five well-spaced regions per map, picked deterministically by farthest-point
// sampling so every board has the same key regions for every player.
export function keyRegionIndices(target) {
  const m = target && Array.isArray(target.states) && target.key ? target : getMap(typeof target === "string" ? target : target?.map);
  if (keyCache.has(m.key)) return keyCache.get(m.key);
  const n = m.states.length;
  const k = Math.min(KEY_REGION_COUNT, n);
  const picked = n ? [0] : [];
  while (picked.length < k) {
    let best = -1, bestD = -1;
    for (let i = 0; i < n; i++) {
      if (picked.includes(i)) continue;
      let dmin = Infinity;
      for (const p of picked) {
        const dx = m.states[i].x - m.states[p].x;
        const dy = m.states[i].y - m.states[p].y;
        dmin = Math.min(dmin, dx * dx + dy * dy);
      }
      if (dmin > bestD) { bestD = dmin; best = i; }
    }
    if (best < 0) break;
    picked.push(best);
  }
  picked.sort((a, b) => a - b);
  keyCache.set(m.key, picked);
  return picked;
}

// The side (team in Team Up, otherwise the player) that a division owner belongs to.
function sideKeyOf(st, playerId) {
  const p = st.players.find((x) => x.id === playerId);
  if (st.mode === "teams" && p && p.team !== null && p.team !== undefined) return "t" + p.team;
  return "p" + playerId;
}

export function sideKey(st, playerId) {
  return sideKeyOf(st, playerId);
}

// Tracks how long each side has continuously held at least 3 key regions.
// Returns true when that hold reaches KEY_HOLD_MS and ends the match.
function updateKeyHold(st, now) {
  if (!st.keyRegions || st.status !== "playing") return false;
  const keys = keyRegionIndices(st);
  const counts = {};
  for (const i of keys) {
    const o = st.owners[i];
    if (o === null || o === undefined) continue;
    const sk = sideKeyOf(st, o);
    counts[sk] = (counts[sk] || 0) + 1;
  }
  if (!st.keyHold || typeof st.keyHold !== "object") st.keyHold = {};
  for (const sk of Object.keys(counts)) {
    if (counts[sk] < KEY_REGIONS_NEEDED) continue;
    const since = st.keyHold[sk];
    if (since === null || since === undefined) {
      st.keyHold[sk] = now;
    } else if (now - since >= KEY_HOLD_MS) {
      if (sk[0] === "t") finish(st, { type: "team", team: Number(sk.slice(1)) });
      else finish(st, { type: "player", id: sk.slice(1) });
      return true;
    }
  }
  for (const sk of Object.keys(st.keyHold)) {
    if (!counts[sk] || counts[sk] < KEY_REGIONS_NEEDED) delete st.keyHold[sk];
  }
  return false;
}

export function income(st, now = Date.now()) {
  if (st.status !== "playing") return 0;
  const ticks = Math.floor((now - st.lastTick) / INCOME_MS);
  if (ticks > 0) {
    st.lastTick += ticks * INCOME_MS;
    const count = getMap(st.map).states.length;
    for (let i = 0; i < count; i++) if (st.owners[i] !== null) st.troops[i] += ticks;
  }
  checkWin(st, now);
  return ticks > 0 ? ticks : 0;
}

// `amount` is how many troops to send (at least 1, at most troops[from] - 1).
// When omitted, every troop except the 1-troop garrison is sent (bot/legacy behaviour).
export function attack(st, playerId, from, to, amount) {
  if (st.status !== "playing") return { ok: false, error: "Game over" };
  if (st.owners[from] !== playerId) return { ok: false, error: "Not your division" };
  if (st.owners[to] === playerId) return { ok: false, error: "Already yours" };
  const max = maxSend(st.troops[from]);
  if (max < 1) return { ok: false, error: "Need 2+ troops to attack" };
  let send = max;
  if (amount !== undefined && amount !== null) {
    send = Number(amount);
    if (!Number.isInteger(send) || send < 1 || send > max) {
      return { ok: false, error: `Choose 1-${max} troops` };
    }
  }
  const def = st.troops[to];
  st.troops[from] -= send;
  const prev = st.owners[to];
  let captured = false;
  if (send > def) {
    captured = true;
    st.owners[to] = playerId;
    st.troops[to] = send - def;
    st.stats[playerId].captured++;
    if (prev !== null) st.stats[prev].lost++;
  } else {
    st.troops[to] = def - send;
  }
  checkWin(st, Date.now());
  return { ok: true, captured, from, to, prev, send };
}

export function checkWin(st, now = Date.now()) {
  if (st.status !== "playing") return true;
  if (updateKeyHold(st, now)) return true;
  const count = getMap(st.map).states.length;
  if (st.mode === "teams") {
    const counts = {};
    let neutral = 0;
    for (let i = 0; i < count; i++) {
      const o = st.owners[i];
      if (o === null) { neutral++; continue; }
      const p = st.players.find((x) => x.id === o);
      const t = p ? p.team : 0;
      counts[t] = (counts[t] || 0) + 1;
    }
    for (const t in counts) {
      if (counts[t] === count) { finish(st, { type: "team", team: Number(t) }); return true; }
    }
    return false;
  }
  const counts = {};
  for (let i = 0; i < count; i++) {
    const o = st.owners[i];
    if (o !== null) counts[o] = (counts[o] || 0) + 1;
  }
  for (const p of st.players) {
    if (counts[p.id] === count) { finish(st, { type: "player", id: p.id }); return true; }
  }
  // Last player with any division standing wins, even if neutral land is left.
  const alive = st.players.filter((p) => counts[p.id] > 0);
  if (alive.length === 1) { finish(st, { type: "player", id: alive[0].id }); return true; }
  return false;
}

function finish(st, winner) {
  st.status = "ended";
  st.winner = winner;
  st.endedAt = Date.now();
}

export function myTeam(st, id) {
  const p = st.players.find((x) => x.id === id);
  return p ? p.team : null;
}

export function didWin(st, id) {
  if (!st.winner) return false;
  if (st.winner.type === "player") return st.winner.id === id;
  return myTeam(st, id) === st.winner.team;
}
