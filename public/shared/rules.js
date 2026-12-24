import { getMap, DEFAULT_MAP } from "./maps.js";

export const INCOME_MS = 5000;
export const OWNED_START = 3;
export const NEUTRAL_START = 2;

export function createGame({ players, theme = "classic", mode = "ffa", label = "", map = DEFAULT_MAP }) {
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
    lastTick: Date.now(), startedAt: Date.now(), endedAt: 0, winner: null,
  };
}

export function income(st, now = Date.now()) {
  const ticks = Math.floor((now - st.lastTick) / INCOME_MS);
  if (ticks <= 0 || st.status !== "playing") return 0;
  st.lastTick += ticks * INCOME_MS;
  const count = getMap(st.map).states.length;
  for (let i = 0; i < count; i++) if (st.owners[i] !== null) st.troops[i] += ticks;
  return ticks;
}

export function attack(st, playerId, from, to) {
  if (st.status !== "playing") return { ok: false, error: "Game over" };
  if (st.owners[from] !== playerId) return { ok: false, error: "Not your division" };
  if (st.owners[to] === playerId) return { ok: false, error: "Already yours" };
  if (st.troops[from] <= 1) return { ok: false, error: "Need 2+ troops to attack" };
  const send = st.troops[from] - 1;
  const def = st.troops[to];
  st.troops[from] = 1;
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
  checkWin(st);
  return { ok: true, captured, from, to, prev };
}

export function checkWin(st) {
  if (st.status !== "playing") return;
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
      if (counts[t] === count) { finish(st, { type: "team", team: Number(t) }); return; }
    }
    return;
  }
  const counts = {};
  for (let i = 0; i < count; i++) {
    const o = st.owners[i];
    if (o !== null) counts[o] = (counts[o] || 0) + 1;
  }
  for (const p of st.players) {
    if (counts[p.id] === count) { finish(st, { type: "player", id: p.id }); return; }
  }
  // Last player with any division standing wins, even if neutral land is left.
  const alive = st.players.filter((p) => counts[p.id] > 0);
  if (alive.length === 1) finish(st, { type: "player", id: alive[0].id });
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
