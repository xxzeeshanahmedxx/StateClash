import { getMap } from "./maps.js";
import { attack, keyRegionIndices } from "./rules.js";

// Returns one attack {from,to} for a bot, or null.
export function botAct(st, botId, difficulty = "normal") {
  if (st.status !== "playing") return null;
  if (difficulty === "easy" && Math.random() < 0.6) return null;
  const m = getMap(st.map);
  const keys = st.keyRegions ? new Set(keyRegionIndices(m)) : null;
  const options = [];
  // Bots only attack a neighbouring division: the player may strike anywhere,
  // the bots have to come to you.
  for (let from = 0; from < m.states.length; from++) {
    if (st.owners[from] !== botId || st.troops[from] <= 1) continue;
    const send = st.troops[from] - 1;
    for (const to of m.neighbors[from]) {
      if (st.owners[to] === botId) continue;
      const def = st.troops[to];
      const margin = send - def;
      // With the key-regions objective on, bots value the marked regions more.
      const keyBonus = keys && keys.has(to) ? (difficulty === "hard" ? 5 : difficulty === "normal" ? 3 : 1) : 0;
      if (difficulty === "easy") {
        if (margin >= 2) options.push({ from, to, score: margin + keyBonus + Math.random() * 4 });
      } else if (difficulty === "normal") {
        if (margin >= 1) options.push({ from, to, score: margin + keyBonus + Math.random() * 1.5 });
      } else {
        // hard: strongest attack with a small random tie-break
        if (margin >= 1) options.push({ from, to, score: margin * 2 + st.troops[to] * 0.2 + keyBonus * 2 + Math.random() * 1.5 });
      }
    }
  }
  if (!options.length) return null;
  options.sort((a, b) => b.score - a.score);
  const pick = options[0];
  return attack(st, botId, pick.from, pick.to).ok ? pick : null;
}
