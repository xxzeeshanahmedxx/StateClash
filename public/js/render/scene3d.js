// Diorama 3D board: floating flat-shaded islands over a bobbing sea.
// The HTML HUD, scoreboard, action bar, badges and SVG click targets stay in
// charge of the game; this module only paints the board and projects the badges.
import * as THREE from "../../vendor/three.module.min.js";

const PALETTES = {
  "classic:red": { deep: 0x2b86b4, shallow: 0x8fd4e8, fog: 0xcfeaf5, sky: "linear-gradient(180deg,#6fc0e6 0%,#aee0f2 48%,#e9f7fb 100%)", landTint: "#8a7a52", tintAmt: 0.1, neutral: "#77836f", tokenTint: "#3c4a26", tokenAmt: 0.24, sun: 0xfff1d2, hemiSky: 0xdff2ff, hemiGround: 0x55704a },
  "classic:blue": { deep: 0x1f5c9e, shallow: 0x7fb9e6, fog: 0xc6ddf6, sky: "linear-gradient(180deg,#3f6aa8 0%,#86b4e0 48%,#d8e9fb 100%)", landTint: "#4f6488", tintAmt: 0.12, neutral: "#5c6a7d", tokenTint: "#2b3a55", tokenAmt: 0.24, sun: 0xfff7e8, hemiSky: 0xe3f0ff, hemiGround: 0x364a68 },
  "desert:red": { deep: 0x2a8f96, shallow: 0x9fd8c8, fog: 0xf2dcb8, sky: "linear-gradient(180deg,#e9a95e 0%,#f3cd96 46%,#fbeed7 100%)", landTint: "#a67c52", tintAmt: 0.14, neutral: "#a08a63", tokenTint: "#4a3520", tokenAmt: 0.22, sun: 0xffe0b0, hemiSky: 0xfff0d8, hemiGround: 0x7a5a3a },
  "desert:blue": { deep: 0x2a7f96, shallow: 0x9fd0d8, fog: 0xead8bc, sky: "linear-gradient(180deg,#d99a5e 0%,#eec59a 46%,#f8ead8 100%)", landTint: "#8f6f58", tintAmt: 0.14, neutral: "#8e8070", tokenTint: "#40342a", tokenAmt: 0.22, sun: 0xffe8c4, hemiSky: 0xfff0e0, hemiGround: 0x705840 },
  "arctic:red": { deep: 0x2c5f8f, shallow: 0xbfe4f5, fog: 0xe3f0f9, sky: "linear-gradient(180deg,#7fb4d6 0%,#c3e0f0 48%,#eff8fc 100%)", landTint: "#b8c8d8", tintAmt: 0.24, neutral: "#9fb6c8", tokenTint: "#4a6076", tokenAmt: 0.22, sun: 0xffffff, hemiSky: 0xf2fbff, hemiGround: 0x6f8ca3 },
  "arctic:blue": { deep: 0x28558a, shallow: 0xb6daf0, fog: 0xdce9f6, sky: "linear-gradient(180deg,#5f8fc0 0%,#a9cde8 48%,#e6f2fb 100%)", landTint: "#9fb8d4", tintAmt: 0.26, neutral: "#8ea6bd", tokenTint: "#3e5570", tokenAmt: 0.22, sun: 0xf4f9ff, hemiSky: 0xe8f4ff, hemiGround: 0x5f7d98 },
};

function polyShape(d, gap, w, h) {
  const pts = [];
  const re = /[ML]\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/g;
  let m;
  while ((m = re.exec(d))) pts.push([+m[1], +m[2]]);
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p[0]; cy += p[1]; }
  cx /= pts.length; cy /= pts.length;
  const sh = new THREE.Shape();
  pts.forEach(([x, y], k) => {
    const px = cx + (x - cx) * gap - w / 2;
    const py = -(cy + (y - cy) * gap - h / 2);
    k ? sh.lineTo(px, py) : sh.moveTo(px, py);
  });
  sh.closePath();
  return { sh, cx: cx - w / 2, cz: cy - h / 2 };
}

export function createScene(host, opts = {}) {
  const map = opts.map;
  if (!host || !map || !Array.isArray(map.states) || !map.states.length) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch { return null; }

  const themeKey = opts.themeKey || "classic";
  const look = opts.appearance === "blue" ? "blue" : "red";
  const pal = PALETTES[`${themeKey}:${look}`] || PALETTES[`${themeKey}:red`] || PALETTES["classic:red"];
  const accent = new THREE.Color(opts.accent || "#ffc93c");
  const accentStrong = new THREE.Color(opts.accentStrong || "#ffe08a");
  const danger = new THREE.Color(opts.danger || "#ff4a40");
  const white = new THREE.Color("#ffffff");

  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  const canvas = renderer.domElement;
  canvas.className = "map-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(pal.fog, 2000, 4300);
  // Straight-down orthographic camera: the board reads like a top-down table,
  // and its depth comes from the long shadows thrown by a low sun.
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
  camera.position.set(0, 900, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.HemisphereLight(pal.hemiSky, pal.hemiGround, 0.5));
  const sun = new THREE.DirectionalLight(pal.sun, 3.4);
  sun.position.set(-300, 300, -320);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const sc = sun.shadow.camera;
  sc.left = -430; sc.right = 430; sc.top = 430; sc.bottom = -430; sc.near = 50; sc.far = 1700;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.5;
  scene.add(sun);

  // Sea: lighter shallow bed under a deeper moving surface.
  const shallow = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    new THREE.MeshStandardMaterial({ color: pal.shallow, roughness: 0.45, metalness: 0.05 })
  );
  shallow.rotation.x = -Math.PI / 2;
  shallow.position.y = -6;
  shallow.receiveShadow = true;
  scene.add(shallow);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    new THREE.MeshStandardMaterial({ color: pal.deep, roughness: 0.22, metalness: 0.2, transparent: true, opacity: 0.93 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -4;
  water.receiveShadow = true;
  scene.add(water);

  const landTint = new THREE.Color(pal.landTint);
  const tokenTint = new THREE.Color(pal.tokenTint);
  const neutral = new THREE.Color(pal.neutral);
  const tileColor = (hex) => (hex ? new THREE.Color(hex).lerp(landTint, pal.tintAmt) : neutral.clone());
  const tokenColor = (hex) => (hex ? new THREE.Color(hex).lerp(tokenTint, pal.tokenAmt) : neutral.clone().lerp(tokenTint, pal.tokenAmt));

  // Tiles: one extruded slab per division, plateaus at varied heights.
  const tokenGeo = new THREE.CylinderGeometry(0, 10.5, 18, 6);
  const tiles = [];
  const now0 = performance.now();
  map.states.forEach((s, i) => {
    const { sh, cx, cz } = polyShape(s.d, 0.955, map.w, map.h);
    const depth = 10 + ((i * 7 + 3) % 5) * 7;
    const bevel = 3;
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: 2, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: neutral.clone(), roughness: 1, metalness: 0, flatShading: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const topY = depth + bevel;
    const tokenMat = new THREE.MeshStandardMaterial({ color: neutral.clone(), roughness: 1, metalness: 0, flatShading: true });
    const token = new THREE.Mesh(tokenGeo, tokenMat);
    token.position.set(cx, topY + 9.5, cz);
    token.castShadow = true;
    const holder = new THREE.Group();
    holder.add(mesh, token);
    holder.position.y = -40;
    scene.add(holder);
    tiles.push({
      i, holder, mesh, mat, token, tokenMat, topY, cx, cz,
      colorKey: "", troops: undefined, isSel: false, isTarget: false, isStrike: false,
      lift: 0, flash: 0, flashColor: white.clone(), hit: 0, hop: 0,
      start: now0 + 70 + i * 36,
    });
  });

  // Capture rings.
  const ringGeo = new THREE.RingGeometry(10, 13, 48);
  const rings = [];
  function spawnRing(tl, hex) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex || "#ffffff").lerp(white, 0.3),
      transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
    });
    const m = new THREE.Mesh(ringGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(tl.cx, tl.topY + 4, tl.cz);
    scene.add(m);
    rings.push({ m, t: 0 });
  }

  let disposed = false, hovered = -1, raf = 0, ro = null, badgeEls = [], badgeOrig = [];
  const proj = new THREE.Vector3();

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (w < 2 || h < 2) return;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    const halfW = map.w / 2 + 4;
    const halfH = map.h / 2 + 6;
    const wide = halfW > halfH * aspect;
    const vw = wide ? halfW : halfH * aspect;
    const vh = wide ? halfW / aspect : halfH;
    camera.left = -vw; camera.right = vw; camera.top = vh; camera.bottom = -vh;
    camera.updateProjectionMatrix();
  }

  function update(snap) {
    if (disposed || !snap) return;
    for (let i = 0; i < tiles.length; i++) {
      const tl = tiles[i];
      const owner = snap.owners[i];
      const hex = snap.colors[i];
      const k = owner === null || owner === undefined || !hex ? "n" : hex;
      if (tl.colorKey !== k) {
        tl.colorKey = k;
        const c = k === "n" ? null : hex;
        tl.mat.color.copy(tileColor(c));
        tl.tokenMat.color.copy(tokenColor(c));
      }
      const tr = snap.troops[i];
      if (tl.troops !== undefined && tr !== tl.troops) tl.hop = 1;
      tl.troops = tr;
      tl.isTarget = !!(snap.targets && snap.targets[i]);
      tl.isSel = snap.selected === i;
      tl.isStrike = snap.strike === i;
    }
    const ev = snap.events;
    if (ev) {
      for (const i of ev.captures || []) {
        const tl = tiles[i];
        if (!tl) continue;
        const hex = snap.colors[i] || "#ffd166";
        tl.flash = 1;
        tl.flashColor = new THREE.Color(hex).lerp(white, 0.55);
        spawnRing(tl, hex);
      }
      for (const i of ev.hits || []) { const tl = tiles[i]; if (tl) tl.hit = 1; }
      for (const i of ev.pluses || []) { const tl = tiles[i]; if (tl) tl.hop = 1; }
    }
  }

  function placeCamera() {
    camera.position.set(0, 900, 0);
    camera.lookAt(0, 0, 0);
  }

  const t0 = performance.now();
  let last = t0;
  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (!host.isConnected) { dispose(); return; }
    if (document.hidden) { last = now; return; }
    const t = (now - t0) / 1000;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    for (const tl of tiles) {
      const k = THREE.MathUtils.clamp((now - tl.start) / 650, 0, 1);
      const drop = -40 * (1 - (1 - Math.pow(1 - k, 3)));
      const targetLift = (tl.isSel ? 11 : 0) + (hovered === tl.i ? 5 : 0);
      tl.lift += (targetLift - tl.lift) * Math.min(1, dt * 12);
      tl.flash = Math.max(0, tl.flash - dt / 0.55);
      tl.hit = Math.max(0, tl.hit - dt / 0.5);
      tl.hop = Math.max(0, tl.hop - dt / 0.5);
      const bob = tl.isSel ? Math.sin(t * 3.2) * 1.5 : 0;
      const hopArc = tl.hop > 0 ? Math.sin((1 - tl.hop) * Math.PI) : 0;
      tl.holder.position.y = drop + tl.lift + bob + hopArc * 8;
      if (tl.hit > 0) {
        tl.holder.position.x = Math.sin(t * 62) * 3 * tl.hit;
        tl.holder.position.z = Math.cos(t * 51) * 2.2 * tl.hit;
      } else {
        tl.holder.position.x = 0;
        tl.holder.position.z = 0;
      }

      // Emissive layer for target pulse, selection, strike flash, hit and capture flash.
      let amp = 0, col = accent;
      if (tl.isTarget) { const p = 0.1 + Math.sin(t * 4.4 + tl.i * 0.8) * 0.06; if (p > amp) { amp = p; col = accent; } }
      if (tl.isSel) { const p = 0.14 + Math.sin(t * 3.6) * 0.06; if (p > amp) { amp = p; col = accentStrong; } }
      if (tl.isStrike) { const p = 0.55 + Math.sin(t * 34) * 0.25; if (p > amp) { amp = p; col = white; } }
      if (tl.hit > 0) { const p = tl.hit * 0.9; if (p > amp) { amp = p; col = danger; } }
      if (tl.flash > 0) { const p = tl.flash * 1.15; if (p > amp) { amp = p; col = tl.flashColor; } }
      tl.mat.emissive.copy(col);
      tl.mat.emissiveIntensity = amp;

      tl.token.scale.setScalar(1 + hopArc * 0.2);
      tl.token.position.y = tl.topY + 9.5 + Math.sin(t * 1.6 + tl.i * 0.9) * 1.1 + hopArc * 5;
      tl.token.rotation.z = Math.sin(t * 1.1 + tl.i) * 0.03;
    }
    water.position.y = -4 + Math.sin(t * 0.8) * 0.7;

    for (let r = rings.length - 1; r >= 0; r--) {
      const rg = rings[r];
      rg.t += dt / 0.68;
      if (rg.t >= 1) {
        scene.remove(rg.m);
        rg.m.material.dispose();
        rings.splice(r, 1);
        continue;
      }
      const s = 0.5 + rg.t * 2.7;
      rg.m.scale.set(s, s, 1);
      rg.m.material.opacity = 1 - rg.t;
    }

    placeCamera();
    renderer.render(scene, camera);

    // Keep the HTML troop badges pinned above their tiles.
    for (let i = 0; i < badgeEls.length; i++) {
      const tl = tiles[i], el = badgeEls[i];
      if (!tl || !el) continue;
      proj.set(tl.cx + tl.holder.position.x, tl.holder.position.y + tl.topY + 40, tl.cz + tl.holder.position.z).project(camera);
      if (proj.z < -1 || proj.z > 1) {
        if (el.style.visibility !== "hidden") el.style.visibility = "hidden";
        continue;
      }
      if (el.style.visibility === "hidden") el.style.visibility = "";
      el.style.left = ((proj.x * 0.5 + 0.5) * 100).toFixed(2) + "%";
      el.style.top = ((-proj.y * 0.5 + 0.5) * 100).toFixed(2) + "%";
    }
  }

  function bindBadges(els) {
    badgeEls = els || [];
    badgeOrig = badgeEls.map((el) => [el.style.left, el.style.top]);
  }

  const handle = {
    dead: false,
    sky: pal.sky,
    update,
    bindBadges,
    hover(i) { hovered = i === null || i === undefined ? -1 : i; },
    dispose,
  };

  function dispose() {
    if (disposed) return;
    disposed = true;
    handle.dead = true;
    cancelAnimationFrame(raf);
    try { ro?.disconnect(); } catch {}
    window.removeEventListener("resize", resize);
    canvas.removeEventListener("webglcontextlost", onLost);
    scene.traverse((o) => {
      o.geometry?.dispose();
      const m = o.material;
      if (!m) return;
      (Array.isArray(m) ? m : [m]).forEach((x) => {
        for (const k in x) if (x[k] && x[k].isTexture) x[k].dispose();
        x.dispose();
      });
    });
    ringGeo.dispose();
    rings.length = 0;
    for (let i = 0; i < badgeEls.length; i++) {
      const el = badgeEls[i];
      if (!el) continue;
      el.style.visibility = "";
      if (badgeOrig[i]) { el.style.left = badgeOrig[i][0]; el.style.top = badgeOrig[i][1]; }
    }
    badgeEls = [];
    renderer.dispose();
    try { renderer.forceContextLoss(); } catch {}
    canvas.remove();
    host.classList.remove("map3d");
    host.parentElement?.classList.remove("mapwrap3d");
    host.style.background = "";
  }
  function onLost(e) { e.preventDefault(); dispose(); }

  canvas.addEventListener("webglcontextlost", onLost, false);
  resize();
  if (typeof ResizeObserver !== "undefined") {
    ro = new ResizeObserver(() => resize());
    ro.observe(host);
  }
  window.addEventListener("resize", resize);
  raf = requestAnimationFrame(frame);

  return handle;
}
