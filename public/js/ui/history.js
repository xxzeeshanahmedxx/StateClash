import { req } from "../api.js";
import { THEMES } from "/shared/themes.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDur = (ms) => {
  const s = Math.round((ms || 0) / 1000);
  return `${Math.floor(s / 60)}m ${s % 60}s`;
};

export function renderHistory(app) {
  const sc = window.sc;
  app.innerHTML = `<div class="menu">
    <div class="menu-head"><h1>My <span class="dot">History</span></h1><button class="ghost" id="back">← Back</button></div>
    <div id="hbody"><p class="sub">Loading...</p></div>
  </div>`;
  app.querySelector("#back").onclick = () => sc.showMenu();
  req("/history").then(({ history, stats }) => {
    const body = app.querySelector("#hbody");
    if (!body) return;
    const games = stats.games || 0, wins = stats.wins || 0;
    body.innerHTML = `<div class="stats">
        <div class="stat"><b>${games}</b><span>Games</span></div>
        <div class="stat"><b>${wins}</b><span>Wins</span></div>
        <div class="stat"><b>${games ? Math.round((wins * 100) / games) : 0}%</b><span>Win rate</span></div>
        <div class="stat"><b>${stats.captured || 0}</b><span>Captured</span></div>
      </div>
      <div class="list">${history.length ? history.map((h) => {
        const win = h.result === "win";
        const themeName = (THEMES[h.theme] || { name: h.theme }).name;
        return `<div class="item">
          <div><b class="${win ? "win" : "loss"}">${win ? "WIN" : "LOSS"}</b> · ${esc(h.mode)} · ${esc(themeName)}
            <div class="sub">${new Date(h.played_at).toLocaleString()} · ${fmtDur(h.duration_ms)}</div></div>
          <div class="muted" style="text-align:right;font-size:12px">+${h.captured} taken<br>-${h.lost} lost</div>
        </div>`;
      }).join("") : `<p class="sub">No games yet. Play one and it will appear here.</p>`}</div>`;
  }).catch((e) => {
    const body = app.querySelector("#hbody");
    if (body) body.innerHTML = `<p class="err">${esc(e.message)}</p>`;
  });
}
