import { THEMES, THEME_KEYS } from "/shared/themes.js";
import { req } from "../api.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function renderMenu(app) {
  const sc = window.sc;
  app.innerHTML = `<div class="menu">
    <div class="menu-head"><h1>State<span class="dot">Clash</span></h1><span class="userchip">${esc(sc.user.username)}</span></div>
    <div class="card">
      <h3>Solo</h3>
      <div class="row">
        <select id="diff" title="Bot difficulty"><option value="easy">Easy</option><option value="normal" selected>Normal</option><option value="hard">Hard</option></select>
        <select id="theme" title="Map theme">${THEME_KEYS.map((k) => `<option value="${k}">${THEMES[k].name}</option>`).join("")}</select>
      </div>
      <div style="margin-top:8px"><button id="solo">Play</button></div>
    </div>
    <div class="card">
      <h3>Online</h3>
      <div class="row">
        <button id="quick" class="secondary">Quick Match</button>
        <button id="custom" class="secondary">Custom Match</button>
      </div>
    </div>
    <div class="row">
      <button id="history" class="secondary">History</button>
      <button id="signout" class="ghost">Sign out</button>
    </div>
  </div>`;
  app.querySelector("#solo").onclick = () => sc.startSolo({
    theme: app.querySelector("#theme").value,
    difficulty: app.querySelector("#diff").value,
  });
  app.querySelector("#quick").onclick = () => sc.startQueue();
  app.querySelector("#custom").onclick = () => sc.showCustom();
  app.querySelector("#history").onclick = () => sc.showHistory();
  app.querySelector("#signout").onclick = async () => {
    try { await req("/logout", { method: "POST" }); } catch {}
    sc.user = null;
    sc.showAuth();
  };
}
