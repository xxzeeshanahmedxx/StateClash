import { req } from "../api.js";
import { icon, brandMark } from "../icons.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function renderMenu(app) {
  const sc = window.sc;
  const initial = (sc.user.username || "?").slice(0, 1).toUpperCase();

  app.innerHTML = `<div class="menu">
    <header class="menu-top">
      <div class="top-actions">
        <span class="userchip"><span class="avatar">${esc(initial)}</span><span class="name">${esc(sc.user.username)}</span></span>
        <button id="history" class="icon-btn square" title="Career" aria-label="Career">${icon("trophy", 18)}</button>
        <button id="signout" class="icon-btn square" title="Sign out" aria-label="Sign out">${icon("log-out", 18)}</button>
      </div>
    </header>

    <div class="menu-center">
    <div class="title-block">
      <div class="logo">${brandMark(46)}<span class="logo-text">State<span>Clash</span></span></div>
      <p class="tagline">Claim the whole map</p>
    </div>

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
    </div>

    <p class="menu-foot">15 divisions · one winner</p>
  </div>`;

  app.querySelector("#soloTile").onclick = () => sc.showSoloSetup();
  app.querySelector("#quick").onclick = () => sc.startQueue();
  app.querySelector("#custom").onclick = () => sc.showCustom();
  app.querySelector("#history").onclick = () => sc.showHistory();
  app.querySelector("#signout").onclick = async () => {
    try { await req("/logout", { method: "POST" }); } catch {}
    sc.user = null;
    sc.showAuth();
  };
}
