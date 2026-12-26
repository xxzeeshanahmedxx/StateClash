// Lightweight UI and game sound effects (Sonniss GDC clips, see
// /audio/sfx/CREDITS.md). Playback is fire-and-forget so a missing file or a
// blocked autoplay promise can never interrupt gameplay.
const STORAGE_KEY = "sc-sound";
const BASE = "/audio/sfx/";
const MASTER = 0.55;
const POLYPHONY = 3;

const FILES = {
  click: "click.mp3",
  hover: "hover.mp3",
  select: "select.mp3",
  cancel: "cancel.mp3",
  confirm: "confirm.mp3",
  deny: "deny.mp3",
  move: "move.mp3",
  attack: "attack.mp3",
  clash: "clash.mp3",
  capture: "capture.mp3",
  coin: "coin.mp3",
  victory: "victory.mp3",
  defeat: "defeat.mp3",
};

// Per-sound trim so short, punchy clips don't drown out the softer ones.
const GAIN = {
  click: 0.5,
  hover: 0.4,
  select: 0.55,
  cancel: 0.55,
  confirm: 0.6,
  deny: 0.6,
  move: 0.7,
  attack: 0.8,
  clash: 0.85,
  capture: 0.75,
  coin: 0.4,
  victory: 0.85,
  defeat: 0.8,
};

let enabled = readEnabled();
const pools = {};

function readEnabled() {
  try { return localStorage.getItem(STORAGE_KEY) !== "off"; } catch { return true; }
}

function poolFor(name) {
  let pool = pools[name];
  if (!pool) {
    pool = pools[name] = { list: [], i: 0 };
    if (enabled) {
      const a = new Audio(BASE + FILES[name]);
      a.preload = "auto";
      pool.list.push(a);
    }
  }
  return pool;
}

function warm() {
  if (!enabled) return;
  for (const name of Object.keys(FILES)) poolFor(name);
}

export function soundEnabled() {
  return enabled;
}

export function setSoundEnabled(value) {
  enabled = !!value;
  try { localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off"); } catch {}
  if (enabled) warm();
}

export function sfx(name) {
  if (!enabled || document.hidden) return;
  const file = FILES[name];
  if (!file) return;
  try {
    const pool = poolFor(name);
    let a = pool.list[pool.i];
    if (!a) {
      a = new Audio(BASE + file);
      a.preload = "auto";
      pool.list.push(a);
    }
    pool.i = (pool.i + 1) % POLYPHONY;
    a.volume = Math.min(1, MASTER * (GAIN[name] ?? 1));
    try { a.currentTime = 0; } catch {}
    const p = a.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  } catch {}
}

warm();
