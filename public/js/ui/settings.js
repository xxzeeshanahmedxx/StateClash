import { req } from "../api.js";
import { icon } from "../icons.js";
import { sfx } from "../sfx.js";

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
  const isSound = sc.getSound();
  const soundCard = `<section class="surface-card">
        <div class="setting-row">
          <div>
            <b>Sound effects</b>
            <span id="soundName">${isSound ? "On" : "Off"}</span>
          </div>
          <button type="button" class="switch${isSound ? " on" : ""}" id="soundSwitch" role="switch" aria-checked="${isSound}" aria-label="Toggle sound effects"><span class="switch-knob"></span></button>
        </div>
      </section>`;
  const wireSound = () => {
    const sw = app.querySelector("#soundSwitch");
    sw.onclick = () => {
      const next = !sc.getSound();
      sc.setSound(next);
      sw.classList.toggle("on", next);
      sw.setAttribute("aria-checked", String(next));
      app.querySelector("#soundName").textContent = next ? "On" : "Off";
      if (next) sfx("confirm");
    };
  };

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
        <a class="btn auth-submit google-signin" href="/api/auth/google">
          <span class="google-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.24 1.26-.96 2.33-2.04 3.05l3.3 2.56c1.92-1.77 3.03-4.37 3.03-7.46 0-.72-.06-1.41-.18-2.05H12z"/>
              <path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.63-2.43l-3.3-2.56c-.9.61-2.05.97-3.33.97-2.56 0-4.73-1.73-5.51-4.06H3.08v2.64A9.996 9.996 0 0 0 12 22z"/>
              <path fill="#4A90E2" d="M6.49 13.92A5.99 5.99 0 0 1 6.18 12c0-.67.12-1.32.31-1.92V7.44H3.08A9.996 9.996 0 0 0 2 12c0 1.61.39 3.14 1.08 4.56l3.41-2.64z"/>
              <path fill="#FBBC05" d="M12 5.96c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.96 2.99 14.69 2 12 2A9.996 9.996 0 0 0 3.08 7.44l3.41 2.64c.78-2.33 2.95-4.12 5.51-4.12z"/>
            </svg>
          </span>
          <span>Sign in with Google</span>
        </a>
      </section>

      ${soundCard}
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
    wireSound();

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

    ${soundCard}

    <button id="logout" class="secondary btn-logout">${icon("log-out", 16)} Log out</button>
  </div>`;

  app.querySelector("#back").onclick = () => sc.showMenu();
  app.querySelector("#career").onclick = () => sc.showHistory();
  wireSound();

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
