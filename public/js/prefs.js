import { MAP_KEYS } from "/shared/maps.js";
import { THEME_KEYS } from "/shared/themes.js";

// Remember the player's last Solo / Custom room setup on this device.
const SOLO_KEY = "sc-solo-setup";
const CUSTOM_KEY = "sc-custom-setup";

export const SOLO_DEFAULTS = Object.freeze({
  difficulty: "normal",
  map: MAP_KEYS[0],
  theme: THEME_KEYS[0],
  bots: 3,
  keyRegions: false,
});

export const CUSTOM_DEFAULTS = Object.freeze({
  mode: "ffa",
  teamSize: 2,
  map: MAP_KEYS[0],
  theme: THEME_KEYS[0],
  keyRegions: false,
});

const DIFFICULTIES = ["easy", "normal", "hard"];

function load(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "null");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}

function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

export function readSoloSetup() {
  const raw = load(SOLO_KEY);
  const bots = Number(raw.bots);
  return {
    difficulty: DIFFICULTIES.includes(raw.difficulty) ? raw.difficulty : SOLO_DEFAULTS.difficulty,
    map: MAP_KEYS.includes(raw.map) ? raw.map : SOLO_DEFAULTS.map,
    theme: THEME_KEYS.includes(raw.theme) ? raw.theme : SOLO_DEFAULTS.theme,
    bots: Number.isInteger(bots) && bots >= 1 && bots <= 5 ? bots : SOLO_DEFAULTS.bots,
    keyRegions: typeof raw.keyRegions === "boolean" ? raw.keyRegions : SOLO_DEFAULTS.keyRegions,
  };
}

export function writeSoloSetup(value) {
  save(SOLO_KEY, {
    difficulty: DIFFICULTIES.includes(value.difficulty) ? value.difficulty : SOLO_DEFAULTS.difficulty,
    map: MAP_KEYS.includes(value.map) ? value.map : SOLO_DEFAULTS.map,
    theme: THEME_KEYS.includes(value.theme) ? value.theme : SOLO_DEFAULTS.theme,
    bots: Math.min(5, Math.max(1, Math.round(Number(value.bots) || SOLO_DEFAULTS.bots))),
    keyRegions: !!value.keyRegions,
  });
}

export function readCustomSetup() {
  const raw = load(CUSTOM_KEY);
  return {
    mode: raw.mode === "teams" ? "teams" : "ffa",
    teamSize: raw.teamSize === 3 ? 3 : 2,
    map: MAP_KEYS.includes(raw.map) ? raw.map : CUSTOM_DEFAULTS.map,
    theme: THEME_KEYS.includes(raw.theme) ? raw.theme : CUSTOM_DEFAULTS.theme,
    keyRegions: typeof raw.keyRegions === "boolean" ? raw.keyRegions : CUSTOM_DEFAULTS.keyRegions,
  };
}

export function writeCustomSetup(value) {
  save(CUSTOM_KEY, {
    mode: value.mode === "teams" ? "teams" : "ffa",
    teamSize: value.teamSize === 3 ? 3 : 2,
    map: MAP_KEYS.includes(value.map) ? value.map : CUSTOM_DEFAULTS.map,
    theme: THEME_KEYS.includes(value.theme) ? value.theme : CUSTOM_DEFAULTS.theme,
    keyRegions: !!value.keyRegions,
  });
}
