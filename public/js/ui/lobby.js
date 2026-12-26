import { req, wsUrl } from "../api.js";
import { renderGameScreen, floatReaction, colorFor } from "../render/map.js";
import { MAP_KEYS, mapLabel } from "/shared/maps.js";
import { THEMES, THEME_KEYS, PLAYER_COLORS, themeColors } from "/shared/themes.js";
import { maxSend } from "/shared/rules.js";
import { readCustomSetup, writeCustomSetup } from "../prefs.js";
import { icon } from "../icons.js";
import { sfx } from "../sfx.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const initial = (name) => (String(name || "?").trim().slice(0, 1).toUpperCase() || "?");

export function renderCustom(app) {
  const sc = window.sc;
  renderChoice();

  function renderChoice() {
    app.innerHTML = `<div class="subpage">
      <div class="sub-top">
        <button class="icon-btn" id="back" title="Back" aria-label="Back">${icon("arrow-left", 18)}</button>
        <div class="sub-title">Custom match</div>
        <span class="chip">${icon("users", 14)} Private</span>
      </div>

      <div class="custom-choice">
        <button class="custom-choice-card" id="chooseCreate" type="button">
          <span class="card-icon">${icon("crown", 24)}</span>
          <span class="custom-choice-text">
            <b>Create room</b>
            <small>Host a private match and share a code.</small>
          </span>
        </button>

        <button class="custom-choice-card" id="chooseJoin" type="button">
          <span class="card-icon red">${icon("users", 24)}</span>
          <span class="custom-choice-text">
            <b>Join room</b>
            <small>Enter a code from your friend.</small>
          </span>
        </button>
      </div>
    </div>`;
    app.querySelector("#back").onclick = () => sc.showMenu();
    app.querySelector("#chooseCreate").onclick = renderCreate;
    app.querySelector("#chooseJoin").onclick = renderJoin;
  }

  function renderCreate() {
    const saved = readCustomSetup();
    app.innerHTML = `<div class="subpage">
      <div class="sub-top">
        <button class="icon-btn" id="back" title="Back" aria-label="Back">${icon("arrow-left", 18)}</button>
        <div class="sub-title">Create room</div>
        <span class="chip">${icon("crown", 14)} Host</span>
      </div>

      <div class="custom-grid">
        <section class="surface-card">
          <div class="card-head">
            <span class="card-icon">${icon("crown", 22)}</span>
            <div><h2>Create a room</h2><p>Host a private match and invite friends with a code.</p></div>
          </div>
          <div class="field">
            <span class="setup-label">Format</span>
            <div class="segmented wide" id="modeGroup" role="group" aria-label="Format">
              <button type="button" data-value="ffa" class="${saved.mode === "ffa" ? "active" : ""}">Free for all</button>
              <button type="button" data-value="teams" class="${saved.mode === "teams" ? "active" : ""}">Team up</button>
            </div>
            <input type="hidden" id="mode" value="${saved.mode}">
          </div>
          <div class="field" id="tsWrap"${saved.mode === "teams" ? "" : " hidden"}>
            <span class="setup-label">Team size</span>
            <div class="segmented wide" id="tsGroup" role="group" aria-label="Team size">
              <button type="button" data-value="2" class="${saved.teamSize === 2 ? "active" : ""}">2 per team</button>
              <button type="button" data-value="3" class="${saved.teamSize === 3 ? "active" : ""}">3 per team</button>
            </div>
            <input type="hidden" id="teamSize" value="${saved.teamSize}">
          </div>
          <div class="field">
            <span class="setup-label">Map</span>
            <div class="segmented wide" id="mapGroup" role="group" aria-label="Map">
              ${MAP_KEYS.map((k) => `<button type="button" data-value="${k}" class="${saved.map === k ? "active" : ""}">${mapLabel(k)}</button>`).join("")}
            </div>
            <input type="hidden" id="map" value="${saved.map}">
          </div>
          <div class="field">
            <span class="setup-label">Map theme</span>
            <div class="theme-picker" id="themeGroup" role="group" aria-label="Map theme">
              ${THEME_KEYS.map((k) => `<button type="button" class="theme-swatch${saved.theme === k ? " active" : ""}" data-value="${k}" style="--sw:${themeColors(k).bg}"><span class="swatch-preview"></span><span class="swatch-name">${THEMES[k].name}</span></button>`).join("")}
            </div>
            <input type="hidden" id="theme" value="${saved.theme}">
          </div>
          <div class="field">
            <div class="option-row">
              <div><b>Key regions</b><small>Hold any 3 marked regions for 30s to win</small></div>
              <button type="button" class="switch${saved.keyRegions ? " on" : ""}" id="keySwitch" role="switch" aria-checked="${saved.keyRegions}" aria-label="Key regions objective"><span class="switch-knob"></span></button>
            </div>
          </div>
          <div class="err" id="cerr"></div>
          <button id="create" class="btn-wide">Create room${icon("chevron-right", 18)}</button>
        </section>
      </div>
    </div>`;

    app.querySelector("#back").onclick = renderChoice;

    function current() {
      return {
        mode: app.querySelector("#mode").value,
        teamSize: Number(app.querySelector("#teamSize").value),
        map: app.querySelector("#map").value,
        theme: app.querySelector("#theme").value,
        keyRegions: app.querySelector("#keySwitch").getAttribute("aria-checked") === "true",
      };
    }
    function persist() { writeCustomSetup(current()); }

    const wireGroup = (groupId, inputId, onChange) => {
      const group = app.querySelector("#" + groupId);
      group.querySelectorAll("button").forEach((btn) => {
        btn.onclick = () => {
          group.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
          app.querySelector("#" + inputId).value = btn.dataset.value;
          if (onChange) onChange(btn.dataset.value);
          persist();
        };
      });
    };
    wireGroup("modeGroup", "mode", (value) => {
      app.querySelector("#tsWrap").hidden = value !== "teams";
    });
    wireGroup("tsGroup", "teamSize");
    wireGroup("mapGroup", "map");
    wireGroup("themeGroup", "theme");

    const keySwitch = app.querySelector("#keySwitch");
    keySwitch.onclick = () => {
      const next = keySwitch.getAttribute("aria-checked") !== "true";
      keySwitch.classList.toggle("on", next);
      keySwitch.setAttribute("aria-checked", String(next));
      persist();
    };

    app.querySelector("#create").onclick = async () => {
      const err = app.querySelector("#cerr");
      err.textContent = "";
      const setup = current();
      persist();
      try {
        const d = await req("/custom/create", {
          method: "POST",
          body: setup,
        });
        connectRoom(app, d.roomId, { code: d.code });
      } catch (e) { err.textContent = e.message; }
    };
  }

  function renderJoin() {
    app.innerHTML = `<div class="subpage">
      <div class="sub-top">
        <button class="icon-btn" id="back" title="Back" aria-label="Back">${icon("arrow-left", 18)}</button>
        <div class="sub-title">Join room</div>
        <span class="chip">${icon("zap", 14)} Code</span>
      </div>

      <div class="custom-grid">
        <section class="surface-card join-card">
          <div class="card-head">
            <span class="card-icon red">${icon("zap", 22)}</span>
            <div><h2>Join a room</h2><p>Enter the 6-character code from the host.</p></div>
          </div>
          <div class="field">
            <span class="setup-label">Room code</span>
            <input id="code" class="code-input" placeholder="ABC123" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false">
          </div>
          <div class="err" id="jerr"></div>
          <button id="join" class="btn-wide secondary">Join room${icon("chevron-right", 18)}</button>
        </section>
      </div>
    </div>`;

    app.querySelector("#back").onclick = renderChoice;
    app.querySelector("#join").onclick = async () => {
      const err = app.querySelector("#jerr");
      err.textContent = "";
      const code = app.querySelector("#code").value.trim();
      if (!code) { err.textContent = "Enter a room code"; return; }
      try {
        const d = await req("/custom/join", { method: "POST", body: { code } });
        connectRoom(app, d.roomId, {});
      } catch (e) { err.textContent = e.message; }
    };
  }
}

export function startQueue(app) {
  const sc = window.sc;
  let ws = null, done = false;
  const cleanup = () => { done = true; try { ws && ws.close(); } catch {} };
  sc.cleanup = cleanup;
  app.innerHTML = `<div class="subpage queue-page">
    <div class="queue-wrap">
      <section class="surface-card queue-card">
        <div class="queue-orb"><div class="spinner"></div></div>
        <h2>Finding match</h2>
        <p class="sub">Scanning the map for opponents</p>
        <div class="queue-count" id="qstat"><b id="qcount">1</b><span>in queue</span></div>
        <div class="center"><button class="secondary" id="cancel">Cancel search</button></div>
      </section>
    </div>
  </div>`;
  app.querySelector("#cancel").onclick = () => {
    cleanup(); sc.cleanup = null; sc.showMenu();
  };
  ws = new WebSocket(wsUrl("/api/ws/queue"));
  ws.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch { return; }
    if (m.type === "waiting") {
      const el = app.querySelector("#qcount");
      if (el) el.textContent = Math.max(1, m.count);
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
    app.innerHTML = `<div class="subpage queue-page">
      <div class="queue-wrap">
        <section class="surface-card queue-card">
          <div class="queue-orb"><div class="spinner" style="animation:none;border-top-color:var(--muted)"></div></div>
          <h2>Matchmaking closed</h2>
          <p class="sub">The queue connection dropped.</p>
          <div class="center"><button id="ok">Back to menu</button></div>
        </section>
      </div>
    </div>`;
    app.querySelector("#ok").onclick = () => sc.showMenu();
  };
}

export function connectRoom(app, roomId, opts = {}) {
  const sc = window.sc;
  const myId = "u" + sc.user.id;
  let ws = null, st = null, selected = null, pending = null, note = "", finished = false, pendingFrom = null;
  let online = null, reconnecting = false, everState = false, retry = 0;
  let retryTimer = null, pingTimer = null, lastSeen = 0, banner = null, bannerText = null, keyTimer = null;

  const clearTimers = () => {
    clearTimeout(retryTimer); retryTimer = null;
    clearInterval(pingTimer); pingTimer = null;
    clearInterval(keyTimer); keyTimer = null;
  };
  const cleanup = () => {
    finished = true;
    clearTimers();
    const sock = ws; ws = null;
    if (sock) {
      sock.onopen = sock.onmessage = sock.onclose = sock.onerror = null;
      try { sock.close(); } catch {}
    }
    banner?.remove(); banner = null; bannerText = null;
    window.removeEventListener("online", onOnline);
    document.removeEventListener("visibilitychange", onVisible);
  };
  sc.cleanup = cleanup;
  const leave = () => { cleanup(); sc.cleanup = null; sc.showMenu(); };

  function ensureBanner() {
    if (banner) return;
    banner = document.createElement("div");
    banner.className = "conn-toast";
    banner.setAttribute("role", "status");
    banner.innerHTML = `<span class="conn-spin"></span><span class="conn-txt"></span><span class="conn-actions"></span>`;
    document.body.appendChild(banner);
    bannerText = banner.querySelector(".conn-txt");
  }
  function showBanner(text, actions) {
    ensureBanner();
    bannerText.textContent = text;
    const box = banner.querySelector(".conn-actions");
    box.innerHTML = "";
    if (actions === "retry") {
      const b = document.createElement("button");
      b.textContent = "Retry";
      b.onclick = () => { retry = 0; hideBanner(); open(); };
      box.appendChild(b);
      const m = document.createElement("button");
      m.textContent = "Menu";
      m.className = "secondary";
      m.onclick = () => { cleanup(); sc.cleanup = null; sc.showMenu(); };
      box.appendChild(m);
    } else if (actions === "leave") {
      const l = document.createElement("button");
      l.textContent = "Leave";
      l.className = "secondary";
      l.onclick = leave;
      box.appendChild(l);
    }
    banner.classList.add("show");
    banner.classList.toggle("err", actions === "retry");
  }
  function hideBanner() { banner?.classList.remove("show"); }

  function sendMsg(msg) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try { ws.send(JSON.stringify(msg)); return true; } catch { return false; }
  }

  function startPing() {
    clearInterval(pingTimer);
    lastSeen = Date.now();
    pingTimer = setInterval(() => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      if (Date.now() - lastSeen > 25000) { dropSocket(); return; }
      try { ws.send(JSON.stringify({ type: "ping" })); } catch { dropSocket(); }
    }, 10000);
  }

  function dropSocket() {
    const sock = ws; ws = null;
    if (sock) {
      sock.onopen = sock.onmessage = sock.onclose = sock.onerror = null;
      try { sock.close(); } catch {}
    }
    onDrop();
  }

  function onDrop() {
    if (finished) return;
    clearInterval(keyTimer); keyTimer = null;
    clearInterval(pingTimer); pingTimer = null;
    reconnecting = true;
    selected = null; pending = null; pendingFrom = null;
    if (!everState && retry >= 3) {
      reconnecting = false;
      showBanner("Couldn't connect to the match", "retry");
      return;
    }
    if (everState) showBanner("Connection lost — reconnecting…", "leave");
    else showBanner("Connecting…");
    const delay = everState ? Math.min(8000, 500 * Math.pow(1.7, retry)) : Math.min(1500, 350 * (retry + 1));
    retry++;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(open, delay);
  }

  function onOnline() {
    if (finished || !reconnecting) return;
    clearTimeout(retryTimer); retryTimer = null;
    open();
  }
  function onVisible() { if (document.visibilityState === "visible") onOnline(); }

  function open() {
    if (finished) return;
    clearTimeout(retryTimer); retryTimer = null;
    clearInterval(pingTimer); pingTimer = null;
    const old = ws;
    if (old) {
      old.onopen = old.onmessage = old.onclose = old.onerror = null;
      try { old.close(); } catch {}
    }
    let sock;
    try { sock = new WebSocket(wsUrl("/api/ws/room/" + roomId)); } catch { ws = null; onDrop(); return; }
    ws = sock;
    sock.onopen = () => {
      if (sock !== ws || finished) return;
      retry = 0;
      startPing();
    };
    sock.onmessage = (ev) => {
      if (sock !== ws || finished) return;
      lastSeen = Date.now();
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.type === "pong") return;
      if (m.type === "presence") {
        online = new Set(m.online || []);
        if (st && st.status === "lobby") drawLobby();
        return;
      }
      if (m.type === "reaction") {
        if (!st) return;
        floatReaction(app, { name: m.name, emoji: m.emoji, color: colorFor(st, m.id) });
        return;
      }
      if (m.type === "state") {
        st = m.state;
        const wasReconnect = reconnecting;
        everState = true;
        reconnecting = false;
        retry = 0;
        hideBanner();
        if (wasReconnect) { selected = null; pending = null; pendingFrom = null; }
        if (st.status === "lobby") {
          note = "";
          selected = null; pending = null;
          drawLobby();
        } else {
          if (selected !== null && st.owners[selected] !== myId) { selected = null; pending = null; }
          if (pending) {
            const max = selected !== null ? maxSend(st.troops[selected]) : 0;
            if (selected === null || st.status !== "playing" || st.owners[pending.to] === myId || max < 1) pending = null;
            else pending.send = pending.auto ? max : Math.min(max, Math.max(1, pending.send));
          }
          const lf = pendingFrom;
          pendingFrom = null;
          drawGame(lf, m.moves);
          syncKeyTicker();
        }
      } else if (m.type === "error") {
        note = m.message;
        sfx("deny");
        pendingFrom = null;
        if (st && st.status === "lobby") drawLobby();
        else if (st) drawGame();
      }
    };
    sock.onclose = () => {
      if (sock !== ws || finished) return;
      ws = null;
      onDrop();
    };
    sock.onerror = () => {};
  }

  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onVisible);

  // While someone is holding 3+ key regions, redraw once a second so the
  // hold countdown stays live (the server's state only arrives on changes).
  function syncKeyTicker() {
    const holding = !!(st && st.status === "playing" && st.keyRegions && st.keyHold && Object.keys(st.keyHold).length);
    if (holding && !keyTimer) {
      keyTimer = setInterval(() => {
        if (finished || !st || st.status !== "playing" || reconnecting) return;
        if (!st.keyHold || !Object.keys(st.keyHold).length) { clearInterval(keyTimer); keyTimer = null; return; }
        drawGame();
      }, 1000);
    } else if (!holding && keyTimer) {
      clearInterval(keyTimer); keyTimer = null;
    }
  }

  function drawLobby() {
    const isHost = st.hostId === myId;
    const isTeams = st.mode === "teams";
    const capacity = isTeams ? Math.max(2, (st.teamSize || 2) * 2) : 6;

    const slots = st.players.map((p, idx) => {
      const color = isTeams && p.team !== null && p.team !== undefined
        ? PLAYER_COLORS[p.team % PLAYER_COLORS.length]
        : PLAYER_COLORS[idx % PLAYER_COLORS.length];
      const teamTag = isTeams && p.team !== null && p.team !== undefined
        ? `<span class="team-tag team-${p.team}">Team ${p.team + 1}</span>`
        : "";
      const offlineTag = online && !online.has(p.id) ? `<span class="p-offline">Offline</span>` : "";
      return `<div class="p-slot${offlineTag ? " p-off" : ""}">
        <span class="p-avatar" style="--c:${color}">${esc(initial(p.name))}</span>
        <div class="p-meta">
          <span class="p-name">${esc(p.name)}${p.id === myId ? ' <span class="you-tag">You</span>' : ""}</span>
          ${p.id === st.hostId ? `<span class="p-host">${icon("crown", 12)} Host</span>` : ""}
        </div>
        ${offlineTag}${teamTag}
      </div>`;
    }).join("") + Array.from({ length: Math.max(0, capacity - st.players.length) }, () =>
      `<div class="p-slot empty"><span class="p-avatar empty-avatar">+</span><span class="p-name">Open slot</span></div>`
    ).join("");

    app.innerHTML = `<div class="subpage lobby-page">
      <div class="sub-top">
        <button class="icon-btn" id="leave" title="Leave" aria-label="Leave room">${icon("arrow-left", 18)}</button>
        <div class="sub-title">${esc(st.label || (isTeams ? "Custom Team Up" : "Custom FFA"))}</div>
        <span class="chip">${icon("flag", 13)} ${esc(mapLabel(st.map))}</span>
      </div>
      <div class="lobby-card">
        ${st.code ? `<div class="room-code">
          <span class="setup-label">Room code</span>
          <div class="code-banner">
            <span class="code-text">${esc(st.code)}</span>
            <button class="icon-btn square" id="copyCode" title="Copy room code" aria-label="Copy room code">${icon("copy", 18)}</button>
          </div>
          <p class="room-hint">Share this code with friends so they can join.</p>
        </div>` : ""}
        ${st.keyRegions ? `<div class="lobby-rules"><span class="chip">${icon("star", 13)} Key regions on</span><span>Hold any 3 marked regions for 30s to win</span></div>` : ""}
        <div class="lobby-players">
          <div class="lobby-head"><span class="setup-label">Players</span><span class="lobby-count">${st.players.length}/${capacity}</span></div>
          <div class="slot-list">${slots}</div>
        </div>
        <div class="err" id="lerr">${esc(note)}</div>
        ${isHost
          ? `<button id="start" class="btn-wide lobby-cta">${icon("play", 16)} Start match</button>`
          : `<div class="waiting"><span class="pulse-dot"></span>Waiting for the host to start</div>`}
      </div>
    </div>`;

    app.querySelector("#leave").onclick = leave;
    const copyBtn = app.querySelector("#copyCode");
    if (copyBtn) copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(st.code);
        copyBtn.innerHTML = icon("check", 18);
        copyBtn.classList.add("copied");
        setTimeout(() => {
          if (copyBtn.isConnected) {
            copyBtn.innerHTML = icon("copy", 18);
            copyBtn.classList.remove("copied");
          }
        }, 1600);
      } catch {}
    };
    const startBtn = app.querySelector("#start");
    if (startBtn) startBtn.onclick = () => {
      note = "";
      if (!sendMsg({ type: "start" })) { note = "Reconnecting…"; drawLobby(); }
    };
  }

  function pick(i) {
    if (!st || st.status !== "playing" || reconnecting) return;
    note = "";
    if (selected === null) {
      if (st.owners[i] === myId) {
        if (st.troops[i] > 1) { selected = i; pending = null; sfx("select"); }
        else { note = "Need 2+ troops"; sfx("deny"); }
      } else { note = "Select your division first"; sfx("deny"); }
    } else if (pending) {
      if (i === pending.to) {
        selected = null; pending = null;
        sfx("cancel");
      } else if (st.owners[i] === myId) {
        if (i === selected) { selected = null; pending = null; sfx("cancel"); }
        else if (st.troops[i] > 1) { selected = i; pending = null; sfx("select"); }
        else { selected = null; pending = null; sfx("deny"); }
      } else {
        pending.to = i;
        pending.send = Math.min(maxSend(st.troops[selected]), Math.max(1, pending.send));
        sfx("select");
      }
    } else if (i === selected) {
      selected = null;
      sfx("cancel");
    } else if (st.owners[i] === myId) {
      if (st.troops[i] > 1) { selected = i; sfx("select"); }
      else { selected = null; sfx("deny"); }
    } else {
      const max = maxSend(st.troops[selected]);
      if (max < 1) { selected = null; note = "Need 2+ troops"; sfx("deny"); }
      else { pending = { to: i, send: max, auto: true }; sfx("select"); }
    }
    drawGame();
  }

  function cancelSel() {
    note = "";
    selected = null;
    pending = null;
    drawGame();
  }

  function adjustSend(delta) {
    if (!st || st.status !== "playing" || reconnecting || !pending || selected === null) return;
    const max = maxSend(st.troops[selected]);
    const next = Math.min(max, Math.max(1, pending.send + delta));
    if (next === pending.send) return;
    pending.send = next;
    pending.auto = false;
    drawGame();
  }

  function confirmAttack() {
    if (!st || st.status !== "playing" || reconnecting || !pending || selected === null) return;
    const from = selected, to = pending.to;
    const max = maxSend(st.troops[from]);
    if (max < 1) { pending = null; selected = null; note = "Need 2+ troops"; sfx("deny"); drawGame(); return; }
    const amount = Math.min(max, Math.max(1, Math.floor(pending.send) || 1));
    if (!sendMsg({ type: "attack", from, to, amount })) {
      note = "Reconnecting…";
      sfx("deny");
      return;
    }
    pendingFrom = from;
    selected = null;
    pending = null;
    drawGame();
  }

  function sendReaction(emoji) {
    if (!st || st.status !== "playing" || reconnecting) return false;
    return sendMsg({ type: "react", emoji });
  }

  function drawGame(lastFrom, moves) {
    renderGameScreen(app, st, {
      myId, selected, note, allowAgain: false, onCancel: cancelSel, lastFrom, moves,
      attack: pending,
      reactions: { send: sendReaction },
      title: st.label || opts.label || "Online",
    });
    app.querySelector("#btnLeave").onclick = leave;
    app.querySelector("#btnMenu")?.addEventListener("click", leave);
    app.querySelector(".sel-cancel")?.addEventListener("click", cancelSel);
    app.querySelector("#btnCancelSel")?.addEventListener("click", cancelSel);
    app.querySelector("#sendMinus")?.addEventListener("click", () => adjustSend(-1));
    app.querySelector("#sendPlus")?.addEventListener("click", () => adjustSend(1));
    app.querySelector("#sendHalf")?.addEventListener("click", () => {
      if (!pending || selected === null) return;
      const max = maxSend(st.troops[selected]);
      pending.auto = false;
      pending.send = Math.max(1, Math.floor(max / 2));
      drawGame();
    });
    app.querySelector("#sendAll")?.addEventListener("click", () => {
      if (!pending || selected === null) return;
      pending.auto = true;
      pending.send = Math.max(1, maxSend(st.troops[selected]));
      drawGame();
    });
    app.querySelector("#btnAttack")?.addEventListener("click", confirmAttack);
    app.querySelectorAll("[data-i]").forEach((el) => { el.onclick = () => pick(Number(el.dataset.i)); });
  }

  open();
}
