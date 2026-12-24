import { renderGameScreen } from "./render/map.js";
import { getMap } from "/shared/maps.js";
import { createGame, income, attack, didWin } from "/shared/rules.js";
import { botAct } from "/shared/bots.js";
import { req } from "./api.js";

export function startSolo(app, { theme, difficulty, map }) {
  const sc = window.sc;
  const myId = "me";
  const players = [
    { id: "me", name: sc.user.username, team: null },
    { id: "b1", name: "Bot Rex", bot: true, difficulty, team: null },
    { id: "b2", name: "Bot Nova", bot: true, difficulty, team: null },
    { id: "b3", name: "Bot Ash", bot: true, difficulty, team: null },
  ];
  const st = createGame({ players, theme, map, mode: "ffa", label: "Solo" });
  let selected = null, note = "", saved = false, tickN = 0, timer = null, striking = null, strikeTimer = null, lastFrom = null;

  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
    if (strikeTimer) clearTimeout(strikeTimer);
    strikeTimer = null;
    striking = null;
  };
  sc.cleanup = stop;
  const leave = () => { stop(); sc.cleanup = null; sc.showMenu(); };

  async function save() {
    if (saved) return;
    saved = true;
    const s = st.stats[myId] || { captured: 0, lost: 0 };
    try {
      await req("/history", {
        method: "POST",
        body: {
          mode: "Solo", theme, map: st.map, result: didWin(st, myId) ? "win" : "loss",
          captured: s.captured, lost: s.lost, duration: (st.endedAt || Date.now()) - st.startedAt,
        },
      });
    } catch {}
  }

  function cancelSel() {
    if (striking !== null) return;
    selected = null;
    note = "";
    draw();
  }

  function draw() {
    const from = lastFrom;
    lastFrom = null;
    renderGameScreen(app, st, {
      myId, selected, note, allowAgain: true, strike: striking, onCancel: cancelSel, lastFrom: from,
      title: `Solo · ${difficulty[0].toUpperCase()}${difficulty.slice(1)}`,
    });
    app.querySelector("#btnLeave").onclick = leave;
    app.querySelector("#btnMenu")?.addEventListener("click", leave);
    app.querySelector("#btnAgain")?.addEventListener("click", () => {
      stop(); sc.cleanup = null;
      startSolo(app, { theme, difficulty, map });
    });
    app.querySelector(".sel-cancel")?.addEventListener("click", cancelSel);
    app.querySelectorAll("[data-i]").forEach((el) => { el.onclick = () => pick(Number(el.dataset.i)); });
  }

  function pick(i) {
    if (st.status !== "playing" || striking !== null) return;
    note = "";
    if (selected === null) {
      if (st.owners[i] === myId) {
        if (st.troops[i] > 1) selected = i; else note = "Need 2+ troops";
      } else note = "Select your division first";
    } else if (i === selected) {
      selected = null;
    } else if (st.owners[i] === myId) {
      selected = st.troops[i] > 1 ? i : null;
    } else if (getMap(st.map).neighbors[selected].includes(i)) {
      // Hold the result for a beat so the target flashes before the attack lands.
      const from = selected;
      striking = i;
      draw();
      strikeTimer = setTimeout(() => {
        strikeTimer = null;
        striking = null;
        if (st.status !== "playing") { draw(); return; }
        const res = attack(st, myId, from, i);
        if (!res.ok) note = res.error;
        else selected = null;
        if (res.ok) lastFrom = from;
        if (st.status === "ended") save();
        draw();
        if (st.status === "ended") stop();
      }, 170);
      return;
    } else note = "Not adjacent";
    draw();
    if (st.status === "ended") stop();
  }

  function tick() {
    if (st.status !== "playing") return;
    let changed = income(st, Date.now()) > 0;
    if (++tickN % 3 === 0) {
      for (const p of players) {
        if (p.bot && st.status === "playing" && botAct(st, p.id, p.difficulty)) changed = true;
      }
    }
    if (st.status === "ended") { stop(); save(); draw(); return; }
    if (changed) draw();
  }

  draw();
  timer = setInterval(tick, 1000);
}
