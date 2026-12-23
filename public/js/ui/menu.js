import { THEMES, THEME_KEYS } from "/shared/themes.js";
import { req } from "../api.js";
import { icon, brandMark } from "../icons.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function renderMenu(app) {
  const sc = window.sc;
  const initial = (sc.user.username || "?").slice(0, 1).toUpperCase();

  app.innerHTML = `<div class="menu">
    <header class="menu-top">
      <div class="brand">${brandMark(34)}<span class="brand-name">State<span class="dot">Clash</span></span></div>
      <div class="top-actions">
        <span class="userchip"><span class="avatar">${esc(initial)}</span><span class="name">${esc(sc.user.username)}</span></span>
        <button id="history" class="icon-btn has-label" title="Match history">${icon("clock", 18)}<span class="btn-label">History</span></button>
        <button id="signout" class="icon-btn square" title="Sign out" aria-label="Sign out">${icon("log-out", 18)}</button>
      </div>
    </header>

    <div class="menu-intro">
      <h1>Ready to play, ${esc(sc.user.username)}?</h1>
      <p>Pick a mode and take the map.</p>
    </div>

    <div class="mode-grid">
      <button class="mode-tile solo featured" id="soloTile" type="button">
        <span class="mode-top"><span class="mode-icon">${icon("target", 22)}</span><span class="mode-arrow">${icon("chevron-right", 20)}</span></span>
        <h3>Solo</h3>
        <p>Practice against AI commanders on your favorite map.</p>
        <span class="mode-tag">Play vs bots</span>
      </button>
      <button class="mode-tile online" id="quick" type="button">
        <span class="mode-top"><span class="mode-icon">${icon("zap", 22)}</span><span class="mode-arrow">${icon("chevron-right", 20)}</span></span>
        <h3>Quick Match</h3>
        <p>Jump into a live free-for-all against other players.</p>
        <span class="mode-tag">Find a match</span>
      </button>
      <button class="mode-tile custom" id="custom" type="button">
        <span class="mode-top"><span class="mode-icon">${icon("users", 22)}</span><span class="mode-arrow">${icon("chevron-right", 20)}</span></span>
        <h3>Custom Room</h3>
        <p>Host a private room or join friends with a code.</p>
        <span class="mode-tag">Play with friends</span>
      </button>
    </div>

    <div class="solo-setup" id="soloSetup">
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
          <span class="setup-label">Map theme</span>
          <div class="segmented" id="themeGroup" role="group" aria-label="Map theme">
            ${THEME_KEYS.map((k, i) => `<button type="button" data-value="${k}" class="${i === 0 ? "active" : ""}">${THEMES[k].name}</button>`).join("")}
          </div>
          <input type="hidden" id="theme" value="${THEME_KEYS[0]}">
        </div>
      </div>
      <button id="solo" class="solo-cta">${icon("play", 16)} Play Solo</button>
    </div>

    <p class="menu-foot">50 states. One winner.</p>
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
  wireGroup("themeGroup", "theme");

  const startSolo = () => sc.startSolo({
    theme: app.querySelector("#theme").value,
    difficulty: app.querySelector("#diff").value,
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
