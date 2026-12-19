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
  if (!evolution && cue.framing !== "SINGLE") return null;
  const phase = film.elapsed / cue.duration;
  const weight = evolution ? smoothStep(film.elapsed / 0.28)
    : smoothStep(phase / 0.34) * (1 - smoothStep((phase - 0.50) / 0.42));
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

export function createDataArenaCamera({ worldWidth, worldHeight, reducedMotion = false, shake = true, cover = false, artBounds = null, relayWide = false, landscapeRelay = false } = {}) {
  const hill=hillDirector(worldWidth,worldHeight,reducedMotion);
  let x = worldWidth / 2, y = worldHeight / 2, zoom = null, trauma = 0, time = 0;
  let heldEvolution = null, evolutionTail = null, areaScale = 1;
  let fitWidth = 0, fitHeight = 0, relayFit = Infinity;
  let boostScale = 1, boostTimer = 0, boostDuration = 0.45, settle = 0;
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
      if (reducedMotion || relayWide) return;
      boostScale = Math.max(boostScale, clamp(scale, 1, 1.32));
      boostDuration = Math.max(0.15, seconds);
      boostTimer = Math.max(boostTimer, boostDuration);
    },
    snap(targetX, targetY) { x = targetX; y = targetY; },
    update({ dtMs, viewport, bossCourt = false, elapsed = 0, boxes = null, encounter = null, target, velocity = { x: 0, y: 0 }, aim = null, threat = 0, opponent = null, spectator = false, lift = 0, insets = null, overview = false, performanceFocus = null, areaFrame = null, visibleHeadY = Infinity }) {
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
            relayFit = Math.max(freeW / worldWidth, freeH / worldHeight);
          }
          // Cover the viewport with the native stage. Widen only when an outer foot or head
          // needs it. Retain that wider framing when the fighters approach one another.
          const spanX = Math.abs(target.x - other.x) + 88;
          const spanY = Math.max(target.y, other.y) + 24 - topOfBodies;
          relayFit = Math.min(relayFit, (freeW - 4) / spanX, (freeH - 4) / spanY);
          // Two field tiles of escape space outside the tell.
          const fit = danger ? Math.min((freeW - 8) / (danger.right - danger.left),
            (freeH - 8) / (danger.bottom - danger.top)) / relayFit : 1;
          const desired = areaFrame ? Math.min(.89, fit) : 1;
          areaScale += (desired - areaScale) * battleFxApproach(dtMs, areaFrame ? 115 : 270);
          areaScale = Math.min(areaScale, fit);
          if (Math.abs(areaScale - 1) < 0.0002) areaScale = 1;
          zoom = relayFit * areaScale;
          if (Number.isFinite(visibleHeadY)) {
            // The revealed cel can be taller than the combat body's nominal envelope.
            // Reserve the overhead tracks in screen pixels without changing the stored wide zoom.
            const bottom = danger?.bottom ?? Math.max(target.y, other.y) + 24;
            zoom = Math.min(zoom, (freeH - 18) / Math.max(1, bottom - visibleHeadY));
            topOfBodies = Math.min(topOfBodies, visibleHeadY - 14 / zoom);
            if (danger) danger.top = Math.min(danger.top, topOfBodies);
          }
        } else {
          const laneW = worldWidth * (portraitMap ? 0.80 : 0.87) + 96;
          const laneH = worldHeight * (portraitMap ? 0.87 : 0.80) + 96;
          zoom = Math.min(dataArenaBaseZoom(viewport.width, viewport.height), freeW / laneW, freeH / laneH);
        }
        const midX = opponent ? (target.x + opponent.x) / 2 : target.x;
        const midY = opponent ? (target.y + opponent.y) / 2 : target.y;
        const drift = overview ? 0 : 0.28;
        const aimX = worldWidth / 2 + (midX - worldWidth / 2) * drift;
        const aimY = worldHeight * (portraitMap ? 0.5 : 0.60) + (midY - worldHeight * (portraitMap ? 0.5 : 0.60)) * drift;
        const k = battleFxApproach(dtMs, 310);
        x += (aimX - x) * k; y += (aimY - y) * k;
        // Clamp the smoothed centre against BOTH live bodies, even at opposite edges.
        const dx = (freeW / 2 - 2) / zoom, dy = (freeH / 2 - 2) / zoom;
        if (landscapeRelay) {
          const halfW = freeW / (2 * zoom), halfH = freeH / (2 * zoom);
          x = halfW <= worldWidth / 2 ? clamp(x, halfW, worldWidth - halfW) : worldWidth / 2;
          y = halfH <= worldHeight / 2 ? clamp(y, halfH, worldHeight - halfH) : worldHeight / 2;
        }
        x = clamp(x, Math.max(target.x, other.x) + 44 - dx, Math.min(target.x, other.x) - 44 + dx);
        const minY = Math.max(target.y, other.y) + 24 - dy;
        const maxY = topOfBodies + dy;
        y = minY <= maxY ? clamp(y, minY, maxY) : (minY + maxY) / 2;
        if (danger) {
          x = clamp(x, danger.right - dx, danger.left + dx);
          y = clamp(y, danger.bottom - dy, danger.top + dy);
        }
        time += Math.max(0, dtMs);
        trauma = Math.max(0, trauma - dtMs * 0.0016);
        const amplitude = shakeEnabled ? Math.min(2, Math.min(viewport.width, viewport.height) * 0.004) * trauma * trauma : 0;
        const ox = (viewport.width + hudLeft - hudRight) / 2 - x * zoom + amplitude * Math.sin(time * 0.047 + 1.3);
        const oy = (viewport.height + hudTop - hudBottom) / 2 - y * zoom + amplitude * Math.sin(time * 0.071 + 4.1);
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
        if (evolutionTail) {
          evolutionTail.elapsed += Math.max(0, dtMs);
          const tail = evolutionTail.weight * (1 - smoothStep(evolutionTail.elapsed / 360)) * (1 - weight);
          anchorX += evolutionTail.x * tail;
          anchorY += evolutionTail.y * tail;
          weight += tail;
          if (evolutionTail.elapsed >= 360) evolutionTail = null;
        }
        // A Journey zone keeps the whole field in view, so 1.45x of it stays small. Its films close in as far as the
        // standalone field does (cover fit, then 1.45x), set the body in the middle of the HUD-free area and keep the
        // field under the whole of that area, so a swap or a burst reads the same in both.
        const zoneFilmView = (worldX, worldY, w) => {
          const coverFit = Math.max(viewport.width / worldWidth, viewport.height / worldHeight);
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
        let totalZoom = zoom, screenX = ox, screenY = oy;
        if (weight > 0) {
          const shotView = landscapeRelay ? battleFocusViewport({ width: viewport.width, height: viewport.height,
            anchorX: ox + zoom * anchorX / weight, anchorY: oy + zoom * anchorY / weight,
            zoomQ12: 4096 * (1 + weight), share: BATTLE_PRELUDE_ZOOM_SHARE })
            : zoneFilmView(anchorX / weight, anchorY / weight, Math.min(1, weight));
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
          if (shot?.evolution) {
            heldEvolution = { cue: shot.cue, x: anchorX / weight, y: anchorY / weight, weight: weight * share };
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

// Journey size class. All distances are world pixels, silhouettes and HUD
// bounds are in screen pixels. Zoom never changes the direction of an input.
const hillShot = Object.freeze({
  near: .49, far: .248, inner: 220, outer: 690, band: 36,
  partner: 50, tree: 128, settle: 1.86, travel: .24
});

function hillDirector(worldWidth,worldHeight,reducedMotion) {
  let zoom, ox, oy, distance, previous, locked, still;
  return ({viewport,dtMs,target,opponent,encounter,overview,elapsed,boxes,trauma,time})=>{
    const {width:w,height:h}=viewport, unit=Math.min(w/844,h/390);
    const dt=Math.min(.1,dtMs/1000), b=opponent??target, shot=hillShot;
    const tell=encounter?.warning??encounter?.impact;
    const preview=encounter?.preview;
    const reset=zoom==null || previous?.w!==w || previous?.h!==h ||
      Math.hypot(previous.x-target.x,previous.y-target.y)>240 || previous.intro && !overview;
    previous={w,h,x:target.x,y:target.y,intro:overview};
    const d=Math.hypot(b.x-target.x,b.y-target.y);
    if(reset) distance=d;
    else if(!tell || preview) distance=clamp(distance,d-shot.band,d+shot.band);
    const near=1-smoothStep((distance-shot.inner)/(shot.outer-shot.inner));
    const opening=overview&&!reducedMotion ? 1-smoothStep((elapsed-.16)/(shot.settle-.16)) : 0;
    const size=unit*(1+near*.19);
    const actorH=reducedMotion ? shot.partner*unit : shot.partner*size+opening*47*unit;
    const treeH=reducedMotion ? shot.tree*unit : shot.tree*size-opening*27*unit;
    const margin=6*unit;
    let l=margin,r=w-margin,t=margin,floor=h-margin;
    for(const box of boxes??[]) {
      if(box.bar) t=Math.max(t,box.bottom+margin);
      else if(box.deck) floor=Math.min(floor,box.top-margin);
      else if((box.left+box.right)/2<w/2) l=Math.max(l,box.right+margin);
      else r=Math.min(r,box.left-margin);
    }
    const mid=(l+r)/2, horizon=(t+floor)/2;
    const width=Math.max(100*unit,r-l),height=Math.max(100*unit,floor-t);
    // Fixed composition in reduced motion, including the worst leash and
    // the high point of the health strip. No chase, reveal or trauma.
    if(reducedMotion) {
      const layout=[w,h,t,floor,...(boxes??[]).filter(box=>!box.stick).flatMap(box=>[box.left,box.right])].join('/');
      if(still?.layout===layout) return still.shot;
      const z=Math.min((width-actorH*2)/worldWidth,(height-actorH-36*unit)/worldHeight,
        (height-treeH-16*unit)/(worldHeight/2+(encounter?.leash??248)));
      still={layout,shot:frame(z,mid-worldWidth*z/2,floor-worldHeight*z-8*unit)};
      return still.shot;
    }
    // Work in screen offsets: each foot, crown and footprint vertex
    // contributes an interval of possible translations. Intersect them
    // before damping. The lead-in uses the end of the upcoming stride.
    const area=encounter?.warning??preview??encounter?.impact;
    let x0=Math.min(b.x,target.x),x1=Math.max(b.x,target.x);
    let y0=Math.min(b.y,target.y),y1=Math.max(b.y,target.y);
    for(const poly of area?.areas??[]) for(const p of poly) {
      x0=Math.min(x0,p.x);x1=Math.max(x1,p.x);
      y0=Math.min(y0,p.y);y1=Math.max(y1,p.y);
    }
    const bx=treeH*.65,px=actorH*.87,py=actorH+22*unit+Math.max(0,target.airZ??0)*(.49*unit);
    const by=treeH+8*unit, pad=10*unit;
    const ratio=(space,span)=>span>0 ? Math.max(.01,space)/span : Infinity;
    const fit=.99999*Math.min(ratio(width-2*pad,x1-x0),ratio(height-2*pad,y1-y0),
      ratio(height-by-pad,y1-b.y),ratio(height-py-pad,y1-target.y),
      ratio(width-bx-px,Math.abs(target.x-b.x)),
      ratio(width-bx-pad,Math.max(x1-b.x,b.x-x0)),
      ratio(width-px-pad,Math.max(x1-target.x,target.x-x0)));
    const close=encounter?.action==='DOWN'?1:encounter?.action==='PHASE'?0:near;
    const wanted=unit*(shot.far+(shot.near-shot.far)*close+.072*opening);
    // Draw back through WALK. Hold the lens on WARN and LAND. A change of
    // control layout, a swap or a dash to the rim can override the hold.
    if(!tell || reset || preview) locked=null;
    const prior=zoom;
    const desired=Math.min(wanted,fit);
    if(reset || overview) zoom=desired;
    else if(tell&&!preview) zoom=Math.min(locked??zoom,fit);
    else {
      const step=preview ? Math.max(shot.travel*unit,Math.abs(desired-zoom)/Math.max(dt,encounter.left-.09)) : shot.travel*unit;
      zoom+=clamp(desired-zoom,-dt*step,dt*shot.travel*unit);
      if(!preview) zoom=Math.min(zoom,fit);
    }
    if(tell&&!preview) locked=zoom;
    if (!reset && !overview) {
      // Scale around the controlled foot, not the top left of the map.
      ox+=(prior-zoom)*target.x;
      oy+=(prior-zoom)*target.y;
    }
    const lowX=l+Math.max(pad-x0*zoom,bx-b.x*zoom,px-target.x*zoom);
    const highX=r-Math.max(pad+x1*zoom,bx+b.x*zoom,px+target.x*zoom);
    const lowY=t+Math.max(pad-y0*zoom,by-b.y*zoom,py-target.y*zoom);
    const highY=floor-pad-y1*zoom;
    const smooth=(old,goal,lo,hi)=>{
      // A future footprint does not have to fit on frame one of WALK.
      if(preview && !reset && !overview) {
        const end=lo>hi ? (lo+hi)/2 : clamp(goal,lo,hi);
        const remaining=Math.max(.001,encounter.left-.09);
        const speed=Math.max(135*unit,Math.abs(end-old)/remaining);
        return old+clamp(end-old,-speed*dt,speed*dt);
      }
      const delta=goal-old;
      const next=reset||overview ? goal : tell&&!preview || Math.abs(delta)<5*unit ? old
        : old+clamp(delta*(1-Math.exp(-4*dt)),-135*unit*dt,135*unit*dt);
      return clamp(next,lo,hi);
    };
    const kick=trauma*trauma*6*unit;
    ox=smooth(ox,mid-(target.x*.52+b.x*.48)*zoom,lowX,highX);
    oy=smooth(oy,horizon+treeH*.39-(target.y*.52+b.y*.48)*zoom+opening*50*unit,lowY,highY);
    if(preview) {
      ox=clamp(ox,l+Math.max(bx-b.x*zoom,px-target.x*zoom),r-Math.max(bx+b.x*zoom,px+target.x*zoom));
      oy=clamp(oy,t+Math.max(by-b.y*zoom,py-target.y*zoom),floor-pad-Math.max(target.y,b.y)*zoom);
    }
    return frame(zoom,ox+Math.sin(time*104)*kick,oy+Math.cos(time*129)*kick);

    function frame(z,x,y) {
      return {zoom:z,x,y,unit,bodyScale:treeH/(334*z),partnerScale:actorH/(112*z),
        safe:{l,r,t,floor},centerX:(w/2-x)/z,centerY:(h/2-y)/z,halfW:w/(2*z),halfH:h/(2*z),trauma};
    }
  };
}
