// Diorama 3D board: floating flat-shaded islands over a bobbing sea.
// This module is the only board renderer; the HTML HUD, badges and the
// transparent hit layer in map.js stay in charge of input and game chrome.
import * as THREE from "../../vendor/three.module.min.js";

// Ground/light palettes follow the UI shell: warm crimson & gold for the
// default look, cool steel blue for the blue appearance, plus the map themes.
// Tiles are pulled well toward the land tint so large areas stay muted and sit
// with the dark UI; the player hue still reads through on tiles and tokens.
const PALETTES = {
  "classic:red": { landTint: "#7a5543", tintAmt: 0.15, sat: 0.74, lum: 0.87, neutral: "#6b574c", tokenTint: "#3b2620", tokenAmt: 0.24, sun: 0xffe4bc, hemiSky: 0xffe8d2, hemiGround: 0x4a2f28, shadow: 0.58, exposure: 1.0 },
  "classic:blue": { landTint: "#4f6c8e", tintAmt: 0.15, sat: 0.76, lum: 0.87, neutral: "#586a7d", tokenTint: "#26364a", tokenAmt: 0.24, sun: 0xfff2df, hemiSky: 0xe4f0ff, hemiGround: 0x2c3f56, shadow: 0.60, exposure: 1.0 },
  "desert:red": { landTint: "#9a7148", tintAmt: 0.15, sat: 0.74, lum: 0.89, neutral: "#917a5f", tokenTint: "#49321f", tokenAmt: 0.22, sun: 0xffe2b4, hemiSky: 0xfff0d8, hemiGround: 0x6b4b32, shadow: 0.56, exposure: 1.0 },
  "desert:blue": { landTint: "#95725a", tintAmt: 0.17, sat: 0.74, lum: 0.89, neutral: "#8b7969", tokenTint: "#3e2f24", tokenAmt: 0.22, sun: 0xffe8c4, hemiSky: 0xfff0e0, hemiGround: 0x65503f, shadow: 0.58, exposure: 1.0 },
  "arctic:red": { landTint: "#a0b8cc", tintAmt: 0.17, sat: 0.68, lum: 0.94, neutral: "#98aec2", tokenTint: "#3e5468", tokenAmt: 0.22, sun: 0xf6fbff, hemiSky: 0xeef9ff, hemiGround: 0x6f8ca3, shadow: 0.52, exposure: 1.0 },
  "arctic:blue": { landTint: "#8ca9c4", tintAmt: 0.17, sat: 0.70, lum: 0.94, neutral: "#86a1bb", tokenTint: "#354c66", tokenAmt: 0.22, sun: 0xf4f9ff, hemiSky: 0xe8f4ff, hemiGround: 0x5f7d98, shadow: 0.56, exposure: 1.0 },
  "volcanic:red": { landTint: "#7a4438", tintAmt: 0.19, sat: 0.74, lum: 0.82, neutral: "#66403a", tokenTint: "#2c1511", tokenAmt: 0.28, sun: 0xffc49a, hemiSky: 0xffd6bd, hemiGround: 0x3d1a15, shadow: 0.62, exposure: 1.0 },
  "volcanic:blue": { landTint: "#6a4a52", tintAmt: 0.19, sat: 0.72, lum: 0.82, neutral: "#5b434d", tokenTint: "#241326", tokenAmt: 0.28, sun: 0xffd8c8, hemiSky: 0xffe2d8, hemiGround: 0x331c2c, shadow: 0.62, exposure: 1.0 },
  "neon:red": { landTint: "#5547a8", tintAmt: 0.19, sat: 0.84, lum: 0.86, neutral: "#443a86", tokenTint: "#180f3d", tokenAmt: 0.28, sun: 0xe2d8ff, hemiSky: 0xefe4ff, hemiGround: 0x241a58, shadow: 0.54, exposure: 1.0 },
  "neon:blue": { landTint: "#3f63b4", tintAmt: 0.19, sat: 0.84, lum: 0.86, neutral: "#3a5390", tokenTint: "#0e1d45", tokenAmt: 0.28, sun: 0xd8ebff, hemiSky: 0xe4f2ff, hemiGround: 0x172a5c, shadow: 0.54, exposure: 1.0 },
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

// Procedural surface textures so tiles read like a tactile board game table
// instead of flat colour blocks. One small tileable canvas per map theme.
function makeTileTexture(themeKey) {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return null;
  let seed = themeKey === "desert" ? 9127 : themeKey === "arctic" ? 4421 : themeKey === "volcanic" ? 6607 : themeKey === "neon" ? 8219 : 1337;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const wrap = (x, y, fn) => {
    for (let dx = -size; dx <= size; dx += size) {
      for (let dy = -size; dy <= size; dy += size) {
        const px = x + dx, py = y + dy;
        if (px < -40 || px > size + 40 || py < -40 || py > size + 40) continue;
        fn(px, py);
      }
    }
  };
  // Clean, bright base so the tile colour stays vivid (a near-white map
  // multiplies with the tile colour instead of greying it).
  const base = themeKey === "desert" ? "#faf4ea" : themeKey === "arctic" ? "#f5fafe" : themeKey === "neon" ? "#f4f2ff" : "#f7f3ec";
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);

  // Very soft tonal variation only — no dark blotches, so surfaces stay clean.
  for (let i = 0; i < 12; i++) {
    const x = rnd() * size, y = rnd() * size, r = 34 + rnd() * 66;
    wrap(x, y, (px, py) => {
      const gr = g.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, "rgba(255,255,255,0.12)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
    });
  }

  if (themeKey === "desert") {
    // Clean wind ripples in the sand: soft trough with a light crest.
    g.lineCap = "round";
    for (let k = 0; k < 18; k++) {
      const y0 = (k + 0.5) * (size / 18) + (rnd() - 0.5) * 4;
      const amp = 2.2 + rnd() * 2.8;
      const ph = k * 1.7 + rnd() * 2;
      for (let pass = 0; pass < 2; pass++) {
        g.lineWidth = pass ? 1.3 : 2.0;
        g.strokeStyle = pass
          ? `rgba(255,248,228,${0.24 + rnd() * 0.12})`
          : `rgba(120,82,42,${0.09 + rnd() * 0.05})`;
        g.beginPath();
        const off = pass ? 2.4 : 0;
        for (let x = 0; x <= size; x += 6) {
          const y = y0 + off + Math.sin((x / size) * Math.PI * 2 * 2 + ph) * amp;
          x ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
    }
  } else if (themeKey === "arctic") {
    // Crisp frost cracks: slate line with a bright icy rim.
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let k = 0; k < 13; k++) {
      let x = rnd() * size, y = rnd() * size;
      const pts = [[x, y]];
      let ang = rnd() * Math.PI * 2;
      const steps = 3 + Math.floor(rnd() * 5);
      for (let s = 0; s < steps; s++) {
        ang += (rnd() - 0.5) * 1.15;
        x += Math.cos(ang) * (11 + rnd() * 20);
        y += Math.sin(ang) * (11 + rnd() * 20);
        pts.push([x, y]);
      }
      const w = 0.9 + rnd() * 0.9;
      for (let pass = 0; pass < 2; pass++) {
        g.strokeStyle = pass ? `rgba(255,255,255,${0.26 + rnd() * 0.14})` : `rgba(72,112,150,${0.16 + rnd() * 0.10})`;
        g.lineWidth = pass ? w * 1.4 : w;
        g.beginPath();
        pts.forEach(([px, py], idx) => {
          const ox = pass ? 1.3 : 0, oy = pass ? 1.3 : 0;
          idx ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy);
        });
        g.stroke();
      }
    }
    // A few clean snow sparkles.
    for (let k = 0; k < 46; k++) {
      g.fillStyle = `rgba(255,255,255,${0.30 + rnd() * 0.25})`;
      g.beginPath();
      g.arc(rnd() * size, rnd() * size, 0.5 + rnd() * 0.9, 0, Math.PI * 2);
      g.fill();
    }
  } else if (themeKey === "volcanic") {
    // Cracked basalt: branching dark fissures with a faint ember rim.
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let k = 0; k < 11; k++) {
      let x = rnd() * size, y = rnd() * size;
      const pts = [[x, y]];
      let ang = rnd() * Math.PI * 2;
      const steps = 3 + Math.floor(rnd() * 5);
      for (let s = 0; s < steps; s++) {
        ang += (rnd() - 0.5) * 1.35;
        x += Math.cos(ang) * (12 + rnd() * 22);
        y += Math.sin(ang) * (12 + rnd() * 22);
        pts.push([x, y]);
      }
      const w = 0.9 + rnd() * 1.0;
      for (let pass = 0; pass < 2; pass++) {
        g.strokeStyle = pass ? `rgba(255,168,104,${0.16 + rnd() * 0.10})` : `rgba(46,22,18,${0.20 + rnd() * 0.10})`;
        g.lineWidth = pass ? w * 1.5 : w;
        g.beginPath();
        pts.forEach(([px, py], idx) => {
          const ox = pass ? 1.4 : 0, oy = pass ? 1.4 : 0;
          idx ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy);
        });
        g.stroke();
      }
    }
    // Sparse glowing embers.
    for (let k = 0; k < 26; k++) {
      g.fillStyle = `rgba(255,206,150,${0.18 + rnd() * 0.18})`;
      g.beginPath();
      g.arc(rnd() * size, rnd() * size, 0.6 + rnd() * 1.0, 0, Math.PI * 2);
      g.fill();
    }
  } else if (themeKey === "neon") {
    // Synthwave grid: crisp bright lines with a soft glow and tiny node dots.
    const cells = 8, stepN = size / cells;
    g.lineCap = "square";
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? `rgba(255,255,255,${0.20})` : `rgba(36,24,86,${0.14})`;
      g.lineWidth = pass ? 2.4 : 1.0;
      g.beginPath();
      for (let k = 0; k <= cells; k++) {
        const p = k * stepN;
        g.moveTo(0, p); g.lineTo(size, p);
        g.moveTo(p, 0); g.lineTo(p, size);
      }
      g.stroke();
    }
    for (let ky = 0; ky <= cells; ky++) {
      for (let kx = 0; kx <= cells; kx++) {
        g.fillStyle = `rgba(255,255,255,${0.30 + rnd() * 0.16})`;
        g.beginPath();
        g.arc(kx * stepN, ky * stepN, 1.3, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else {
    // Clean woven linen: crisp criss-cross threads with a subtle twill sheen.
    const stepT = size / 32;
    for (let k = 0; k < 32; k++) {
      const p = (k + 0.5) * stepT;
      // horizontal thread (light) and its shadow
      g.strokeStyle = `rgba(255,252,246,${0.14 + rnd() * 0.06})`;
      g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(0, p - 0.8); g.lineTo(size, p - 0.8); g.stroke();
      g.strokeStyle = `rgba(70,48,32,${0.045 + rnd() * 0.03})`;
      g.lineWidth = 1.0;
      g.beginPath(); g.moveTo(0, p + 1.1); g.lineTo(size, p + 1.1); g.stroke();
      // vertical thread (slightly stronger for a woven checker)
      g.strokeStyle = `rgba(255,252,246,${0.13 + rnd() * 0.06})`;
      g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(p - 0.8, 0); g.lineTo(p - 0.8, size); g.stroke();
      g.strokeStyle = `rgba(70,48,32,${0.045 + rnd() * 0.03})`;
      g.lineWidth = 1.0;
      g.beginPath(); g.moveTo(p + 1.1, 0); g.lineTo(p + 1.1, size); g.stroke();
    }
    // A few soft slubs so the weave is not perfectly mechanical.
    for (let k = 0; k < 48; k++) {
      const horiz = rnd() > 0.5;
      const p = rnd() * size, q = rnd() * size, len = 8 + rnd() * 18;
      g.strokeStyle = `rgba(255,250,240,${0.16 + rnd() * 0.08})`;
      g.lineWidth = 1.2 + rnd() * 0.8;
      g.lineCap = "round";
      g.beginPath();
      if (horiz) { g.moveTo(q, p); g.lineTo(q + len, p); }
      else { g.moveTo(p, q); g.lineTo(p, q + len); }
      g.stroke();
    }
  }

  // Barely-there grain so the texture stays crisp rather than noisy.
  const img = g.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * 9;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  g.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(0.0072, 0.0072);
  return tex;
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
  // Motion is always on here: the OS/browser reduced-motion preference is ignored.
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
  const tileTex = makeTileTexture(themeKey);
  if (tileTex) {
    try { tileTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch {}
  }
  const tiles = [];
  const now0 = performance.now();
  map.states.forEach((s, i) => {
    const { sh, cx, cz } = polyShape(s.d, 0.985, map.w, map.h);
    const depth = 10 + ((i * 7 + 3) % 5) * 7;
    const bevel = 3;
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: 2, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: neutral.clone(), roughness: 1, metalness: 0, flatShading: true });
    if (tileTex) {
      mat.map = tileTex;
      mat.bumpMap = tileTex;
      mat.bumpScale = 1.5;
    }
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
    // Stretch the board to the frame exactly like the old flat board did:
    // the board always fills the map box with no sea or sky margin.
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
    onLost: null,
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
  function onLost(e) {
    e.preventDefault();
    if (disposed) return;
    dispose();
    // Let the game rebuild its 3D board in place instead of falling back to a flat map.
    try { handle.onLost?.(); } catch {}
  }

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
