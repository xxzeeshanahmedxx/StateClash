// Diorama 3D board: floating flat-shaded islands over a bobbing sea.
// The HTML HUD, scoreboard, action bar, badges and SVG click targets stay in
// charge of the game; this module only paints the board and projects the badges.
import * as THREE from "../../vendor/three.module.min.js";

// Ground/light palettes follow the UI shell: warm crimson & gold for the
// default look, cool steel blue for the blue appearance, plus the map themes.
// Tiles are pulled well toward the land tint so large areas stay muted and sit
// with the dark UI; the player hue still reads through on tiles and tokens.
const PALETTES = {
  "classic:red": { landTint: "#6e4e42", tintAmt: 0.2, sat: 0.58, lum: 0.8, neutral: "#63534b", tokenTint: "#3b2620", tokenAmt: 0.24, sun: 0xffe4bc, hemiSky: 0xffe8d2, hemiGround: 0x4a2f28, shadow: 0.58, exposure: 0.98 },
  "classic:blue": { landTint: "#4c627c", tintAmt: 0.2, sat: 0.62, lum: 0.82, neutral: "#566373", tokenTint: "#26364a", tokenAmt: 0.24, sun: 0xfff2df, hemiSky: 0xe4f0ff, hemiGround: 0x2c3f56, shadow: 0.60, exposure: 0.98 },
  "desert:red": { landTint: "#8c6846", tintAmt: 0.2, sat: 0.62, lum: 0.84, neutral: "#8a765c", tokenTint: "#49321f", tokenAmt: 0.22, sun: 0xffe2b4, hemiSky: 0xfff0d8, hemiGround: 0x6b4b32, shadow: 0.56, exposure: 0.98 },
  "desert:blue": { landTint: "#876b54", tintAmt: 0.22, sat: 0.62, lum: 0.84, neutral: "#847566", tokenTint: "#3e2f24", tokenAmt: 0.22, sun: 0xffe8c4, hemiSky: 0xfff0e0, hemiGround: 0x65503f, shadow: 0.58, exposure: 0.98 },
  "arctic:red": { landTint: "#93a9bc", tintAmt: 0.24, sat: 0.56, lum: 0.9, neutral: "#8ea3b5", tokenTint: "#3e5468", tokenAmt: 0.22, sun: 0xf6fbff, hemiSky: 0xeef9ff, hemiGround: 0x6f8ca3, shadow: 0.52, exposure: 0.98 },
  "arctic:blue": { landTint: "#829db8", tintAmt: 0.24, sat: 0.58, lum: 0.9, neutral: "#7e95aa", tokenTint: "#354c66", tokenAmt: 0.22, sun: 0xf4f9ff, hemiSky: 0xe8f4ff, hemiGround: 0x5f7d98, shadow: 0.56, exposure: 0.98 },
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

// Flat black ring hugging a tile edge, used as the selection outline.
function outlineGeometry(d, gap, w, h) {
  const pts = [];
  const re = /[ML]\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/g;
  let m;
  while ((m = re.exec(d))) pts.push([+m[1], +m[2]]);
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p[0]; cy += p[1]; }
  cx /= pts.length; cy /= pts.length;
  const ring = (extra) => pts.map(([x, y]) => {
    const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) || 1;
    const k = (r * gap + extra) / r;
    return [cx + dx * k - w / 2, -(cy + dy * k - h / 2)];
  });
  const outer = ring(7), inner = ring(2);
  const sh = new THREE.Shape();
  outer.forEach(([x, y], k) => (k ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  sh.closePath();
  const hole = new THREE.Path();
  inner.forEach(([x, y], k) => (k ? hole.lineTo(x, y) : hole.moveTo(x, y)));
  hole.closePath();
  sh.holes.push(hole);
  const geo = new THREE.ShapeGeometry(sh);
  geo.rotateX(-Math.PI / 2);
  return geo;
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
  renderer.toneMappingExposure = pal.exposure ?? 1;
  const canvas = renderer.domElement;
  canvas.className = "map-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);

  const scene = new THREE.Scene();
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

  // The app's own theme background is the table: an invisible shadow-catcher
  // plane lets the sun paint long shadows straight onto it.
  const catcher = new THREE.Mesh(
    new THREE.PlaneGeometry(1800, 1800),
    new THREE.ShadowMaterial({ opacity: pal.shadow, depthWrite: false })
  );
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = 0.2;
  catcher.receiveShadow = true;
  scene.add(catcher);

  const landTint = new THREE.Color(pal.landTint);
  const tokenTint = new THREE.Color(pal.tokenTint);
  const neutral = new THREE.Color(pal.neutral);
  const tileColor = (hex) => {
    if (!hex) return neutral.clone();
    const c = new THREE.Color(hex);
    const hsl = {};
    c.getHSL(hsl);
    c.setHSL(hsl.h, hsl.s * (pal.sat ?? 0.6), hsl.l * (pal.lum ?? 0.82));
    return c.lerp(landTint, pal.tintAmt);
  };
  const tokenColor = (hex) => (hex ? new THREE.Color(hex).lerp(tokenTint, pal.tokenAmt) : neutral.clone().lerp(tokenTint, pal.tokenAmt));

  // Tiles: one extruded slab per division, plateaus at varied heights.
  const tokenGeo = new THREE.CylinderGeometry(0, 10.5, 18, 6);
  const tiles = [];
  const now0 = performance.now();
  map.states.forEach((s, i) => {
    const { sh, cx, cz } = polyShape(s.d, 0.985, map.w, map.h);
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
    const outline = new THREE.Mesh(
      outlineGeometry(s.d, 0.985, map.w, map.h),
      new THREE.MeshBasicMaterial({ color: 0x000000, depthTest: false, toneMapped: false })
    );
    outline.position.y = topY + 0.8;
    outline.renderOrder = 20;
    outline.visible = false;
    const holder = new THREE.Group();
    holder.add(mesh, token, outline);
    holder.position.y = -40;
    scene.add(holder);
    tiles.push({
      i, holder, mesh, mat, token, tokenMat, outline, topY, cx, cz,
      colorKey: "", troops: undefined, isSel: false, isStrike: false,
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

  // Troop convoys: little flat tokens marching from the attacker to the target.
  const travelGeo = new THREE.CylinderGeometry(0, 6.5, 11, 6);
  const travels = [];
  function travel(from, to, hex) {
    const a = tiles[from], b = tiles[to];
    if (!a || !b || from === to) return;
    const dx = b.cx - a.cx, dz = b.cz - a.cz;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    const count = THREE.MathUtils.clamp(Math.round(len / 55), 3, 6);
    const base = tokenColor(hex || null).clone().lerp(white, 0.2);
    for (let k = 0; k < count; k++) {
      const mat = new THREE.MeshStandardMaterial({ color: base.clone(), roughness: 0.9, metalness: 0, flatShading: true });
      const m = new THREE.Mesh(travelGeo, mat);
      m.castShadow = true;
      m.visible = false;
      scene.add(m);
      const off = (k - (count - 1) / 2) * 12;
      travels.push({ m, mat, a, b, nx, nz, off, t: -k * 0.045, dur: 0.42, phase: k * 1.7 });
    }
  }

  let disposed = false, hovered = -1, raf = 0, ro = null, badgeEls = [], badgeOrig = [];
  const proj = new THREE.Vector3();

  let ready = false;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (w < 2 || h < 2) return;
    renderer.setSize(w, h, false);
    // Stretch the board to the frame, exactly like the SVG board's
    // preserveAspectRatio="none": no sea or sky margin ever shows.
    const halfW = map.w / 2 + 2;
    const halfH = map.h / 2 + 3;
    camera.left = -halfW; camera.right = halfW; camera.top = halfH; camera.bottom = -halfH;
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
      tl.isSel = snap.selected === i;
      tl.isStrike = snap.strike === i;
      tl.outline.visible = tl.isSel;
    }
    const ev = snap.events;
    if (ev) {
      for (const mv of ev.moves || []) travel(mv.from, mv.to, mv.color);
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
      const targetLift = hovered === tl.i ? 4 : 0;
      tl.lift += (targetLift - tl.lift) * Math.min(1, dt * 12);
      tl.flash = Math.max(0, tl.flash - dt / 0.55);
      tl.hit = Math.max(0, tl.hit - dt / 0.5);
      tl.hop = Math.max(0, tl.hop - dt / 0.5);
      const hopArc = tl.hop > 0 ? Math.sin((1 - tl.hop) * Math.PI) : 0;
      tl.holder.position.y = drop + tl.lift + hopArc * 8;
      if (tl.hit > 0) {
        tl.holder.position.x = Math.sin(t * 62) * 3 * tl.hit;
        tl.holder.position.z = Math.cos(t * 51) * 2.2 * tl.hit;
      } else {
        tl.holder.position.x = 0;
        tl.holder.position.z = 0;
      }

      // Emissive layer only for hits, captures and income hops.
      let amp = 0, col = danger;
      if (tl.hit > 0) { const p = tl.hit * 0.9; if (p > amp) { amp = p; col = danger; } }
      if (tl.flash > 0) { const p = tl.flash * 1.15; if (p > amp) { amp = p; col = tl.flashColor; } }
      tl.mat.emissive.copy(col);
      tl.mat.emissiveIntensity = amp;

      tl.token.scale.setScalar(1 + hopArc * 0.2);
      tl.token.position.y = tl.topY + 9.5 + Math.sin(t * 1.6 + tl.i * 0.9) * 1.1 + hopArc * 5;
      tl.token.rotation.z = Math.sin(t * 1.1 + tl.i) * 0.03;
    }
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
    for (let i = travels.length - 1; i >= 0; i--) {
      const tr = travels[i];
      tr.t += dt;
      if (tr.t < 0) continue;
      const u = Math.min(1, tr.t / tr.dur);
      const tw = 1 - 0.35 * u;
      tr.m.visible = true;
      tr.m.position.set(
        tr.a.cx + (tr.b.cx - tr.a.cx) * u + tr.nx * tr.off * tw,
        20 + Math.sin(Math.PI * u) * 24 + tr.a.topY * (1 - u) + tr.b.topY * u,
        tr.a.cz + (tr.b.cz - tr.a.cz) * u + tr.nz * tr.off * tw
      );
      tr.m.rotation.y = u * 9 + tr.phase;
      tr.m.scale.setScalar(0.9 + Math.sin(Math.PI * u) * 0.25);
      if (u >= 1) {
        scene.remove(tr.m);
        tr.mat.dispose();
        travels.splice(i, 1);
      }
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
    if (!ready) {
      ready = true;
      try { handle.onReady?.(); } catch {}
    }
  }

  function bindBadges(els) {
    badgeEls = els || [];
    badgeOrig = badgeEls.map((el) => [el.style.left, el.style.top]);
  }

  const handle = {
    dead: false,
    onReady: null,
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
