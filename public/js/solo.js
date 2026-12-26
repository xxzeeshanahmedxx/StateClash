import { renderGameScreen } from "./render/map.js";
import { createGame, income, attack, didWin, maxSend } from "/shared/rules.js";
import { botAct } from "/shared/bots.js";
import { req } from "./api.js";
import { sfx } from "./sfx.js";

const BOT_ROSTER = [
  { id: "b1", name: "Bot Rex" },
  { id: "b2", name: "Bot Nova" },
  { id: "b3", name: "Bot Ash" },
  { id: "b4", name: "Bot Kade" },
  { id: "b5", name: "Bot Mira" },
];

export function startSolo(app, { theme, difficulty, map, bots = 3, keyRegions = false }) {
  const sc = window.sc;
  const myId = "me";
  const botCount = Math.min(BOT_ROSTER.length, Math.max(1, Math.round(Number(bots) || 3)));
  const players = [
    { id: "me", name: sc.user.username, team: null },
    ...BOT_ROSTER.slice(0, botCount).map((b) => ({ ...b, bot: true, difficulty, team: null })),
  ];
  const st = createGame({ players, theme, map, mode: "ffa", label: "Solo", keyRegions });
  let selected = null, pending = null, note = "", saved = false, tickN = 0, timer = null, striking = null, strikeTimer = null, lastFrom = null, pendingMoves = [];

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

  function clearPick() {
    selected = null;
    pending = null;
  }

  function cancelSel() {
    if (striking !== null) return;
    clearPick();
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
      attack: pending,
      title: `Solo · ${difficulty[0].toUpperCase()}${difficulty.slice(1)}`,
    });
    app.querySelector("#btnLeave").onclick = leave;
    app.querySelector("#btnMenu")?.addEventListener("click", leave);
    app.querySelector("#btnAgain")?.addEventListener("click", () => {
      stop(); sc.cleanup = null;
      startSolo(app, { theme, difficulty, map, bots: botCount, keyRegions });
    });
    app.querySelector(".sel-cancel")?.addEventListener("click", cancelSel);
    app.querySelector("#btnCancelSel")?.addEventListener("click", cancelSel);
    app.querySelector("#sendMinus")?.addEventListener("click", () => adjustSend(-1));
    app.querySelector("#sendPlus")?.addEventListener("click", () => adjustSend(1));
    app.querySelector("#sendHalf")?.addEventListener("click", () => {
      if (!pending || selected === null) return;
      const max = maxSend(st.troops[selected]);
      pending.auto = false;
      pending.send = Math.max(1, Math.floor(max / 2));
      draw();
    });
    app.querySelector("#sendAll")?.addEventListener("click", () => {
      if (!pending || selected === null) return;
      pending.auto = true;
      pending.send = Math.max(1, maxSend(st.troops[selected]));
      draw();
    });
    app.querySelector("#btnAttack")?.addEventListener("click", confirmAttack);
    app.querySelectorAll("[data-i]").forEach((el) => { el.onclick = () => pick(Number(el.dataset.i)); });
  }

  function adjustSend(delta) {
    if (st.status !== "playing" || !pending || selected === null) return;
    const max = maxSend(st.troops[selected]);
    const next = Math.min(max, Math.max(1, pending.send + delta));
    if (next === pending.send) return;
    pending.send = next;
    pending.auto = false;
    draw();
  }

  function pick(i) {
    if (st.status !== "playing" || striking !== null) return;
    note = "";
    if (selected === null) {
      if (st.owners[i] === myId) {
        if (st.troops[i] > 1) { selected = i; pending = null; sfx("select"); }
        else { note = "Need 2+ troops"; sfx("deny"); }
      } else { note = "Select your division first"; sfx("deny"); }
    } else if (pending) {
      if (i === pending.to) {
        clearPick();
        sfx("cancel");
      } else if (st.owners[i] === myId) {
        if (i === selected) { clearPick(); sfx("cancel"); }
        else if (st.troops[i] > 1) { selected = i; pending = null; sfx("select"); }
        else { clearPick(); sfx("deny"); }
      } else {
        // Re-target the pending attack; keep the chosen amount if it still fits.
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
    draw();
    if (st.status === "ended") stop();
  }

  function confirmAttack() {
    if (!pending || selected === null || striking !== null || st.status !== "playing") return;
    const from = selected, to = pending.to;
    const max = maxSend(st.troops[from]);
    if (max < 1) { pending = null; note = "Need 2+ troops"; sfx("deny"); draw(); return; }
    const send = Math.min(max, Math.max(1, Math.floor(pending.send) || 1));
    pending = null;
    note = "";
    // Hold the result while the troops march over, so the flash lands on arrival.
    striking = to;
    lastFrom = from;
    draw();
    strikeTimer = setTimeout(() => {
      strikeTimer = null;
      striking = null;
      if (st.status !== "playing") { draw(); return; }
      const res = attack(st, myId, from, to, send);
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
  }

  function myCount() {
    let n = 0;
    const total = Object.keys(st.owners).length;
    for (let i = 0; i < total; i++) if (st.owners[i] === myId) n++;
    return n;
  }

  const keyHoldRunning = () => !!(st.keyRegions && st.keyHold && Object.values(st.keyHold).some((v) => v !== null && v !== undefined));

  function tick() {
    if (st.status !== "playing") return;
    let changed = income(st, Date.now()) > 0;
    // Keep the pending attack amount in step with income and clear it if the source is gone.
    if (pending) {
      if (selected === null || st.owners[selected] !== myId || st.troops[selected] <= 1) {
        pending = null;
        if (selected !== null && st.owners[selected] !== myId) selected = null;
        changed = true;
      } else {
        const max = maxSend(st.troops[selected]);
        const next = pending.auto ? max : Math.min(max, Math.max(1, pending.send));
        if (next !== pending.send) { pending.send = next; changed = true; }
      }
    }
    // One bot moves every 2 seconds, rotating through the bots in play.
    if (++tickN % 2 === 0) {
      const bots = players.filter((p) => p.bot);
      const bot = bots[((tickN / 2 - 1) % bots.length + bots.length) % bots.length];
      if (st.status === "playing" && bot && bot.difficulty) {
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
    // The key-regions countdown ticks once per second while a side is holding 3+.
    if (st.status === "playing" && keyHoldRunning()) changed = true;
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
