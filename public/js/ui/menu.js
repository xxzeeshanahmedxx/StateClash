import { icon, brandMark } from "../icons.js";

export function renderMenu(app) {
  const sc = window.sc;

  app.innerHTML = `<div class="menu">
    <header class="menu-top">
      <button id="settings" class="icon-btn square" title="Settings" aria-label="Settings">${icon("settings", 18)}</button>
    </header>

    <div class="menu-center">
      <div class="title-block">
        <div class="logo">${brandMark(62)}<span class="logo-text">State<span>Clash</span></span></div>
        <p class="tagline">Claim the whole map</p>
      </div>
    </div>

    <nav class="mode-dock" aria-label="Game modes">
      <div class="dock-halo" aria-hidden="true"></div>
      <button class="dock-btn dock-side dock-left quick" id="quick" type="button" aria-label="Quick match — play real players">
        <span class="dock-icon">${icon("zap", 24)}</span>
        <span class="dock-text"><b>Quick match</b><small>Real players</small></span>
      </button>
      <button class="dock-btn dock-side dock-right custom" id="custom" type="button" aria-label="Custom room — invite friends">
        <span class="dock-icon">${icon("users", 24)}</span>
        <span class="dock-text"><b>Custom room</b><small>Invite friends</small></span>
      </button>
      <button class="dock-btn dock-main" id="soloTile" type="button" aria-label="Solo battle — you vs 3 bots">
        <span class="dock-face">
          <span class="dock-icon">${icon("target", 30)}</span>
          <span class="dock-text"><b>Solo battle</b><small>You vs 3 bots</small></span>
        </span>
      </button>
    </nav>
  </div>`;

  app.querySelector("#settings").onclick = () => sc.showSettings();
  app.querySelector("#soloTile").onclick = () => sc.showSoloSetup();
  app.querySelector("#quick").onclick = () => sc.startQueue();
  app.querySelector("#custom").onclick = () => sc.showCustom();
}
