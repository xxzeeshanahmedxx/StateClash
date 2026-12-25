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
      <div class="dock-bg" aria-hidden="true">
        <svg viewBox="0 0 400 140" preserveAspectRatio="none" focusable="false">
          <defs>
            <linearGradient id="dockFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style="stop-color:var(--dock-a)"/>
              <stop offset=".55" style="stop-color:var(--dock-b)"/>
              <stop offset="1" style="stop-color:var(--dock-c)"/>
            </linearGradient>
            <linearGradient id="dockRim" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" style="stop-color:var(--dock-rim);stop-opacity:.18"/>
              <stop offset=".5" style="stop-color:var(--dock-rim);stop-opacity:.95"/>
              <stop offset="1" style="stop-color:var(--dock-rim);stop-opacity:.18"/>
            </linearGradient>
          </defs>
          <path fill="url(#dockFill)" d="M0,140 L0,46 C46,46 92,45 124,38 C152,31 168,4 200,4 C232,4 248,31 276,38 C308,45 354,46 400,46 L400,140 Z"/>
          <path fill="none" stroke="url(#dockRim)" stroke-width="2" vector-effect="non-scaling-stroke" d="M0,46 C46,46 92,45 124,38 C152,31 168,4 200,4 C232,4 248,31 276,38 C308,45 354,46 400,46"/>
          <path fill="none" stroke="#ffffff" stroke-opacity=".12" stroke-width="1.2" transform="translate(0 3.5)" vector-effect="non-scaling-stroke" d="M0,46 C46,46 92,45 124,38 C152,31 168,4 200,4 C232,4 248,31 276,38 C308,45 354,46 400,46"/>
        </svg>
      </div>
      <div class="dock-halo" aria-hidden="true"></div>
      <div class="dock-actions">
        <button class="dock-btn dock-side quick" id="quick" type="button" aria-label="Quick match — play real players">
          <span class="dock-icon">${icon("zap", 24)}</span>
          <span class="dock-text"><b>Quick match</b><small>Real players</small></span>
        </button>
        <button class="dock-btn dock-main" id="soloTile" type="button" aria-label="Solo battle — you vs 3 bots">
          <span class="dock-icon">${icon("target", 30)}</span>
          <span class="dock-text"><b>Solo battle</b><small>You vs 3 bots</small></span>
        </button>
        <button class="dock-btn dock-side custom" id="custom" type="button" aria-label="Custom room — invite friends">
          <span class="dock-icon">${icon("users", 24)}</span>
          <span class="dock-text"><b>Custom room</b><small>Invite friends</small></span>
        </button>
      </div>
    </nav>
  </div>`;

  app.querySelector("#settings").onclick = () => sc.showSettings();
  app.querySelector("#soloTile").onclick = () => sc.showSoloSetup();
  app.querySelector("#quick").onclick = () => sc.startQueue();
  app.querySelector("#custom").onclick = () => sc.showCustom();
}
