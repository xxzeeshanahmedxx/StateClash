import { req, wsUrl } from "../api.js";
import { renderGameScreen } from "../render/map.js";
import { NEIGHBORS } from "/shared/us-states.js";
import { THEMES, THEME_KEYS } from "/shared/themes.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function renderCustom(app) {
  const sc = window.sc;
  app.innerHTML = `<div class="menu">
    <div class="menu-head"><h1>Custom <span class="dot">Match</span></h1><button class="ghost" id="back">← Back</button></div>
    <div class="card">
      <h3>Create</h3>
      <div class="row">
        <select id="mode"><option value="ffa">Free For All</option><option value="teams">Team Up</option></select>
        <select id="theme">${THEME_KEYS.map((k) => `<option value="${k}">${THEMES[k].name}</option>`).join("")}</select>
      </div>
      <div id="tsWrap" style="display:none;margin-top:8px"><select id="teamSize" class="short"><option value="2">2 per team</option><option value="3">3 per team</option></select></div>
      <div class="err" id="cerr"></div>
      <div class="actions"><button id="create">Create</button></div>
    </div>
    <div class="card">
      <h3>Join</h3>
      <div class="row"><input id="code" placeholder="CODE" maxlength="6" style="text-transform:uppercase"><button class="shrink" id="join">Join</button></div>
      <div class="err" id="jerr"></div>
    </div>
  </div>`;
  app.querySelector("#back").onclick = () => sc.showMenu();
  const modeSel = app.querySelector("#mode");
  modeSel.onchange = () => { app.querySelector("#tsWrap").style.display = modeSel.value === "teams" ? "block" : "none"; };
  app.querySelector("#create").onclick = async () => {
    const err = app.querySelector("#cerr"); err.textContent = "";
    try {
      const d = await req("/custom/create", {
        method: "POST",
        body: { mode: modeSel.value, teamSize: Number(app.querySelector("#teamSize").value), theme: app.querySelector("#theme").value },
      });
      connectRoom(app, d.roomId, { code: d.code });
    } catch (e) { err.textContent = e.message; }
  };
  app.querySelector("#join").onclick = async () => {
    const err = app.querySelector("#jerr"); err.textContent = "";
    const code = app.querySelector("#code").value.trim();
    if (!code) { err.textContent = "Enter a code"; return; }
    try {
      const d = await req("/custom/join", { method: "POST", body: { code } });
      connectRoom(app, d.roomId, {});
    } catch (e) { err.textContent = e.message; }
  };
}

export function startQueue(app) {
  const sc = window.sc;
  let ws = null, done = false;
  const cleanup = () => { done = true; try { ws && ws.close(); } catch {} };
  sc.cleanup = cleanup;
  app.innerHTML = `<div class="panel narrow searching">
    <div class="spinner"></div>
    <h2>Finding match...</h2>
    <p class="sub" id="qstat">Waiting: <b id="qcount">1</b></p>
    <div class="center" style="margin-top:14px"><button class="secondary shrink" id="cancel">Cancel</button></div>
  </div>`;
  app.querySelector("#cancel").onclick = () => { cleanup(); sc.cleanup = null; sc.showMenu(); };
  ws = new WebSocket(wsUrl("/api/ws/queue"));
  ws.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.type === "waiting") {
      const el = app.querySelector("#qcount"); if (el) el.textContent = Math.max(1, m.count);
    } else if (m.type === "matched") {
      done = true;
      try { ws.close(); } catch {}
      sc.cleanup = null;
      connectRoom(app, m.roomId, { label: "Quick Match" });
    }
  };
  ws.onclose = () => {
    if (done) return;
    cleanup();
    sc.cleanup = null;
    app.innerHTML = `<div class="panel narrow searching"><h2>Matchmaking closed</h2><div class="center"><button id="ok">Menu</button></div></div>`;
    app.querySelector("#ok").onclick = () => sc.showMenu();
  };
}

export function connectRoom(app, roomId, opts = {}) {
  const sc = window.sc;
  const myId = "u" + sc.user.id;
  let ws = null, st = null, selected = null, note = "", finished = false;

  const cleanup = () => { finished = true; try { ws && ws.close(); } catch {} };
  sc.cleanup = cleanup;
  const leave = () => { cleanup(); sc.cleanup = null; sc.showMenu(); };

  function drawLobby() {
    const isHost = st.hostId === myId;
    const isTeams = st.mode === "teams";
    app.innerHTML = `<div class="panel narrow">
      <div class="topbar"><button class="ghost" id="leave">← Leave</button><div class="gtitle">${esc(st.label || (isTeams ? "Custom Team Up" : "Custom FFA"))}</div><div class="who">${esc((THEMES[st.theme] || { name: "" }).name)}</div></div>
      ${st.code ? `<div class="code">${esc(st.code)}</div>` : ""}
      <div class="list">${st.players.map((p) => {
        const teamTag = isTeams && p.team !== null && p.team !== undefined ? `<span class="team${p.team}">Team ${p.team + 1}</span>` : "";
        return `<div class="item"><span>${esc(p.name)}${p.id === st.hostId ? ' <span class="muted">(host)</span>' : ""}</span>${teamTag}</div>`;
      }).join("")}</div>
      <div class="err" id="lerr">${esc(note)}</div>
      ${isHost ? `<div class="actions"><button id="start">Start</button></div>` : `<p class="note">Waiting for host...</p>`}
    </div>`;
    app.querySelector("#leave").onclick = leave;
    const startBtn = app.querySelector("#start");
    if (startBtn) startBtn.onclick = () => { note = ""; ws.send(JSON.stringify({ type: "start" })); };
  }

  function pick(i) {
    if (!st || st.status !== "playing") return;
    note = "";
    if (selected === null) {
      if (st.owners[i] === myId) {
        if (st.troops[i] > 1) selected = i; else note = "Need 2+ troops";
      } else note = "Select your state first";
    } else if (i === selected) {
      selected = null;
    } else if (st.owners[i] === myId) {
      selected = st.troops[i] > 1 ? i : null;
    } else if (NEIGHBORS[selected].includes(i)) {
      ws.send(JSON.stringify({ type: "attack", from: selected, to: i }));
      selected = null;
    } else note = "Not adjacent";
    drawGame();
  }

  function drawGame() {
    renderGameScreen(app, st, {
      myId, selected, note, allowAgain: false,
      title: st.label || opts.label || "Online",
    });
    app.querySelector("#btnLeave").onclick = leave;
    app.querySelector("#btnMenu")?.addEventListener("click", leave);
    app.querySelectorAll(".tile").forEach((el) => { el.onclick = () => pick(Number(el.dataset.i)); });
  }

  ws = new WebSocket(wsUrl("/api/ws/room/" + roomId));
  ws.onmessage = (ev) => {
    if (finished) return;
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.type === "state") {
      st = m.state;
      if (st.status === "lobby") { note = ""; drawLobby(); }
      else {
        if (selected !== null && st.owners[selected] !== myId) selected = null;
        drawGame();
      }
    } else if (m.type === "error") {
      note = m.message;
      if (st && st.status === "lobby") drawLobby();
      else if (st) drawGame();
    }
  };
  ws.onclose = () => {
    if (finished) return;
    cleanup();
    sc.cleanup = null;
    app.innerHTML = `<div class="panel narrow searching"><h2>Disconnected</h2><div class="center"><button id="ok">Menu</button></div></div>`;
    app.querySelector("#ok").onclick = () => sc.showMenu();
  };
}
