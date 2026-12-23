import { req } from "../api.js";

export function renderAuth(app) {
  let mode = "login";
  const draw = () => {
    app.innerHTML = `<div class="panel narrow">
      <h1 style="text-align:center">State<span class="dot">Clash</span></h1>
      <p class="sub" style="text-align:center">${mode === "login" ? "Sign in to play" : "Create your account"}</p>
      <form id="authForm" autocomplete="on">
        <label for="u">Username</label>
        <input id="u" name="username" autocomplete="username" placeholder="3-20 letters, numbers, _" required>
        <label for="p">Password</label>
        <input id="p" name="password" type="password" autocomplete="${mode === "login" ? "current-password" : "new-password"}" placeholder="8+ characters" required>
        <div class="err" id="err"></div>
        <button type="submit" style="width:100%">${mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <button class="ghost" id="toggle" style="width:100%;margin-top:8px">${mode === "login" ? "New here? Create account" : "Already have an account? Sign in"}</button>
      <p class="note" style="text-align:center">No email, no Google, and no password recovery — remember your password.</p>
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
