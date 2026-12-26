/** A partner's dedicated special-move drawings (clip `signature:<moveId>`), played on the battle's own clock.
 * Presentation only: damage, hits and the length of the move stay with the battle rules. */
const TICK_MS = 1000 / 60;
// Standing, being asked to pose, or using a move. Anything else (walking, hurt, thrown, down) ends the show at once.
const HOLDS_POSE = new Set([0, 1, 7, 8, 9, 10, 33]);
const totals = new WeakMap();

export function signatureMoveClip(document, moveId) {
  if (!Number.isSafeInteger(moveId)) return null;
  return document?.clips?.find(c => c.mode === 'main' && c.action === 'signature' && c.moveId === moveId) ?? null;
}
export function signatureClipTicks(clip) {
  if (!clip) return 0;
  if (!totals.has(clip)) totals.set(clip, Math.round(clip.frames.reduce((n, f) => n + f.durationMs, 0) / TICK_MS));
  return totals.get(clip);
}
/** Which tick of the show this fighter is on, or null. `state` belongs to one fighter on the field. */
export function stepSignatureMove(state, {focus = null, frame, sequenceId = null, evolving = false}) {
  if (focus && (state.startFrame !== focus.startFrame || state.moveId !== focus.moveId)) {
    state.startFrame = focus.startFrame; state.moveId = focus.moveId; state.ended = false;
  }
  if (!Number.isSafeInteger(state.moveId) || state.ended) return null;
  if (evolving || (!focus && !HOLDS_POSE.has(sequenceId))) { state.ended = true; return null; }
  return {moveId: state.moveId, tick: Math.max(0, frame - state.startFrame)};
}

/** The charging blink colours the whole body; over dedicated drawings only a trace of it stays, so they can be seen. */
export function signatureTint(rgb, share = 0.15) {
  const part = shift => Math.round(255 + ((rgb >> shift & 255) - 255) * share) << shift;
  return part(16) | part(8) | part(0);
}
