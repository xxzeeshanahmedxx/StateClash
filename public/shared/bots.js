import { getMap } from "./maps.js";
import { attack } from "./rules.js";

// Returns one attack {from,to} for a bot, or null.
export function botAct(st, botId, difficulty = "normal") {
  if (st.status !== "playing") return null;
  if (difficulty === "easy" && Math.random() < 0.6) return null;
  const total = getMap(st.map).states.length;
  const options = [];
  for (let from = 0; from < total; from++) {
    if (st.owners[from] !== botId || st.troops[from] <= 1) continue;
    const send = st.troops[from] - 1;
    for (let to = 0; to < total; to++) {
      if (to === from || st.owners[to] === botId) continue;
      const def = st.troops[to];
      const margin = send - def;
      if (difficulty === "easy") {
        if (margin >= 2) options.push({ from, to, score: margin + Math.random() * 4 });
      } else if (difficulty === "normal") {
        if (margin >= 1) options.push({ from, to, score: margin + Math.random() });
      } else {
        // hard: strongest attack, prefers capturing high-troop enemy divisions
        if (margin >= 1) options.push({ from, to, score: margin * 2 + (st.owners[to] ? 2 : 0) + st.troops[to] * 0.2 });
      }
    }
  }
  if (!options.length) return null;
  options.sort((a, b) => b.score - a.score);
  const pick = options[0];
  return attack(st, botId, pick.from, pick.to).ok ? pick : null;
}
