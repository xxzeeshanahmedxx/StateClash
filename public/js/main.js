import { req } from "./api.js";
import { renderMenu } from "./ui/menu.js";
import { renderSettings } from "./ui/settings.js";
import { renderHistory } from "./ui/history.js";
import { renderCustom, startQueue, connectRoom } from "./ui/lobby.js";
import { renderSoloSetup } from "./ui/solo-setup.js";
import { startSolo } from "./solo.js";
import { sfx, soundEnabled, setSoundEnabled } from "./sfx.js";

const app = document.getElementById("app");
if (location.pathname.startsWith("/m")) document.body.classList.add("mobile");

// Appearance: "red" (crimson & gold, default) or "blue" (blue & silver).
const APPEARANCE_KEY = "sc-appearance";
const THEME_COLORS = { red: "#120508", blue: "#081426" };

function readAppearance() {
  try { return localStorage.getItem(APPEARANCE_KEY) === "blue" ? "blue" : "red"; } catch { return "red"; }
}

function applyAppearance(value) {
  const v = value === "blue" ? "blue" : "red";
  if (v === "blue") document.documentElement.dataset.appearance = "blue";
  else delete document.documentElement.dataset.appearance;
  try { localStorage.setItem(APPEARANCE_KEY, v); } catch {}
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_COLORS[v]);
  return v;
}

const sc = window.sc = {
  user: null,
  cleanup: null,
  reset() { if (this.cleanup) { try { this.cleanup(); } catch {} this.cleanup = null; } app.scrollTop = 0; },
  getAppearance() { return readAppearance(); },
  setAppearance(v) { return applyAppearance(v); },
  getSound() { return soundEnabled(); },
  setSound(v) { setSoundEnabled(v); },
  showMenu() { sc.reset(); renderMenu(app); },
  showSettings() { sc.reset(); renderSettings(app); },
  showHistory() { sc.reset(); renderHistory(app); },
  showCustom() { sc.reset(); renderCustom(app); },
  showSoloSetup() { sc.reset(); renderSoloSetup(app); },
  startSolo(settings) { sc.reset(); startSolo(app, settings); },
  startQueue() { sc.reset(); startQueue(app); },
  connectRoom(roomId, opts) { sc.reset(); connectRoom(app, roomId, opts); },
};

applyAppearance(readAppearance());

// Shared UI feedback: every menu/setup button clicks, and hovered buttons give
// a soft tick on pointer devices. Game tiles are handled by the game screens.
document.addEventListener("click", (e) => {
  const btn = e.target.closest?.("button");
  if (!btn || btn.disabled || btn.id === "soundSwitch") return;
  sfx("click");
});
let lastHoverAt = 0;
document.addEventListener("pointerover", (e) => {
  if (e.pointerType === "touch") return;
  const btn = e.target.closest?.("button");
  if (!btn || btn.disabled) return;
  if (e.relatedTarget && btn.contains(e.relatedTarget)) return;
  const now = performance.now();
  if (now - lastHoverAt < 70) return;
  lastHoverAt = now;
  sfx("hover");
});

(async () => {
  try { sc.user = (await req("/me")).user; } catch {}
  if (!sc.user) sc.user = { id: null, username: "Guest", guest: true };
  else {
    const params = new URLSearchParams(location.search);
    const rawAvatar = params.get("avatar") || params.get("p");
    const avatar = rawAvatar && /^https?:\/\//i.test(rawAvatar) ? rawAvatar : "";
    if (avatar) {
      sc.user.avatar_url = avatar;
      try { localStorage.setItem("sc-avatar", avatar); } catch {}
    } else {
      try {
        const saved = localStorage.getItem("sc-avatar");
        if (saved && !sc.user.avatar_url && /^https?:\/\//i.test(saved)) sc.user.avatar_url = saved;
      } catch {}
    }
    if (rawAvatar) {
      const clean = location.pathname + location.hash;
      history.replaceState(null, "", clean || "/");
    }
  }
  sc.showMenu();
})();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
