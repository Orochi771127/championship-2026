// Burst evolution shell -- OWNER_APPROVED_ADAPTATION 2026-11-02 (STAGE_REDESIGN_BURST_20261102).
//
// A product-authored effect in the game's own hex motif (Owner direction: wrap the partner up, then blow it
// open). Hex plates fly in and close over the 成熟期 from the feet up, the finished shell pulses and its
// seams light, a white flash bursts it, and the plates scatter off the burst form. When the form ends a
// smaller shell shatters off it. Every pose is a pure function of the battle's own counters (wrapFrame,
// phaseFrame), so it holds with the battle and replays identically; no timer or Math.random is used.

const WRAP_END = 42, CRACK_END = 63;            // wrapFrame 0..41 wrap, 42..62 crack, 63..71 flash
// A tier-2 chain (wrapFrames > 72) then shows its tier-1 form in a ring of light and flashes again.
const CHAIN_START = 72;
// The tier-2 chain's own length (product-burst-evolution battle.chainFrames must match).
export const BATTLE_BURST_SHELL_CHAIN_FRAMES = 78;
const DATA_CYAN = 0x7fe9ff;
const SCATTER_FRAMES = 30, SHATTER_FRAMES = 24;
const PALETTE = Object.freeze({
  1: {plate: 0x5b9cf0, edge: 0x1e3a8a, seam: 0xbfe3ff, flash: 0xffffff},
  2: {plate: 0x4f7ee0, edge: 0x1b2f73, seam: 0xffd36b, flash: 0xfff4d0}
});

// Deterministic per-plate noise in [0, 1).
function hash(a, b) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x6b43a9b5, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x27d4eb2d); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
const clamp01 = v => Math.max(0, Math.min(1, v));
const easeOutCubic = t => 1 - (1 - t) ** 3;

/** Unit-radius hex cells (about seventy) covering a disc, ordered from the feet (bottom) up. */
function shellCells(size = 0.135) {
  const cells = [], w = Math.sqrt(3) * size, span = Math.ceil(1 / w) + 2;
  for (let q = -span; q <= span; q++) for (let r = -span; r <= span; r++) {
    const x = w * (q + r / 2), y = 1.5 * size * r;
    if (Math.hypot(x, y) > 1 + size * 0.25) continue;
    cells.push({x, y, size});
  }
  return cells.sort((a, b) => b.y - a.y || a.x - b.x).map((cell, index) => Object.freeze({...cell, index}));
}
const CELLS = shellCells();

function hexPath(g, cx, cy, radius, rotation, squashX = 1) {
  const points = [];
  for (let i = 0; i < 6; i++) {
    const a = rotation + Math.PI / 6 + i * Math.PI / 3;
    points.push(cx + Math.cos(a) * radius * squashX, cy + Math.sin(a) * radius);
  }
  g.poly(points);
}

/**
 * Where one plate sits on the sphere: a disc cell pushed out toward the rim reads as a curved shell.
 * Returns screen offsets (unit radius), a light 0..1 (lit from the upper left) and a foreshortening factor.
 */
function onSphere(cell) {
  const d = Math.min(0.999, Math.hypot(cell.x, cell.y));
  const curve = Math.sin(d * Math.PI / 2) / Math.max(d, 1e-6);
  const x = cell.x * curve, y = cell.y * curve, z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  const light = Math.max(0, -0.42 * x - 0.5 * y + 0.76 * z);
  return {x, y, shade: 0.35 + 0.65 * light, squash: 0.55 + 0.45 * z};
}
// A bloodline's colour (#rrggbb) tints the plates (awakening raising, Owner 2026-11-02).
function paletteFor(tier, color) {
  const base = PALETTE[tier] ?? PALETTE[1];
  const tint = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? parseInt(color.slice(1), 16) : null;
  return tint === null ? base : {plate: mix(base.plate, tint, 0.92), edge: mix(0x1b1b2e, tint, 0.5), seam: mix(0xffffff, tint, 0.35), flash: base.flash};
}
// Mix two 0xRRGGBB colours: t = 0 gives a, 1 gives b.
function mix(a, b, t) {
  const k = clamp01(t), ch = s => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

// `backLayer` holds what is drawn behind the fighter (the far half of the tier-2 rings); it shares `layer`'s
// coordinates and defaults to it, one zIndex step behind.
export function createBattleBurstShell({PIXI, layer, backLayer = layer, reducedMotion = false}) {
  const shells = new Map();
  function graphicFor(slot) {
    let entry = shells.get(slot);
    if (!entry) {
      entry = {g: new PIXI.Graphics(), back: new PIXI.Graphics(), glow: new PIXI.Graphics(), lastPhase: null, lastWrap: null};
      entry.g.label = `burst shell ${slot}`;
      entry.back.label = `burst shell back ${slot}`;
      // Light behind the fighter (glow column, pillar) adds onto the scene instead of greying it.
      entry.glow.label = `burst shell glow ${slot}`;
      entry.glow.blendMode = 'add';
      layer.addChild(entry.g);
      backLayer.addChild(entry.glow);
      backLayer.addChild(entry.back);
      shells.set(slot, entry);
    }
    return entry;
  }

  function drawWrap(g, {x, y, radius, tier, slot, color}, wrapFrame) {
    const colors = paletteFor(tier, color), n = CELLS.length;
    const crack = clamp01((wrapFrame - WRAP_END) / (CRACK_END - WRAP_END));
    const flash = clamp01((wrapFrame - CRACK_END) / 8);
    const pulse = 1 + 0.035 * Math.sin(crack * Math.PI * 6) * crack;
    // A dark core closes behind the last plates, so the finished shell is a solid ball.
    const closed = reducedMotion ? clamp01(wrapFrame / 10) : clamp01((wrapFrame - (WRAP_END - 14)) / 12);
    if (closed > 0) {
      g.circle(x, y, radius * pulse * 0.97);
      g.fill({color: colors.edge, alpha: 0.96 * closed * (1 - flash)});
    }
    for (const cell of CELLS) {
      const seat = onSphere(cell);
      // Plates land from the feet up across the wrap; each takes 12 frames to fly in.
      const startAt = reducedMotion ? 0 : (cell.index / n) * (WRAP_END - 12);
      const t = reducedMotion ? clamp01(wrapFrame / 10) : clamp01((wrapFrame - startAt) / 12);
      if (t <= 0) continue;
      const k = easeOutCubic(t);
      const angle = hash(slot * 131 + cell.index, 7) * Math.PI * 2, far = 2.6 + hash(cell.index, slot) * 1.4;
      let px = seat.x * pulse, py = seat.y * pulse;
      // A few plates are pushed loose by the light inside before the burst.
      if (crack > 0 && hash(cell.index, 99) < 0.12) { px *= 1 + 0.18 * crack; py *= 1 + 0.18 * crack; }
      const sx = reducedMotion ? px : px + Math.cos(angle) * far * (1 - k);
      const sy = reducedMotion ? py : py + Math.sin(angle) * far * (1 - k);
      const spin = reducedMotion ? 0 : (1 - k) * (hash(cell.index, 3) - 0.5) * 6;
      hexPath(g, x + sx * radius, y + sy * radius, cell.size * radius * 0.94, spin, seat.squash);
      g.fill({color: mix(colors.edge, colors.plate, seat.shade), alpha: (reducedMotion ? t : Math.min(1, t * 1.8)) * 0.96 * (1 - flash)});
      g.stroke({width: Math.max(1, radius * 0.025), color: crack > 0 ? colors.seam : colors.edge,
        alpha: (crack > 0 ? 0.5 + 0.5 * crack : 0.9) * (1 - flash)});
    }
    if (closed > 0) {
      // A soft highlight on the upper left of the closed shell.
      g.moveTo(x - radius * 0.18 + Math.cos(Math.PI * 1.05) * radius * 0.62, y - radius * 0.2 + Math.sin(Math.PI * 1.05) * radius * 0.62)
        .arc(x - radius * 0.18, y - radius * 0.2, radius * 0.62, Math.PI * 1.05, Math.PI * 1.55);
      g.stroke({width: Math.max(1, radius * 0.07), color: 0xffffff, alpha: 0.28 * closed * (1 - flash)});
    }
    if (crack > 0) {
      // Light leaking through the seams.
      g.circle(x, y, radius * pulse * 0.98);
      g.stroke({width: radius * 0.06 * crack, color: colors.seam, alpha: 0.35 * crack * (1 - flash)});
    }
    if (flash > 0) {
      g.circle(x, y, radius * (1 + flash * 0.9));
      g.fill({color: colors.flash, alpha: 0.85 * (1 - flash * 0.4)});
    }
  }

  // The tactile awakening cocoon (AWAKENING_OVERDRIVE_20261109): the closed shell holds while the player cracks it.
  // crack 0: closed and breathing; 1: one fracture with light leaking through; 2: cracks over the whole
  // shell and the six bloodline light pillars bursting from them. `frame` counts frames since the last crack.
  const PILLARS = [0xa070ff, 0x40d880, 0x4a9cff, 0x40e0e0, 0xff7ac8, 0xffd34d];
  // Real fractures (Owner 2026-11-09: cracks, not straight lines; more 3D). Each crack runs from an impact point in
  // short jagged steps, forks now and then and thins to a hair. It is laid out on the flat disc, then wrapped onto
  // the shell's sphere, so it bends round the ball and narrows toward the rim. Drawn as a sunken groove: a dark lower
  // edge, a lit lip on the light side (upper left), the light leaking through, then a hot core.
  function fracture(seed, ox, oy, angle, length, width, depth, out) {
    let px = ox, py = oy, a = angle;
    const steps = 9, points = [{x: px, y: py, w: width}];
    for (let i = 0; i < steps; i++) {
      a += (hash(seed, i * 5 + 1) - 0.5) * 1.05;
      const step = length / steps * (0.55 + hash(seed, i * 5 + 2) * 0.9);
      px += Math.cos(a) * step; py += Math.sin(a) * step;
      if (Math.hypot(px, py) > 0.97) break;
      const w = width * Math.max(0.12, 1 - (i + 1) / (steps + 1));
      points.push({x: px, y: py, w});
      if (depth < 2 && i > 0 && hash(seed, i * 5 + 3) < 0.3)
        fracture(seed * 31 + i + 7, px, py, a + (hash(seed, i * 5 + 4) < 0.5 ? -1 : 1) * (0.55 + hash(seed, i + 90) * 0.6), length * 0.42, w * 0.72, depth + 1, out);
    }
    out.push(points);
    return out;
  }
  // Impact points and headings (unit disc). Stage 1 is one strike on the upper shell; stage 2 lengthens it and adds four.
  const STRIKES = [[0.08, -0.12, 2.3], [0.1, -0.1, -0.75], [-0.5, 0.05, 1.25], [0.52, 0.12, 1.95], [-0.2, 0.55, -2.4], [0.25, -0.6, 2.5]];
  function cocoonCracks(crack) {
    const out = [];
    STRIKES.slice(0, crack === 1 ? 2 : STRIKES.length).forEach(([sx, sy, heading], i) =>
      fracture(1013 + i * 97, sx, sy, heading, (crack === 1 ? 0.62 : 0.95) * (i < 2 ? 1 : 0.85), i < 2 ? (crack === 1 ? 0.05 : 0.06) : 0.035, 0, out));
    return out;
  }
  // The disc-to-sphere wrap the plates use (onSphere), with the foreshortening at that point.
  function wrap(point) {
    const d = Math.min(0.999, Math.hypot(point.x, point.y)), curve = Math.sin(d * Math.PI / 2) / Math.max(d, 1e-6);
    const x = point.x * curve, y = point.y * curve;
    return {x, y, z: Math.sqrt(Math.max(0, 1 - x * x - y * y))};
  }
  function drawCracks(g, {x, y, radius}, colors, crack, frame, glow) {
    const grow = reducedMotion ? 1 : Math.min(1, frame / 7);
    const passes = [
      // sunken lower edge, lit upper lip, light inside, white-hot core
      {dx: 0.55, dy: 0.7, width: 2.2, color: 0x05060d, alpha: 0.75},
      {dx: -0.5, dy: -0.65, width: 1.5, color: 0xffffff, alpha: 0.4},
      {dx: 0, dy: 0, width: 2.4, color: colors.seam, alpha: 0.38 * glow},
      {dx: 0, dy: 0, width: 1.3, color: 0xfff4c2, alpha: 0.95 * glow},
      {dx: 0, dy: 0, width: 0.5, color: 0xffffff, alpha: glow}
    ];
    const paths = cocoonCracks(crack).map(points => points.slice(0, Math.max(2, Math.ceil(points.length * grow))).map(point => ({...wrap(point), w: point.w})));
    for (const pass of passes) {
      for (const points of paths) {
        for (let i = 1; i < points.length; i++) {
          const a = points[i - 1], b = points[i], depth = 0.35 + 0.65 * Math.min(a.z, b.z);
          const width = Math.max(0.8, b.w * radius * pass.width * depth), lift = b.w * radius * depth * 0.6;
          g.moveTo(x + a.x * radius + pass.dx * lift, y + a.y * radius + pass.dy * lift)
            .lineTo(x + b.x * radius + pass.dx * lift, y + b.y * radius + pass.dy * lift);
          g.stroke({width, color: pass.color, alpha: pass.alpha * (0.55 + 0.45 * depth), cap: 'round', join: 'round'});
        }
      }
    }
  }
  function drawCocoon(g, shape, crack, frame) {
    const {x, y, radius, tier, color} = shape, colors = paletteFor(tier, color);
    const kick = reducedMotion ? 0 : Math.max(0, 1 - frame / 10);
    const breathe = reducedMotion ? 0 : Math.sin(frame / 9) * 0.012;
    // The finished shell: the wrap's closed pose, nudged outward on each crack.
    drawWrap(g, {...shape, radius: radius * (1 + breathe + 0.05 * kick)}, WRAP_END - 1);
    if (crack <= 0) {
      g.circle(x, y, radius * 1.04);
      g.stroke({width: Math.max(1, radius * 0.03), color: colors.seam, alpha: 0.25 + 0.2 * Math.sin(frame / 7) ** 2});
      return;
    }
    const glow = 0.7 + 0.3 * Math.sin(frame / (crack === 1 ? 6 : 3)) ** 2;
    // Light leaks out of the shell where it is struck.
    g.circle(x + radius * 0.08, y - radius * 0.12, radius * (crack === 1 ? 0.3 : 0.62)).fill({color: colors.seam, alpha: (crack === 1 ? 0.18 : 0.26) * glow});
    drawCracks(g, shape, colors, crack, frame, glow);
    if (crack >= 2) {
      // Six bloodline pillars shoot up out of the cracks.
      PILLARS.forEach((pillar, i) => {
        const a = -Math.PI / 2 + (i - 2.5) * 0.32, reach = radius * (1.6 + 0.9 * glow) * (reducedMotion ? 1 : Math.min(1, frame / 8 + 0.3));
        const bx = x + Math.cos(a) * radius * 0.6, by = y + Math.sin(a) * radius * 0.6, half = radius * 0.08;
        const ex = bx + Math.cos(a) * reach, ey = by + Math.sin(a) * reach, nx = -Math.sin(a) * half, ny = Math.cos(a) * half;
        g.poly([bx - nx, by - ny, bx + nx, by + ny, ex + nx * 2.4, ey + ny * 2.4, ex - nx * 2.4, ey - ny * 2.4]);
        g.fill({color: pillar, alpha: 0.42 * glow});
      });
      g.circle(x, y, radius * (1.08 + 0.06 * glow));
      g.stroke({width: Math.max(1, radius * 0.05), color: colors.seam, alpha: 0.6 * glow});
    }
  }

  // The chain's middle (BURST_TIER2_HALO_20261130, Owner: 「覺醒體一到覺醒體二的爆裂動畫…一圈一圈套下來，然後再往上」,
  // then 「動畫要3D環繞著角色，不能是平面的」). An original take on the stacked-ring grammar of a modern
  // ultimate-evolution sequence, drawn in the game's own hex motif and wrapped round the fighter in depth: every
  // ring is a hoop with a wall, its far half drawn on the back graphic (behind the fighter) and its near half in
  // front. A ticked halo crowns the tier-1 form, five hoops drop over it one after another (each lights a scan
  // band across the body as it passes and leaves the passed part glowing), every hoop lands as one circle of a
  // ground sigil, two gyroscope orbits spin round the core (passing behind and in front of it), a light pillar
  // shoots upward from the sigil and a white-gold flash grows over it before the tier-2 form stands in. Poses are
  // on a 78-frame scale, stretched to whatever chain length the caller has.
  const CHAIN_RINGS = 5, RING_FIRST = 6, RING_GAP = 7, RING_FALL = 13, TAU = Math.PI * 2;
  const ringLand = k => RING_FIRST + k * RING_GAP + RING_FALL;
  const chainScale = wrapFrames => BATTLE_BURST_SHELL_CHAIN_FRAMES / Math.max(1, wrapFrames - CHAIN_START);
  const easeInOutCubic = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  // One hoop: a gold wall with a white top rim and twelve data ticks on its face (every third a small hex). The far
  // half (sin < 0, seen from above) goes on `back`, darker; the near half on `front`.
  function drawHalo(front, back, cx, cy, rx, ry, spin, colors, alpha, weight) {
    if (alpha <= 0.01 || rx <= 0) return;
    const thick = Math.max(2, weight * 2.2), N = 16, step = Math.PI / N;
    const P = (a, dy = 0) => [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry + dy];
    for (const [g, from, far] of [[back, Math.PI, true], [front, 0, false]]) {
      for (let i = 0; i < N; i++) {
        const a0 = from + i * step, a1 = a0 + step, light = 0.55 + 0.45 * Math.abs(Math.sin(a0 + step / 2));
        g.poly([...P(a0), ...P(a1), ...P(a1, thick), ...P(a0, thick)]);
        g.fill({color: mix(colors.edge, colors.seam, far ? 0.45 + 0.25 * light : 0.6 + 0.4 * light), alpha: (far ? 0.75 : 0.92) * alpha});
      }
      const rim = [], foot = [];
      for (let i = 0; i <= N; i++) { rim.push(...P(from + i * step)); foot.push(...P(from + i * step, thick)); }
      g.poly(rim, false);
      g.stroke({width: Math.max(1.5, weight), color: colors.seam, alpha: (far ? 0.45 : 0.6) * alpha});
      g.poly(rim, false);
      g.stroke({width: Math.max(0.8, weight * 0.35), color: 0xffffff, alpha: (far ? 0.6 : 1) * alpha});
      g.poly(foot, false);
      g.stroke({width: Math.max(0.8, weight * 0.3), color: mix(colors.edge, colors.seam, 0.4), alpha: 0.8 * alpha});
    }
    for (let i = 0; i < 12; i++) {
      const a = spin + i * TAU / 12, ca = Math.cos(a), sa = Math.sin(a), far = sa < 0, g = far ? back : front;
      const px = cx + ca * rx, py = cy + sa * ry + thick / 2, fade = far ? 0.45 : 1;
      if (i % 3 === 0) {
        hexPath(g, px, py, Math.max(2, weight * 1.3), 0, 0.55 + 0.45 * Math.abs(sa));
        g.fill({color: DATA_CYAN, alpha: 0.95 * alpha * fade});
      } else {
        g.moveTo(px, py - thick * 0.45).lineTo(px, py + thick * 0.45);
        g.stroke({width: Math.max(1, weight * 0.45), color: DATA_CYAN, alpha: 0.85 * alpha * fade, cap: 'round'});
      }
    }
  }
  // A tilted orbit (gyroscope ring) round the body centre: the part of it on the far side goes behind the fighter.
  // One bright mote rides it.
  function drawOrbit(front, back, cx, cy, rx, ry, tilt, phase, color, alpha, weight) {
    const ct = Math.cos(tilt), st = Math.sin(tilt), N = 28;
    const at = a => { const ex = Math.cos(a) * rx, ey = Math.sin(a) * ry; return [cx + ex * ct - ey * st, cy + ex * st + ey * ct]; };
    for (let i = 0; i < N; i++) {
      const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, far = Math.sin((a0 + a1) / 2) < 0, g = far ? back : front;
      g.moveTo(...at(a0)).lineTo(...at(a1));
      g.stroke({width: Math.max(1, weight), color, alpha: alpha * (far ? 0.55 : 1), cap: 'round'});
    }
    const mote = at(phase), far = Math.sin(phase) < 0, g = far ? back : front;
    g.circle(mote[0], mote[1], Math.max(2, weight * 1.8));
    g.fill({color: 0xffffff, alpha: Math.min(1, alpha * (far ? 0.8 : 1.3))});
  }
  function drawChain(g, back, glow, {x, y, radius: r, tier, slot, color}, wrapFrame, wrapFrames) {
    const colors = paletteFor(tier, color), u = (wrapFrame - CHAIN_START) * chainScale(wrapFrames);
    const feet = y + r * 0.8, head = y - r * 0.92, crown = head - r * 0.42, weight = r * 0.05;
    // The first flash fades off the tier-1 form.
    const fade = clamp01(1 - u / 6);
    if (fade > 0) { g.circle(x, y, r * 1.9); g.fill({color: colors.flash, alpha: 0.5 * fade}); }
    const groundRadius = k => r * (0.48 + 0.19 * k);
    const sigil = reducedMotion ? 1 : clamp01((u - ringLand(0)) / 4);
    // Ground sigil: every landed hoop stays as one circle, neighbours spinning opposite ways; a hex at its heart.
    if (sigil > 0) {
      hexPath(back, x, feet, r * 0.34, reducedMotion ? 0 : u * 0.02, 0.32);
      back.fill({color: colors.seam, alpha: 0.28 * sigil});
      for (let k = 0; k < CHAIN_RINGS; k++) {
        const landed = reducedMotion ? 1 : clamp01((u - ringLand(k)) / 5);
        if (landed <= 0) continue;
        const swell = reducedMotion ? 1 : 1 + 0.25 * (1 - easeOutCubic(landed));
        const rx = groundRadius(k) * swell, spin = reducedMotion ? 0 : (k % 2 ? 1 : -1) * u * 0.035 + k;
        drawHalo(g, back, x, feet, rx, rx * 0.3, spin, colors, 0.85 * landed, weight * (1 - k * 0.08));
        // Sparks kick out round the hoop as it lands (six frames), in front of or behind the fighter by side.
        // Reduced motion has no landing, so no sparks: a frozen first spark frame would stay lit for the whole chain.
        const kick = u - ringLand(k);
        if (!reducedMotion && kick >= 0 && kick < 6) {
          const t = kick / 6;
          for (let i = 0; i < 8; i++) {
            const a = i * TAU / 8 + k * 0.4, sg = Math.sin(a) < 0 ? back : g, ca = Math.cos(a), sa = Math.sin(a);
            const r0 = rx * (1 + 0.15 * t), r1 = rx * (1.12 + 0.35 * t);
            sg.moveTo(x + ca * r0, feet + sa * r0 * 0.3).lineTo(x + ca * r1, feet + sa * r1 * 0.3 - r * 0.12 * t);
            sg.stroke({width: Math.max(1, weight * 0.7), color: i % 2 ? 0xffffff : colors.seam, alpha: (1 - t) * (Math.sin(a) < 0 ? 0.6 : 1), cap: 'round'});
          }
        }
      }
    }
    if (!reducedMotion) {
      // The crown halo hangs over the head until the last hoop has left it.
      const crownIn = clamp01((u - 2) / 6) * (1 - clamp01((u - (RING_FIRST + (CHAIN_RINGS - 1) * RING_GAP)) / 8));
      if (crownIn > 0) {
        const grow = easeOutCubic(crownIn);
        drawHalo(g, back, x, crown, r * 0.95 * grow, r * 0.26 * grow, u * 0.06, colors, crownIn, weight * 1.1);
      }
      // Light rain falls inside the hoops' column while they drop, some streaks behind the fighter, some in front.
      const rain = clamp01((u - 4) / 6) * (1 - clamp01((u - 46) / 8));
      if (rain > 0) {
        for (let i = 0; i < 14; i++) {
          const fall = (u * 0.045 + hash(i, slot * 7 + 41)) % 1, sx = x + (hash(i, 17) * 2 - 1) * r * 0.85;
          const sy = crown + fall * (feet - crown), len = r * (0.18 + 0.14 * hash(i, 23)), rg = i % 2 ? back : g;
          rg.moveTo(sx, sy - len).lineTo(sx, sy);
          rg.stroke({width: Math.max(1, r * 0.018), color: i % 3 ? colors.seam : DATA_CYAN, alpha: 0.55 * rain * Math.sin(fall * Math.PI), cap: 'round'});
        }
      }
      // The falling hoops: each drops from the crown round the body to the feet; where it is, a scan disc crosses
      // the body (behind it, with its near rim in front); everything it has passed keeps a soft glow.
      for (let k = 0; k < CHAIN_RINGS; k++) {
        const t = clamp01((u - RING_FIRST - k * RING_GAP) / RING_FALL);
        if (t <= 0 || t >= 1) continue;
        const e = easeInOutCubic(t), cy = crown + (feet - crown) * e;
        const rx = r * (0.98 - 0.1 * e) + (groundRadius(k) - r * 0.88) * clamp01((t - 0.8) / 0.2);
        // The passed part glows: a soft gold column built from a few narrowing layers (no hard edge).
        if (feet > cy) for (const k of [0.78, 0.6, 0.4]) { glow.rect(x - rx * k, cy, rx * k * 2, feet - cy); glow.fill({color: 0xffc860, alpha: 0.07}); }
        // The scan: a faint disc and a bright cyan line just inside the hoop.
        back.ellipse(x, cy, rx * 0.9, rx * 0.27);
        back.fill({color: DATA_CYAN, alpha: 0.1});
        back.ellipse(x, cy, rx * 0.84, rx * 0.25);
        back.stroke({width: Math.max(1, weight * 0.6), color: DATA_CYAN, alpha: 0.55});
        drawHalo(g, back, x, cy, rx, rx * 0.3, u * 0.08 + k * 0.7, colors, 1, weight * 1.15);
      }
      // Gyroscope orbits spin round the core once the sigil is complete.
      const gyro = clamp01((u - 42) / 6) * (1 - clamp01((u - 68) / 6));
      if (gyro > 0) {
        drawOrbit(g, back, x, y, r * 1.05 * gyro, r * 0.3 * gyro, 0.55, u * 0.22, colors.seam, 0.8 * gyro, weight * 0.8);
        drawOrbit(g, back, x, y, r * 1.05 * gyro, r * 0.3 * gyro, -0.55, 2 - u * 0.22, DATA_CYAN, 0.8 * gyro, weight * 0.8);
      }
      // The light pillar shoots upward from the sigil behind the fighter, a thin sheen of it in front, streaks racing up.
      const rise = clamp01((u - 50) / 10), pillarFade = 1 - clamp01((u - 70) / 8);
      if (rise > 0 && pillarFade > 0) {
        const top = feet - (feet - (y - r * 2.7)) * easeOutCubic(rise), w = r * 0.95;
        // Three warm layers (soft edge, gold body, white-hot core) and a glowing cap where it is rising.
        for (const [k, hue, alpha] of [[1, 0xffb840, 0.22], [0.74, 0xffcf60, 0.28], [0.48, 0xffe8a0, 0.42], [0.22, 0xffffff, 0.9]]) {
          glow.rect(x - w * k / 2, top, w * k, feet - top);
          glow.fill({color: hue, alpha: alpha * pillarFade});
        }
        g.rect(x - w * 0.1, top, w * 0.2, feet - top);
        g.fill({color: 0xffffff, alpha: 0.3 * pillarFade});
        const cap = pillarFade * (1 - clamp01((u - 60) / 6));
        if (cap > 0) {
          glow.ellipse(x, top, w * 0.55, w * 0.16); glow.fill({color: 0xffd070, alpha: 0.5 * cap});
          g.ellipse(x, top, w * 0.26, w * 0.08); g.fill({color: 0xffffff, alpha: 0.9 * cap});
        }
        for (let i = 0; i < 10; i++) {
          const up = (u * 0.07 + hash(i, slot + 63)) % 1, sx = x + (hash(i, 29) - 0.5) * w * 0.9;
          const sy = feet - up * (feet - top), len = r * 0.3, sg = i % 2 ? back : g;
          if (sy - len < top) continue;
          sg.moveTo(sx, sy).lineTo(sx, sy - len);
          sg.stroke({width: Math.max(1, r * 0.022), color: 0xffffff, alpha: 0.7 * pillarFade, cap: 'round'});
        }
      }
    }
    // The second flash grows over the core and hides the swap to the tier-2 form.
    const second = clamp01((u - 64) / 14);
    if (second > 0) {
      g.circle(x, y, r * (0.5 + second * 1.4));
      g.fill({color: colors.flash, alpha: 0.92 * second});
      if (!reducedMotion) for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4 * second, len = r * (0.8 + 1.6 * second), w = r * 0.12;
        g.poly([x + Math.cos(a) * len, y + Math.sin(a) * len, x + Math.cos(a + 1.45) * w, y + Math.sin(a + 1.45) * w,
          x + Math.cos(a - 1.45) * w, y + Math.sin(a - 1.45) * w]);
        g.fill({color: 0xffffff, alpha: 0.8 * second});
      }
    }
  }
  // Sound cues of the chain on the 78-frame scale: each hoop landing, then the pillar.
  function chainCue(lastWrap, wrapFrame, wrapFrames) {
    if (!Number.isFinite(lastWrap) || wrapFrame <= lastWrap) return null;
    const scale = chainScale(wrapFrames), was = (lastWrap - CHAIN_START) * scale, now = (wrapFrame - CHAIN_START) * scale;
    for (let k = CHAIN_RINGS - 1; k >= 0; k--) if (was < ringLand(k) && now >= ringLand(k)) return `RING:${k}`;
    return was < 50 && now >= 50 ? 'PILLAR' : null;
  }

  function drawScatter(g, {x, y, radius, tier, slot, color}, frame, total, scale = 1) {
    const colors = paletteFor(tier, color), t = clamp01(frame / total);
    if (t >= 1) return;
    const k = easeOutCubic(t);
    if (!reducedMotion) {
      g.circle(x, y, radius * (1.1 + k * 1.6) * scale);
      g.stroke({width: Math.max(1, radius * 0.08 * (1 - t)), color: colors.seam, alpha: 0.8 * (1 - t)});
    }
    // SPECIAL_HEX_DECLUTTER_20261111 (Owner: 「必殺技的青色六角形也幫我整理一下」): the burst used to throw all
    // seventy plates 1.4-3.2 radii out at full colour, a cyan spray over the neighbours. Now every other plate
    // crumbles where it sat in the first third, the rest fly 0.8-1.8 radii and stay round their own fighter,
    // they shrink to a third, darken toward the edge colour and fade in steps. Timing is unchanged.
    for (const cell of CELLS) {
      if (scale < 1 && cell.index % 2) continue;
      const crumbles = cell.index % 2 === 1;
      const life = crumbles ? clamp01(t * 3) : t;
      if (life >= 1) continue;
      const seat = onSphere(cell), dir = Math.atan2(seat.y || 0.001, seat.x || 0.001) + (hash(cell.index, slot + 5) - 0.5) * 0.6;
      const travel = reducedMotion || crumbles ? 0 : k * (0.8 + hash(cell.index, 11) * 1.0) * scale;
      const px = seat.x * scale + Math.cos(dir) * travel, py = seat.y * scale + Math.sin(dir) * travel + (reducedMotion ? 0 : k * k * 0.35);
      hexPath(g, x + px * radius, y + py * radius, cell.size * radius * 0.94 * scale * (1 - 0.67 * life),
        reducedMotion ? 0 : k * (hash(cell.index, 13) - 0.5) * 9, seat.squash);
      const fade = life < 0.45 ? 0.92 : life < 0.75 ? 0.55 : 0.25;
      g.fill({color: mix(colors.edge, colors.plate, seat.shade * (1 - 0.45 * life)), alpha: fade});
      if (life < 0.5) g.stroke({width: 1, color: colors.seam, alpha: 0.45 * (1 - life * 2)});
    }
  }

  // Over-limit burst (AWAKENING_OVERDRIVE_20261109): twin bloodline flames lick up from the feet while it lasts;
  // an exhausted core circles three dim stars over the head. Poses read the burst's phaseFrame only.
  function drawOverLimit(g, {x, y, radius, tier, color}, frame) {
    const colors = paletteFor(tier, color), feet = y + radius * 0.78, flicker = reducedMotion ? 0.5 : (Math.sin(frame / 3) + 1) / 2;
    for (const [hue, scale, alpha] of [[0xff3b2f, 1.25, 0.42], [colors.plate, 1, 0.6], [0xfff1b8, 0.55, 0.85]]) {
      for (let i = 0; i < 7; i++) {
        const t = (i - 3) / 3, sway = reducedMotion ? 0 : Math.sin(frame / 5 + i * 1.7) * radius * 0.05;
        const height = radius * scale * (0.55 + 0.45 * hash(i, 77) + 0.18 * flicker) * (1 - Math.abs(t) * 0.45);
        const base = radius * 0.12 * scale, cx = x + t * radius * 0.62;
        g.poly([cx - base, feet, cx + base, feet, cx + sway, feet - height]);
        g.fill({color: hue, alpha});
      }
    }
    g.ellipse(x, feet, radius * 0.85, radius * 0.18);
    g.stroke({width: Math.max(1, radius * 0.04), color: 0xff3b2f, alpha: 0.5 + 0.4 * flicker});
  }
  function drawExhausted(g, {x, y, radius}, frame) {
    const head = y - radius * 0.95;
    for (let i = 0; i < 3; i++) {
      const a = (reducedMotion ? 0 : frame / 14) + i * Math.PI * 2 / 3;
      const sx = x + Math.cos(a) * radius * 0.42, sy = head + Math.sin(a) * radius * 0.12, r = radius * 0.09;
      const points = [];
      for (let k = 0; k < 10; k++) { const b = -Math.PI / 2 + k * Math.PI / 5, d = k % 2 ? r * 0.45 : r; points.push(sx + Math.cos(b) * d, sy + Math.sin(b) * d); }
      g.poly(points);
      g.fill({color: 0xb8c0cc, alpha: 0.85});
    }
  }

  return Object.freeze({
    /**
     * One combatant's shell for this frame. `burst` is the published combatant.burst; x/y is the body centre in
     * the actor layer; `color` (#rrggbb) is the partner's bloodline. Returns 'BURST' on the frame the shell blows
     * open (the scene shakes the camera then); during a tier-2 chain 'RING:<k>' as ring k lands and 'PILLAR' as the
     * light pillar rises (sound cues).
     */
    update(slot, {x, y, width, height, zIndex, backZIndex = zIndex - 1, burst, color = null}) {
      if (!burst) { this.retire(slot); return null; }
      const entry = graphicFor(slot), g = entry.g, back = entry.back, glow = entry.glow;
      g.clear(); back.clear(); glow.clear();
      g.zIndex = zIndex; back.zIndex = backZIndex; glow.zIndex = backZIndex - 0.01;
      const radius = Math.max(18, Math.max(width, height) * 0.62), shape = {x, y, radius, tier: burst.tier, slot, color};
      let cue = null;
      if (burst.phase === 'WRAP' && Number.isFinite(burst.wrapFrame) && burst.wrapFrames > CHAIN_START && burst.wrapFrame >= CHAIN_START) {
        drawChain(g, back, glow, shape, burst.wrapFrame, burst.wrapFrames);
        cue = chainCue(entry.lastWrap, burst.wrapFrame, burst.wrapFrames);
      }
      else if (burst.phase === 'WRAP' && Number.isFinite(burst.wrapFrame)) drawWrap(g, shape, burst.wrapFrame);
      else if (burst.phase === 'COCOON') drawCocoon(g, shape, burst.crack | 0, Math.max(0, burst.crackFrame | 0));
      else if (burst.phase === 'BURST' && Number.isFinite(burst.phaseFrame)) {
        if (entry.lastPhase !== 'BURST') cue = 'BURST';
        if (burst.overLimit) drawOverLimit(g, shape, burst.phaseFrame);
        drawScatter(g, shape, burst.phaseFrame, SCATTER_FRAMES);
      } else if (burst.phase === 'WEAK' && Number.isFinite(burst.phaseFrame)) drawScatter(g, shape, burst.phaseFrame, SHATTER_FRAMES, 0.7);
      else if (burst.phase === 'EXHAUSTED' && Number.isFinite(burst.phaseFrame)) { drawScatter(g, shape, burst.phaseFrame, SHATTER_FRAMES, 0.7); drawExhausted(g, shape, burst.phaseFrame); }
      entry.lastPhase = burst.phase;
      entry.lastWrap = burst.phase === 'WRAP' ? burst.wrapFrame : null;
      g.visible = !g.destroyed;
      return cue;
    },
    retire(slot) {
      const entry = shells.get(slot);
      if (!entry) return;
      entry.g.destroy();
      entry.back.destroy();
      entry.glow.destroy();
      shells.delete(slot);
    },
    retireExcept(slots) { for (const slot of [...shells.keys()]) if (!slots.has(slot)) this.retire(slot); },
    dispose() { for (const slot of [...shells.keys()]) this.retire(slot); }
  });
}

export const BATTLE_BURST_SHELL_CELLS = CELLS.length;
/** The wrap frame at which the shell has closed (the cocoon holds this pose). */
export const BATTLE_BURST_SHELL_CLOSED_FRAME = WRAP_END - 1;
