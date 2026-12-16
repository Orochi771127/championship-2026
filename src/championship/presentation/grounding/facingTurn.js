// A partner turning round (grounding batch 4, 2026-11-30). Every scene mirrored the drawing in
// one frame when the facing flipped, which reads as a flat card snapping over. The horizontal
// scale now eases from the side shown to the new one over FACING_TURN_MS, through zero (the
// card seen edge-on), the way a body turns. A turn begun mid-turn starts from what is shown,
// so a quick back-and-forth never jumps. Reduced motion, or a facing-locked clip, flips at once.

export const FACING_TURN_MS = 90;

/**
 * `state`: a plain object kept per partner. `facing`: -1 or 1. `now`: ms.
 * Returns the horizontal scale sign to draw with, -1 .. 1.
 */
export function stepFacingTurn(state, facing, now, { instant = false } = {}) {
  const sign = facing < 0 ? -1 : 1;
  const shown = facingTurnShown(state, now);
  if (state.sign === undefined || instant || !Number.isFinite(now)) {
    state.sign = sign; state.from = sign; state.start = -Infinity;
    return sign;
  }
  if (sign !== state.sign) { state.from = shown; state.sign = sign; state.start = now; }
  return facingTurnShown(state, now);
}

function facingTurnShown(state, now) {
  if (state.sign === undefined) return null;
  const t = (now - state.start) / FACING_TURN_MS;
  if (!(t < 1)) return state.sign;
  const k = (1 + Math.cos(Math.PI * Math.max(0, t))) / 2;   // 1 -> 0, eased
  return state.sign + (state.from - state.sign) * k;
}

// A sidestep or the ranch's footpoint separation can reverse the proposed
// step. Follow the final world position, never camera motion or a wrap.
// Keep subpixel noise from restarting a turn. Repeated reads of one frame
// must agree, including the sync pass and the sprite update on the same tick.
export function ranchTravelFlip(track, frame) {
  const nativeFlip = Boolean(frame?.flipBits & 1);
  if (frame?.actorAuthority !== 'NORMAL_RAISING' || (frame.state !== 2 && frame.state !== 3)
      || ![2, 3, 12].includes(frame.sequenceId) || !frame.positionQ12) {
    track.x = null;
    return nativeFlip;
  }
  const x = frame.positionQ12[0];
  const delta = x - track.x;
  if (track.x == null || Math.abs(delta) > 8 * 4096) {
    track.flip = nativeFlip;
    track.x = x;
  } else if (Math.abs(delta) >= 512) {
    track.flip = delta > 0;
    track.x = x;
  }
  return track.flip;
}
