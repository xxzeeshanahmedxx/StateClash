import { renderGameScreen } from "./render/map.js";
import { createGame, income, attack, didWin } from "/shared/rules.js";
import { botAct } from "/shared/bots.js";
import { req } from "./api.js";
import { sfx } from "./sfx.js";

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
  let selected = null, note = "", saved = false, tickN = 0, timer = null, striking = null, strikeTimer = null, lastFrom = null, pendingMoves = [];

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
    if (sc.user?.guest) return;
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
    const moves = pendingMoves;
    pendingMoves = [];
    renderGameScreen(app, st, {
      myId, selected, note, allowAgain: true, strike: striking, onCancel: cancelSel, lastFrom: from, moves,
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
        if (st.troops[i] > 1) { selected = i; sfx("select"); }
        else { note = "Need 2+ troops"; sfx("deny"); }
      } else { note = "Select your division first"; sfx("deny"); }
    } else if (i === selected) {
      selected = null;
      sfx("cancel");
    } else if (st.owners[i] === myId) {
      if (st.troops[i] > 1) { selected = i; sfx("select"); }
      else { selected = null; sfx("deny"); }
    } else {
      // Hold the result while the troops march over, so the flash lands on arrival.
      const from = selected;
      striking = i;
      lastFrom = from;
      draw();
      strikeTimer = setTimeout(() => {
        strikeTimer = null;
        striking = null;
        if (st.status !== "playing") { draw(); return; }
        const res = attack(st, myId, from, i);
        if (!res.ok) { note = res.error; sfx("deny"); }
        else {
          selected = null;
          lastFrom = from;
          // A repelled attack doesn't change any owner, so give the clash its own cue.
          if (!res.captured) sfx("clash");
        }
        if (res.ok && st.status === "ended") save();
        draw();
        if (st.status === "ended") stop();
      }, 420);
      return;
    }
    draw();
    if (st.status === "ended") stop();
  }

  function myCount() {
    let n = 0;
    const total = Object.keys(st.owners).length;
    for (let i = 0; i < total; i++) if (st.owners[i] === myId) n++;
    return n;
  }

  function tick() {
    if (st.status !== "playing") return;
    let changed = income(st, Date.now()) > 0;
    // One bot moves every 2 seconds, rotating through the three bots.
    if (++tickN % 2 === 0) {
      const bots = players.filter((p) => p.bot);
      const bot = bots[(tickN / 2 - 1) % bots.length];
      if (st.status === "playing" && bot.difficulty) {
        const r = botAct(st, bot.id, bot.difficulty);
        if (r) {
          changed = true;
          pendingMoves.push({ from: r.from, to: r.to });
          // Hard bots press the advantage with one extra move when they can.
          if (bot.difficulty === "hard" && st.status === "playing") {
            const r2 = botAct(st, bot.id, bot.difficulty);
            if (r2) pendingMoves.push({ from: r2.from, to: r2.to });
          }
        }
      }
    }
    // Losing every division ends the match at once, with the leading bot as winner.
    if (st.status === "playing" && myCount() === 0) {
      let top = null, topN = -1;
      const total = Object.keys(st.owners).length;
      for (const p of players) {
        if (!p.bot) continue;
        let n = 0;
        for (let i = 0; i < total; i++) if (st.owners[i] === p.id) n++;
        if (n > topN) { topN = n; top = p; }
      }
      st.status = "ended";
      st.endedAt = Date.now();
      st.winner = top ? { type: "player", id: top.id } : null;
    }
    if (st.status === "ended") { stop(); save(); draw(); return; }
    if (changed) draw();
  }

  draw();
  timer = setInterval(tick, 1000);
}
