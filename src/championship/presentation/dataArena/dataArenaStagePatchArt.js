// STAGE_MECHANICS_20261215: the ground a Journey stage lays as its rule (team "field" patches, thorn rows).
//
// A move's leftover puddle is drawn faint on purpose; a stage's own mud or vines are the fight's rule, so
// they are drawn as ground the player can read at a glance and steer around: a dark body the size of the
// area that acts, a rim, and a slow motion of its own (mud bubbles, vine buds, a glint on the thorns).
// Original shapes, drawn in code on the scene's ground layer; no image files.
//
// Two layers, so a phone does not rebuild the whole drawing every frame: "ground" is the still part and is
// redrawn only when stageGroundKey changes; "life" is the few moving marks and is redrawn each frame.

const TAU = Math.PI * 2;
const frac = (value) => value - Math.floor(value);
/** A steady 0..1 number per patch and slot, so a patch keeps its shape from frame to frame. */
const seeded = (id, slot) => frac(Math.sin(id * 127.1 + slot * 311.7) * 43758.5453);
const wants = (layer, part) => layer === "both" || layer === part;

export const STAGE_PATCH_ART = Object.freeze({
  MUD_PATCH: Object.freeze({ rim: 0x3a2413, body: 0x62401f, wet: 0x8a5f33, shine: 0xc49a66 }),
  VINE_PATCH: Object.freeze({ rim: 0x173a1c, body: 0x24592a, vine: 0x3f8f3a, leaf: 0x86d35f, bud: 0xb45fd6 })
});

/** Patches this module draws: laid by the field itself, of a kind it has art for. */
export const isStagePatch = (patch) => Boolean(patch) && !patch.done && patch.team === "field" && Object.hasOwn(STAGE_PATCH_ART, patch.kind);

/** A patch pushes up through the ground over its first third of a second, in ten steps. */
const growOf = (patch) => 0.35 + 0.65 * Math.round(Math.min(1, Math.max(0, (patch.maxTtl ?? 0) - (patch.ttl ?? 0)) / 0.33) * 10) / 10;
// The rule acts inside a circle; the field is seen from above and a little forward, so the mark is nearly as tall as wide.
const reachOf = (patch) => ({ rx: patch.radius * 0.98, ry: patch.radius * 0.84 });

/** Changes exactly when the still part of the stage's ground has to be drawn again. */
export function stageGroundKey(patches, layers = null) {
  const parts = [];
  for (const patch of patches ?? []) if (isStagePatch(patch)) parts.push(`${patch.id}:${patch.kind}:${Math.round(patch.x)}:${Math.round(patch.y)}:${Math.round(patch.radius)}:${growOf(patch)}`);
  if (layers) parts.push(`thorns:${(layers.player ?? 0) > 0 ? 1 : 0}:${(layers.rival ?? 0) > 0 ? 1 : 0}`);
  return parts.join("|");
}

/** The blotch: a centre and five lobes around it, the same every frame for one patch. */
function blotch(gfx, patch, rx, ry, scale, color, alpha) {
  gfx.ellipse(patch.x, patch.y, rx * 0.8 * scale, ry * 0.8 * scale).fill({ color, alpha });
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * TAU + seeded(patch.id, i) * 0.7, reach = 0.36 + seeded(patch.id, i + 9) * 0.14;
    const size = 0.5 + seeded(patch.id, i + 17) * 0.14;
    gfx.ellipse(patch.x + Math.cos(angle) * rx * reach * scale, patch.y + Math.sin(angle) * ry * reach * scale, rx * size * scale, ry * size * scale).fill({ color, alpha });
  }
}

function drawMud(gfx, patch, rx, ry, grow, time, art, layer) {
  if (wants(layer, "ground")) {
    blotch(gfx, patch, rx, ry, grow, art.rim, 0.92);
    blotch(gfx, patch, rx, ry, grow * 0.86, art.body, 0.95);
    for (let i = 0; i < 3; i++) {
      const angle = seeded(patch.id, 30 + i) * TAU, reach = 0.2 + seeded(patch.id, 40 + i) * 0.3;
      gfx.ellipse(patch.x + Math.cos(angle) * rx * reach, patch.y + Math.sin(angle) * ry * reach, rx * 0.2 * grow, ry * 0.11 * grow).fill({ color: art.wet, alpha: 0.85 });
    }
  }
  if (!wants(layer, "life")) return;
  // Three slow bubbles, each on its own beat: swell, then a pop ring.
  for (let i = 0; i < 3; i++) {
    const beat = frac(time / (1.9 + i * 0.45) + seeded(patch.id, 50 + i));
    const turn = Math.floor(time / (1.9 + i * 0.45) + seeded(patch.id, 50 + i));
    const angle = seeded(patch.id + turn, 60 + i) * TAU, reach = seeded(patch.id + turn, 70 + i) * 0.5;
    const bx = patch.x + Math.cos(angle) * rx * reach, by = patch.y + Math.sin(angle) * ry * reach;
    if (beat < 0.7) {
      const size = 2 + beat * 7;
      gfx.circle(bx, by, size).fill({ color: art.wet, alpha: 0.95 });
      gfx.circle(bx - size * 0.3, by - size * 0.35, Math.max(1, size * 0.3)).fill({ color: art.shine, alpha: 0.9 });
    } else {
      const pop = (beat - 0.7) / 0.3;
      gfx.circle(bx, by, 7 + pop * 7).stroke({ color: art.shine, width: 2, alpha: 0.8 * (1 - pop) });
    }
  }
}

function drawVines(gfx, patch, rx, ry, grow, time, art, layer) {
  if (wants(layer, "ground")) {
    blotch(gfx, patch, rx, ry, grow, art.rim, 0.78);
    blotch(gfx, patch, rx, ry, grow * 0.84, art.body, 0.8);
  }
  // Five runners across the patch, each with leaves down its length and a poison bud that breathes.
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI + seeded(patch.id, 80 + i) * 0.5, bend = (seeded(patch.id, 90 + i) - 0.5) * 0.9;
    const ax = patch.x - Math.cos(angle) * rx * 0.82 * grow, ay = patch.y - Math.sin(angle) * ry * 0.82 * grow;
    const bx = patch.x + Math.cos(angle) * rx * 0.82 * grow, by = patch.y + Math.sin(angle) * ry * 0.82 * grow;
    const cx = patch.x - Math.sin(angle) * rx * bend, cy = patch.y + Math.cos(angle) * ry * bend;
    if (wants(layer, "ground")) {
      gfx.moveTo(ax, ay).quadraticCurveTo(cx, cy, bx, by).stroke({ color: art.rim, width: 7, alpha: 0.9, cap: "round" });
      gfx.moveTo(ax, ay).quadraticCurveTo(cx, cy, bx, by).stroke({ color: art.vine, width: 4, alpha: 1, cap: "round" });
      for (let k = 1; k <= 3; k++) {
        const u = k / 4, v = 1 - u;
        const px = v * v * ax + 2 * v * u * cx + u * u * bx, py = v * v * ay + 2 * v * u * cy + u * u * by;
        const side = (k + i) % 2 ? 1 : -1, lx = -Math.sin(angle) * side, ly = Math.cos(angle) * side;
        gfx.poly([px, py, px + lx * 11 + Math.cos(angle) * 5, py + ly * 9 + Math.sin(angle) * 4, px + lx * 4 - Math.cos(angle) * 4, py + ly * 4 - Math.sin(angle) * 3]).fill({ color: art.leaf, alpha: 0.95 });
      }
    }
    if (!wants(layer, "life")) continue;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + i * 1.7 + seeded(patch.id, 100 + i) * TAU);
    const u = 0.3 + seeded(patch.id, 110 + i) * 0.4, v = 1 - u;
    const qx = v * v * ax + 2 * v * u * cx + u * u * bx, qy = v * v * ay + 2 * v * u * cy + u * u * by;
    gfx.circle(qx, qy, 4 + pulse * 2).fill({ color: art.bud, alpha: 0.95 });
    gfx.circle(qx - 1.2, qy - 1.4, 1.4).fill({ color: 0xf3d6ff, alpha: 0.9 });
  }
}

/**
 * Draws every field-laid patch onto a ground Graphics. `time` is the scene clock in seconds.
 * layer: "ground" (the still part), "life" (the moving marks) or "both".
 */
export function drawStagePatches(gfx, patches, time, layer = "both") {
  let drawn = 0;
  for (const patch of patches ?? []) {
    if (!isStagePatch(patch)) continue;
    const art = STAGE_PATCH_ART[patch.kind], grow = growOf(patch), { rx, ry } = reachOf(patch);
    if (patch.kind === "MUD_PATCH") drawMud(gfx, patch, rx, ry, grow, time, art, layer);
    else drawVines(gfx, patch, rx, ry, grow, time, art, layer);
    drawn++;
  }
  return drawn;
}

export const STAGE_THORN_ART = Object.freeze({ stem: 0x4a2a16, dark: 0x7a2f2a, bright: 0xd9694f, tip: 0xffe9c9, shade: 0x0b1a0d });

/**
 * A stage's thorn rows (ENTRY_HAZARD): a bramble hedge across each side's way in, standing while that side's
 * layer stands. `gates` holds each side's spawn point; the hedge sits a step in front of it, facing the centre.
 * The hedge is still; a glint runs along its tips.
 */
export function drawStageThorns(gfx, gates, layers, centre, time, layer = "both", art = STAGE_THORN_ART) {
  let drawn = 0;
  for (const side of ["player", "rival"]) {
    const gate = gates?.[side];
    if (!gate || !((layers?.[side] ?? 0) > 0)) continue;
    const dx = centre.x - gate.x, dy = centre.y - gate.y, length = Math.hypot(dx, dy) || 1;
    const fx = dx / length, fy = dy / length, px = -fy, py = fx;
    const hx = gate.x + fx * 78, hy = gate.y + fy * 78;
    const seedId = side === "player" ? 3 : 11, count = 6, step = 46;
    if (wants(layer, "ground")) {
      const ax = hx - px * step * 2.9, ay = hy - py * step * 2.9, bx = hx + px * step * 2.9, by = hy + py * step * 2.9;
      gfx.moveTo(ax, ay).quadraticCurveTo(hx + fx * 10, hy + fy * 10, bx, by).stroke({ color: art.shade, width: 16, alpha: 0.45, cap: "round" });
      gfx.moveTo(ax, ay).quadraticCurveTo(hx + fx * 10, hy + fy * 10, bx, by).stroke({ color: art.stem, width: 9, alpha: 1, cap: "round" });
    }
    const lit = Math.floor(frac(time / 2.4 + (side === "player" ? 0 : 0.5)) * (count + 3));
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * step, wobble = (seeded(seedId, i) - 0.5) * 12;
      const x = hx + px * offset + fx * wobble, y = hy + py * offset + fy * wobble;
      const tall = 36 + seeded(seedId, i + 20) * 14, top = y - tall;
      if (wants(layer, "ground")) {
        gfx.ellipse(x, y + 6, 17, 6).fill({ color: art.shade, alpha: 0.4 });
        gfx.poly([x, top, x + 15, y + 4, x, y + 9]).fill({ color: art.dark, alpha: 1 });
        gfx.poly([x, top, x, y + 9, x - 15, y + 4]).fill({ color: art.bright, alpha: 1 });
      }
      if (wants(layer, "life")) gfx.circle(x - 2, top + 8, i === lit ? 4.2 : 2.6).fill({ color: art.tip, alpha: i === lit ? 1 : 0.9 });
    }
    drawn++;
  }
  return drawn;
}
