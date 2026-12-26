export const THEMES = {
  classic: { name: "Classic", bg: "linear-gradient(160deg,#4a1418,#150607)", tile: "#6b2429" },
  volcanic: { name: "Volcanic", bg: "linear-gradient(160deg,#4b1a12,#140504)", tile: "#6a3a2e" },
  arctic: { name: "Arctic", bg: "linear-gradient(160deg,#2b4d63,#0a1620)", tile: "#7fa6bd" },
};
export const THEME_KEYS = Object.keys(THEMES);
// Harmonised player palette: crimson, azure, emerald, amber, violet, orange.
export const PLAYER_COLORS = ["#e5544b", "#3f8cff", "#2fbf71", "#f2b84b", "#9b6bff", "#ff8a4c"];

export function themeColors(key) {
  const k = THEMES[key] ? key : "classic";
  return { bg: THEMES[k].bg, tile: THEMES[k].tile };
}
