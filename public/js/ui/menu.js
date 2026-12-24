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
  </div>`;

  app.querySelector("#settings").onclick = () => sc.showSettings();
  app.querySelector("#soloTile").onclick = () => sc.showSoloSetup();
  app.querySelector("#quick").onclick = () => sc.startQueue();
  app.querySelector("#custom").onclick = () => sc.showCustom();
}
