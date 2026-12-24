import { req } from "./api.js";
import { renderAuth } from "./ui/auth.js";
import { renderMenu } from "./ui/menu.js";
import { renderHistory } from "./ui/history.js";
import { renderCustom, startQueue, connectRoom } from "./ui/lobby.js";
import { renderSoloSetup } from "./ui/solo-setup.js";
import { startSolo } from "./solo.js";

const app = document.getElementById("app");
if (location.pathname.startsWith("/m")) document.body.classList.add("mobile");

const sc = window.sc = {
  user: null,
  cleanup: null,
  reset() { if (this.cleanup) { try { this.cleanup(); } catch {} this.cleanup = null; } app.scrollTop = 0; },
  showAuth() { sc.reset(); renderAuth(app); },
  showMenu() { sc.reset(); renderMenu(app); },
  showHistory() { sc.reset(); renderHistory(app); },
  showCustom() { sc.reset(); renderCustom(app); },
  showSoloSetup() { sc.reset(); renderSoloSetup(app); },
  startSolo(settings) { sc.reset(); startSolo(app, settings); },
  startQueue() { sc.reset(); startQueue(app); },
  connectRoom(roomId, opts) { sc.reset(); connectRoom(app, roomId, opts); },
};

(async () => {
  try { sc.user = (await req("/me")).user; } catch {}
  sc.user ? sc.showMenu() : sc.showAuth();
})();
