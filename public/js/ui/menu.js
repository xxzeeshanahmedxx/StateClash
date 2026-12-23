import { THEMES, THEME_KEYS } from "/shared/themes.js";
import { req } from "../api.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function renderMenu(app) {
  const sc = window.sc;
  app.innerHTML = `<div class="menu">
    <div class="menu-head"><h1>State<span class="dot">Clash</span></h1><span class="userchip">${esc(sc.user.username)}</span></div>
    <div class="card">
      <h3>Play Solo (vs 3 bots)</h3>
      <p class="sub">Real-time. Owned states earn +1 troop every 10s. Attack adjacent states — no luck, just numbers.</p>
      <div class="grid2">
        <div><label>Bot Difficulty</label><select id="diff"><option value="easy">Easy</option><option value="normal" selected>Normal</option><option value="hard">Hard</option></select></div>
        <div><label>Map Theme</label><select id="theme">${THEME_KEYS.map((k) => `<option value="${k}">${THEMES[k].name}</option>`).join("")}</select></div>
      </div>
      <button id="solo" style="width:100%;margin-top:12px">Play Solo</button>
    </div>
    <div class="card">
      <h3>Play Online</h3>
      <div class="stack">
        <button id="quick" class="secondary">Quick Match (2–4 players, bots fill after ~15s)</button>
        <button id="custom" class="secondary">Custom Match (FFA or Team Up, room code)</button>
      </div>
    </div>
    <div class="stack">
      <button id="history" class="secondary">My History</button>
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
