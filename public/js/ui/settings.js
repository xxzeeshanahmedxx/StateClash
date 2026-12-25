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
        <h2>Create account<span class="dot">.</span></h2>
        <p>Sign up to play Quick match and Custom room. Solo battle is free without an account.</p>
        <div class="segmented" role="tablist" aria-label="Account mode">
          <button type="button" role="tab" aria-selected="true" class="active" id="tabLogin">Sign in</button>
          <button type="button" role="tab" aria-selected="false" id="tabRegister">Create account</button>
        </div>
        <form id="authForm" autocomplete="on">
          <div class="auth-fields">
            <div class="auth-field">
              <span class="auth-ico">${icon("user", 17)}</span>
              <input id="u" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Username" aria-label="Username" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_]{3,20}" title="3-20 letters, numbers, or underscores">
            </div>
            <div class="auth-field">
              <span class="auth-ico">${icon("lock", 17)}</span>
              <input id="p" name="password" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password" required minlength="8">
            </div>
          </div>
          <button type="submit" class="auth-submit"><span class="auth-submit-label">Sign in</span>${icon("chevron-right", 18)}</button>
          <div class="err" id="err"></div>
        </form>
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

    let mode = "login";
    const tabs = app.querySelectorAll(".auth-tabs button");
    const submitLabel = app.querySelector(".auth-submit-label");
    const pw = app.querySelector("#p");
    const err = app.querySelector("#err");
    function setMode(next) {
      mode = next;
      const isLogin = mode === "login";
      tabs[0].classList.toggle("active", isLogin);
      tabs[0].setAttribute("aria-selected", String(isLogin));
      tabs[1].classList.toggle("active", !isLogin);
      tabs[1].setAttribute("aria-selected", String(!isLogin));
      submitLabel.textContent = isLogin ? "Sign in" : "Create account";
      pw.setAttribute("autocomplete", isLogin ? "current-password" : "new-password");
    }
    tabs[0].onclick = () => setMode("login");
    tabs[1].onclick = () => setMode("register");

    const sw = app.querySelector("#appearanceSwitch");
    sw.onclick = () => {
      const next = sc.getAppearance() === "blue" ? "red" : "blue";
      sc.setAppearance(next);
      const on = next === "blue";
      sw.classList.toggle("on", on);
      sw.setAttribute("aria-checked", String(on));
      app.querySelector("#appearanceName").textContent = APPEARANCE_NAMES[next];
    };

    app.querySelector("#authForm").onsubmit = async (e) => {
      e.preventDefault();
      err.textContent = "";
      const btn = app.querySelector(".auth-submit");
      btn.disabled = true;
      try {
        const username = app.querySelector("#u").value.trim();
        const password = app.querySelector("#p").value;
        const path = mode === "login" ? "/login" : "/register";
        const data = await req(path, { method: "POST", body: { username, password } });
        sc.user = data.user;
        sc.showMenu();
      } catch (ex) {
        err.textContent = (ex && ex.message) || "Something went wrong";
      } finally {
        btn.disabled = false;
      }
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
      <span class="avatar-lg">${esc(initial)}</span>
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
