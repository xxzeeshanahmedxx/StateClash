import heartland from "./maps/heartland.js";
import wilds from "./maps/wilds.js";
import isles from "./maps/isles.js";

export const MAP_KEYS = ["heartland", "wilds", "isles"];
export const DEFAULT_MAP = "heartland";

const LABELS = { heartland: "Heartland", wilds: "Wilds", isles: "Isles" };

export const MAPS = { heartland, wilds, isles };

export function getMap(key) {
  return MAPS[key] || MAPS[DEFAULT_MAP];
}

export function mapLabel(key) {
  return LABELS[key] || LABELS[DEFAULT_MAP];
}
