export const THEMES = {
  classic: { name: "Classic", bg: "linear-gradient(160deg,#4a1418,#150607)", tile: "#6b2429" },
  desert: { name: "Desert", bg: "linear-gradient(160deg,#4a3418,#150d05)", tile: "#8a6a3e" },
  arctic: { name: "Arctic", bg: "linear-gradient(160deg,#2b4d63,#0a1620)", tile: "#7fa6bd" },
};
export const THEME_KEYS = Object.keys(THEMES);
export const PLAYER_COLORS = ["#e5484d", "#3b82f6", "#2ecc71", "#f5c542", "#a855f7", "#f97316"];

// The "Classic" map theme follows the chosen appearance (crimson default, blue alternative).
const CLASSIC_BLUE = { bg: "linear-gradient(160deg,#1e3a5a,#091322)", tile: "#4e6480" };

export function isBlueAppearance() {
  return typeof document !== "undefined" && document.documentElement.dataset.appearance === "blue";
}

export function themeColors(key) {
  const k = THEMES[key] ? key : "classic";
  if (k === "classic" && isBlueAppearance()) return CLASSIC_BLUE;
  return { bg: THEMES[k].bg, tile: THEMES[k].tile };
}
