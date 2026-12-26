// Preset quick reactions for online matches (server-validated, no free text).
export const REACTIONS = [
  { emoji: "👍", label: "Thumbs up" },
  { emoji: "😂", label: "Laughing" },
  { emoji: "🔥", label: "On fire" },
  { emoji: "😱", label: "Shocked" },
  { emoji: "GG", label: "Good game", text: true },
];
export const REACTION_EMOJIS = REACTIONS.map((r) => r.emoji);
export const REACTION_COOLDOWN_MS = 3000;
// "GG" is the only text-chip reaction; everything else renders as a big emoji.
export const isTextReaction = (emoji) => !/\p{Extended_Pictographic}/u.test(String(emoji || ""));
