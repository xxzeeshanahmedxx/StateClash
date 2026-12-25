import { icon, iconFilled, brandMark } from "../icons.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function renderMenu(app) {
  const sc = window.sc;
  const guest = !!sc.user?.guest;
  const name = sc.user?.username || "Guest";
  const initial = name.slice(0, 1).toUpperCase();
  const avatar = sc.user?.avatar_url
    ? `<span class="home-avatar"><img src="${esc(sc.user.avatar_url)}" alt=""></span>`
    : `<span class="home-avatar fallback">${esc(initial)}</span>`;

  const middle = guest
    ? `<section class="home-card home-profile">
        <div class="home-profile-main">
          ${avatar}
          <div class="home-profile-meta">
            <div class="home-name">${esc(name)}</div>
            <div class="home-sub">Sign in to play online and track wins</div>
          </div>
          <button class="secondary home-small-btn" id="homeSignIn">Sign in</button>
        </div>
      </section>`
    : `<div class="home-pills" aria-label="Game highlights">
        <span class="home-pill">15 divisions</span>
        <span class="home-pill">3 maps</span>
        <span class="home-pill">Real-time battles</span>
      </div>`;

  app.innerHTML = `<div class="menu">
    <header class="menu-top">
      <button id="settings" class="icon-btn square" title="Settings" aria-label="Settings">${icon("settings", 18)}</button>
    </header>

    <div class="menu-center">
      <div class="title-block">
        <div class="logo">${brandMark(74)}<span class="logo-text">State<span>Clash</span></span></div>
        <p class="tagline">Claim the whole map</p>
      </div>
      ${middle}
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
  app.querySelector("#homeSignIn")?.addEventListener("click", () => sc.showSettings());
}
