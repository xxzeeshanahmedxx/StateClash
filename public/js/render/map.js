import { getMap, mapLabel } from "/shared/maps.js";
import { PLAYER_COLORS, THEMES } from "/shared/themes.js";
import { didWin } from "/shared/rules.js";
import { icon } from "../icons.js";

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
  const map = getMap(st.map);
  const states = map.states;
  const neighbors = map.neighbors;

  const counts = {};
  for (let i = 0; i < states.length; i++) {
    if (st.owners[i] !== null) counts[st.owners[i]] = (counts[st.owners[i]] || 0) + 1;
  }

  const legend = st.players.map((p) => {
    const abbr = p.name.length > 10 ? p.name.slice(0, 10) : p.name;
    return `<span class="leg" style="--c:${colorFor(st, p.id)}"><i></i>${esc(abbr)} <b>${counts[p.id] || 0}</b></span>`;
  }).join("");

  const lanes = (map.lanes || []).map(([a, b]) => {
    const p1 = states[a], p2 = states[b];
    return `<line class="lane" x1="${(p1.x * map.w / 100).toFixed(1)}" y1="${(p1.y * map.h / 100).toFixed(1)}" x2="${(p2.x * map.w / 100).toFixed(1)}" y2="${(p2.y * map.h / 100).toFixed(1)}"></line>`;
  }).join("");

  const regions = states.map((s, i) => {
    const isTarget = selected !== null && selected !== undefined && neighbors[selected].includes(i) && st.owners[i] !== myId;
    return `<path class="tile${i === selected ? " sel" : ""}${isTarget ? " target" : ""}" data-i="${i}" d="${s.d}" style="--c:${colorFor(st, st.owners[i])}" aria-label="Division ${i + 1}, ${st.troops[i]} troops"></path>`;
  }).join("");

  const badges = states.map((s, i) =>
    `<span class="tile-badge" data-i="${i}" style="left:${s.x}%;top:${s.y}%">${st.troops[i]}</span>`
  ).join("");

  let info;
  if (selected !== null && selected !== undefined) {
    info = `<b>${st.troops[selected]} troops</b><span class="info-sep">&middot;</span>Tap a neighbouring division`;
  } else if (view.note) {
    info = `<span class="info-note">${esc(view.note)}</span>`;
  } else {
    info = `Tap your division, then a target`;
  }

  let overlay = "";
  if (st.status === "ended") {
    const won = didWin(st, myId);
    overlay = `<div class="overlay ${won ? "win" : "lose"}"><div class="panel result-panel">
      <div class="result-icon">${icon(won ? "trophy" : "flag", 32)}</div>
      <h2>${won ? "Victory" : "Defeat"}</h2>
      <p class="result-sub">${won ? "The map is yours." : "The map slipped away."}</p>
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
        <div class="hud-meta"><span class="theme-dot" style="background:${theme.tile}"></span>${esc(mapLabel(st.map))} &middot; ${esc(theme.name)}</div>
      </div>
      <div class="who" style="--c:${me ? colorFor(st, me.id) : "var(--muted)"}">
        <span class="who-dot"></span><span>${me ? esc(me.name) : ""}</span>
      </div>
    </header>
    <div class="legend">${legend}</div>
    <div class="mapwrap" style="background:${theme.bg}">
      <div class="map">
        <svg class="map-svg" viewBox="0 0 ${map.w} ${map.h}" preserveAspectRatio="none" role="group" aria-label="${esc(map.name)} map">${lanes}${regions}</svg>
        <div class="map-badges">${badges}</div>
      </div>
    </div>
    <div class="infobar">${info}</div>
    ${overlay}
  </div>`;
}
