export const THEMES = {
  classic: { name: "Classic", bg: "linear-gradient(160deg,#4a1418,#150607)", tile: "#6b2429" },
  desert: { name: "Desert", bg: "linear-gradient(160deg,#4a3418,#150d05)", tile: "#8a6a3e" },
  arctic: { name: "Arctic", bg: "linear-gradient(160deg,#2b4d63,#0a1620)", tile: "#7fa6bd" },
  volcanic: { name: "Volcanic", bg: "linear-gradient(160deg,#4b1a12,#140504)", tile: "#6a3a2e" },
  neon: { name: "Neon Grid", bg: "linear-gradient(160deg,#221457,#070418)", tile: "#3c3480" },
};
export const THEME_KEYS = Object.keys(THEMES);
// Harmonised player palette: crimson, azure, emerald, amber, violet, orange.
export const PLAYER_COLORS = ["#e5544b", "#3f8cff", "#2fbf71", "#f2b84b", "#9b6bff", "#ff8a4c"];

// The "Classic" map theme follows the chosen appearance (crimson default, blue alternative).
const CLASSIC_BLUE = { bg: "linear-gradient(160deg,#22364f,#0a1220)", tile: "#5c6a7d" };

export function isBlueAppearance() {
  return typeof document !== "undefined" && document.documentElement.dataset.appearance === "blue";
}

export function themeColors(key) {
  const k = THEMES[key] ? key : "classic";
  if (k === "classic" && isBlueAppearance()) return CLASSIC_BLUE;
  return { bg: THEMES[k].bg, tile: THEMES[k].tile };
}
