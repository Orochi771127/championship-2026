// RANCH_PARTNER_POINTER_20261212 (Owner 2026-12-12 「好」 to the edge key): a partner the player cannot see is
// one tap away. A new player has one partner; on a phone most of the ranch lies past the edge of the screen, and
// the partner walks there, so the ranch looked empty (the HUD gate on CI met the same thing).
//
// The key appears only while NO partner is in view: on the edge the nearest one walked past, wearing that
// partner's own action picture and a chevron pointing its way. A tap eases the camera to it (the caller's
// `onGo`, the same move the previous/next keys make). The camera itself is never moved for the player.
//
// It decides nothing about the ranch: `rectOf(creatureId)` is the field's own readout of where a body is drawn.
import { setLabel } from "../../text/uiText.js";

// Half the key, its chevron and a gap, so the whole key stays on the page.
export const POINTER_EDGE = 40;
// A partner that steps over the edge and straight back does not flash the key.
export const POINTER_DWELL_MS = 700;
// After a tap the key steps aside while the camera eases over (380 ms) and the field redraws.
export const POINTER_SETTLE_MS = 1200;
// The key is a thing to tap, not a gauge: it holds its place on the edge while the partner strolls, and moves
// only once the partner's place along that edge has changed by this much.
export const POINTER_HOLD = 40;
// A partner the camera could not bring in (it stands under the dock at the very end of its ranch) is left alone
// until it, or the ranch under the finger, has moved this far.
const STUCK_SLACK = 48;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/**
 * Where the key goes, or null while any partner is in view (or there is none to point at).
 * `rects` are bodies in the field's own page pixels ({creatureId, x, y, width, height}); `view` is the field's
 * size and the band that is not under the status bar or the tool dock ({width, height, top, bottom}).
 * A body whose middle is on the page counts as seen: a partner at the very edge of its ranch stands half on the
 * page, and no camera move can bring it further in.
 */
export function partnerPointerTarget(rects, view) {
  const width = view?.width, height = view?.height;
  if (!(width > 2 * POINTER_EDGE) || !(height > 2 * POINTER_EDGE)) return null;
  const top = clamp(view.top ?? 0, 0, height), bottom = clamp(view.bottom ?? height, top, height);
  let best = null;
  for (const rect of rects ?? []) {
    if (!rect || !Number.isFinite(rect.x) || !Number.isFinite(rect.y)) continue;
    const cx = rect.x + (rect.width ?? 0) / 2, cy = rect.y + (rect.height ?? 0) / 2;
    if (cx >= 0 && cx <= width && cy >= top && cy <= bottom) return null;
    const distance = Math.hypot(cx - width / 2, cy - (top + bottom) / 2);
    if (!best || distance < best.distance) best = { creatureId: rect.creatureId, cx, cy, distance };
  }
  if (!best) return null;
  const side = best.cx < 0 ? "left" : best.cx > width ? "right" : best.cy < top ? "up" : "down";
  // The key keeps to the middle band, clear of the goal line above and the glance pill and Go key below.
  const bandTop = Math.max(top + POINTER_EDGE, height * 0.24);
  const bandBottom = Math.max(bandTop, Math.min(bottom - POINTER_EDGE, height * 0.62));
  const x = side === "left" ? POINTER_EDGE : side === "right" ? width - POINTER_EDGE : clamp(best.cx, POINTER_EDGE, width - POINTER_EDGE);
  const y = side === "up" ? bandTop : side === "down" ? bandBottom : clamp(best.cy, bandTop, bandBottom);
  return { creatureId: best.creatureId, side, x: Math.round(x), y: Math.round(y), bodyX: Math.round(best.cx), bodyY: Math.round(best.cy) };
}

/**
 * The key itself. `paint()` is asked on every ranch frame and on the ranch's own slow beat between frames (the
 * player's swipe moves the view without a frame), and reads the field a few times a second.
 * `portraits` is the page's action-portrait port ({set, clear}); without one the key shows the chevron alone.
 */
export function createRanchPartnerPointer({ doc = globalThis.document, onGo, portraits = null, readMs = 200 } = {}) {
  const key = doc.createElement("button");
  key.type = "button";
  key.className = "int-rh2-find";
  key.hidden = true;
  setLabel(key, "aria-label", "RANCH_FIND_PARTNER");
  const face = doc.createElement("span");
  face.className = "int-rh2-find__face";
  face.setAttribute("aria-hidden", "true");
  const arrow = doc.createElement("span");
  arrow.className = "int-rh2-find__arrow";
  arrow.setAttribute("aria-hidden", "true");
  key.append(face, arrow);

  let target = null, awaySince = null, readAt = -Infinity, lastNow = 0, facedSpecies;
  // The tap in flight ({creatureId, at}), and the partner a tap could not bring in ({creatureId, bodyX, bodyY}).
  let went = null, stuck = null;
  const hide = () => {
    target = null;
    if (!key.hidden) key.hidden = true;
    if (facedSpecies !== undefined) { portraits?.clear?.(face); facedSpecies = undefined; }
  };
  const rest = () => { awaySince = null; went = null; stuck = null; hide(); return null; };
  key.addEventListener("click", () => {
    if (!target) return;
    went = { creatureId: target.creatureId, at: lastNow };
    onGo?.(target.creatureId);
    hide();
  });

  return {
    element: key,
    /** `blocked`: something else owns the ranch (a card, a ceremony, the lesson). */
    paint({ blocked = false, residents = [], rectOf, view, now = Date.now() } = {}) {
      lastNow = now;
      if (blocked || !residents.length || typeof rectOf !== "function") return rest();
      if (now - readAt < readMs && now >= readAt) return target;
      readAt = now;
      // A ranch that is not on the page (another screen is up) has nothing to point at, and nothing to measure.
      const seen = typeof view === "function" ? view() : view;
      if (!(seen?.width > 2 * POINTER_EDGE) || !(seen?.height > 2 * POINTER_EDGE)) return rest();
      const rects = [];
      for (const resident of residents) {
        const rect = rectOf(resident.creatureId);
        // A body the field has not drawn yet says nothing either way: wait for it.
        if (!rect) return rest();
        rects.push({ creatureId: resident.creatureId, x: rect.x, y: rect.y, width: rect.width, height: rect.height });
      }
      const next = partnerPointerTarget(rects, seen);
      if (!next) return rest();
      if (went) {
        if (now - went.at < POINTER_SETTLE_MS) { hide(); return null; }
        // The camera has done what it can and that partner is still not in view: do not offer the same tap again.
        if (went.creatureId === next.creatureId) stuck = { creatureId: next.creatureId, bodyX: next.bodyX, bodyY: next.bodyY };
        went = null;
      }
      if (stuck) {
        if (stuck.creatureId === next.creatureId && Math.hypot(next.bodyX - stuck.bodyX, next.bodyY - stuck.bodyY) < STUCK_SLACK) { hide(); return null; }
        stuck = null;
      }
      if (awaySince === null) awaySince = now;
      if (now - awaySince < POINTER_DWELL_MS) { hide(); return null; }
      const held = target && target.creatureId === next.creatureId && target.side === next.side
        && Math.hypot(next.x - target.x, next.y - target.y) < POINTER_HOLD;
      target = held ? { ...next, x: target.x, y: target.y } : next;
      // The field may sit inside its frame (a wide screen keeps it at the phone's width).
      const left = `${target.x + (seen.offsetX ?? 0)}px`, top = `${target.y + (seen.offsetY ?? 0)}px`;
      if (key.style.left !== left) key.style.left = left;
      if (key.style.top !== top) key.style.top = top;
      if (key.dataset.side !== next.side) key.dataset.side = next.side;
      const species = residents.find((resident) => resident.creatureId === next.creatureId)?.speciesId ?? null;
      if (species !== facedSpecies) {
        facedSpecies = species;
        const shown = portraits?.set?.(face, species, { lazy: false }) ?? null;
        key.dataset.face = shown ? "action" : "none";
      }
      if (key.hidden) key.hidden = false;
      return target;
    },
    dispose() { rest(); key.remove(); }
  };
}
