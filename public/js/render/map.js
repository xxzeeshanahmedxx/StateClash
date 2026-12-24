import { getMap, mapLabel } from "/shared/maps.js";
import { PLAYER_COLORS, THEMES, themeColors } from "/shared/themes.js";
import { didWin, INCOME_MS } from "/shared/rules.js";
import { icon } from "../icons.js";

let scene3dPromise = null;
function loadScene3d() {
  if (!scene3dPromise) scene3dPromise = import("./scene3d.js").catch(() => null);
  return scene3dPromise;
}
function reduceMotion() {
  try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const initialOf = (name) => (String(name || "?").trim().slice(0, 1).toUpperCase() || "?");
const incomeLeft = (st) => Math.max(0, Math.ceil((st.lastTick + INCOME_MS - Date.now()) / 1000));

export function colorFor(st, pid) {
  if (pid === null || pid === undefined) return "var(--neutral)";
  const idx = st.players.findIndex((p) => p.id === pid);
  if (idx < 0) return "#555";
  const p = st.players[idx];
  if (st.mode === "teams" && p.team !== null && p.team !== undefined) return PLAYER_COLORS[p.team % PLAYER_COLORS.length];
  return PLAYER_COLORS[idx % PLAYER_COLORS.length];
}

function playerStats(st, count) {
  const divisions = {}, troops = {};
  for (let i = 0; i < count; i++) {
    const o = st.owners[i];
    if (o === null || o === undefined) continue;
    divisions[o] = (divisions[o] || 0) + 1;
    troops[o] = (troops[o] || 0) + st.troops[i];
  }
  return { divisions, troops };
}

function legendHtml(st, stats, myId) {
  const { divisions, troops } = stats;
  let max = 0;
  for (const p of st.players) max = Math.max(max, divisions[p.id] || 0);
  return st.players.map((p) => {
    const name = p.name.length > 10 ? p.name.slice(0, 10) : p.name;
    const div = divisions[p.id] || 0;
    const trp = troops[p.id] || 0;
    const lead = max > 0 && div === max;
    const cls = "leg" + (p.id === myId ? " me" : "") + (lead ? " lead" : "");
    return `<span class="${cls}" style="--c:${colorFor(st, p.id)}" title="${esc(p.name)}: ${div} divisions, ${trp} troops">` +
      `<span class="leg-top"><i></i><span class="leg-name">${esc(name)}</span>${lead ? icon("crown", 11) : ""}</span>` +
      `<span class="leg-bottom"><b>${div}</b> div <b>${trp}</b> trp</span></span>`;
  }).join("");
}

function infoHtml(st, view, selected, stats, myId, left) {
  const income = st.status === "playing"
    ? `<span class="ab-income" title="Troops arrive every ${Math.round(INCOME_MS / 1000)}s"><i></i>+1 in <b class="inc-sec">${left}</b>s</span>`
    : "";
  if (selected !== null && selected !== undefined) {
    const sub = view.note ? `<span class="info-note">${esc(view.note)}</span>` : "Tap a neighbouring enemy";
    return `<span class="sel-dot" style="--c:${colorFor(st, st.owners[selected])}"></span>` +
      `<span class="sel-text"><b>Your division &middot; ${st.troops[selected]} troops</b><small>${sub}</small></span>` +
      income +
      (view.onCancel ? `<button type="button" class="sel-cancel" title="Cancel selection" aria-label="Cancel selection">&times;</button>` : "");
  }
  if (view.note) return `<span class="info-note">${esc(view.note)}</span>${income}`;
  const me = st.players.find((p) => p.id === myId);
  if (!me) return `<span class="ab-status">Spectating</span>${income}`;
  const div = stats.divisions[myId] || 0;
  const trp = stats.troops[myId] || 0;
  return `<span class="ab-status"><b>You:</b> ${div} ${div === 1 ? "division" : "divisions"} &middot; ${trp} troops</span>${income}`;
}

function syncIncome(game) {
  const el = game.querySelector(".inc-sec");
  if (!el) return;
  const s = String(Math.max(0, Math.ceil((game._incomeAt - Date.now()) / 1000)));
  if (el.textContent !== s) el.textContent = s;
}

function popNum(el) {
  if (!el.animate) return;
  try {
    el.animate([{ transform: "scale(1.5)" }, { transform: "scale(1)" }], { duration: 280, easing: "cubic-bezier(.2,.9,.3,1.5)" });
  } catch {}
}

function oneShot(el, cls) {
  el.classList.remove(cls);
  void el.getBoundingClientRect();
  el.classList.add(cls);
  el.addEventListener("animationend", function onEnd(ev) {
    if (ev.target !== el) return;
    el.classList.remove(cls);
    el.removeEventListener("animationend", onEnd);
  });
}

function floatPlus(badge) {
  const plus = document.createElement("i");
  plus.className = "tb-plus";
  plus.textContent = "+1";
  badge.appendChild(plus);
  plus.addEventListener("animationend", () => plus.remove(), { once: true });
  setTimeout(() => { if (plus.isConnected) plus.remove(); }, 1400);
}

function ringBurst(layer, x, y, color) {
  const ring = document.createElement("i");
  ring.className = "fx-ring";
  ring.style.left = x + "%";
  ring.style.top = y + "%";
  ring.style.setProperty("--c", color);
  layer.appendChild(ring);
  ring.addEventListener("animationend", () => ring.remove(), { once: true });
  setTimeout(() => { if (ring.isConnected) ring.remove(); }, 1000);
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
  if (game._neutral !== theme.tile) { game.style.setProperty("--neutral", theme.tile); game._neutral = theme.tile; }
  game._incomeAt = st.lastTick + INCOME_MS;

  const title = game.querySelector(".gtitle");
  const titleText = view.title || st.label || "StateClash";
  if (title.textContent !== titleText) title.textContent = titleText;

  const meta = game.querySelector(".hud-meta");
  const metaHtml = `<span class="theme-dot" style="background:${theme.tile}"></span>${esc(mapLabel(st.map))} &middot; ${esc(themeName)}`;
  if (meta._h !== metaHtml) { meta.innerHTML = metaHtml; meta._h = metaHtml; }

  const who = game.querySelector(".who");
  const whoColor = me ? colorFor(st, me.id) : "var(--muted)";
  if (who.style.getPropertyValue("--c") !== whoColor) who.style.setProperty("--c", whoColor);
  const whoDot = who.querySelector(".who-dot");
  const whoName = who.querySelector(".who-name");
  const nameText = me ? me.name : "";
  if (whoName.textContent !== nameText) whoName.textContent = nameText;
  const ini = me ? initialOf(nameText) : "";
  if (whoDot.textContent !== ini) whoDot.textContent = ini;

  const stats = playerStats(st, states.length);
  const events = { captures: [], hits: [], pluses: [] };
  const targets = [];
  const colors = [];

  const legend = game.querySelector(".legend");
  const lHtml = legendHtml(st, stats, myId);
  if (legend._h !== lHtml) { legend.innerHTML = lHtml; legend._h = lHtml; }

  const paths = game.querySelectorAll(".tile");
  const fxPaths = game.querySelectorAll(".tile-fx");
  const badges = game.querySelectorAll(".tile-badge");
  const layer = game.querySelector(".map-badges");
  for (let i = 0; i < states.length; i++) {
    const p = paths[i], fx = fxPaths[i], b = badges[i];
    const owner = st.owners[i];
    const color = colorFor(st, owner);
    const troops = st.troops[i];
    const prevOwn = p._own, prevTroops = p._tr;

    if (p._c !== color) { p.style.setProperty("--c", color); p._c = color; }
    const isNeutral = owner === null || owner === undefined;
    colors.push(isNeutral ? null : color);
    if (p._n !== isNeutral) {
      p.classList.toggle("neutral", isNeutral);
      fx.setAttribute("fill", isNeutral ? "url(#tHatch)" : "url(#tShade)");
      p._n = isNeutral;
    }
    const isTarget = selected !== null && selected !== undefined && neighbors[selected].includes(i) && owner !== myId;
    targets.push(isTarget);
    const flags = [["sel", i === selected], ["target", isTarget], ["strike", i === view.strike]];
    for (const [name, want] of flags) if (p.classList.contains(name) !== want) p.classList.toggle(name, want);
    const label = `Division ${i + 1}, ${troops} troops`;
    if (p.getAttribute("aria-label") !== label) p.setAttribute("aria-label", label);

    // Effects are derived by diffing against the previous patch, so nothing re-triggers on idle ticks.
    if (prevOwn !== undefined) {
      if (prevOwn !== owner) {
        if (!isNeutral) {
          if (game._scene && !game._scene.dead) events.captures.push(i);
          else ringBurst(layer, states[i].x, states[i].y, color);
          oneShot(p, "captured");
        }
        if (prevOwn === myId && owner !== myId) { oneShot(p, "hit"); events.hits.push(i); }
      } else if (troops < prevTroops && owner === myId && i !== view.lastFrom) {
        // Lost troops without losing the region: it was attacked and held (my own attack origins are skipped).
        oneShot(p, "hit");
        events.hits.push(i);
      } else if (troops > prevTroops && !isNeutral) {
        floatPlus(b);
        events.pluses.push(i);
      }
    }
    p._own = owner;
    p._tr = troops;

    if (b._c !== color) { b.style.setProperty("--c", color); b._c = color; }
    const num = b.firstElementChild;
    const t = String(troops);
    if (num.textContent !== t) {
      num.textContent = t;
      if (b._t !== undefined && b._t !== troops) popNum(num);
    }
    b._t = troops;
  }

  const info = game.querySelector(".infobar");
  const iHtml = infoHtml(st, view, selected, stats, myId, incomeLeft(st));
  const iKey = iHtml.replace(/<b class="inc-sec">\d+<\/b>/, "");
  if (info._h !== iKey) {
    info.innerHTML = iHtml;
    info._h = iKey;
    info.classList.toggle("selecting", selected !== null && selected !== undefined);
    syncIncome(game);
  }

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

  const snap = {
    owners: states.map((_, i) => st.owners[i]),
    troops: states.map((_, i) => st.troops[i]),
    colors, targets, selected: selected ?? null, strike: view.strike ?? null, events,
  };
  game._snap = snap;
  if (game._scene && !game._scene.dead) { try { game._scene.update(snap); } catch {} }
}

function mountGameScreen(root, st, view, map, playersKey) {
  const { myId, selected } = view;
  const me = st.players.find((p) => p.id === myId);
  const theme = themeColors(st.theme);
  const themeName = (THEMES[st.theme] || THEMES.classic).name;
  const states = map.states;
  const neighbors = map.neighbors;
  const stats = playerStats(st, states.length);
  const prev = root.querySelector(":scope > .game");
  if (prev && prev._timer) clearInterval(prev._timer);
  if (prev && prev._scene) { try { prev._scene.dispose(); } catch {} }

  const reducedMotion = reduceMotion();
  const lanes = (map.lanes || []).map(([a, b]) => {
    const p1 = states[a], p2 = states[b];
    return `<line class="lane" x1="${(p1.x * map.w / 100).toFixed(1)}" y1="${(p1.y * map.h / 100).toFixed(1)}" x2="${(p2.x * map.w / 100).toFixed(1)}" y2="${(p2.y * map.h / 100).toFixed(1)}"></line>`;
  }).join("");

  const regions = states.map((s, i) => {
    const isTarget = selected !== null && selected !== undefined && neighbors[selected].includes(i) && st.owners[i] !== myId;
    return `<path class="tile${st.owners[i] === null ? " neutral" : ""}${i === selected ? " sel" : ""}${isTarget ? " target" : ""}${i === view.strike ? " strike" : ""}" data-i="${i}" d="${s.d}" style="--c:${colorFor(st, st.owners[i])}" aria-label="Division ${i + 1}, ${st.troops[i]} troops"></path>`;
  }).join("");

  const fx = states.map((s, i) =>
    `<path class="tile-fx" d="${s.d}" fill="${st.owners[i] === null ? "url(#tHatch)" : "url(#tShade)"}"></path>`
  ).join("");

  const badges = states.map((s, i) =>
    `<span class="tile-badge" data-i="${i}" style="left:${s.x}%;top:${s.y}%;--c:${colorFor(st, st.owners[i])}"><span class="tb-num">${st.troops[i]}</span></span>`
  ).join("");

  const info = infoHtml(st, view, selected, stats, myId, incomeLeft(st));
  const overlay = st.status === "ended" ? overlayHtml(didWin(st, myId), view.allowAgain) : "";
  const initial = me ? initialOf(me.name) : "";

  root.innerHTML = `<div class="${`game theme-${st.theme}`}" data-map="${esc(map.key)}" data-players="${esc(playersKey)}" style="--neutral:${theme.tile}">
    <header class="hud">
      <button class="icon-btn hud-back" id="btnLeave" title="Back to menu" aria-label="Back to menu">${icon("arrow-left", 18)}</button>
      <div class="hud-title">
        <div class="gtitle">${esc(view.title || st.label || "StateClash")}</div>
        <div class="hud-meta"><span class="theme-dot" style="background:${theme.tile}"></span>${esc(mapLabel(st.map))} &middot; ${esc(themeName)}</div>
      </div>
      <div class="who" style="--c:${me ? colorFor(st, me.id) : "var(--muted)"}">
        <span class="who-dot">${esc(initial)}</span><span class="who-name">${me ? esc(me.name) : ""}</span>
      </div>
    </header>
    <div class="legend">${legendHtml(st, stats, myId)}</div>
    <div class="mapwrap" style="background:${theme.bg}">
      <div class="map">
        <svg class="map-svg" viewBox="0 0 ${map.w} ${map.h}" preserveAspectRatio="none" role="group" aria-label="${esc(map.name)} map">
          <defs>
            <linearGradient id="tShade" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stop-color="#ffffff" stop-opacity=".2"/>
              <stop offset=".45" stop-color="#ffffff" stop-opacity="0"/>
              <stop offset="1" stop-color="#000000" stop-opacity=".36"/>
            </linearGradient>
            <pattern id="tHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="7" stroke="#ffffff" stroke-opacity=".18" stroke-width="2"/>
            </pattern>
          </defs>
          ${lanes}${regions}${fx}
        </svg>
        <div class="map-badges">${badges}</div>
      </div>
    </div>
    <div class="infobar${selected !== null && selected !== undefined ? " selecting" : ""}">${info}</div>
    ${overlay}
  </div>`;

  const game = root.querySelector(":scope > .game");
  game._neutral = theme.tile;
  game._incomeAt = st.lastTick + INCOME_MS;
  // Seed caches so the first patch doesn't replay effects.
  const paths = game.querySelectorAll(".tile");
  const badgeEls = game.querySelectorAll(".tile-badge");
  for (let i = 0; i < states.length; i++) {
    const color = colorFor(st, st.owners[i]);
    paths[i]._own = st.owners[i];
    paths[i]._tr = st.troops[i];
    paths[i]._c = color;
    paths[i]._n = st.owners[i] === null;
    badgeEls[i]._t = st.troops[i];
    badgeEls[i]._c = color;
  }
  syncIncome(game);
  game._timer = setInterval(() => {
    if (!game.isConnected) { clearInterval(game._timer); return; }
    syncIncome(game);
  }, 250);

  try {
    const stateCount = states.length;
    const snapColors = [];
    for (let i = 0; i < stateCount; i++) {
      const o = st.owners[i];
      snapColors.push(o === null || o === undefined ? null : colorFor(st, o));
    }
    game._snap = {
      owners: states.map((_, i) => st.owners[i]),
      troops: states.map((_, i) => st.troops[i]),
      colors: snapColors,
      targets: states.map((_, i) => selected !== null && selected !== undefined && neighbors[selected].includes(i) && st.owners[i] !== myId),
      selected: selected ?? null,
      strike: view.strike ?? null,
      events: { captures: [], hits: [], pluses: [] },
    };
    attach3d(game, map, st.theme);
  } catch {}
}

function attach3d(game, map, themeKey) {
  const host = game.querySelector(".map");
  if (!host) return;
  loadScene3d().then((mod) => {
    if (!mod || !game.isConnected || game._scene) return;
    let handle = null;
    try {
      const cs = getComputedStyle(document.documentElement);
      handle = mod.createScene(host, {
        map, themeKey,
        appearance: document.documentElement.dataset.appearance === "blue" ? "blue" : "red",
        accent: cs.getPropertyValue("--accent").trim() || "#ffc93c",
        accentStrong: cs.getPropertyValue("--accent-strong").trim() || "#ffe08a",
        danger: "#ff4a40",
      });
    } catch { handle = null; }
    if (!handle) return;
    if (!game.isConnected) { handle.dispose(); return; }
    game._scene = handle;
    host.classList.add("map3d");
    host.style.background = handle.sky;
    handle.bindBadges([...host.querySelectorAll(".tile-badge")]);
    let canHover = false;
    try { canHover = matchMedia("(hover: hover)").matches; } catch {}
    if (canHover) {
      host.querySelectorAll(".tile").forEach((p) => {
        const i = Number(p.dataset.i);
        p.addEventListener("pointerenter", () => handle.hover(i));
        p.addEventListener("pointerleave", () => handle.hover(null));
      });
    }
    if (game._snap) handle.update(game._snap);
  });
}
