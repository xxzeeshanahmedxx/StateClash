import { req } from "./api.js";
import { renderMenu } from "./ui/menu.js";
import { renderSettings } from "./ui/settings.js";
import { renderHistory } from "./ui/history.js";
import { renderCustom, startQueue, connectRoom } from "./ui/lobby.js";
import { renderSoloSetup } from "./ui/solo-setup.js";
import { startSolo } from "./solo.js";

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
