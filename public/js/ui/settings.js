import { req } from "../api.js";
import { icon } from "../icons.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const APPEARANCE_NAMES = { red: "Crimson & gold", blue: "Blue & silver" };

function statsLine(stats) {
  const games = stats.games || 0;
  const wins = stats.wins || 0;
  const rate = games ? Math.round((wins * 100) / games) : 0;
  return `${games} ${games === 1 ? "game" : "games"} · ${wins} ${wins === 1 ? "win" : "wins"} · ${rate}% win rate`;
}

export function renderSettings(app) {
  const sc = window.sc;
  const guest = !!sc.user?.guest;
  const name = sc.user?.username || "Guest";
  const initial = name.slice(0, 1).toUpperCase();
  const isBlue = sc.getAppearance() === "blue";

  if (guest) {
    app.innerHTML = `<div class="subpage settings-page">
      <div class="sub-top">
        <button class="icon-btn" id="back" title="Back" aria-label="Back">${icon("arrow-left", 18)}</button>
        <div class="sub-title">Settings</div>
        <span></span>
      </div>

      <section class="surface-card auth-card">
        <h2>Sign in<span class="dot">.</span></h2>
        <p>Sign in with Google to play Quick match and Custom room. Solo battle is free without an account.</p>
        <a class="auth-submit" href="/api/auth/google">${icon("user", 18)} Continue with Google</a>
      </section>

      <section class="surface-card">
        <div class="setting-row">
          <div>
            <b>Appearance</b>
            <span id="appearanceName">${APPEARANCE_NAMES[isBlue ? "blue" : "red"]}</span>
          </div>
          <button type="button" class="switch${isBlue ? " on" : ""}" id="appearanceSwitch" role="switch" aria-checked="${isBlue}" aria-label="Switch to blue and silver appearance"><span class="switch-knob"></span></button>
        </div>
      </section>
    </div>`;

    app.querySelector("#back").onclick = () => sc.showMenu();

    const sw = app.querySelector("#appearanceSwitch");
    sw.onclick = () => {
      const next = sc.getAppearance() === "blue" ? "red" : "blue";
      sc.setAppearance(next);
      const on = next === "blue";
      sw.classList.toggle("on", on);
      sw.setAttribute("aria-checked", String(on));
      app.querySelector("#appearanceName").textContent = APPEARANCE_NAMES[next];
    };

    return;
  }

  app.innerHTML = `<div class="subpage settings-page">
    <div class="sub-top">
      <button class="icon-btn" id="back" title="Back" aria-label="Back">${icon("arrow-left", 18)}</button>
      <div class="sub-title">Settings</div>
      <span></span>
    </div>

    <section class="surface-card profile-card">
      <span class="avatar-lg">${sc.user?.avatar_url ? `<img src="${esc(sc.user.avatar_url)}" alt="" draggable="false" oncontextmenu="return false;" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;">` : esc(initial)}</span>
      <div class="profile-meta">
        <div class="profile-name">${esc(name)}</div>
        <div class="profile-stats" id="pstats">Loading stats…</div>
      </div>
      <button class="icon-btn square" id="career" title="Career" aria-label="Career">${icon("trophy", 18)}</button>
    </section>

    <section class="surface-card">
      <div class="setting-row">
        <div>
          <b>Appearance</b>
          <span id="appearanceName">${APPEARANCE_NAMES[isBlue ? "blue" : "red"]}</span>
        </div>
        <button type="button" class="switch${isBlue ? " on" : ""}" id="appearanceSwitch" role="switch" aria-checked="${isBlue}" aria-label="Switch to blue and silver appearance"><span class="switch-knob"></span></button>
      </div>
    </section>

    <button id="logout" class="secondary btn-logout">${icon("log-out", 16)} Log out</button>
  </div>`;

  app.querySelector("#back").onclick = () => sc.showMenu();
  app.querySelector("#career").onclick = () => sc.showHistory();

  const sw = app.querySelector("#appearanceSwitch");
  sw.onclick = () => {
    const next = sc.getAppearance() === "blue" ? "red" : "blue";
    sc.setAppearance(next);
    const on = next === "blue";
    sw.classList.toggle("on", on);
    sw.setAttribute("aria-checked", String(on));
    app.querySelector("#appearanceName").textContent = APPEARANCE_NAMES[next];
  };

  app.querySelector("#logout").onclick = async () => {
    const btn = app.querySelector("#logout");
    btn.disabled = true;
    try { await req("/logout", { method: "POST" }); } catch {}
    sc.user = { id: null, username: "Guest", guest: true };
    sc.showMenu();
  };

  req("/history").then(({ stats }) => {
    const el = app.querySelector("#pstats");
    if (el) el.textContent = statsLine(stats || {});
  }).catch(() => {
    const el = app.querySelector("#pstats");
    if (el) el.textContent = "Stats unavailable";
  });
}
