// One ordinary attack leaves one mark on the body it strikes (Owner 2026-12-25: 「太複雜了，也都沒有那種很簡單易懂的撞擊」).
// A star for a blow, one cut for a blade, three for claws; the weight of the blow gives its size, its points and how long
// both fighters stand still. No halo, ring, debris or element explosion: those belong to the special moves. Presentation
// only: damage and the moment of the hit come from the battle. Art: scripts/vfx/hits.
import {BATTLE_FX_PALETTES} from './battleFxPalettes.js';
import {moveVfxSignature} from '../vfx/moveVfxSignatures.js';

export const CLEAR_HIT = Object.freeze({pack: 'clear-hit', art: 80, // the art is drawn for a body this wide
  ms: Object.freeze({light: 170, medium: 200, heavy: 240}), holdMs: Object.freeze({light: 40, medium: 50, heavy: 80}), still: 0.3,
  numberMs: 620, numberScale: 0.7, numberJoinMs: 520, numberChainMs: 1700});
const SHAPES = {slash: 'slash', leaf: 'slash', claw: 'claw'}, WEIGHTS = {light: 'l', medium: 'm', heavy: 'h'};
// Elements whose own colour is nearly white would leave a white star without a rim.
const TINTS = {wind: 0x63d6b0, metal: 0x93a9c4, light: 0xffcf4a, ice: 0x45b4f0, neutral: 0x8fc4f0};

/** 'bump', 'slash' or 'claw' for an ordinary attack; null for a skill, a special and a support move. */
export function clearHitShape(moveId) {
  const signature = moveVfxSignature(moveId);
  return signature?.tier === 'basic' ? SHAPES[signature.archetype] ?? 'bump' : null;
}

export function createClearHits({parts, reducedMotion = false, enabled = true}) {
  const marks = new Map(), swings = new Map(); // struck slot -> its mark; striking slot -> how many cuts so far
  const paint = mark => {
    const at = reducedMotion ? CLEAR_HIT.still : mark.age / mark.ms, look = {scaleX: mark.scale, scaleY: mark.scale * mark.up, flip: mark.side};
    const x = (mark.body.drawnX ?? mark.body.x) + mark.x, y = mark.body.top + mark.y; // on the body, also while it slides back
    parts.draw(CLEAR_HIT.pack, `${mark.clip}-rim`, at, x, y, {...look, tint: mark.tint});
    parts.draw(CLEAR_HIT.pack, `${mark.clip}-core`, at, x, y, look);
  };
  const takes = moveId => enabled && clearHitShape(moveId) !== null && parts.ready(CLEAR_HIT.pack);
  return {
    takes,
    /** The mark of this blow, where the attacker's side of the body is. */
    strike({moveId, slot, attackerSlot}, target, attacker, tier) {
      if (!takes(moveId) || !(target?.width > 0)) return false;
      const box = target.framingBounds, wide = box ? box.right - box.left : target.width, middle = box ? (box.left + box.right) / 2 : target.x;
      const dx = attacker ? target.x - attacker.x : -(target.facing || 1), dy = attacker ? target.groundY - attacker.groundY : 0;
      const slope = Math.atan2(Math.abs(dy), Math.abs(dx)), shape = clearHitShape(moveId), n = swings.get(attackerSlot) ?? 0;
      swings.set(attackerSlot, n + 1);
      const heading = shape === 'bump' ? String(slope < Math.PI / 8 ? 0 : slope < Math.PI * 3 / 8 ? 1 : 2) : '';
      const mark = {slot, body: target, clip: `${shape}-${WEIGHTS[tier]}${heading}`, side: dx < 0 ? -1 : 1,
        up: shape === 'bump' ? (dy < 0 ? -1 : 1) : n % 2 ? -1 : 1, // the second cut comes from below
        x: middle - (target.drawnX ?? target.x) - Math.sign(dx) * Math.cos(slope) * Math.min(wide, target.width * 1.3) * 0.24,
        y: target.height * (0.5 + [0, -0.1, 0.09][n % 3]) - Math.sign(dy) * Math.sin(slope) * target.height * 0.16,
        scale: Math.min(1.7, Math.max(0.7, Math.sqrt(target.width * (target.height || target.width)) / CLEAR_HIT.art)),
        tint: TINTS[moveVfxSignature(moveId).paletteKey] ?? BATTLE_FX_PALETTES[moveVfxSignature(moveId).paletteKey]?.main ?? TINTS.neutral,
        age: 0, ms: reducedMotion ? 130 : CLEAR_HIT.ms[tier]};
      // A mark that is already in this picture gives way in the next one: never two at once on one body.
      if (!marks.has(slot)) paint(mark);
      marks.set(slot, mark);
      return true;
    },
    /** `dt` stands still while the hit-stop holds the picture, so the full shape stays for as long as the bodies do. */
    update(dt, bodies) {
      for (const [slot, mark] of marks) {
        mark.age += dt;
        const body = dt > 0 && bodies?.get(slot); // while both are held the picture stands still, and so does the mark
        if (body && !body.down) mark.body = body; // a body that falls leaves its last mark where it was struck
        if (mark.age >= mark.ms) marks.delete(slot); else paint(mark);
      }
    },
    size: () => marks.size,
    clear() { marks.clear(); swings.clear(); }
  };
}
