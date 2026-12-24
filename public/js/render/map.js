import { STATES, NEIGHBORS } from "/shared/us-states.js";
import { PLAYER_COLORS, THEMES } from "/shared/themes.js";
import { didWin } from "/shared/rules.js";
import { icon } from "../icons.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// The map data sits in a small part of its 0-100 box. Spread it over the board.
const X0 = 4, X1 = 71, Y0 = 8, Y1 = 87;
const mx = (x) => (8 + ((x - X0) / (X1 - X0)) * 84).toFixed(2);
const my = (y) => (8 + ((y - Y0) / (Y1 - Y0)) * 84).toFixed(2);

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
  for (let i = 0; i < STATES.length; i++) {
    if (st.owners[i] !== null) counts[st.owners[i]] = (counts[st.owners[i]] || 0) + 1;
  }

  const legend = st.players.map((p) => {
    const abbr = p.name.length > 10 ? p.name.slice(0, 10) : p.name;
    return `<span class="leg" style="--c:${colorFor(st, p.id)}"><i></i>${esc(abbr)} <b>${counts[p.id] || 0}</b></span>`;
  }).join("");

  const tiles = STATES.map((s, i) => {
    const isTarget = selected !== null && selected !== undefined && NEIGHBORS[selected].includes(i) && st.owners[i] !== myId;
    return `<button class="tile${i === selected ? " sel" : ""}${isTarget ? " target" : ""}" data-i="${i}" style="left:${mx(s.x)}%;top:${my(s.y)}%;--c:${colorFor(st, st.owners[i])}" title="${esc(s.name)}" aria-label="${esc(s.name)}, ${st.troops[i]} troops"><span class="abbr">${s.abbr}</span><b class="tr">${st.troops[i]}</b></button>`;
  }).join("");

  let info;
  if (selected !== null && selected !== undefined) {
    info = `<b>${esc(STATES[selected].name)}</b><span class="info-sep">&middot;</span>${st.troops[selected]} troops<span class="info-sep">&middot;</span>Tap a neighbour`;
  } else if (view.note) {
    info = `<span class="info-note">${esc(view.note)}</span>`;
  } else {
    info = `Tap your state, then a target`;
  }

  let overlay = "";
  if (st.status === "ended") {
    const won = didWin(st, myId);
    overlay = `<div class="overlay ${won ? "win" : "lose"}"><div class="panel result-panel">
      <div class="result-icon">${icon(won ? "trophy" : "flag", 32)}</div>
      <h2>${won ? "Victory" : "Defeat"}</h2>
      <p class="result-sub">${won ? "The map is yours." : "The states slipped away."}</p>
      <div class="actions">
        ${view.allowAgain ? `<button id="btnAgain">${icon("rotate", 16)} Again</button>` : ""}
        <button id="btnMenu" class="secondary">${icon("arrow-left", 16)} Menu</button>
      </div>
    </div></div>`;
  }

  root.innerHTML = `<div class="game theme-${st.theme}" style="--neutral:${theme.tile}">
    <header class="hud">
      <button class="icon-btn hud-back" id="btnLeave" title="Back to menu" aria-label="Back to menu">${icon("arrow-left", 18)}<span>Menu</span></button>
      <div class="hud-title">
        <div class="gtitle">${esc(view.title || st.label || "StateClash")}</div>
        <div class="hud-meta"><span class="theme-dot" style="background:${theme.tile}"></span>${esc(theme.name)}</div>
      </div>
      <div class="who" style="--c:${me ? colorFor(st, me.id) : "var(--muted)"}">
        <span class="who-dot"></span><span>${me ? esc(me.name) : ""}</span>
      </div>
    </header>
    <div class="legend">${legend}</div>
    <div class="mapwrap" style="background:${theme.bg}">
      <div class="map">${tiles}</div>
    </div>
    <div class="infobar">${info}</div>
    ${overlay}
  </div>`;
}
