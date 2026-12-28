// Data Arena -- follow camera (pure presentation maths).
//
// Reuses the battle director's exponential approach (battleFxApproach) and
// arena-edge clamp (battleFxClampCentre) instead of a second easing model.
// It never moves a body: it returns a world transform for the scene's world
// container, advanced on the one Pixi ticker's elapsed time.
//
//  * smooth follow with velocity look-ahead and a small lean toward the aim;
//  * the player is kept inside a safe inner box whatever the smoothing lag;
//  * the view is clamped to the harbor, centred when the harbor is smaller;
//  * gentle dynamic zoom: wider while threats crowd in or the guardian is up;
//  * duel framing: with an opponent given, centre between the two (biased to the
//    player) and widen just enough that both stay on screen;
//  * overview (Owner 2026-12-01, PB: 「一開始是全景」): while the round intro runs the whole arena is shown, then
//    the view eases in to the fighters over ~1.4 s instead of snapping;
//  * trauma shake for close impacts, off with reduced motion or "shake off";
//  * HUD insets (screen px covered at the top, bottom, left and right, e.g. the touch pad): the bodies are framed in the
//    free window between them; top and bottom the view may run past the art by the inset (a deck or bar covers it),
//    sideways it stops at the art (nothing covers the strip beside a side pad).

import { battleFxApproach, battleFxClampCentre } from "../battleFx/battleFxCamera.js";
import { battleFocusViewport, BATTLE_PRELUDE_ZOOM_SHARE } from "../battleFocusViewport.js";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const smoothStep = progress => {
  const t = clamp(progress, 0, 1);
  return t * t * (3 - 2 * t);
};

/** Camera-only envelope on the existing performance clock. Concurrent performers keep the two-shot. */
export function relayPerformanceShot(film) {
  if (film?.cues.length !== 1) return null;
  const cue = film.cues[0];
  // Owner 2026-12-08: a swap is held and framed like a burst (「換隻…要特寫然後暫停整場的打鬥」).
  const evolution = cue.kind === "EVOLVE" || cue.kind === "SWAP";
  // Owner 2026-12-25 (「聚焦在特定的攻擊，攻擊結束以後鏡頭恢復」): every power move gets its look at the caster while the
  // fight is held. The wide shot with the whole warning is back 0.4 s before the fight goes on, so both sides can plan.
  const weight = smoothStep(film.elapsed / (evolution ? 0.28 : 0.3))
    * (evolution ? 1 : 1 - smoothStep((film.elapsed - (cue.duration - 0.9)) / 0.5));
  // A partner's own special: from the caster over to the two of them, and close by until its blow has come.
  if (cue.show) {
    const over = smoothStep((film.elapsed - 0.95) / 0.45);
    return { x: cue.x + (cue.show.x - cue.x) * 0.5 * over, y: cue.y + (cue.show.y - cue.y) * 0.5 * over, evolution: false, weight: smoothStep(film.elapsed / 0.3), handback: over, over, cue };
  }
  // Both reveals finish half a second before the wave. Reacquire the live frame in that remaining hold.
  const handback = evolution ? smoothStep((film.elapsed - (cue.duration - .40)) / .36) : 0;
  return { x: cue.x, y: cue.y, evolution, weight, handback, cue };
}

// Fraction of the prelude transform that keeps the live subjects inside this viewport axis.
function safeAxisShare(low, high, scale, offset, extent) {
  const start = low * scale + offset, end = high * scale + offset;
  return Math.min(start < 0 ? low / (low - start) : 1, end > extent ? (extent - high) / (end - high) : 1);
}

/** Base zoom: about 1150 x 700 world px of view area, never narrower than 560 px. */
export function dataArenaBaseZoom(viewportWidth, viewportHeight) {
  const area = Math.sqrt((viewportWidth * viewportHeight) / (1150 * 700));
  return clamp(Math.min(area, viewportWidth / 560), 0.42, 1.6);
}

/**
 * Where a landscape 3v3 stands (Owner 2026-12-25: 「角色都會跑到動態島或者是不好按的位置」). As in a MOBA on a phone the
 * player's own partner leads: it stays clear of every key, of the thumb pad and of the phone's cut-out. The rival stays
 * on the free screen too and gives way when both cannot. The shot rests until one of these asks for a move, so small
 * steps do not swing it. Returns the world point that belongs in the middle of the screen.
 */
export function relayStand({ viewport, zoom, own, foe, boxes = [], safe = null, held = null, limits }) {
  const { width: w, height: h } = viewport, unit = Math.min(w / 844, h / 390), gap = 5 * unit;
  const l = Math.max(gap, safe?.left ?? 0), r = w - Math.max(gap, safe?.right ?? 0), t = Math.max(gap, safe?.top ?? 0), b = h - Math.max(gap, safe?.bottom ?? 0);
  const middle = { x: (l + r) / 2, y: h * 0.47 };
  // The own partner counts twice, so with both far apart it is the rival that nears the edge.
  const ideal = foe ? { x: (own.x * 2 + foe.x) / 3, y: (own.y * 2 + foe.y) / 3 } : own;
  const cost = (x, y) => {
    const ox = w / 2 - x * zoom, oy = h / 2 - y * zoom;
    const body = (who, out, under) => {
      const left = ox + (who.x - who.half) * zoom, right = ox + (who.x + who.half) * zoom, top = oy + (who.y - who.tall) * zoom, foot = oy + (who.y + 16) * zoom;
      let sum = out * (Math.max(0, l - left) + Math.max(0, right - r) + Math.max(0, t - top) + Math.max(0, foot - b));
      for (const box of boxes) {
        const across = Math.min(right, box.right + gap) - Math.max(left, box.left - gap), down = Math.min(foot, box.bottom + gap) - Math.max(top, box.top - gap);
        if (across > 0 && down > 0) sum += under * Math.min(across, down);
      }
      return sum / unit;
    };
    const away = Math.hypot(ox + ideal.x * zoom - middle.x, oy + ideal.y * zoom - middle.y) / unit;
    const moved = held ? Math.hypot(x - held.x, y - held.y) * zoom / unit : 0;
    return body(own, 26, 16) + (foe ? body(foe, 9, 2) : 0) + away * away * 0.0012 + moved * 0.12;
  };
  const place = (x, y) => ({ x: clamp(x, limits.left, limits.right), y: clamp(y, limits.top, limits.bottom) });
  let best = place(held?.x ?? ideal.x - (middle.x - w / 2) / zoom, held?.y ?? ideal.y - (middle.y - h / 2) / zoom), least = cost(best.x, best.y);
  const look = (cx, cy, step, reachX, reachY) => {
    for (let i = -reachX; i <= reachX; i++) for (let j = -reachY; j <= reachY; j++) {
      const at = place(cx + i * step, cy + j * step), value = cost(at.x, at.y);
      if (value < least - 1e-9) { least = value; best = at; }
    }
  };
  look(ideal.x - (middle.x - w / 2) / zoom, ideal.y - (middle.y - h / 2) / zoom, 26 * unit / zoom, 11, 6);
  for (const step of [9, 3, 1]) look(best.x, best.y, step * unit / zoom, 2, 2);
  return best;
}

/** How much larger two fighters hand to hand are drawn than two that stand apart. */
export const NEAR_SCALE = 1.45;

export function createDataArenaCamera({ worldWidth, worldHeight, reducedMotion = false, shake = true, cover = false, artBounds = null, relayWide = false, landscapeRelay = false, stage = null, bleed = null } = {}) {
  // How far the field's picture reaches past the grid (world px): the 3v3 shot may look that far beyond the border.
  const bleedX = bleed?.x ?? 0, bleedY = bleed?.y ?? 0;
  let held = null, seen = null, glide = 1, from = null;
  // The part of the field a 3v3 shows from its normal distance. The range is larger than that (Owner 2026-12-23), so
  // partners keep their size and the shot widens only for two bodies that really stand that far apart.
  const stageW = stage?.width ?? worldWidth, stageH = stage?.height ?? worldHeight;
  const hill=hillDirector(worldWidth,worldHeight,reducedMotion);
  let x = worldWidth / 2, y = worldHeight / 2, zoom = null, trauma = 0, time = 0;
  let heldEvolution = null, evolutionTail = null, areaScale = 1, near = false;
  let fitWidth = 0, fitHeight = 0, relayFit = Infinity;
  let boostScale = 1, boostTimer = 0, boostDuration = 0.45, settle = 0;
  let punchScale = 1, punchTimer = 0, punchDuration = 0.22;
  const SETTLE_SECONDS = 1.4;
  let shakeEnabled = Boolean(shake) && !reducedMotion;
  return Object.freeze({
    setShake(enabled) { shakeEnabled = Boolean(enabled) && !reducedMotion; if (!shakeEnabled) trauma = 0; },
    /** Trauma in 0..1; displacement grows with its square. */
    addTrauma(amount) { if (shakeEnabled) trauma = Math.min(1, trauma + amount); },
    /** QA observation: current shake strength (0..1). */
    getTrauma() { return trauma; },
    /** Smooth spring-like zoom focus for Ultimates, Burst Evolution, Perfect Switch and K.O. */
    focusBoost(scale = 1.22, seconds = 0.45) {
      if (relayWide || reducedMotion) return;
      boostScale = Math.max(boostScale, clamp(scale, 1, 1.32));
      boostDuration = Math.max(0.15, seconds);
      boostTimer = Math.max(boostTimer, boostDuration);
    },
    /** Brief micro-zoom punch for Counter-Hit, Whiff-Punish, Parry-Counter and Guard Break (safe in relayWide). */
    impactPunch(scale = 1.055, seconds = 0.22) {
      if (reducedMotion) return;
      punchScale = Math.max(punchScale, clamp(scale, 1, relayWide ? 1.07 : 1.14));
      punchDuration = Math.max(0.12, seconds);
      punchTimer = Math.max(punchTimer, punchDuration);
    },
    snap(targetX, targetY) { x = targetX; y = targetY; },
    update({ dtMs, viewport, bossCourt = false, elapsed = 0, boxes = null, safe = null, rise = null, encounter = null, target, velocity = { x: 0, y: 0 }, aim = null, threat = 0, opponent = null, spectator = false, lift = 0, insets = null, overview = false, performanceFocus = null, areaFrame = null, visibleHeadY = Infinity }) {
      if (bossCourt) {
        const dt=Math.min(.1,dtMs/1000);
        time+=dt;
        trauma=Math.max(0,trauma-dt*3.6);
        return hill({viewport,dtMs,target,opponent,encounter,overview,elapsed,boxes,trauma,time});
      }
      const frameHud = !landscapeRelay && insets && (relayWide || !spectator);
      const hudTop = frameHud ? clamp(insets.top ?? 0, 0, viewport.height * 0.4) : 0;
      const hudBottom = frameHud ? clamp(insets.bottom ?? 0, 0, viewport.height * 0.5) : 0;
      const hudLeft = frameHud ? clamp(insets.left ?? 0, 0, viewport.width * 0.4) : 0;
      const hudRight = frameHud ? clamp(insets.right ?? 0, 0, viewport.width * 0.4) : 0;
      if (relayWide) {
        const portraitMap = worldHeight > worldWidth;
        const freeW = landscapeRelay ? viewport.width : Math.max(1, viewport.width - hudLeft - hudRight);
        const freeH = landscapeRelay ? viewport.height : Math.max(1, viewport.height - hudTop - hudBottom);
        const other = opponent ?? target;
        let topOfBodies = Math.min(target.y - (target.airZ ?? 0) - 78, other.y - (other.airZ ?? 0) - 132) - Math.max(0, lift);
        const danger = areaFrame && {
          left: Math.min(target.x - 44, other.x - 44, areaFrame.left - 64),
          right: Math.max(target.x + 44, other.x + 44, areaFrame.right + 64),
          top: Math.min(topOfBodies, areaFrame.top - 64),
          bottom: Math.max(target.y + 24, other.y + 24, areaFrame.bottom + 64)
        };
        if (landscapeRelay) {
          if (fitWidth !== freeW || fitHeight !== freeH) {
            fitWidth = freeW;
            fitHeight = freeH;
            areaScale = 1;
            held = seen = null;
            relayFit = Math.max(freeW / stageW, freeH / stageH);
          }
          // Cover the viewport with the native stage. Widen only when an outer foot or head
          // needs it. Retain that wider framing when the fighters approach one another.
          const spanX = Math.abs(target.x - other.x) + 88;
          const spanY = Math.max(target.y, other.y) + 24 - topOfBodies;
          // Both fit between the phone's cut-out and the far edge.
          relayFit = Math.min(relayFit, (freeW - 4 - (boxes ? (safe?.left ?? 0) + (safe?.right ?? 0) : 0)) / spanX, (freeH - 4) / spanY);
          // Two field tiles of escape space outside the tell.
          const fit = danger ? Math.min((freeW - 8) / (danger.right - danger.left),
            (freeH - 8) / (danger.bottom - danger.top)) / relayFit : 9;
          // Two fighters hand to hand are shown larger (Owner 2026-12-29: 「近身對打…沒有很清楚」); a wider gap to leave than to
          // enter, and a slow approach, keep the picture calm.
          near = Boolean(opponent) && Math.hypot(target.x - other.x, target.y - other.y) < (near ? 380 : 260);
          // Larger, but never so large that a body, its number overhead or the escape space would leave the shot.
          const room = Math.min((freeW - 4 - (safe?.left ?? 0) - (safe?.right ?? 0)) / (spanX + 80), (freeH - 4) / (spanY + 60)) / relayFit;
          const desired = areaFrame ? Math.min(near ? 1.3 : .89, fit) : near ? Math.max(1, Math.min(NEAR_SCALE, room)) : 1;
          areaScale += (desired - areaScale) * battleFxApproach(dtMs, areaFrame && !near ? 115 : near ? 700 : 500);
          areaScale = Math.min(areaScale, fit);
          if (Math.abs(areaScale - 1) < 0.0002) areaScale = 1;
          // A fighter thrown or dashing out of a close-up stays in the shot while the picture widens again.
          zoom = Math.min(relayFit * areaScale, (freeW - 4 - (boxes ? (safe?.left ?? 0) + (safe?.right ?? 0) : 0)) / spanX, (freeH - 4) / spanY);
          if (Number.isFinite(visibleHeadY)) {
            // The revealed cel can be taller than the combat body's nominal envelope.
            // Reserve the overhead tracks in screen pixels without changing the stored wide zoom.
            const bottom = danger?.bottom ?? Math.max(target.y, other.y) + 24;
            zoom = Math.min(zoom, (freeH - 18) / Math.max(1, bottom - visibleHeadY));
            topOfBodies = Math.min(topOfBodies, visibleHeadY - 14 / zoom);
            if (danger) danger.top = Math.min(danger.top, topOfBodies);
          }
        } else {
          const laneW = stageW * (portraitMap ? 0.80 : 0.87) + 96;
          const laneH = stageH * (portraitMap ? 0.87 : 0.80) + 96;
          zoom = Math.min(dataArenaBaseZoom(viewport.width, viewport.height), freeW / laneW, freeH / laneH);
          if (stage) zoom = Math.min(zoom, (freeW - 4) / (Math.abs(target.x - other.x) + 88), (freeH - 4) / (Math.max(target.y, other.y) + 24 - topOfBodies));
        }
        const midX = opponent ? (target.x + opponent.x) / 2 : target.x;
        const midY = opponent ? (target.y + opponent.y) / 2 : target.y;
        const drift = overview ? 0 : 0.28;
        let aimX = worldWidth / 2 + (midX - worldWidth / 2) * drift;
        const laneY = (worldHeight - stageH) / 2 + stageH * (portraitMap ? 0.5 : 0.60);
        let aimY = laneY + (midY - laneY) * drift;
        const led = landscapeRelay && boxes;
        const span = (half, size, past) => half * 2 >= size + past * 2 ? [size / 2, size / 2] : [half - past, size + past - half];
        if (led) {
          const [left, right] = span(freeW / (2 * zoom), worldWidth, bleedX), [top, bottom] = span(freeH / (2 * zoom), worldHeight, bleedY);
          const body = (who, up) => ({ x: who.x, y: who.y, half: 40, tall: 118 + (who.airZ ?? 0) + (up ?? 0) });
          const first = !held;
          // A partner sent in stands at once at the far end: the shot travels to it instead of jumping.
          const at = [target.x, target.y, other.x, other.y], far = i => Math.hypot(at[i] - seen[i], at[i + 1] - seen[i + 1]) > 240;
          if (seen && (far(0) || far(2))) { glide = 0; from = { x, y }; }
          else glide = Math.min(1, glide + Math.max(0, dtMs) / 600);
          seen = at;
          held = relayStand({ viewport, zoom, own: body(target, rise?.own), foe: opponent ? body(opponent, rise?.foe) : null, boxes, safe, held, limits: { left, right, top, bottom } });
          aimX = held.x; aimY = held.y;
          if (first) { x = aimX; y = aimY; }
        }
        // A glide is placed anew every frame from its start, so a paused frame (dt 0) stands still.
        const k = led && glide < 1 ? 1 : battleFxApproach(dtMs, led ? 200 : 310);
        x += (aimX - x) * k; y += (aimY - y) * k;
        // Clamp the smoothed centre against BOTH live bodies, even at opposite edges.
        const dx = (freeW / 2 - 2) / zoom, dy = (freeH / 2 - 2) / zoom;
        if (landscapeRelay) {
          const halfW = freeW / (2 * zoom), halfH = freeH / (2 * zoom);
          const past = led ? [bleedX, bleedY] : [0, 0];
          x = clamp(x, ...span(halfW, worldWidth, past[0])); y = clamp(y, ...span(halfH, worldHeight, past[1]));
        }
        x = clamp(x, Math.max(target.x, other.x) + 44 - dx, Math.min(target.x, other.x) - 44 + dx);
        const minY = Math.max(target.y, other.y) + 24 - dy;
        const maxY = topOfBodies + dy;
        y = minY <= maxY ? clamp(y, minY, maxY) : (minY + maxY) / 2;
        if (danger) {
          x = clamp(x, danger.right - dx, danger.left + dx);
          y = clamp(y, danger.bottom - dy, danger.top + dy);
        }
        if (led && glide < 1) { const way = smoothStep(glide); x = from.x + (x - from.x) * way; y = from.y + (y - from.y) * way; }
        time += Math.max(0, dtMs);
        const dtSecWide = Math.max(0, dtMs) / 1000;
        if (punchTimer > 0) {
          punchTimer = Math.max(0, punchTimer - dtSecWide);
          if (punchTimer <= 0) punchScale = 1;
        }
        trauma = Math.max(0, trauma - dtMs * 0.0018);
        const amplitude = shakeEnabled ? Math.min(5.5, Math.min(viewport.width, viewport.height) * 0.009) * trauma * trauma : 0;
        const punchEnv = (punchTimer > 0 && punchScale > 1 && !performanceFocus)
          ? Math.sin(clamp(punchTimer / punchDuration, 0, 1) * Math.PI * 0.5)
          : 0;
        const liveZoom = zoom * (1 + (punchScale - 1) * punchEnv);
        const ox = (viewport.width + hudLeft - hudRight) / 2 - x * liveZoom + amplitude * Math.sin(time * 0.047 + 1.3);
        const oy = (viewport.height + hudTop - hudBottom) / 2 - y * liveZoom + amplitude * Math.sin(time * 0.071 + 4.1);
        // Like specialPrelude, compose about the caster's projected stand AFTER solving
        // the wide camera. The cinematic never feeds back into follow or the combat fit.
        // Held films close in on the standalone landscape field and on Journey zones (either orientation) alike.
        const shot = (landscapeRelay || relayWide) && !reducedMotion ? performanceFocus : null;
        let weight = shot?.weight ?? 0;
        let anchorX = (shot?.x ?? 0) * weight, anchorY = (shot?.y ?? 0) * weight;
        if (heldEvolution && heldEvolution.cue !== shot?.cue) {
          evolutionTail = { ...heldEvolution, elapsed: 0 };
          heldEvolution = null;
        }
        let afterShow = 0;
        if (evolutionTail) {
          evolutionTail.elapsed += Math.max(0, dtMs);
          const stay = evolutionTail.cue.show ? 700 : 0; // a special's blow comes 0.35 s after the hold
          const tail = evolutionTail.weight * (1 - smoothStep((evolutionTail.elapsed - stay) / 360)) * (1 - weight);
          anchorX += evolutionTail.x * tail;
          anchorY += evolutionTail.y * tail;
          weight += tail;
          if (evolutionTail.cue.show) afterShow = tail;
          if (evolutionTail.elapsed >= 360 + stay) evolutionTail = null;
        }
        // A Journey zone keeps the whole field in view, so 1.45x of it stays small. Its films close in as far as the
        // standalone field does (cover fit, then 1.45x), set the body in the middle of the HUD-free area and keep the
        // field under the whole of that area, so a swap or a burst reads the same in both.
        const zoneFilmView = (worldX, worldY, w) => {
          const coverFit = Math.max(viewport.width / stageW, viewport.height / stageH);
          const far = clamp(coverFit * (1 + BATTLE_PRELUDE_ZOOM_SHARE) / zoom, 1 + BATTLE_PRELUDE_ZOOM_SHARE, 4);
          const f = 1 + (far - 1) * w, tz = zoom * f;
          const freeL = hudLeft, freeR = viewport.width - hudRight, freeT = hudTop, freeB = viewport.height - hudBottom;
          const ax = ox + zoom * worldX, ay = oy + zoom * worldY;
          const sx = ax + ((freeL + freeR) / 2 - ax) * w, sy = ay + ((freeT + (freeB - freeT) * 0.62) - ay) * w;
          const edge = (want, span, lo, hi) => span >= hi - lo ? clamp(want, hi - span, lo) : (lo + hi - span) / 2;
          const originX = edge(sx - tz * worldX, worldWidth * tz, freeL, freeR);
          const originY = edge(sy - tz * worldY, worldHeight * tz, freeT, freeB);
          return { zoom: f, x: originX - ox * f, y: originY - oy * f };
        };
        let totalZoom = liveZoom, screenX = ox, screenY = oy;
        if (weight > 0) {
          let shotView = landscapeRelay ? battleFocusViewport({ width: viewport.width, height: viewport.height,
            anchorX: ox + zoom * anchorX / weight, anchorY: oy + zoom * anchorY / weight,
            zoomQ12: 4096 * (1 + weight), share: BATTLE_PRELUDE_ZOOM_SHARE })
            : zoneFilmView(anchorX / weight, anchorY / weight, Math.min(1, weight));
          const power = shot?.cue.kind === "POWER";
          if (landscapeRelay && (power || afterShow > 0)) {
            // The move's banner crosses the upper half: the caster stands clear below it, between pad and keys.
            // After an own special's hold the same place is kept until its blow, then let go with the rest of the shot.
            const part = power ? weight : afterShow;
            shotView = { ...shotView, x: shotView.x + (viewport.width * 0.44 - shotView.anchorX) * part,
              y: shotView.y + (viewport.height * (0.8 - 0.2 * (power ? shot.over ?? 0 : 1)) - shotView.anchorY) * part };
          }
          let share = 1;
          const handback = shot?.handback ?? 1;
          if (handback > 0) {
            // The wide view already fits both bodies. Keep a little breathing room before
            // returning control, even on an empty field; also protect any active tell.
            const pad = 12 / zoom;
            const bounds = danger ?? {
              left: Math.min(target.x, other.x) - 44 - pad, right: Math.max(target.x, other.x) + 44 + pad,
              top: topOfBodies - pad, bottom: Math.max(target.y, other.y) + 24 + pad
            };
            const safe = clamp(Math.min(
              safeAxisShare(ox + zoom * bounds.left, ox + zoom * bounds.right, shotView.zoom, shotView.x, viewport.width),
              safeAxisShare(oy + zoom * bounds.top, oy + zoom * bounds.bottom, shotView.zoom, shotView.y, viewport.height)
            ), 0, 1);
            share -= (1 - safe) * handback;
          }
          const scale = 1 + (shotView.zoom - 1) * share;
          totalZoom *= scale;
          screenX = ox * scale + shotView.x * share;
          screenY = oy * scale + shotView.y * share;
          if (shot?.evolution || shot?.cue.show) {
            heldEvolution = { cue: shot.cue, x: anchorX / weight, y: anchorY / weight, weight: shot.cue.show ? weight : weight * share };
          }
        }
        return { zoom: totalZoom, x: screenX, y: screenY, centerX: (viewport.width / 2 - screenX) / totalZoom,
          centerY: (viewport.height / 2 - screenY) / totalZoom, halfW: viewport.width / (2 * totalZoom),
          halfH: viewport.height / (2 * totalZoom), trauma };
      }
      const banded = hudTop + hudBottom + hudLeft + hudRight > 0;
      const dtSec = Math.max(0, dtMs) / 1000;
      time += Math.max(0, dtMs);
      if (boostTimer > 0) {
        boostTimer = Math.max(0, boostTimer - dtSec);
        if (boostTimer <= 0) boostScale = 1;
      }
      if (punchTimer > 0) {
        punchTimer = Math.max(0, punchTimer - dtSec);
        if (punchTimer <= 0) punchScale = 1;
      }
      const base = dataArenaBaseZoom(viewport.width, viewport.height);
      let wanted = base * (1 - 0.14 * clamp(threat, 0, 1)) * (spectator ? 0.88 : 1);
      let focusX = target.x, focusY = target.y - clamp(lift, 0, 260) * 0.52;
      if (opponent) {
        // HUD chrome takes ~150 px at the top and ~90 px at the bottom; leave room for both bodies.
        const dx = Math.abs(opponent.x - target.x), dy = Math.abs(opponent.y - target.y);
        const padX = spectator ? 440 : 320, padY = spectator ? 320 : 240;
        const fit = Math.min((banded ? Math.max(160, viewport.width - hudLeft - hudRight) : viewport.width) / (dx + padX), (banded ? Math.max(120, viewport.height - hudTop - hudBottom - 40) : viewport.height - (spectator ? 190 : 250)) / (dy + padY));
        wanted = clamp(Math.min(wanted, fit), Math.max(0.42, base * 0.42), wanted);
        // Centre the pair in the band between the top HUD (rival bar) and the bottom kit bar.
        const z = zoom ?? wanted;
        const bias = spectator ? 0.5 : 0.42;
        const yOff = spectator ? 30 : 55;
        focusX = target.x + (opponent.x - target.x) * bias; focusY = target.y + (opponent.y - target.y) * bias - yOff / z - clamp(lift, 0, 260) * 0.52; // tall sprites (the champion) clear the rival bar
        // With HUD insets the centre of the free band replaces the fixed offset.
        if (banded) { focusY += (yOff + (hudBottom - hudTop) / 2) / z; focusX += ((hudRight - hudLeft) / 2) / z; }
      } else if (banded) { focusY += ((hudBottom - hudTop) / 2) / (zoom ?? wanted); focusX += ((hudRight - hudLeft) / 2) / (zoom ?? wanted); }
      if (boostTimer > 0 && boostScale > 1) {
        const env = Math.sin(clamp(boostTimer / boostDuration, 0, 1) * Math.PI * 0.5);
        wanted *= 1 + (boostScale - 1) * env;
      }
      if (punchTimer > 0 && punchScale > 1) {
        const env = Math.sin(clamp(punchTimer / punchDuration, 0, 1) * Math.PI * 0.5);
        wanted *= 1 + (punchScale - 1) * env;
      }
      if (overview) {
        // The whole arena in the free band (no wider than the art can fill when the view must be covered).
        const art = artBounds ?? { x: 0, y: 0, width: worldWidth, height: worldHeight };
        const bandW = Math.max(160, viewport.width - hudLeft - hudRight), bandH = Math.max(120, viewport.height - hudTop - hudBottom);
        wanted = Math.min(bandW / art.width, bandH / art.height);
        focusX = art.x + art.width / 2 + ((hudRight - hudLeft) / 2) / wanted;
        focusY = art.y + art.height / 2 + ((hudBottom - hudTop) / 2) / wanted;
        settle = SETTLE_SECONDS;
      } else if (settle > 0) settle = Math.max(0, settle - dtSec);
      const easing = settle > 0 && !overview;
      if(cover)wanted=Math.max(wanted,viewport.width/worldWidth,viewport.height/worldHeight);
      if (zoom === null) zoom = wanted;
      else zoom += (wanted - zoom) * battleFxApproach(dtMs, reducedMotion ? 1400 : easing ? 900 : (boostTimer > 0 ? 220 : 520));
      if(cover)zoom=Math.max(zoom,viewport.width/worldWidth,viewport.height/worldHeight);
      const look = (reducedMotion ? 0.18 : 0.34) * (spectator ? 0.2 : opponent ? 0.45 : 1);
      let lx = clamp(velocity.x * look, -170, 170), ly = clamp(velocity.y * look, -130, 130);
      if (aim && !spectator) {
        const aimWeight = opponent ? 0.08 : 0.16;
        lx += clamp((aim.x - target.x) * aimWeight, -110, 110);
        ly += clamp((aim.y - target.y) * aimWeight, -90, 90);
      }
      const k = battleFxApproach(dtMs, reducedMotion ? 260 : overview || easing ? 420 : 140);
      if (overview) { lx = ly = 0; }
      x += (focusX + lx - x) * k; y += (focusY + ly - y) * k;
      const halfW = viewport.width / (2 * zoom), halfH = viewport.height / (2 * zoom);
      // Keep the player well inside the frame even when the follow lags a dash (spectator frames both sides neutrally).
      if ((!spectator || !opponent) && !overview && !easing) {
        const boxW = halfW * 0.62, boxH = halfH * 0.58;
        x = clamp(x, target.x - boxW, target.x + boxW); y = clamp(y, target.y - boxH, target.y + boxH);
      }
      const placed = battleFxClampCentre({ cx: x, cy: y, halfW, halfH, art: artBounds ?? { x: 0, y: 0, width: worldWidth, height: worldHeight },
        ...(banded ? { over: { left: 0, right: 0, top: hudTop / zoom, bottom: hudBottom / zoom } } : {}) });
      x = placed.x; y = placed.y;
      // In a duel the bottom kit bar must never cover the player at the arena's south
      // edge: past the floor clamp, nudge the view down just enough (at most the bar).
      if (opponent && !cover && !spectator && !banded) y = Math.min(placed.y + 110 / zoom, Math.max(y, target.y - (halfH - 110 / zoom)));
      trauma = Math.max(0, trauma - (dtMs / 1000) * 1.6);
      const amplitude = shakeEnabled ? Math.min(viewport.width, viewport.height) * 0.018 * trauma * trauma : 0;
      const sx = amplitude * Math.sin(time * 0.047 + 1.3), sy = amplitude * Math.sin(time * 0.071 + 4.1);
      return Object.freeze({ zoom, x: viewport.width / 2 - zoom * x + sx, y: viewport.height / 2 - zoom * y + sy,
        centerX: x, centerY: y, halfW, halfH, trauma });
    }
  });
}

// A gatekeeper's hill is wider than a 3v3 field, so this camera travels over it. It stands at
// the 3v3 distance and never moves nearer or farther: a body keeps one size for the whole fight.
const FIELD_3V3 = Object.freeze({ width: 52 * 32, height: 34 * 32 });
/** Standing height of a gatekeeper in world px; a partner stands about 50-60 px tall. */
export const GATEKEEPER_HEIGHT = 256;

function hillDirector(worldWidth, worldHeight, reducedMotion) {
  let ox, oy, previous;
  return ({ viewport, dtMs, target, opponent, encounter, overview, elapsed, boxes, trauma, time }) => {
    const { width: w, height: h } = viewport, unit = Math.min(w / 844, h / 390);
    const zoom = Math.max(w / FIELD_3V3.width, h / FIELD_3V3.height);
    const dt = Math.min(.1, dtMs / 1000), boss = opponent ?? target;
    const reset = !previous || previous.w !== w || previous.h !== h || Math.hypot(previous.x - target.x, previous.y - target.y) > 240;
    previous = { w, h, x: target.x, y: target.y };
    // The part of the screen no button covers.
    const margin = 6 * unit;
    let l = margin, r = w - margin, t = margin, floor = h - margin;
    for (const box of boxes ?? []) {
      if (box.bar) t = Math.max(t, box.bottom + margin);
      else if (box.deck) floor = Math.min(floor, box.top - margin);
      else if ((box.left + box.right) / 2 < w / 2) l = Math.max(l, box.right + margin);
      else r = Math.min(r, box.left - margin);
    }
    // Where the world's origin may stand so that a body, crown to feet, is in the free part.
    const hold = (body, half, tall) => [l + (half - body.x) * zoom, r - (half + body.x) * zoom,
      t + (tall - body.y) * zoom, floor - (14 + body.y) * zoom];
    const inside = (value, lo, hi) => lo > hi ? (lo + hi) / 2 : clamp(value, lo, hi);
    // Both bodies in the middle. When the hill is too wide for both, the partner stays.
    const guard = hold(boss, 96, GATEKEEPER_HEIGHT), own = hold(target, 64, 96 + Math.max(0, target.airZ ?? 0));
    let gx = (l + r) / 2 - (target.x + boss.x) / 2 * zoom, gy = (t + floor) / 2 - (target.y + boss.y - GATEKEEPER_HEIGHT * .5) / 2 * zoom;
    gx = inside(inside(gx, guard[0], guard[1]), own[0], own[1]);
    gy = inside(inside(gy, guard[2], guard[3]), own[2], own[3]);
    // The first look is the gatekeeper's, then the shot travels down to the partner.
    const opening = overview && !reducedMotion ? 1 - smoothStep((elapsed - .35) / 1.35) : 0;
    if (opening > 0) {
      gx += ((l + r) / 2 - boss.x * zoom - gx) * opening;
      gy += ((t + floor) / 2 - (boss.y - GATEKEEPER_HEIGHT * .5) * zoom - gy) * opening;
    }
    if (reset || overview) { ox = gx; oy = gy; }
    else {
      // Stand still under a blow so its edge can be read; follow only a partner who leaves the shot.
      const k = encounter?.warning || encounter?.impact ? 0 : battleFxApproach(dtMs, 310);
      ox = inside(ox + (gx - ox) * k, own[0], own[1]);
      oy = inside(oy + (gy - oy) * k, own[2], own[3]);
    }
    const kick = trauma * trauma * 6 * unit;
    const x = ox + Math.sin(time * 104) * kick, y = oy + Math.cos(time * 129) * kick;
    return { zoom, x, y, unit, safe: { l, r, t, floor }, centerX: (w / 2 - x) / zoom, centerY: (h / 2 - y) / zoom,
      halfW: w / (2 * zoom), halfH: h / (2 * zoom), trauma };
  };
}
