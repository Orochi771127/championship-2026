// How a partner looks in deep water (HUNT_DEEP_WATER_20261223). Where the deep is and who swims: hunt/huntDeepWater.js.
//
// A swimmer sinks to about its chest and bobs slowly; whoever cannot swim (world map only: in a hunt it stays out)
// just stands a little deeper than in the shallows. The drawing itself moves down by `sink`, so the waterline stays on
// the water where the ripples are, and the part of the partner that shows stays inside the box the rope and the hand
// use. All of it eases with the depth under the partner, which itself eases over one tile (huntDeepWater.shareAt).
// Presentation only: it reads a position and never moves anything.

import { huntSpeciesIdSwims } from '../../../hunt/huntDeepWater.js';
import { huntWaterlinePx } from './groundContact.mjs';

export const HUNT_DEEP_WATER_LOOK = Object.freeze({
  chestShare: 0.42, minSinkPx: 8,            // share of the drawn height that a swimmer has under water
  swimLinePx: 1.5,                           // height of the waterline over the ground point once afloat
  wadeSinkPx: 4, wadeSinkShare: 0.12,        // the others: this much deeper than in the shallows
  bobPx: 1.4, bobMs: 2800, bobMovingMs: 1700,
  shadowLeft: 0.06,                          // of the shadow on the ground, over deep water
  glowLeft: 0.3,                             // of a tier's glow: it says what the partner is, so it never goes out
  easePerSecond: 9, heightPerSecond: 3,
  wakeFrom: 10, wakeFull: 42,                // world px per second: no wake below, a full one above
  enterShare: 0.5, leaveShare: 0.2,          // a splash once it is half way in, the next one only after it was out
  forgetMs: 500                              // not drawn for this long: it starts again without easing or splash
});
const L = HUNT_DEEP_WATER_LOOK, TAU = Math.PI * 2;
const calmNow = () => globalThis.document?.documentElement?.dataset?.motion === 'reduced';

/**
 * One per map with deep water; null for a map without. `elevationSin`: sin of the map's camera elevation, for the
 * wake's direction on the ground.
 */
export function createDeepWaterLook(deep, { elevationSin = Math.sin(52 * Math.PI / 180) } = {}) {
  if (!deep) return null;
  const states = new Map();
  let started = 0;
  return Object.freeze({
    /**
     * Call once per drawn partner per frame. `height`: the drawing's height over its foot point, world px. Returns the
     * partner's state, one object kept and rewritten, or null where the water is not deep:
     * {share 0..1, sink px, line px, dry and glow (what is left of its shadow and of its tier's glow), swims, wake 0..1,
     * ux, uy (unit direction on the ground), speed, phase0 (0..1, its own offset), entered (set once when it comes in;
     * the reader clears it)}.
     */
    step(id, speciesId, worldX, worldY, height, now) {
      const target = deep.shareAt(worldX, worldY);
      let s = states.get(id);
      if (!s) {
        if (target <= 0) return null;
        const phase0 = started++ * 0.37 % 1;   // no two in step
        s = { share: 0, sink: 0, line: 0, dry: 1, glow: 1, swims: false, wake: 0, ux: 1, uy: 0, speed: 0, entered: false,
          speciesId: undefined, height: 0, phase: phase0 * TAU, phase0, inside: false, vx: 0, vy: 0, x: worldX, y: worldY, at: -Infinity };
        states.set(id, s);
      }
      const gap = now - s.at, fresh = !(gap <= L.forgetMs), dt = fresh ? 0 : Math.max(0, gap) / 1000;
      if (s.speciesId !== speciesId) { s.speciesId = speciesId; s.swims = huntSpeciesIdSwims(speciesId); }
      const dx = worldX - s.x, dy = (worldY - s.y) / elevationSin;
      if (fresh || Math.abs(dx) > 48 || Math.abs(dy) > 48) {   // first seen, or it was put elsewhere: no wake, no easing, no splash
        s.share = target; s.height = height; s.vx = s.vy = 0; s.inside = target >= L.enterShare; s.entered = false;
      } else if (dt > 0) {
        s.share += (target - s.share) * Math.min(1, dt * L.easePerSecond);
        s.height += (height - s.height) * Math.min(1, dt * L.heightPerSecond);
        const k = Math.min(1, dt * 6); s.vx += (dx / dt - s.vx) * k; s.vy += (dy / dt - s.vy) * k;
      }
      s.x = worldX; s.y = worldY; s.at = now;
      if (!s.inside && s.share >= L.enterShare) { s.inside = true; s.entered = true; } else if (s.inside && s.share <= L.leaveShare) s.inside = false;
      if (target <= 0 && s.share < 0.004) { s.share = s.sink = s.wake = 0; s.dry = s.glow = 1; return null; }
      s.speed = Math.hypot(s.vx, s.vy);
      if (s.speed > 1) { s.ux = s.vx / s.speed; s.uy = s.vy / s.speed; }
      const moving = Math.max(0, Math.min(1, (s.speed - L.wakeFrom) / (L.wakeFull - L.wakeFrom)));
      s.wake = s.swims ? moving * s.share : 0;
      s.phase = (s.phase + dt * 1000 * TAU / (moving > 0.5 ? L.bobMovingMs : L.bobMs)) % TAU;
      const bob = s.swims && !calmNow() ? Math.sin(s.phase) * L.bobPx : 0, shallow = huntWaterlinePx(s.height);
      const full = s.swims ? Math.max(L.minSinkPx, s.height * L.chestShare) + bob : Math.min(L.wadeSinkPx, s.height * L.wadeSinkShare);
      s.sink = full * s.share;
      s.line = shallow + ((s.swims ? L.swimLinePx : shallow) - shallow) * s.share;
      s.dry = 1 - (1 - L.shadowLeft) * s.share;
      s.glow = 1 - (1 - L.glowLeft) * s.share;
      return s;
    },
    remove(id) { states.delete(id); },
    clear() { states.clear(); },
    diagnostics() {
      let swimming = 0, wading = 0;
      for (const s of states.values()) if (s.share > 0.5) { if (s.swims) swimming++; else wading++; }
      return { swimming, wading, kept: states.size };
    }
  });
}
