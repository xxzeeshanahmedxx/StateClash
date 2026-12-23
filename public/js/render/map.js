import { STATES, NEIGHBORS } from "/shared/us-states.js";
import { PLAYER_COLORS, THEMES } from "/shared/themes.js";
import { didWin } from "/shared/rules.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function colorFor(st, pid) {
  if (pid === null || pid === undefined) return "var(--neutral)";
  const idx = st.players.findIndex((p) => p.id === pid);
  if (idx < 0) return "#555";
  const p = st.players[idx];
  if (st.mode === "teams" && p.team !== null && p.team !== undefined) return PLAYER_COLORS[p.team % PLAYER_COLORS.length];
  return PLAYER_COLORS[idx % PLAYER_COLORS.length];
}

export function renderGameScreen(root, st, view) {
  const { myId, selected } = view;
  const me = st.players.find((p) => p.id === myId);
  const theme = THEMES[st.theme] || THEMES.classic;
  const counts = {};
  for (let i = 0; i < STATES.length; i++) if (st.owners[i] !== null) counts[st.owners[i]] = (counts[st.owners[i]] || 0) + 1;

  const legend = st.players.map((p) => {
    const abbr = p.name.length > 10 ? p.name.slice(0, 10) : p.name;
    return `<span class="leg" style="--c:${colorFor(st, p.id)}"><i></i>${esc(abbr)} <b>${counts[p.id] || 0}</b></span>`;
  }).join("");

  const tiles = STATES.map((s, i) => {
    const isTarget = selected !== null && selected !== undefined && NEIGHBORS[selected].includes(i) && st.owners[i] !== myId;
    return `<button class="tile${i === selected ? " sel" : ""}${isTarget ? " target" : ""}" data-i="${i}" style="left:${s.x}%;top:${s.y}%;--c:${colorFor(st, st.owners[i])}" title="${esc(s.name)}"><span class="abbr">${s.abbr}</span><b class="tr">${st.troops[i]}</b></button>`;
  }).join("");

  let info;
  if (selected !== null && selected !== undefined) {
    info = `<b>${esc(STATES[selected].name)}</b> · ${st.troops[selected]} — pick a neighbor`;
  } else {
    info = view.note || "Select your state, then a target";
  }

  let overlay = "";
  if (st.status === "ended") {
    const won = didWin(st, myId);
    overlay = `<div class="overlay"><div class="panel">
      <h2>${won ? "Victory!" : "Defeat"}</h2>
      <div class="row" style="justify-content:center;margin-top:12px">
        ${view.allowAgain ? `<button id="btnAgain" class="shrink">Play Again</button>` : ""}
        <button id="btnMenu" class="secondary shrink">Menu</button>
      </div>
    </div></div>`;
  }

  root.innerHTML = `<div class="game theme-${st.theme}" style="--neutral:${theme.tile}">
    <div class="topbar">
      <button class="ghost" id="btnLeave">← Menu</button>
      <div class="gtitle">${esc(view.title || st.label || "StateClash")} · ${esc(theme.name)}</div>
      <div class="who">${me ? esc(me.name) : ""}</div>
    </div>
    <div class="legend">${legend}</div>
    <div class="mapwrap" style="background:${theme.bg}">
      <div class="map">${tiles}</div>
    </div>
    <div class="infobar">${info}</div>
    ${overlay}
  </div>`;
}
