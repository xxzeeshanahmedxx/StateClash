import { THEMES, THEME_KEYS } from "/shared/themes.js";
import { MAP_KEYS, mapLabel } from "/shared/maps.js";
import { req } from "../api.js";
import { icon, brandMark } from "../icons.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function renderMenu(app) {
  const sc = window.sc;
  const initial = (sc.user.username || "?").slice(0, 1).toUpperCase();

  app.innerHTML = `<div class="menu">
    <header class="menu-top">
      <div class="brand">${brandMark(32)}<span class="brand-name">State<span class="dot">Clash</span></span></div>
      <div class="top-actions">
        <span class="userchip"><span class="avatar">${esc(initial)}</span><span class="name">${esc(sc.user.username)}</span></span>
        <button id="history" class="icon-btn square" title="Career" aria-label="Career">${icon("trophy", 18)}</button>
        <button id="signout" class="icon-btn square" title="Sign out" aria-label="Sign out">${icon("log-out", 18)}</button>
      </div>
    </header>

    <div class="mode-list">
      <button class="mode-tile solo featured" id="soloTile" type="button">
        <span class="mode-icon">${icon("target", 26)}</span>
        <span class="mode-text"><b>Solo battle</b><small>You vs 3 bots</small></span>
        <span class="mode-arrow">${icon("chevron-right", 20)}</span>
      </button>
      <button class="mode-tile online" id="quick" type="button">
        <span class="mode-icon">${icon("zap", 26)}</span>
        <span class="mode-text"><b>Quick match</b><small>Play real players</small></span>
        <span class="mode-arrow">${icon("chevron-right", 20)}</span>
      </button>
      <button class="mode-tile custom" id="custom" type="button">
        <span class="mode-icon">${icon("users", 26)}</span>
        <span class="mode-text"><b>Custom room</b><small>Invite friends</small></span>
        <span class="mode-arrow">${icon("chevron-right", 20)}</span>
      </button>
    </div>

    <div class="setup-card solo-setup" id="soloSetup">
      <div class="setup-head">Battle setup</div>
      <div class="setup-actions">
        <div class="setup-group">
          <span class="setup-label">Difficulty</span>
          <div class="segmented" id="diffGroup" role="group" aria-label="Difficulty">
            <button type="button" data-value="easy">Easy</button>
            <button type="button" data-value="normal" class="active">Normal</button>
            <button type="button" data-value="hard">Hard</button>
          </div>
          <input type="hidden" id="diff" value="normal">
        </div>
        <div class="setup-group">
          <span class="setup-label">Map</span>
          <div class="segmented" id="mapGroup" role="group" aria-label="Map">
            ${MAP_KEYS.map((k, i) => `<button type="button" data-value="${k}" class="${i === 0 ? "active" : ""}">${mapLabel(k)}</button>`).join("")}
          </div>
          <input type="hidden" id="map" value="${MAP_KEYS[0]}">
        </div>
        <div class="setup-group">
          <span class="setup-label">Map theme</span>
          <div class="segmented" id="themeGroup" role="group" aria-label="Map theme">
            ${THEME_KEYS.map((k, i) => `<button type="button" data-value="${k}" class="${i === 0 ? "active" : ""}"><span class="sw-dot" style="--sw:${THEMES[k].bg}"></span>${THEMES[k].name}</button>`).join("")}
          </div>
          <input type="hidden" id="theme" value="${THEME_KEYS[0]}">
        </div>
      </div>
      <button id="solo" class="solo-cta">${icon("play", 16)} Play solo</button>
    </div>

    <p class="menu-foot">15 divisions · one winner</p>
  </div>`;

  const wireGroup = (groupId, inputId) => {
    const group = app.querySelector("#" + groupId);
    group.querySelectorAll("button").forEach((btn) => {
      btn.onclick = () => {
        group.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
        app.querySelector("#" + inputId).value = btn.dataset.value;
      };
    });
  };
  wireGroup("diffGroup", "diff");
  wireGroup("mapGroup", "map");
  wireGroup("themeGroup", "theme");

  const startSolo = () => sc.startSolo({
    theme: app.querySelector("#theme").value,
    difficulty: app.querySelector("#diff").value,
    map: app.querySelector("#map").value,
  });
  app.querySelector("#soloTile").onclick = startSolo;
  app.querySelector("#solo").onclick = startSolo;
  app.querySelector("#quick").onclick = () => sc.startQueue();
  app.querySelector("#custom").onclick = () => sc.showCustom();
  app.querySelector("#history").onclick = () => sc.showHistory();
  app.querySelector("#signout").onclick = async () => {
    try { await req("/logout", { method: "POST" }); } catch {}
    sc.user = null;
    sc.showAuth();
  };
}
