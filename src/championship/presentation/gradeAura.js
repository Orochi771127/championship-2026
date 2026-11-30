// Grade aura (Owner 2026-12-01): a partner's grade shows on its body in every mode as a faint
// glow behind it -- S a soft gold, UR a soft rainbow that slowly turns. A, B and C show nothing.
// "一點點": the glow stays behind the body, low alpha, and only breathes slowly.
// Pure colour/alpha maths here; each renderer draws its own glow quad from these numbers.

export const GRADE_AURA_RAINBOW = Object.freeze([0xff5fd2, 0xffd23f, 0x3ddc84, 0x38f0ff, 0xa259ff]);
export const GRADE_AURA = Object.freeze({
  S: Object.freeze({colors: Object.freeze([0xffd34d]), alpha: 0.34, breathMs: 2600, cycleMs: 0}),
  UR: Object.freeze({colors: GRADE_AURA_RAINBOW, alpha: 0.42, breathMs: 2200, cycleMs: 4200})
});
/** The glow quad around the body: width/height as a share of the body box, its centre up the body. */
export const GRADE_AURA_SHAPE = Object.freeze({width: 1.5, height: 1.35, centerUp: 0.48});

const lerp = (a, b, k) => {
  const ch = s => Math.round(((a >> s) & 255) + ((((b >> s) & 255) - ((a >> s) & 255)) * k));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
/** Grade id from a grade record or id; null when it carries no aura. */
export function gradeAuraId(grade) {
  const id = typeof grade === 'string' ? grade : grade?.grade;
  return id && GRADE_AURA[id] ? id : null;
}
/** The aura colour (0xRRGGBB) and alpha at time `ms`, or null for no aura. Reduced motion holds still. */
export function gradeAuraLook(grade, ms = 0, {reducedMotion = false} = {}) {
  const id = gradeAuraId(grade);
  if (!id) return null;
  const rule = GRADE_AURA[id], t = reducedMotion ? 0 : Math.max(0, Number(ms) || 0);
  let color = rule.colors[0];
  if (rule.colors.length > 1 && rule.cycleMs > 0) {
    const pos = (t % rule.cycleMs) / rule.cycleMs * rule.colors.length, i = Math.floor(pos);
    color = lerp(rule.colors[i % rule.colors.length], rule.colors[(i + 1) % rule.colors.length], pos - i);
  }
  const breath = reducedMotion ? 1 : 0.8 + 0.2 * Math.sin(t / rule.breathMs * Math.PI * 2);
  return Object.freeze({grade: id, color, alpha: rule.alpha * breath, rainbow: rule.colors.length > 1});
}
/** The glow quad for a body box {left, top, right, bottom} (any units, y down). */
export function gradeAuraRect(box) {
  const w = box.right - box.left, h = box.bottom - box.top;
  if (!(w > 0 && h > 0)) return null;
  const cx = (box.left + box.right) / 2, cy = box.bottom - h * GRADE_AURA_SHAPE.centerUp;
  const width = w * GRADE_AURA_SHAPE.width, height = h * GRADE_AURA_SHAPE.height;
  return Object.freeze({x: cx, y: cy, width, height});
}

let glowCanvas = null;
/**
 * A soft round glow (white, alpha falling off to the edge), drawn once on a 2D canvas for Pixi.
 * Returns null without a DOM (tests).
 */
export function gradeAuraGlowCanvas(size = 128) {
  if (glowCanvas) return glowCanvas;
  const doc = globalThis.document;
  if (!doc?.createElement) return null;
  const canvas = doc.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const r = size / 2, grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  glowCanvas = canvas;
  return canvas;
}

/**
 * One Pixi glow behind a body. `sync(look, rect, zIndex)` places it (rect in the layer's units);
 * `hide()`; `destroy()` frees the sprite (the shared texture stays for the next one).
 */
let glowTexture = null;
export function createPixiGradeAura(PIXI, layer, label = 'grade aura') {
  if (!glowTexture) {
    const canvas = gradeAuraGlowCanvas();
    glowTexture = canvas ? PIXI.Texture.from(canvas) : PIXI.Texture.WHITE;
  }
  const sprite = new PIXI.Sprite(glowTexture);
  sprite.anchor.set(0.5);
  sprite.blendMode = 'add';
  sprite.eventMode = 'none';
  sprite.label = label;
  sprite.visible = false;
  layer.addChild(sprite);
  return {
    sprite,
    sync(look, rect, zIndex) {
      if (!look || !rect) { sprite.visible = false; return; }
      sprite.visible = true;
      sprite.tint = look.color;
      sprite.alpha = look.alpha;
      sprite.position.set(rect.x, rect.y);
      sprite.width = rect.width;
      sprite.height = rect.height;
      sprite.zIndex = zIndex;
    },
    hide() { sprite.visible = false; },
    destroy() { sprite.parent?.removeChild(sprite); sprite.destroy(); }
  };
}
