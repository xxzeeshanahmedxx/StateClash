import { req } from "../api.js";
import { STATES } from "/shared/us-states.js";
import { icon, brandMark } from "../icons.js";

const HERO_LIT = {
  CA: "#f2c14e",
  TX: "#e63946",
  NY: "#ffd978",
  FL: "#ff6b6b",
  IL: "#c81e2b",
  WA: "#ffb347",
};

function heroMap() {
  const dots = STATES.map((s) => {
    const color = HERO_LIT[s.abbr];
    const left = (6 + s.x * 1.2).toFixed(1);
    const top = (8 + s.y * 0.95).toFixed(1);
    const style = `left:${left}%;top:${top}%;${color ? `--c:${color}` : ""}`;
    return `<span class="hm-dot${color ? " lit" : ""}" style="${style}"></span>`;
  }).join("");
  return `<div class="hero-map" aria-hidden="true">${dots}</div>`;
}

export function renderAuth(app) {
  let mode = "login";

  const draw = () => {
    const isLogin = mode === "login";
    app.innerHTML = `<div class="auth-screen">
      <section class="auth-hero">
        <div class="auth-brand">${brandMark(34)}<span class="brand-name">State<span class="dot">Clash</span></span></div>
        <p class="hero-eyebrow">Turn-based map strategy</p>
        <h1>Conquer the<br><span class="dot">50 states.</span></h1>
        <p class="lead">Claim territory, grow your army, and outmaneuver opponents one state at a time.</p>
        ${heroMap()}
      </section>
      <section class="auth-card">
        <h2>${isLogin ? "Welcome back" : "Create your commander"}</h2>
        <p class="auth-sub">${isLogin ? "Sign in to jump into your next match." : "Choose a username and a password of at least 8 characters."}</p>
        <div class="segmented" role="tablist" aria-label="Account mode">
          <button type="button" role="tab" aria-selected="${isLogin}" class="${isLogin ? "active" : ""}" id="tabLogin">Sign in</button>
          <button type="button" role="tab" aria-selected="${!isLogin}" class="${!isLogin ? "active" : ""}" id="tabRegister">Create account</button>
        </div>
        <form id="authForm" autocomplete="on">
          <div class="auth-fields">
            <input id="u" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Username" aria-label="Username" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_]{3,20}" title="3-20 letters, numbers, or underscores">
            <input id="p" name="password" type="password" autocomplete="${isLogin ? "current-password" : "new-password"}" placeholder="Password (8+ characters)" aria-label="Password" required minlength="8">
          </div>
          <div class="err" id="err"></div>
          <button type="submit" class="auth-submit">${isLogin ? "Sign in" : "Create account"}${icon("chevron-right", 18)}</button>
        </form>
      </section>
    </div>`;

    app.querySelector("#tabLogin").onclick = () => {
      if (mode !== "login") { mode = "login"; draw(); }
    };
    app.querySelector("#tabRegister").onclick = () => {
      if (mode !== "register") { mode = "register"; draw(); }
    };

    app.querySelector("#authForm").onsubmit = async (e) => {
      e.preventDefault();
      const err = app.querySelector("#err");
      const btn = e.target.querySelector("button[type=submit]");
      err.textContent = "";
      btn.disabled = true;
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
      }
    };
  };

  draw();
}
