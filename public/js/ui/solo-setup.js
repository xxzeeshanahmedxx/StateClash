import { MAP_KEYS, mapLabel } from "/shared/maps.js";
import { THEMES, THEME_KEYS, themeColors } from "/shared/themes.js";
import { readSoloSetup, writeSoloSetup } from "../prefs.js";
import { icon } from "../icons.js";
import { sfx } from "../sfx.js";

export function renderSoloSetup(app) {
  const sc = window.sc;
  const saved = readSoloSetup();
  const botCounts = [1, 2, 3, 4, 5];

  app.innerHTML = `<div class="subpage">
    <div class="sub-top">
      <button class="icon-btn" id="back" title="Back" aria-label="Back">${icon("arrow-left", 18)}</button>
      <div class="sub-title">Solo battle</div>
    </div>

    <section class="surface-card solo-card">
      <div class="card-head">
        <span class="card-icon">${icon("target", 22)}</span>
        <div><h2>Battle setup</h2><p>Pick difficulty, bots, map and theme, then take on 1–5 bots.</p></div>
      </div>
      <div class="field">
        <span class="setup-label">Difficulty</span>
        <div class="segmented wide" id="diffGroup" role="group" aria-label="Difficulty">
          ${["easy", "normal", "hard"].map((v) => `<button type="button" data-value="${v}" class="${saved.difficulty === v ? "active" : ""}">${v[0].toUpperCase()}${v.slice(1)}</button>`).join("")}
        </div>
        <input type="hidden" id="diff" value="${saved.difficulty}">
      </div>
      <div class="field">
        <span class="setup-label">Bots</span>
        <div class="segmented wide" id="botsGroup" role="group" aria-label="Number of bots">
          ${botCounts.map((n) => `<button type="button" data-value="${n}" class="${saved.bots === n ? "active" : ""}" aria-label="${n} ${n === 1 ? "bot" : "bots"}">${n}</button>`).join("")}
        </div>
        <input type="hidden" id="bots" value="${saved.bots}">
      </div>
      <div class="field">
        <span class="setup-label">Map</span>
        <div class="segmented wide" id="mapGroup" role="group" aria-label="Map">
          ${MAP_KEYS.map((k) => `<button type="button" data-value="${k}" class="${saved.map === k ? "active" : ""}">${mapLabel(k)}</button>`).join("")}
        </div>
        <input type="hidden" id="map" value="${saved.map}">
      </div>
      <div class="field">
        <span class="setup-label">Map theme</span>
        <div class="theme-picker" id="themeGroup" role="group" aria-label="Map theme">
          ${THEME_KEYS.map((k) => `<button type="button" class="theme-swatch${saved.theme === k ? " active" : ""}" data-value="${k}" style="--sw:${themeColors(k).bg}"><span class="swatch-preview"></span><span class="swatch-name">${THEMES[k].name}</span></button>`).join("")}
        </div>
        <input type="hidden" id="theme" value="${saved.theme}">
      </div>
      <div class="field">
        <div class="option-row">
          <div><b>Key regions</b><small>Hold any 3 marked regions for 30s to win</small></div>
          <button type="button" class="switch${saved.keyRegions ? " on" : ""}" id="keySwitch" role="switch" aria-checked="${saved.keyRegions}" aria-label="Key regions objective"><span class="switch-knob"></span></button>
        </div>
      </div>
      <button id="solo" class="btn-wide solo-cta">${icon("play", 16)} Play solo</button>
    </section>
  </div>`;

  app.querySelector("#back").onclick = () => sc.showMenu();

  const wireGroup = (groupId, inputId) => {
    const group = app.querySelector("#" + groupId);
    group.querySelectorAll("button").forEach((btn) => {
      btn.onclick = () => {
        group.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
        app.querySelector("#" + inputId).value = btn.dataset.value;
        persist();
      };
    });
  };
  wireGroup("diffGroup", "diff");
  wireGroup("botsGroup", "bots");
  wireGroup("mapGroup", "map");
  wireGroup("themeGroup", "theme");

  const keySwitch = app.querySelector("#keySwitch");
  keySwitch.onclick = () => {
    const next = keySwitch.getAttribute("aria-checked") !== "true";
    keySwitch.classList.toggle("on", next);
    keySwitch.setAttribute("aria-checked", String(next));
    persist();
  };

  function current() {
    return {
      theme: app.querySelector("#theme").value,
      difficulty: app.querySelector("#diff").value,
      map: app.querySelector("#map").value,
      bots: Number(app.querySelector("#bots").value),
      keyRegions: keySwitch.getAttribute("aria-checked") === "true",
    };
  }
  function persist() {
    writeSoloSetup(current());
  }

  app.querySelector("#solo").onclick = () => {
    const setup = current();
    persist();
    sfx("confirm");
    sc.startSolo(setup);
  };
}
