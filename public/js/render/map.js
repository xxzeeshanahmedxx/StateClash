import { getMap, mapLabel } from "/shared/maps.js";
import { PLAYER_COLORS, THEMES, themeColors } from "/shared/themes.js";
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

function legendHtml(st, states, counts) {
  return st.players.map((p) => {
    const abbr = p.name.length > 10 ? p.name.slice(0, 10) : p.name;
    return `<span class="leg" style="--c:${colorFor(st, p.id)}"><i></i>${esc(abbr)} <b>${counts[p.id] || 0}</b></span>`;
  }).join("");
}

function infoHtml(st, view, selected) {
  if (selected !== null && selected !== undefined) {
    return `<b>${st.troops[selected]} troops</b><span class="info-sep">&middot;</span>Tap a neighbouring division`;
  } else if (view.note) {
    return `<span class="info-note">${esc(view.note)}</span>`;
  }
  return `Tap your division, then a target`;
}

function overlayHtml(won, allowAgain) {
  return `<div class="overlay ${won ? "win" : "lose"}" data-key="${won ? "win" : "lose"}"><div class="panel result-panel">
      <div class="result-icon">${icon(won ? "trophy" : "flag", 32)}</div>
      <h2>${won ? "Victory" : "Defeat"}</h2>
      <p class="result-sub">${won ? "The map is yours." : "The map slipped away."}</p>
      <div class="actions">
        ${allowAgain ? `<button id="btnAgain">${icon("rotate", 16)} Again</button>` : ""}
        <button id="btnMenu" class="secondary">${icon("arrow-left", 16)} Menu</button>
      </div>
    </div></div>`;
}

// Rebuild only when switching to a different game; otherwise update in place so
// the board never re-mounts (and never re-plays its fade-in) on every tick.
export function renderGameScreen(root, st, view) {
  const map = getMap(st.map);
  const playersKey = st.players.map((p) => p.id).join(",");
  const existing = root.querySelector(":scope > .game");
  if (existing && existing.dataset.map === map.key && existing.dataset.players === playersKey) {
    patchGameScreen(existing, st, view, map);
    return;
  }
  mountGameScreen(root, st, view, map, playersKey);
}

function patchGameScreen(game, st, view, map) {
  const { myId, selected } = view;
  const me = st.players.find((p) => p.id === myId);
  const theme = themeColors(st.theme);
  const themeName = (THEMES[st.theme] || THEMES.classic).name;
  const states = map.states;
  const neighbors = map.neighbors;

  const cls = `game theme-${st.theme}`;
  if (game.className !== cls) game.className = cls;
  game.style.setProperty("--neutral", theme.tile);

  const title = game.querySelector(".gtitle");
  const titleText = view.title || st.label || "StateClash";
  if (title.textContent !== titleText) title.textContent = titleText;

  const meta = game.querySelector(".hud-meta");
  const metaHtml = `<span class="theme-dot" style="background:${theme.tile}"></span>${esc(mapLabel(st.map))} &middot; ${esc(themeName)}`;
  if (meta._h !== metaHtml) { meta.innerHTML = metaHtml; meta._h = metaHtml; }

  const who = game.querySelector(".who");
  const whoColor = me ? colorFor(st, me.id) : "var(--muted)";
  if (who.style.getPropertyValue("--c") !== whoColor) who.style.setProperty("--c", whoColor);
  const whoName = who.lastElementChild;
  const nameText = me ? me.name : "";
  if (whoName.textContent !== nameText) whoName.textContent = nameText;

  const counts = {};
  for (let i = 0; i < states.length; i++) {
    if (st.owners[i] !== null) counts[st.owners[i]] = (counts[st.owners[i]] || 0) + 1;
  }
  const legend = game.querySelector(".legend");
  const lHtml = legendHtml(st, states, counts);
  if (legend._h !== lHtml) { legend.innerHTML = lHtml; legend._h = lHtml; }

  const paths = game.querySelectorAll(".tile");
  const badges = game.querySelectorAll(".tile-badge");
  for (let i = 0; i < states.length; i++) {
    const p = paths[i];
    const color = colorFor(st, st.owners[i]);
    if (p._c !== color) { p.style.setProperty("--c", color); p._c = color; }
    const isTarget = selected !== null && selected !== undefined && neighbors[selected].includes(i) && st.owners[i] !== myId;
    const wantSel = i === selected;
    if (p.classList.contains("sel") !== wantSel) p.classList.toggle("sel", wantSel);
    if (p.classList.contains("target") !== isTarget) p.classList.toggle("target", isTarget);
    const label = `Division ${i + 1}, ${st.troops[i]} troops`;
    if (p.getAttribute("aria-label") !== label) p.setAttribute("aria-label", label);
    const b = badges[i];
    const t = String(st.troops[i]);
    if (b.textContent !== t) b.textContent = t;
  }

  const info = game.querySelector(".infobar");
  const iHtml = infoHtml(st, view, selected);
  if (info._h !== iHtml) { info.innerHTML = iHtml; info._h = iHtml; }

  const overlay = game.querySelector(".overlay");
  if (st.status === "ended") {
    const won = didWin(st, myId);
    const key = won ? "win" : "lose";
    if (!overlay || overlay.dataset.key !== key) {
      if (overlay) overlay.remove();
      game.insertAdjacentHTML("beforeend", overlayHtml(won, view.allowAgain));
    }
  } else if (overlay) {
    overlay.remove();
  }
}

function mountGameScreen(root, st, view, map, playersKey) {
  const { myId, selected } = view;
  const me = st.players.find((p) => p.id === myId);
  const theme = themeColors(st.theme);
  const themeName = (THEMES[st.theme] || THEMES.classic).name;
  const states = map.states;
  const neighbors = map.neighbors;

  const counts = {};
  for (let i = 0; i < states.length; i++) {
    if (st.owners[i] !== null) counts[st.owners[i]] = (counts[st.owners[i]] || 0) + 1;
  }
  const legend = legendHtml(st, states, counts);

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

  const info = infoHtml(st, view, selected);
  const overlay = st.status === "ended" ? overlayHtml(didWin(st, myId), view.allowAgain) : "";

  root.innerHTML = `<div class="${`game theme-${st.theme}`}" data-map="${esc(map.key)}" data-players="${esc(playersKey)}" style="--neutral:${theme.tile}">
    <header class="hud">
      <button class="icon-btn hud-back" id="btnLeave" title="Back to menu" aria-label="Back to menu">${icon("arrow-left", 18)}</button>
      <div class="hud-title">
        <div class="gtitle">${esc(view.title || st.label || "StateClash")}</div>
        <div class="hud-meta"><span class="theme-dot" style="background:${theme.tile}"></span>${esc(mapLabel(st.map))} &middot; ${esc(themeName)}</div>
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
