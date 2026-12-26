import { getMap, mapLabel } from "/shared/maps.js";
import { PLAYER_COLORS, THEMES, themeColors } from "/shared/themes.js";
import {
  didWin, keyRegionIndices, sideKey, maxSend, attackOutcome,
  KEY_REGIONS_NEEDED, KEY_HOLD_MS,
} from "/shared/rules.js";
import { REACTIONS, REACTION_COOLDOWN_MS, isTextReaction } from "/shared/reactions.js";
import { icon, iconFilled } from "../icons.js";
import { sfx } from "../sfx.js";

let scene3dPromise = null;
function loadScene3d() {
  if (!scene3dPromise) {
    scene3dPromise = import("./scene3d.js").catch((err) => {
      // Let the next retry try importing again instead of caching the failure.
      scene3dPromise = null;
      throw err;
    });
  }
  return scene3dPromise;
}

// The 3D diorama is the only board. If WebGL is busy, unavailable or its
// context is lost, the game keeps retrying / rebuilding the 3D scene itself.
const RETRY_MS = [250, 600, 1200, 2500, 5000];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const initialOf = (name) => (String(name || "?").trim().slice(0, 1).toUpperCase() || "?");

export function colorFor(st, pid) {
  if (pid === null || pid === undefined) return "var(--neutral)";
  const idx = st.players.findIndex((p) => p.id === pid);
  if (idx < 0) return "#555";
  const p = st.players[idx];
  if (st.mode === "teams" && p.team !== null && p.team !== undefined) return PLAYER_COLORS[p.team % PLAYER_COLORS.length];
  return PLAYER_COLORS[idx % PLAYER_COLORS.length];
}

function popNum(el) {
  if (!el.animate) return;
  try {
    el.animate([{ transform: "scale(1.5)" }, { transform: "scale(1)" }], { duration: 280, easing: "cubic-bezier(.2,.9,.3,1.5)" });
  } catch {}
}

function floatPlus(badge) {
  const plus = document.createElement("i");
  plus.className = "tb-plus";
  plus.textContent = "+1";
  badge.appendChild(plus);
  plus.addEventListener("animationend", () => plus.remove(), { once: true });
  setTimeout(() => { if (plus.isConnected) plus.remove(); }, 1400);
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

function reactionDockHtml() {
  return `<div class="react-dock">
    <div class="react-pop" hidden role="group" aria-label="Quick reactions">
      ${REACTIONS.map((r) => `<button type="button" data-emoji="${r.emoji}" aria-label="${esc(r.label)}"${r.text ? ' class="txt"' : ""}>${r.emoji}</button>`).join("")}
    </div>
    <button type="button" class="react-btn" aria-label="Send reaction" aria-expanded="false" title="React">${icon("smile", 20)}</button>
  </div>`;
}

function sideInfo(st, sk, mySide) {
  if (sk[0] === "t") {
    const team = Number(sk.slice(1));
    const member = st.players.find((p) => p.team === team);
    return { name: `Team ${team + 1}`, color: colorFor(st, member ? member.id : null), mine: mySide === sk };
  }
  const id = sk.slice(1);
  const p = st.players.find((x) => x.id === id);
  return { name: p ? p.name : id, color: colorFor(st, id), mine: mySide === sk };
}

function secondsLeft(since) {
  const elapsed = Math.max(0, Date.now() - since);
  return Math.ceil(Math.max(0, KEY_HOLD_MS - elapsed) / 1000);
}

// Objective tracker shown in the bottom bar while Key regions is on.
function keyTrackerHtml(st, myId) {
  const keys = keyRegionIndices(st);
  const counts = new Map();
  for (const i of keys) {
    const o = st.owners[i];
    if (o === null || o === undefined) continue;
    const sk = sideKey(st, o);
    counts.set(sk, (counts.get(sk) || 0) + 1);
  }
  const me = st.players.find((p) => p.id === myId);
  const mySide = st.mode === "teams" && me && me.team !== null && me.team !== undefined ? "t" + me.team : "p" + myId;
  const hold = st.keyHold || {};
  const mySince = hold[mySide];
  const myTimer = mySince !== null && mySince !== undefined ? `<em>${secondsLeft(mySince)}s</em>` : "";
  const others = Object.keys(hold)
    .filter((sk) => sk !== mySide && hold[sk] !== null && hold[sk] !== undefined)
    .map((sk) => {
      const info = sideInfo(st, sk, mySide);
      return `<span class="key-side" style="--c:${info.color}"><i class="key-dot"></i>${esc(info.name)} <b>${counts.get(sk) || 0}/${KEY_REGIONS_NEEDED}</b> <em>${secondsLeft(hold[sk])}s</em></span>`;
    }).join("");
  return `<div class="key-track" role="status" aria-label="Key regions objective: hold ${KEY_REGIONS_NEEDED} marked regions for ${KEY_HOLD_MS / 1000} seconds to win">
    <span class="key-label">${iconFilled("star", 12)} Key regions</span>
    <span class="key-side mine" style="--c:${colorFor(st, myId)}"><i class="key-dot"></i>${st.mode === "teams" ? "Your team" : "You"} <b>${counts.get(mySide) || 0}/${KEY_REGIONS_NEEDED}</b> ${myTimer}</span>
    ${others}
  </div>`;
}

// Bottom action bar: nothing, "tap a target" hint, the troop-amount picker with
// capture preview, or the key-regions tracker.
function battleBarHtml(st, view, map) {
  if (st.status !== "playing") return "";
  const { myId } = view;
  const note = view.note || "";
  const myColor = colorFor(st, myId);
  const selected = Number.isInteger(view.selected) ? view.selected : null;
  const validSel = selected !== null && selected >= 0 && selected < map.states.length
    && st.owners[selected] === myId && st.troops[selected] > 1;
  const atk = view.attack;
  const validAtk = validSel && atk && Number.isInteger(atk.to) && atk.to >= 0 && atk.to < map.states.length
    && atk.to !== selected && st.owners[atk.to] !== myId;

  if (validAtk) {
    const max = maxSend(st.troops[selected]);
    const send = Math.min(max, Math.max(1, Math.floor(Number(atk.send)) || 1));
    const outcome = attackOutcome(send, st.troops[atk.to]);
    const preview = outcome.captured ? `Captures · ${outcome.left} left` : `Repelled · ${outcome.left} left`;
    const pct = max > 0 ? Math.round((send / max) * 100) : 0;
    return `<div class="bb-row bb-head">
        <span class="bb-dot" style="--c:${myColor}"></span>
        <span class="bb-title">Send troops</span>
        <span class="bb-preview ${outcome.captured ? "good" : "bad"}" role="status" aria-live="polite">${preview}</span>
        <button type="button" class="bb-x" id="btnCancelSel" aria-label="Cancel attack" title="Cancel">×</button>
      </div>
      <div class="bb-row bb-controls">
        <div class="bb-step" role="group" aria-label="Troops to send">
          <button type="button" id="sendMinus" aria-label="Send one fewer"${send <= 1 ? " disabled" : ""}>${icon("minus", 16)}</button>
          <b class="bb-amount" id="sendAmount" aria-live="polite">${send}</b>
          <button type="button" id="sendPlus" aria-label="Send one more"${send >= max ? " disabled" : ""}>${icon("plus", 16)}</button>
        </div>
        <div class="bb-chips" role="group" aria-label="Quick amounts">
          <button type="button" id="sendHalf"${max <= 1 ? " disabled" : ""}>Half</button>
          <button type="button" id="sendAll"${send === max ? " disabled" : ""}>All</button>
        </div>
        <button type="button" id="btnAttack" class="bb-go">Attack</button>
      </div>
      <div class="bb-meter" aria-hidden="true"><i style="width:${pct}%"></i></div>`;
  }
  if (validSel) {
    return `<div class="bb-row bb-head">
        <span class="bb-dot" style="--c:${myColor}"></span>
        <span class="bb-title">${st.troops[selected]} troops ready</span>
        <span class="bb-hint">Tap a target</span>
        <button type="button" class="bb-x" id="btnCancelSel" aria-label="Deselect division" title="Deselect">×</button>
      </div>`;
  }
  if (note) {
    return `<div class="bb-row bb-head"><span class="bb-title bb-note" role="status" aria-live="polite">${esc(note)}</span></div>`;
  }
  if (st.keyRegions) return keyTrackerHtml(st, myId);
  return "";
}

function syncBattleBar(game, st, view, map) {
  const bar = game.querySelector(":scope > .battle-bar");
  if (!bar) return;
  const html = battleBarHtml(st, view, map);
  if (bar._h !== html) {
    bar._h = html;
    bar.innerHTML = html;
    bar.hidden = !html;
    bar.classList.toggle("attacking", /btnAttack/.test(html));
    bar.classList.toggle("selecting", /Tap a target/.test(html));
    bar.classList.toggle("keying", /key-track/.test(html));
    bar.classList.toggle("noting", /bb-note/.test(html));
  }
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
  const { myId } = view;
  const me = st.players.find((p) => p.id === myId);
  const theme = themeColors(st.theme);
  const themeName = (THEMES[st.theme] || THEMES.classic).name;
  const states = map.states;
  const cls = `game theme-${st.theme}`;
  if (game.className !== cls) game.className = cls;
  if (game._neutral !== theme.tile) { game.style.setProperty("--neutral", theme.tile); game._neutral = theme.tile; }
  game._sendReaction = typeof view.reactions?.send === "function" ? view.reactions.send : null;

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
  const nameText = me ? me.name : "";
  const whoLabel = me ? `Playing as ${nameText}` : "";
  if (who.title !== nameText) who.title = nameText;
  if (who.getAttribute("aria-label") !== whoLabel) who.setAttribute("aria-label", whoLabel);
  const ini = me ? initialOf(nameText) : "";
  if (whoDot.textContent !== ini) whoDot.textContent = ini;

  syncBattleBar(game, st, view, map);

  const events = { captures: [], hits: [], pluses: [], moves: [] };
  const queuedMoves = Array.isArray(view.moves) ? view.moves.length : 0;
  if (queuedMoves) {
    for (const mv of view.moves) {
      events.moves.push({ from: mv.from, to: mv.to, color: mv.color || colorFor(st, st.owners[mv.from]) });
    }
  }
  const hasStrike = view.strike !== null && view.strike !== undefined;
  const strikeStarted = hasStrike && view.lastFrom !== null && view.lastFrom !== undefined && game._strikeMove !== view.strike;
  if (strikeStarted) {
    events.moves.push({ from: view.lastFrom, to: view.strike, color: colorFor(st, st.owners[view.lastFrom]) });
  }
  game._strikeMove = hasStrike ? view.strike : null;
  // Marching troops whoosh, and a sword swing when the player's own strike starts.
  if (queuedMoves > 0) sfx("move");
  if (strikeStarted) sfx("attack");

  let capturedMine = false;
  const colors = [];
  const badges = game.querySelectorAll(".tile-badge");
  for (let i = 0; i < states.length; i++) {
    const b = badges[i];
    const owner = st.owners[i];
    const color = colorFor(st, owner);
    const troops = st.troops[i];
    const prevOwn = b._own, prevTroops = b._tr;
    const isNeutral = owner === null || owner === undefined;
    colors.push(isNeutral ? null : color);

    // Effects are derived by diffing against the previous patch, so nothing re-triggers on idle ticks.
    if (prevOwn !== undefined) {
      if (prevOwn !== owner) {
        if (!isNeutral) {
          events.captures.push(i);
          if (owner === myId) capturedMine = true;
        }
        if (prevOwn === myId && owner !== myId) events.hits.push(i);
      } else if (troops < prevTroops && owner === myId && i !== view.lastFrom) {
        // Lost troops without losing the region: it was attacked and held (my own attack origins are skipped).
        events.hits.push(i);
      } else if (troops > prevTroops && !isNeutral) {
        // Income arrives silently (+1 every 5s): float it, no timer UI.
        floatPlus(b);
        events.pluses.push(i);
      }
    }
    b._own = owner;
    b._tr = troops;

    if (b._c !== color) { b.style.setProperty("--c", color); b._c = color; }
    const num = b.querySelector(".tb-num");
    const t = String(troops);
    if (num && num.textContent !== t) {
      num.textContent = t;
      if (b._t !== undefined && b._t !== troops) popNum(num);
    }
    b._t = troops;
  }

  // One shot per patch so simultaneous income or attacks don't stack into noise.
  if (events.hits.length) sfx("clash");
  if (capturedMine) sfx("capture");
  if (events.pluses.length) sfx("coin");

  const overlay = game.querySelector(".overlay");
  if (st.status === "ended") {
    const won = didWin(st, myId);
    const key = won ? "win" : "lose";
    if (!overlay || overlay.dataset.key !== key) {
      if (overlay) overlay.remove();
      game.insertAdjacentHTML("beforeend", overlayHtml(won, view.allowAgain));
      sfx(won ? "victory" : "defeat");
    }
  } else if (overlay) {
    overlay.remove();
  }

  const snap = {
    owners: states.map((_, i) => st.owners[i]),
    troops: states.map((_, i) => st.troops[i]),
    colors, selected: view.selected ?? null, strike: view.strike ?? null, events,
  };
  game._snap = snap;
  if (game._scene && !game._scene.dead) { try { game._scene.update(snap); } catch {} }
}

function mountGameScreen(root, st, view, map, playersKey) {
  const { myId } = view;
  const me = st.players.find((p) => p.id === myId);
  const theme = themeColors(st.theme);
  const themeName = (THEMES[st.theme] || THEMES.classic).name;
  const states = map.states;
  const prev = root.querySelector(":scope > .game");
  if (prev) {
    prev._attachGen = (prev._attachGen || 0) + 1;
    if (prev._attach) { clearTimeout(prev._attach); prev._attach = null; }
    if (prev._scene) { try { prev._scene.dispose(); } catch {} }
  }

  // Invisible hit targets only: they map taps and hovers onto divisions while
  // the 3D diorama above does all of the drawing.
  const hits = states.map((s, i) =>
    `<path class="tile-hit" data-i="${i}" d="${s.d}" aria-label="Division ${i + 1}"></path>`
  ).join("");

  const keySet = st.keyRegions ? new Set(keyRegionIndices(st)) : null;
  const badges = states.map((s, i) => {
    const key = keySet && keySet.has(i);
    return `<span class="tile-badge${key ? " is-key" : ""}" data-i="${i}" style="left:${s.x}%;top:${s.y}%;--c:${colorFor(st, st.owners[i])}">${key ? '<span class="tb-key" aria-hidden="true">★</span>' : ""}<span class="tb-num">${st.troops[i]}</span></span>`;
  }).join("");

  const overlay = st.status === "ended" ? overlayHtml(didWin(st, myId), view.allowAgain) : "";
  const initial = me ? initialOf(me.name) : "";
  const withReactions = !!view.reactions;

  root.innerHTML = `<div class="${`game theme-${st.theme}`}" data-map="${esc(map.key)}" data-players="${esc(playersKey)}" style="--neutral:${theme.tile}">
    <header class="hud">
      <button class="icon-btn hud-back" id="btnLeave" title="Back to menu" aria-label="Back to menu">${icon("arrow-left", 18)}</button>
      <div class="hud-title">
        <div class="gtitle">${esc(view.title || st.label || "StateClash")}</div>
        <div class="hud-meta"><span class="theme-dot" style="background:${theme.tile}"></span>${esc(mapLabel(st.map))} &middot; ${esc(themeName)}</div>
      </div>
      <div class="who" style="--c:${me ? colorFor(st, me.id) : "var(--muted)"}" title="${esc(me ? me.name : "")}" aria-label="${esc(me ? `Playing as ${me.name}` : "")}">
        <span class="who-dot">${esc(initial)}</span>
      </div>
    </header>
    <div class="mapwrap" style="background:${theme.bg}">
      <div class="map map-loading">
        <svg class="map-hits" viewBox="0 0 ${map.w} ${map.h}" preserveAspectRatio="none" role="group" aria-label="${esc(map.name)} map">
          ${hits}
        </svg>
        <div class="map-badges">${badges}</div>
        ${withReactions ? reactionDockHtml() : ""}
      </div>
    </div>
    <div class="battle-bar" hidden></div>
    ${overlay}
  </div>`;

  const game = root.querySelector(":scope > .game");
  game._neutral = theme.tile;
  game._sendReaction = typeof view.reactions?.send === "function" ? view.reactions.send : null;
  // Seed caches so the first patch doesn't replay effects.
  const badgeEls = game.querySelectorAll(".tile-badge");
  for (let i = 0; i < states.length; i++) {
    const b = badgeEls[i];
    b._own = st.owners[i];
    b._tr = st.troops[i];
    b._c = colorFor(st, st.owners[i]);
    b._t = st.troops[i];
  }

  const snapColors = states.map((_, i) => {
    const o = st.owners[i];
    return o === null || o === undefined ? null : colorFor(st, o);
  });
  game._strikeMove = view.strike ?? null;
  game._snap = {
    owners: states.map((_, i) => st.owners[i]),
    troops: states.map((_, i) => st.troops[i]),
    colors: snapColors,
    selected: view.selected ?? null,
    strike: view.strike ?? null,
    events: { captures: [], hits: [], pluses: [], moves: [] },
  };
  syncBattleBar(game, st, view, map);
  if (withReactions) wireReactions(game);
  attach3d(game, map, st.theme);
}

function wireReactions(game) {
  const dock = game.querySelector(".react-dock");
  if (!dock) return;
  const pop = dock.querySelector(".react-pop");
  const btn = dock.querySelector(".react-btn");
  const close = () => {
    pop.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  };
  btn.onclick = () => {
    const open = pop.hidden;
    pop.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
  };
  let cooling = false, timer = null;
  const setCooling = (on) => {
    cooling = on;
    dock.classList.toggle("cooling", on);
    pop.querySelectorAll("button").forEach((b) => { b.disabled = on; });
    clearTimeout(timer);
    timer = null;
    if (on) {
      timer = setTimeout(() => {
        if (!game.isConnected) return;
        setCooling(false);
      }, REACTION_COOLDOWN_MS);
    }
  };
  pop.querySelectorAll("[data-emoji]").forEach((b) => {
    b.onclick = () => {
      if (cooling) return;
      const send = game._sendReaction;
      if (typeof send !== "function") return;
      const ok = send(b.dataset.emoji);
      if (ok === false) return;
      setCooling(true);
      close();
    };
  });
}

// Floating reaction bubble (online matches): slides up from above the bottom
// bar with the sender's player colour, name and preset reaction.
export function floatReaction(root, r) {
  const game = root?.classList?.contains("game") ? root : root?.querySelector?.(":scope > .game");
  if (!game || !r || !r.emoji) return;
  const live = game.querySelectorAll(".react-float").length;
  const el = document.createElement("div");
  el.className = "react-float";
  el.style.bottom = `calc(150px + ${Math.min(live, 4) * 44}px)`;
  const textChip = isTextReaction(r.emoji);
  el.innerHTML = `<span class="rf-dot" style="--c:${esc(r.color || "var(--accent)")}"></span><span class="rf-emoji${textChip ? " txt" : ""}">${esc(r.emoji)}</span><span class="rf-name">${esc(r.name || "")}</span>`;
  game.appendChild(el);
  const kill = () => el.remove();
  el.addEventListener("animationend", kill, { once: true });
  setTimeout(kill, 2200);
}

function attach3d(game, map, themeKey) {
  const host = game.querySelector(".map");
  if (!host) return;
  if (game._attach) clearTimeout(game._attach);
  game._attach = null;
  const gen = (game._attachGen = (game._attachGen || 0) + 1);
  let attempt = 0;

  const alive = () => game.isConnected && game._attachGen === gen;
  const schedule = () => {
    if (!alive()) return;
    host.classList.add("map-loading");
    const delay = RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)];
    if (attempt > 0) host.classList.add("map-retry");
    attempt++;
    game._attach = setTimeout(tryAttach, delay);
  };

  function tryAttach() {
    game._attach = null;
    if (!alive()) return;
    if (game._scene && !game._scene.dead) return;
    loadScene3d().then((mod) => {
      if (!alive()) return;
      if (game._scene && !game._scene.dead) return;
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
      if (!handle) { schedule(); return; }
      game._scene = handle;
      attempt = 0;
      host.classList.remove("map-retry");
      host.classList.add("map3d");
      host.parentElement?.classList.add("mapwrap3d");
      handle.onReady = () => { if (game._attachGen === gen) host.classList.remove("map-loading"); };
      handle.onLost = () => {
        if (game._attachGen !== gen) return;
        game._scene = null;
        host.classList.remove("map3d");
        host.parentElement?.classList.remove("mapwrap3d");
        attempt = 0;
        schedule();
      };
      handle.bindBadges([...host.querySelectorAll(".tile-badge")]);
      let canHover = false;
      try { canHover = matchMedia("(hover: hover)").matches; } catch {}
      if (canHover) {
        host.querySelectorAll(".tile-hit").forEach((p) => {
          const i = Number(p.dataset.i);
          p.addEventListener("pointerenter", () => { if (game._scene === handle) handle.hover(i); });
          p.addEventListener("pointerleave", () => { if (game._scene === handle) handle.hover(null); });
        });
      }
      if (game._snap) {
        handle.update({ ...game._snap, events: { captures: [], hits: [], pluses: [], moves: [] } });
      }
    }).catch(() => schedule());
  }
  tryAttach();
}
