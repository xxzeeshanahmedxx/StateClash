import { req } from "../api.js";
import { THEMES } from "/shared/themes.js";
import { icon } from "../icons.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDur = (ms) => {
  const s = Math.round((ms || 0) / 1000);
  return `${Math.floor(s / 60)}m ${s % 60}s`;
};
const fmtDate = (ts) => {
  try {
    return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return new Date(ts).toLocaleDateString();
  }
};

export function renderHistory(app) {
  const sc = window.sc;
  app.innerHTML = `<div class="subpage">
    <div class="sub-top">
      <button class="icon-btn" id="back" title="Back" aria-label="Back">${icon("arrow-left", 18)}</button>
      <div class="sub-title">Career</div>
      <span class="chip">${icon("trophy", 14)} Match log</span>
    </div>
    <div id="hbody">
      <div class="loading-state"><div class="spinner"></div><p class="sub">Loading career...</p></div>
    </div>
  </div>`;
  app.querySelector("#back").onclick = () => sc.showMenu();

  req("/history").then(({ history, stats }) => {
    const body = app.querySelector("#hbody");
    if (!body) return;
    const games = stats.games || 0;
    const wins = stats.wins || 0;
    const rows = history.length ? history.map((h) => {
      const win = h.result === "win";
      const themeName = (THEMES[h.theme] || { name: h.theme }).name;
      return `<div class="match-row">
        <span class="result-pill ${win ? "win" : "loss"}">${win ? "WIN" : "LOSS"}</span>
        <div class="match-main">
          <div class="match-title">${esc(h.mode)} <span class="sep">/</span> ${esc(themeName)}</div>
          <div class="match-sub">${esc(fmtDate(h.played_at))} &middot; ${fmtDur(h.duration_ms)}</div>
        </div>
        <div class="match-delta"><span class="plus">+${h.captured}</span><span class="minus">-${h.lost}</span></div>
      </div>`;
    }).join("") : `<div class="empty-state">
      <span class="empty-icon">${icon("flag", 26)}</span>
      <h3>No battles yet</h3>
      <p>Play a game and your record will show up here.</p>
      <button id="emptyPlay" class="secondary">Play now</button>
    </div>`;

    body.innerHTML = `<div class="career-strip">
        <div class="metric"><b>${games}</b><span>Games</span></div>
        <div class="metric"><b>${wins}</b><span>Wins</span></div>
        <div class="metric"><b>${games ? Math.round((wins * 100) / games) : 0}%</b><span>Win rate</span></div>
        <div class="metric"><b>${stats.captured || 0}</b><span>Divisions taken</span></div>
      </div>
      <div class="history-list" style="margin-top:14px">${rows}</div>`;

    const emptyPlay = app.querySelector("#emptyPlay");
    if (emptyPlay) emptyPlay.onclick = () => sc.showMenu();
  }).catch((e) => {
    const body = app.querySelector("#hbody");
    if (body) body.innerHTML = `<div class="empty-state">
      <span class="empty-icon">${icon("flag", 26)}</span>
      <h3>Could not load career</h3>
      <p class="err">${esc(e.message)}</p>
    </div>`;
  });
}
