// Data Arena -- Shared 5-Beat Pixel Choreography Primitives (Phase 1 VFX Polish, 2026-12-23).
//
// Enforces the `vfx-combat-feel` 5-beat combat rhythm and `pixijs-blend-modes` discipline across
// all 326 PB moves without heavy per-move duplication or thin uniform debug vector wires:
//   1. `emitCastAnticipation` -- pixel ground sigil + converging energy motes for scripts lacking cast().
//   2. `emitLaunchMuzzle`     -- directional pixel muzzle flash + recoil sparks for scripts lacking release().
//   3. `drawTaperedPixelRibbon` -- motion-sampled, tapered 2px-snapped pixel ribbon + sparkle wake.
//   4. `emitDualLayerImpact`  -- white-hot pixel core + elemental debris burst + fading ground ring.
//
// Presentation only: zero simulation, damage, hitbox, cooldown, or RNG authority side effects.
// Zero setTimeout / setInterval / requestAnimationFrame.

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const snap2 = (v) => Math.round(v * 0.5) * 2;

export const PB_ELEMENT_VFX_THEME = Object.freeze({
  METAL:   Object.freeze({ main: 0x9ec0dc, core: 0xf4fbff, deep: 0x3b4d63, pal: "metal",   rgb: [196, 218, 236], dark: false }),
  WOOD:    Object.freeze({ main: 0x52dc64, core: 0xeaffcc, deep: 0x1e6b32, pal: "wood",    rgb: [110, 230, 120], dark: false }),
  EARTH:   Object.freeze({ main: 0xd49c58, core: 0xfff0c8, deep: 0x6b4728, pal: "earth",   rgb: [212, 162, 98],  dark: false }),
  WATER:   Object.freeze({ main: 0x38b4ff, core: 0xe6fbff, deep: 0x124e9e, pal: "water",   rgb: [96, 200, 255],  dark: false }),
  FIRE:    Object.freeze({ main: 0xff8224, core: 0xfff5c4, deep: 0xb82e10, pal: "fire",    rgb: [255, 146, 56],  dark: false }),
  SUN:     Object.freeze({ main: 0xffd04a, core: 0xffffff, deep: 0xb86e14, pal: "sun",     rgb: [255, 224, 118], dark: false }),
  ICE:     Object.freeze({ main: 0x7ee6ff, core: 0xffffff, deep: 0x2a76b8, pal: "ice",     rgb: [158, 236, 255], dark: false }),
  WIND:    Object.freeze({ main: 0x6eead2, core: 0xf0fffc, deep: 0x2d8688, pal: "wind",    rgb: [132, 238, 218], dark: false }),
  THUNDER: Object.freeze({ main: 0xffdc34, core: 0xfffff0, deep: 0xba700a, pal: "thunder", rgb: [255, 226, 86],  dark: false }),
  MOON:    Object.freeze({ main: 0x8e4ce0, core: 0xead2ff, deep: 0x26103e, pal: "moon",    rgb: [164, 104, 236], dark: true  })
});

export function pbElementVfxTheme(elementOrPal) {
  const key = String(elementOrPal ?? "METAL").toUpperCase();
  if (PB_ELEMENT_VFX_THEME[key]) return PB_ELEMENT_VFX_THEME[key];
  const alias = {
    NATURE: "WOOD", LIGHT: "SUN", FROST: "ICE", STORM: "THUNDER",
    SHADOW: "MOON", DARK: "MOON", POISON: "MOON", PSYCHIC: "SUN",
    PHYSICAL: "METAL", STEEL: "METAL", ROCK: "EARTH", LEAF: "WOOD",
    ELEC: "THUNDER", DRAGON: "FIRE", SPARK: "SUN"
  }[key];
  return PB_ELEMENT_VFX_THEME[alias ?? "METAL"];
}

/**
 * Draw a motion-sampled, tapered pixel-snapped ribbon along `pts` (`[[x,y], ...]`, oldest -> newest).
 * Wide and luminous near the head, tapering cleanly to a pixel point at the tail -- never a flat
 * uniform debug wire. Obeys `pixijs-blend-modes`: dark elements render opaque deep/mid silhouette on
 * `normal` blend (`g.top`) instead of washing white with additive blending.
 */
export function drawTaperedPixelRibbon({
  g,
  sharedInk = null,
  pts,
  mainColor = 0x52dc64,
  coreColor = 0xeaffcc,
  deepColor = null,
  headWidth = 11,
  alpha = 0.92,
  dark = false,
  sparkle = true,
  clock = 0
}) {
  if (!g?.top || !Array.isArray(pts) || pts.length < 2 || alpha <= 0.03) return;
  const n = pts.length;
  const leftOuter = [], rightOuter = [];
  const leftCore = [], rightCore = [];

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    const tx = next[0] - prev[0], ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len, ny = tx / len;
    const u = i / (n - 1); // 0 = tail, 1 = head
    // Smooth eased taper: needle tail -> lush belly near head -> slight taper at very tip
    const profile = Math.pow(u, 0.72) * (1 - 0.14 * Math.pow(u, 4));
    const hw = Math.max(1.5, headWidth * 0.5 * profile);
    const cw = Math.max(1, hw * 0.48);

    leftOuter.push(snap2(p[0] + nx * hw), snap2(p[1] + ny * hw));
    rightOuter.unshift(snap2(p[0] - nx * hw), snap2(p[1] - ny * hw));
    leftCore.push(snap2(p[0] + nx * cw), snap2(p[1] + ny * cw));
    rightCore.unshift(snap2(p[0] - nx * cw), snap2(p[1] - ny * cw));
  }

  const outerPoly = [...leftOuter, ...rightOuter];
  const corePoly = [...leftCore, ...rightCore];

  if (deepColor != null) {
    g.top.poly(outerPoly).fill({ color: deepColor, alpha: alpha * (dark ? 0.92 : 0.55) });
  }
  g.top.poly(outerPoly).fill({ color: mainColor, alpha: alpha * (dark ? 0.72 : 0.78) });
  const coreLayer = !dark && g.add ? g.add : g.top;
  coreLayer.poly(corePoly).fill({ color: coreColor, alpha: alpha * (dark ? 0.78 : 0.92) });

  if (sparkle && sharedInk) {
    const step = Math.max(1, Math.floor(n / 3));
    for (let i = 1; i < n - 1; i += step) {
      const [sx, sy] = pts[i];
      const u = i / (n - 1);
      const r = 3 + 3.5 * u + Math.sin(clock * 22 + i * 2.1) * 1.2;
      sharedInk.star(coreLayer, sx, sy, r, coreColor, alpha * 0.85 * u);
    }
  }
}

/**
 * Beat 1 shared fallback: renders a clean pixel-art elemental anticipation sigil under the feet
 * and 4-6 inward-converging pixel energy motes toward the launch point when a staged move's own
 * script omits `cast()`. Capped strictly for 60fps mobile budgets.
 */
export function emitCastAnticipation({
  live,
  sharedInk = null,
  spawnP = null,
  follow,
  x = 0,
  y = 0,
  angle = 0,
  windup = 0.22,
  element = "METAL",
  ultimate = false,
  reducedMotion = false
}) {
  if (reducedMotion || typeof live !== "function") return;
  const theme = pbElementVfxTheme(element);
  const dur = clamp(windup || 0.22, 0.14, 0.72);
  const moteCount = ultimate ? 6 : 4;
  const cosA = Math.cos(angle), sinA = Math.sin(angle);

  live(dur, (h, t, _dt, g) => {
    const at = follow?.() ?? { x, y, footY: y + 26 };
    const cx = at.waistX ?? at.x;
    const cy = at.waistY ?? at.y;
    const fy = (at.footY ?? (cy + 24)) + 2;
    const lx = cx + cosA * 18, ly = cy + sinA * 12;
    const easeIn = t * t;
    const fade = t < 0.82 ? Math.min(1, t * 4.5) : (1 - t) / 0.18;

    // Ground sigil ring tightening inward as energy builds
    const ringR = (ultimate ? 52 : 36) * (1.15 - 0.45 * easeIn);
    if (!sharedInk?.ring(g.under ?? g.top, at.x, fy, ringR, theme.main, 0.72 * fade)) {
      (g.under ?? g.top).ellipse(at.x, fy, ringR, ringR * 0.42).stroke({ color: theme.main, width: 3, alpha: 0.65 * fade });
    }

    // Converging pixel motes collapsing into the launch anchor
    const topLayer = !theme.dark && g.add ? g.add : g.top;
    for (let i = 0; i < moteCount; i++) {
      const a = (i / moteCount) * TAU + t * 2.8;
      const dist = (ultimate ? 44 : 30) * (1 - easeIn * 0.88);
      const mx = lx + Math.cos(a) * dist;
      const my = ly + Math.sin(a) * dist * 0.72;
      const sz = 3.5 + 3.5 * t;
      if (!sharedInk?.star(topLayer, mx, my, sz, i % 2 === 0 ? theme.core : theme.main, 0.9 * fade)) {
        topLayer.rect(snap2(mx - 2), snap2(my - 2), 4, 4).fill({ color: theme.core, alpha: 0.85 * fade });
      }
    }

    // Gathering core orb right at the launch point
    const orbR = (ultimate ? 13 : 9) * (0.35 + 0.65 * easeIn);
    if (!sharedInk?.orb(g.top, lx, ly, orbR, theme.main, 0.85 * fade)) {
      g.top.circle(lx, ly, orbR).fill({ color: theme.core, alpha: 0.82 * fade });
    }
  });

  if (spawnP && !theme.dark) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + angle;
      spawnP({
        shape: "px",
        x: x + Math.cos(a) * 26,
        y: y + Math.sin(a) * 18,
        vx: -Math.cos(a) * 85,
        vy: -Math.sin(a) * 65,
        size: 4,
        size1: 2,
        pal: theme.pal,
        add: true,
        life: Math.min(0.24, dur),
        drag: 0.92
      });
    }
  }
}

/**
 * Beat 2 shared fallback: crisp directional pixel muzzle flash + recoil sparks right at the
 * launch anchor when a staged move's script omits `release()`.
 */
export function emitLaunchMuzzle({
  live,
  sharedInk = null,
  spawnP = null,
  x = 0,
  y = 0,
  angle = 0,
  element = "METAL",
  melee = false,
  ultimate = false,
  reducedMotion = false
}) {
  if (reducedMotion || typeof live !== "function") return;
  const theme = pbElementVfxTheme(element);
  const cosA = Math.cos(angle), sinA = Math.sin(angle);
  const dur = ultimate ? 0.24 : 0.16;

  live(dur, (h, t, _dt, g) => {
    const fade = 1 - t;
    const rad = (melee ? 22 : ultimate ? 32 : 24) * (0.65 + 0.55 * t);
    const layer = !theme.dark && g.add ? g.add : g.top;
    if (!sharedInk?.burst(layer, x, y, rad, theme.main, 0.88 * fade, h.seed ?? 0)) {
      layer.circle(x, y, rad * 0.55).fill({ color: theme.core, alpha: 0.85 * fade });
    }
    if (!melee && t < 0.75) {
      const ringR = (ultimate ? 26 : 18) * (0.5 + 0.85 * t);
      sharedInk?.ring(g.top, x + cosA * 8, y + sinA * 6, ringR, theme.core, 0.72 * (1 - t / 0.75));
    }
  });

  if (spawnP) {
    const count = ultimate ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) * 0.5) * 0.34;
      const spd = (melee ? 120 : 175) + (i % 2) * 55;
      spawnP({
        shape: "px",
        x,
        y,
        vx: Math.cos(angle + spread) * spd,
        vy: Math.sin(angle + spread) * spd,
        size: ultimate ? 5 : 4,
        size1: 1.5,
        pal: theme.pal,
        add: !theme.dark,
        life: 0.20 + (i % 2) * 0.06,
        drag: 0.86
      });
    }
  }
}

/**
 * Beat 4-5 helper: dual-layer pixel impact burst (white-hot core + elemental starburst +
 * expanding ground ring + gravity-affected elemental pixel debris motes).
 */
export function emitDualLayerImpact({
  live,
  sharedInk = null,
  spawnP = null,
  x = 0,
  y = 0,
  groundY = y + 20,
  angle = 0,
  element = "METAL",
  scale = 1,
  reducedMotion = false
}) {
  if (typeof live !== "function") return;
  const theme = pbElementVfxTheme(element);
  const dur = reducedMotion ? 0.14 : 0.34;

  live(dur, (h, t, _dt, g) => {
    const fade = 1 - t;
    const r = (28 + 30 * Math.min(1, t * 2.2)) * scale;
    sharedInk?.burst(g.top, x, y, r, theme.main, 0.94 * fade, h.seed ?? 0);
    if (t < 0.45) {
      const cf = 1 - t / 0.45;
      sharedInk?.burst(!theme.dark && g.add ? g.add : g.top, x, y, r * 0.52, theme.core, 0.96 * cf, (h.seed ?? 0) + 1);
    }
    sharedInk?.ring(g.under ?? g.top, x, groundY + 3, (18 + 44 * t) * scale, theme.main, 0.78 * fade);
  });

  if (spawnP && !reducedMotion) {
    const count = Math.min(10, Math.round(7 * scale));
    for (let i = 0; i < count; i++) {
      const a = angle + ((i / count) - 0.5) * TAU;
      const spd = (110 + (i % 3) * 55) * scale;
      spawnP({
        shape: "px",
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.65 - 45,
        vz: 90 + (i % 3) * 45,
        gravity: 340,
        size: (4 + (i % 2) * 2) * scale,
        size1: 1.5,
        pal: theme.pal,
        add: !theme.dark && i % 2 === 0,
        life: 0.28 + (i % 3) * 0.07,
        drag: 0.88
      });
    }
  }
}

// Precomputed axial 19-cell honeycomb lattice (Center + Ring 1 + Ring 2) in normalized dome space
const HEX_DOME_CELLS = (() => {
  const cells = [];
  const sqrt3 = Math.sqrt(3);
  const step = 0.255; // normalizes Ring 2 outer edge smoothly onto rho <= 1.0
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const s = -q - r;
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
      if (ring > 2) continue;
      // Pointy-top hex center in tangent-plane (u, v) coordinates
      const u = step * (sqrt3 * q + (sqrt3 * 0.5) * r);
      const v = step * (1.5 * r);
      const rho = Math.hypot(u, v);
      if (rho > 0.94) continue;
      const verts = [];
      const inset = step * 0.86; // beveled structural lattice gap between hex tiles
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 6;
        verts.push([u + Math.cos(a) * inset, v + Math.sin(a) * inset]);
      }
      cells.push({ q, r, ring, u, v, rho, verts });
    }
  }
  return cells;
})();

/**
 * 3D Spherical-Projected Hexagonal Honeycomb Energy Shield VFX (Owner 2026-12-23 rev2):
 * Projects a 19-cell interlocking hexagonal lattice onto a curved 3D hemisphere cupping
 * the front of the guarding fighter (`facingDir >= 0` faces right, `< 0` faces left).
 * Includes true 3D vertex foreshortening, back-wall translucent depth, Fresnel rim
 * luminescence, curved specular glass highlight, holographic energy pulse, and geodesic
 * impact ripples on block/parry -- readable on both bright ocean and dark arenas, and
 * unified across 3v3 and Boss Battles.
 */
export function drawHoneycombGuardDome(
  g,
  cx,
  cy,
  radius = 46,
  facingDir = 1,
  alpha = 0.94,
  { parry = false, timerFrac = null, ripple = null, time = 0, gAdd = null } = {}
) {
  if (!g || alpha <= 0.02) return;
  const dir = facingDir >= 0 ? 1 : -1;
  const R = Math.max(30, radius);
  // Anchor sphere center slightly ahead of the fighter's chest so the curved 3D dome
  // cups cleanly in front of the fighter's face and body without bisecting them
  const ox = cx + dir * R * 0.16;
  const oy = cy;

  // 3/4 view projection basis: apex angles ~26 deg toward camera so 3D curvature reads clearly
  const yaw = 0.45;
  const pitch = 0.16;
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
  const phiMax = 1.28; // ~73 deg hemispherical dome cap

  // Map tangent-plane point (u, v) onto curved 3D sphere -> 2D screen + view depth
  const project = (u, v) => {
    const rho = Math.hypot(u, v);
    const phi = clamp(rho, 0, 1.08) * phiMax;
    const sinPhi = Math.sin(phi), cosPhi = Math.cos(phi);
    const ux = rho > 1e-4 ? u / rho : 0;
    const vy = rho > 1e-4 ? v / rho : 0;
    // Shield-local spherical unit normal (F = forward apex, U = depth tangent, V = vertical)
    const nx = dir * (cosY * cosPhi - sinY * sinPhi * ux);
    const ny = sinPhi * vy;
    const nz = sinY * cosPhi + cosY * sinPhi * ux;
    // Gentle top-down pitch
    const sy = ny * cosP - nz * sinP;
    const sz = ny * sinP + nz * cosP;
    return {
      x: ox + nx * R,
      y: oy + sy * R * 1.03,
      z: sz, // > 0 faces camera, ~0 is grazing Fresnel horizon, < 0 is curved inner far wall
      nx,
      ny
    };
  };

  // Palette: deep cyan/teal structural ink + electric aqua-cyan energy + white-hot Fresnel rim
  // (Parry shifts rim/highlights to radiant gold-white over bright electric cyan)
  const inkRim = parry ? 0x0d3659 : 0x0b3252;
  const backShell = parry ? 0x1680b8 : 0x0d6e9e;
  const frontShell = parry ? 0x3ad6ff : 0x22c8f5;
  const hexLine = parry ? 0xffe46b : 0x8ef5ff;
  const hotCore = parry ? 0xfff6c2 : 0xffffff;
  const hiLayer = gAdd ?? g;

  // 1. Build seamless 3D dome silhouette (elliptical near opening + exact spherical horizon arc
  //    joining cleanly at the top and bottom poles with zero corner step!)
  const frontRimPts = [];
  const outerSilPts = [];
  const innerFresnelPts = [];
  const segs = 18;
  // Exact top & bottom poles of the opening rim (ang = -PI/2 and +PI/2)
  const topPole = project(0, -1);
  const botPole = project(0, 1);
  const poleX = (topPole.x + botPole.x) * 0.5;
  const midY = (topPole.y + botPole.y) * 0.5;
  const halfH = Math.max(12, (botPole.y - topPole.y) * 0.5);
  const bulgeX = Math.max(12, Math.abs((ox + dir * R) - poleX));
  for (let i = 0; i <= segs; i++) {
    const frac = i / segs;
    const ang = -Math.PI * 0.5 + frac * Math.PI; // -90..+90 deg
    // Near-side elliptical opening edge (u >= 0 facing camera)
    const pFront = project(Math.cos(ang), Math.sin(ang));
    frontRimPts.push(pFront.x, pFront.y);
    // Exact curved 3D outer horizon arc smoothly connecting topPole -> front apex -> botPole
    const silX = poleX + dir * Math.cos(ang) * bulgeX;
    const silY = midY + Math.sin(ang) * halfH;
    outerSilPts.push(silX, silY);
    innerFresnelPts.push(poleX + dir * Math.cos(ang) * (bulgeX * 0.72), midY + Math.sin(ang) * (halfH * 0.90));
  }

  // Soft translucent 3D dome volume shell (hollow energy bubble silhouette)
  if (typeof g.poly === "function") {
    const shellPoly = [...outerSilPts];
    for (let i = frontRimPts.length - 2; i >= 0; i -= 2) {
      shellPoly.push(frontRimPts[i], frontRimPts[i + 1]);
    }
    g.poly(shellPoly).fill({ color: inkRim, alpha: 0.18 * alpha });
    g.poly(shellPoly).fill({ color: frontShell, alpha: (parry ? 0.24 : 0.16) * alpha });

    // 3D Fresnel inner crescent hugging the curved outer silhouette edge
    const fresnelPoly = [...outerSilPts];
    for (let i = innerFresnelPts.length - 2; i >= 0; i -= 2) {
      fresnelPoly.push(innerFresnelPts[i], innerFresnelPts[i + 1]);
    }
    hiLayer.poly(fresnelPoly).fill({ color: parry ? 0xffe46b : 0x5be8ff, alpha: (parry ? 0.30 : 0.22) * alpha });
  }

  // 2. Project & depth-sort all 19 hexagonal honeycomb cells onto the curved 3D dome
  const hasRipple = Number.isFinite(ripple);
  const rippleFront = hasRipple ? ripple * 1.18 : -1;
  const projectedCells = [];
  for (const cell of HEX_DOME_CELLS) {
    const center = project(cell.u, cell.v);
    const pts = [];
    for (const [vu, vv] of cell.verts) {
      const pv = project(vu, vv);
      pts.push(pv.x, pv.y);
    }
    projectedCells.push({ cell, center, pts });
  }
  // Back-to-front painter's order so far-wall hexes sit transparently behind near-wall hexes
  projectedCells.sort((a, b) => a.center.z - b.center.z);

  for (const { cell, center, pts } of projectedCells) {
    if (typeof g.poly !== "function") break;
    const isBack = center.z < -0.04;
    const ndotv = clamp(Math.abs(center.z), 0, 1);
    const fresnel = Math.pow(1 - ndotv, 1.45);
    const wave = 0.5 + 0.5 * Math.sin(cell.rho * 5.2 - time * 7.5 + cell.q * 0.6);
    const rippleBoost = hasRipple
      ? Math.max(0, 1 - Math.abs(cell.rho - rippleFront) * 3.2)
      : 0;

    if (isBack) {
      // Far curved interior wall visible softly through the translucent energy shell
      g.poly(pts)
        .fill({ color: backShell, alpha: (0.12 + 0.14 * fresnel + 0.16 * rippleBoost) * alpha })
        .stroke({ color: inkRim, width: 1.4, alpha: 0.42 * alpha });
      g.poly(pts).stroke({ color: frontShell, width: 0.9, alpha: (0.34 + 0.25 * rippleBoost) * alpha });
    } else {
      // Near curved outer honeycomb panels with true 3D Fresnel + ripple luminescence
      const fillAlpha = (0.10 + 0.24 * fresnel + 0.08 * wave + 0.38 * rippleBoost + (parry ? 0.12 : 0)) * alpha;
      const fillCol = rippleBoost > 0.45 ? hotCore : (fresnel > 0.52 ? hexLine : frontShell);
      const edgeW = 1.15 + 1.1 * fresnel + 1.2 * rippleBoost;

      g.poly(pts)
        .fill({ color: fillCol, alpha: clamp(fillAlpha, 0, 0.72) })
        .stroke({ color: inkRim, width: edgeW + 1.3, alpha: (0.48 + 0.28 * fresnel) * alpha });
      hiLayer.poly(pts)
        .stroke({
          color: rippleBoost > 0.35 || (parry && fresnel > 0.4) ? hotCore : hexLine,
          width: edgeW,
          alpha: clamp((0.55 + 0.38 * fresnel + 0.35 * rippleBoost) * alpha, 0, 1)
        });

      // Glowing vertex nodes on lit cells for authentic sci-fi hex-grid structure
      if (rippleBoost > 0.3 || cell.ring <= 1) {
        const vx = pts[0], vy = pts[1];
        hiLayer.circle(vx, vy, rippleBoost > 0.3 ? 2.2 : 1.3)
          .fill({ color: hotCore, alpha: (0.45 + 0.5 * rippleBoost) * alpha });
      }
    }
  }

  // 3. Curved 3D glassy specular highlight ribbon on the upper-front shoulder
  if (typeof hiLayer.moveTo === "function") {
    const specPts = [];
    for (let i = 0; i <= 5; i++) {
      const a = -1.08 + (i / 5) * 0.78;
      const p = project(0.32 + Math.cos(a) * 0.26, Math.sin(a) * 0.72);
      specPts.push(p.x, p.y);
    }
    for (let i = 0; i < specPts.length - 2; i += 2) {
      hiLayer.moveTo(specPts[i], specPts[i + 1]).lineTo(specPts[i + 2], specPts[i + 3])
        .stroke({ color: hotCore, width: 2.6, alpha: 0.58 * alpha });
    }
  }

  // 4. Crisp 3D rim framing (subtle curved opening lip + bold glowing front Fresnel silhouette)
  if (typeof g.moveTo === "function") {
    // Near elliptical opening edge (defines the 3D concave dome mouth)
    for (let i = 0; i < frontRimPts.length - 2; i += 2) {
      g.moveTo(frontRimPts[i], frontRimPts[i + 1]).lineTo(frontRimPts[i + 2], frontRimPts[i + 3])
        .stroke({ color: inkRim, width: 2.4, alpha: 0.45 * alpha });
      hiLayer.moveTo(frontRimPts[i], frontRimPts[i + 1]).lineTo(frontRimPts[i + 2], frontRimPts[i + 3])
        .stroke({ color: hexLine, width: 1.2, alpha: 0.62 * alpha });
    }
    // Outer 3D curved front Fresnel rim (dark ink under-stroke + bright luminous core)
    for (let i = 0; i < outerSilPts.length - 2; i += 2) {
      g.moveTo(outerSilPts[i], outerSilPts[i + 1]).lineTo(outerSilPts[i + 2], outerSilPts[i + 3])
        .stroke({ color: inkRim, width: parry ? 5.2 : 4.2, alpha: 0.80 * alpha });
      hiLayer.moveTo(outerSilPts[i], outerSilPts[i + 1]).lineTo(outerSilPts[i + 2], outerSilPts[i + 3])
        .stroke({ color: hexLine, width: parry ? 3.2 : 2.5, alpha: 0.96 * alpha });
      hiLayer.moveTo(outerSilPts[i], outerSilPts[i + 1]).lineTo(outerSilPts[i + 2], outerSilPts[i + 3])
        .stroke({ color: hotCore, width: parry ? 1.6 : 1.2, alpha: 0.92 * alpha });
    }
    // Optional sleek guard duration arc hugging just outside the seamless 3D rim
    if (Number.isFinite(timerFrac) && timerFrac > 0.02) {
      const f = clamp(timerFrac, 0, 1);
      const gSegs = Math.max(2, Math.round(10 * f));
      const span = Math.PI * 0.82 * f;
      const startA = -span * 0.5;
      for (let i = 0; i < gSegs; i++) {
        const a0 = startA + (i / gSegs) * span;
        const a1 = startA + ((i + 1) / gSegs) * span;
        g.moveTo(poleX + dir * Math.cos(a0) * (bulgeX + 6), midY + Math.sin(a0) * (halfH + 4))
          .lineTo(poleX + dir * Math.cos(a1) * (bulgeX + 6), midY + Math.sin(a1) * (halfH + 4))
          .stroke({ color: 0xffd24a, width: 2.8, alpha: alpha * 0.92 });
      }
    }
  }
}

/**
 * Subtle ground-skimming dash dust wisps (Owner 2026-12-23 rev2):
 * Keeps the dash clean and airy -- thin, low-alpha pixel floor dust wisps (`shared-ink`
 * `puff-s` rendered on the ground layer `g.under`) gently kicked up right behind the
 * runner's feet as they glide past, complementing the afterimages without heavy clouds.
 */
export function emitDashDustSmoke({
  live,
  sharedInk = null,
  spawnP = null,
  x = 0,
  y = 0,
  dirX = 1,
  dirY = 0,
  follow = null,
  reducedMotion = false
}) {
  if (reducedMotion || typeof live !== "function") return;
  const len = Math.hypot(dirX, dirY) || 1;
  const ux = dirX / len, uy = dirY / len;
  const nx = -uy, ny = ux;

  // 1. Delicate takeoff floor brush: 2 whisper-light low ground puffs behind the heels
  live(0.26, (h, t, _dt, g) => {
    const fade = Math.pow(1 - t, 1.35);
    const ease = 1 - Math.pow(1 - t, 2);
    const layer = g.under ?? g.top;
    const wisps = [
      { back: 6 + 18 * ease, side: -4, rise: 1 + 5 * ease, r: 9.0 - 2.5 * t, col: 0xf8f4ec, a: 0.44 },
      { back: 12 + 24 * ease, side: 5, rise: 0.5 + 4 * ease, r: 7.0 - 2.0 * t, col: 0xebe3d5, a: 0.34 }
    ];
    for (const w of wisps) {
      const px = x - ux * w.back + nx * w.side;
      const py = y + 3 - uy * w.back + ny * w.side - w.rise;
      if (!sharedInk?.puff(layer, px, py, Math.max(4, w.r), w.col, w.a * fade)) {
        layer.ellipse(snap2(px), snap2(py), Math.max(3, w.r * 0.8), Math.max(2, w.r * 0.45))
          .fill({ color: w.col, alpha: w.a * 0.85 * fade });
      }
    }
  });

  // 2. Trailing floor-level foot-dust wisps left behind along the dash path
  if (typeof follow === "function") {
    const crumbs = [];
    live(0.32, (h, t, _dt, g) => {
      const layer = g.under ?? g.top;
      if (h.age < 0.16 && crumbs.length < 3) {
        const at = follow();
        if (at) {
          const last = crumbs[crumbs.length - 1];
          if (!last || Math.hypot(at.x - last.x, (at.footY ?? at.y) - last.y) >= 34) {
            crumbs.push({ x: at.x - ux * 8, y: (at.footY ?? at.y) + 3, born: h.age, side: (crumbs.length % 2 ? 1 : -1) * 4 });
          }
        }
      }
      for (const c of crumbs) {
        const age = h.age - c.born;
        if (age < 0 || age > 0.22) continue;
        const u = age / 0.22;
        const fade = Math.pow(1 - u, 1.3);
        const px = c.x - ux * (10 * u) + nx * c.side;
        const py = c.y - uy * (10 * u) - 4 * u;
        const r = Math.max(3.5, 6.5 * (1 - 0.35 * u));
        if (!sharedInk?.puff(layer, px, py, r, 0xf6f0e4, 0.36 * fade)) {
          layer.ellipse(snap2(px), snap2(py), r * 0.8, r * 0.42).fill({ color: 0xf6f0e4, alpha: 0.30 * fade });
        }
      }
    });
  }

  // 3. Three ultra-fine translucent floor dust motes skimming low off the ground
  if (spawnP) {
    for (let i = 0; i < 3; i++) {
      const spread = (i - 1) * 0.34;
      const a = Math.atan2(-uy, -ux) + spread;
      const spd = 48 + (i % 2) * 24;
      spawnP({
        shape: "px",
        x: x - ux * 5,
        y: y + 3,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.5 - 10,
        vz: 18 + (i % 2) * 10,
        gravity: 160,
        size: 2.5,
        size1: 1,
        stops: [[0, [244, 238, 226], 0.46], [0.65, [214, 204, 188], 0.24], [1, [190, 180, 166], 0]],
        add: false,
        life: 0.20 + (i % 2) * 0.05,
        drag: 0.86
      });
    }
  }
}
