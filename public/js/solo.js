import { renderGameScreen } from "./render/map.js";
import { NEIGHBORS } from "/shared/us-states.js";
import { createGame, income, attack, didWin } from "/shared/rules.js";
import { botAct } from "/shared/bots.js";
import { req } from "./api.js";

export function startSolo(app, { theme, difficulty }) {
  const sc = window.sc;
  const myId = "me";
  const players = [
    { id: "me", name: sc.user.username, team: null },
    { id: "b1", name: "Bot Rex", bot: true, difficulty, team: null },
    { id: "b2", name: "Bot Nova", bot: true, difficulty, team: null },
    { id: "b3", name: "Bot Ash", bot: true, difficulty, team: null },
  ];
  const st = createGame({ players, theme, mode: "ffa", label: "Solo" });
  let selected = null, note = "", saved = false, tickN = 0, timer = null;

  const stop = () => { if (timer) clearInterval(timer); timer = null; };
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
          mode: "Solo", theme, result: didWin(st, myId) ? "win" : "loss",
          captured: s.captured, lost: s.lost, duration: (st.endedAt || Date.now()) - st.startedAt,
        },
      });
    } catch {}
  }

  function draw() {
    renderGameScreen(app, st, {
      myId, selected, note, allowAgain: true,
      title: `Solo · ${difficulty[0].toUpperCase() + difficulty.slice(1)}`,
    });
    app.querySelector("#btnLeave").onclick = leave;
    app.querySelector("#btnMenu")?.addEventListener("click", leave);
    app.querySelector("#btnAgain")?.addEventListener("click", () => {
      stop(); sc.cleanup = null;
      startSolo(app, { theme, difficulty });
    });
    app.querySelectorAll(".tile").forEach((el) => { el.onclick = () => pick(Number(el.dataset.i)); });
  }

  function pick(i) {
    if (st.status !== "playing") return;
    note = "";
    if (selected === null) {
      if (st.owners[i] === myId) {
        if (st.troops[i] > 1) selected = i; else note = "That state needs 2+ troops to attack.";
      } else note = "Select one of your states first.";
    } else if (i === selected) {
      selected = null;
    } else if (st.owners[i] === myId) {
      selected = st.troops[i] > 1 ? i : null;
    } else if (NEIGHBORS[selected].includes(i)) {
      const res = attack(st, myId, selected, i);
      if (!res.ok) note = res.error;
      else { selected = null; if (st.status === "ended") save(); }
    } else note = "Not adjacent — pick a neighboring state.";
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
    if (st.status === "ended") { save(); draw(); stop(); return; }
    if (changed) draw();
  }

  draw();
  timer = setInterval(tick, 1000);
}
