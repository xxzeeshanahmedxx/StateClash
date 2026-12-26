import { MAP_KEYS, mapLabel } from "/shared/maps.js";
import { THEMES, THEME_KEYS, themeColors } from "/shared/themes.js";
import { icon } from "../icons.js";
import { sfx } from "../sfx.js";

export function renderSoloSetup(app) {
  const sc = window.sc;
  app.innerHTML = `<div class="subpage">
    <div class="sub-top">
      <button class="icon-btn" id="back" title="Back" aria-label="Back">${icon("arrow-left", 18)}</button>
      <div class="sub-title">Solo battle</div>
    </div>

    <section class="surface-card solo-card">
      <div class="card-head">
        <span class="card-icon">${icon("target", 22)}</span>
        <div><h2>Battle setup</h2><p>Choose your difficulty, map and theme, then take on three bots.</p></div>
      </div>
      <div class="field">
        <span class="setup-label">Difficulty</span>
        <div class="segmented wide" id="diffGroup" role="group" aria-label="Difficulty">
          <button type="button" data-value="easy">Easy</button>
          <button type="button" data-value="normal" class="active">Normal</button>
          <button type="button" data-value="hard">Hard</button>
        </div>
        <input type="hidden" id="diff" value="normal">
      </div>
      <div class="field">
        <span class="setup-label">Map</span>
        <div class="segmented wide" id="mapGroup" role="group" aria-label="Map">
          ${MAP_KEYS.map((k, i) => `<button type="button" data-value="${k}" class="${i === 0 ? "active" : ""}">${mapLabel(k)}</button>`).join("")}
        </div>
        <input type="hidden" id="map" value="${MAP_KEYS[0]}">
      </div>
      <div class="field">
        <span class="setup-label">Map theme</span>
        <div class="theme-picker" id="themeGroup" role="group" aria-label="Map theme">
          ${THEME_KEYS.map((k, i) => `<button type="button" class="theme-swatch${i === 0 ? " active" : ""}" data-value="${k}" style="--sw:${themeColors(k).bg}"><span class="swatch-preview"></span><span class="swatch-name">${THEMES[k].name}</span></button>`).join("")}
        </div>
        <input type="hidden" id="theme" value="${THEME_KEYS[0]}">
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
      };
    });
  };
  wireGroup("diffGroup", "diff");
  wireGroup("mapGroup", "map");
  wireGroup("themeGroup", "theme");

  app.querySelector("#solo").onclick = () => {
    sfx("confirm");
    sc.startSolo({
      theme: app.querySelector("#theme").value,
      difficulty: app.querySelector("#diff").value,
      map: app.querySelector("#map").value,
    });
  };
}
