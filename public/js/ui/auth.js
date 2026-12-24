import { req } from "../api.js";
import { getMap, DEFAULT_MAP } from "/shared/maps.js";
import { icon, brandMark } from "../icons.js";

const HERO_LIT = ["#ffc93c", "#e5484d", "#ffe08a", "#ff7b7b", "#c81e2b", "#ffb347"];

function heroMap() {
  const dots = getMap(DEFAULT_MAP).states.map((s, i) => {
    const color = i < HERO_LIT.length ? HERO_LIT[i] : "";
    const left = (8 + s.x * 0.84).toFixed(1);
    const top = (12 + s.y * 0.76).toFixed(1);
    const style = `left:${left}%;top:${top}%;${color ? `--c:${color}` : ""}`;
    return `<span class="hm-dot${color ? " lit" : ""}" style="${style}"></span>`;
  }).join("");
  return `<div class="hero-map" aria-hidden="true">
    <span class="hm-chip">6 divisions claimed</span>
    <span class="hm-legend"><i></i>Live map</span>
    ${dots}
  </div>`;
}

export function renderAuth(app) {
  let mode = "login";

  const draw = () => {
    const isLogin = mode === "login";
    const submitLabel = isLogin ? "Sign in" : "Create account";
    app.innerHTML = `<div class="auth-screen">
      <div class="title-block">
        <div class="logo">${brandMark(46)}<span class="logo-text">State<span>Clash</span></span></div>
        <p class="tagline">Claim all 15 divisions</p>
      </div>
      ${heroMap()}
      <section class="auth-card">
        <h2>${isLogin ? "Welcome back" : "New commander"}</h2>
        <div class="segmented" role="tablist" aria-label="Account mode">
          <button type="button" role="tab" aria-selected="${isLogin}" class="${isLogin ? "active" : ""}" id="tabLogin">Sign in</button>
          <button type="button" role="tab" aria-selected="${!isLogin}" class="${!isLogin ? "active" : ""}" id="tabRegister">Create account</button>
        </div>
        <form id="authForm" autocomplete="on">
          <div class="auth-fields">
            <div class="auth-field">
              <span class="auth-ico">${icon("user", 17)}</span>
              <input id="u" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Username" aria-label="Username" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_]{3,20}" title="3-20 letters, numbers, or underscores">
            </div>
            <div class="auth-field">
              <span class="auth-ico">${icon("lock", 17)}</span>
              <input id="p" name="password" type="password" autocomplete="${isLogin ? "current-password" : "new-password"}" placeholder="Password (8+ characters)" aria-label="Password" required minlength="8">
              <button type="button" class="pw-toggle" id="pwToggle" aria-label="Show password" aria-pressed="false">${icon("eye", 17)}</button>
            </div>
          </div>
          <div class="err" id="err"></div>
          <button type="submit" class="auth-submit"><span class="auth-submit-label">${submitLabel}</span>${icon("chevron-right", 18)}</button>
        </form>
      </section>
    </div>`;

    app.querySelector("#tabLogin").onclick = () => {
      if (mode !== "login") { mode = "login"; draw(); }
    };
    app.querySelector("#tabRegister").onclick = () => {
      if (mode !== "register") { mode = "register"; draw(); }
    };

    app.querySelector("#pwToggle").onclick = () => {
      const input = app.querySelector("#p");
      const btn = app.querySelector("#pwToggle");
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.innerHTML = icon(show ? "eye-off" : "eye", 17);
      btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      btn.setAttribute("aria-pressed", String(show));
      btn.classList.toggle("on", show);
    };

    app.querySelector("#authForm").onsubmit = async (e) => {
      e.preventDefault();
      const err = app.querySelector("#err");
      const btn = e.target.querySelector("button[type=submit]");
      const label = btn.querySelector(".auth-submit-label");
      err.textContent = "";
      btn.disabled = true;
      label.textContent = isLogin ? "Signing in…" : "Creating…";
      try {
        const d = await req("/" + mode, {
          method: "POST",
          body: {
            username: app.querySelector("#u").value.trim(),
            password: app.querySelector("#p").value,
          },
        });
        window.sc.user = d.user;
        window.sc.showMenu();
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
        label.textContent = submitLabel;
      }
    };
  };

  draw();
}
