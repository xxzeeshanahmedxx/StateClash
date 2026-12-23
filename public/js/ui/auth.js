import { req } from "../api.js";

export function renderAuth(app) {
  let mode = "login";
  const draw = () => {
    app.innerHTML = `<div class="panel narrow">
      <h1 class="auth-title">State<span class="dot">Clash</span></h1>
      <form id="authForm" autocomplete="on">
        <label for="u">${mode === "login" ? "Sign in" : "Create account"}</label>
        <div class="stack">
          <input id="u" name="username" autocomplete="username" placeholder="Username" required>
          <input id="p" name="password" type="password" autocomplete="${mode === "login" ? "current-password" : "new-password"}" placeholder="Password (8+)" required>
        </div>
        <div class="err" id="err"></div>
        <div class="actions">
          <button type="submit">${mode === "login" ? "Sign in" : "Create account"}</button>
          <button type="button" class="ghost" id="toggle">${mode === "login" ? "Create account" : "Sign in"}</button>
        </div>
      </form>
    </div>`;
    app.querySelector("#toggle").onclick = () => { mode = mode === "login" ? "register" : "login"; draw(); };
    app.querySelector("#authForm").onsubmit = async (e) => {
      e.preventDefault();
      const err = app.querySelector("#err");
      const btn = e.target.querySelector("button[type=submit]");
      err.textContent = ""; btn.disabled = true;
      try {
        const d = await req("/" + mode, { method: "POST", body: { username: e.target.username.value.trim(), password: e.target.password.value } });
        window.sc.user = d.user;
        window.sc.showMenu();
      } catch (ex) {
        err.textContent = ex.message; btn.disabled = false;
      }
    };
  };
  draw();
}
