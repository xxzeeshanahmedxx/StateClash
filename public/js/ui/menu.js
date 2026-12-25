import { icon, iconFilled, brandMark } from "../icons.js";

export function renderMenu(app) {
  const sc = window.sc;

  app.innerHTML = `<div class="menu">
    <header class="menu-top">
      <button id="settings" class="icon-btn square" title="Settings" aria-label="Settings">${icon("settings", 18)}</button>
    </header>

    <div class="menu-center">
      <div class="title-block">
        <div class="logo">${brandMark(74)}<span class="logo-text">State<span>Clash</span></span></div>
        <p class="tagline">Claim the whole map</p>
      </div>
    </div>

    <nav class="mode-dock" aria-label="Game modes">
      <button class="dock-btn dock-side dock-left quick" id="quick" type="button" aria-label="Quick match — play real players">
        <span class="dock-icon">${iconFilled("zap", 34)}</span>
        <span class="dock-text"><b>Quick</b></span>
      </button>
      <button class="dock-btn dock-side dock-right custom" id="custom" type="button" aria-label="Custom room — invite friends">
        <span class="dock-icon">${iconFilled("users", 34)}</span>
        <span class="dock-text"><b>Custom</b></span>
      </button>
      <button class="dock-btn dock-main" id="soloTile" type="button" aria-label="Solo battle — you vs 3 bots">
        <span class="dock-face">
          <span class="dock-icon">${iconFilled("play", 44)}</span>
          <span class="dock-text"><b>Solo</b></span>
        </span>
      </button>
    </nav>
  </div>`;

  app.querySelector("#settings").onclick = () => sc.showSettings();
  app.querySelector("#soloTile").onclick = () => sc.showSoloSetup();
  app.querySelector("#quick").onclick = () => sc.user?.guest ? sc.showSettings() : sc.startQueue();
  app.querySelector("#custom").onclick = () => sc.user?.guest ? sc.showSettings() : sc.showCustom();
}
