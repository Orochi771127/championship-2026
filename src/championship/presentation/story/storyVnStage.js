// Story mode stage (OWNER_APPROVED_ADAPTATION 2026-11-11): the picture half of
// the half-body visual novel. A painted side-view scene plate, the story's
// partners standing on its ground line and playing their own animation cells
// (spriteMotionPlayer.js: idle, walk, attack, hit, cheer), floating name tags
// the overwrite glitch rewrites, emote bubbles, and dialogue portraits driven by the same motion library.
//
// The short strike canvas shares the actor plane. All scene timelines are local.
import { createStageClock, createStrike } from "./storyVnFx.js";
import { STORY_HEIGHTS, storyBody, storyPositions, storyZoom } from "./storyVnSizing.js";
import { createBusts } from "./storyVnBusts.js";
import { createStoryProps } from "./storyVnObjects.js";
import { STORY_VN_STILLS } from "../../data/storyVnProps.js";
import { createNameSignal } from "./storyVnKnock.js";
import { createStoryCamera, createAtmosphere } from "./storyVnCamera.js";
import { performGesture, resolveAction, STORY_SEQUENCES } from "./storyVnCast.js";
import { createSpriteMotion, loadShowcaseMotion, showcaseMotionAvailable, showcaseSpeciesId } from "../juicy/spriteMotionPlayer.js";
import { storyVnBackground } from "../../data/storyVnCampaign.js";
import { storyVnExpression } from "../../data/storyVnExpressions.js";
import { AI_CHAN_PORTRAITS, resolveGuideAppearance } from "../aiChanGuide.js";

const WALK_SPEED = Object.freeze({ light: 0.32, heavy: 0.2, boss: 0.16 }); // stage widths per second
/** Where the ground line sits in the scene box (fraction of its height). */
export const STORY_VN_GROUND_IN_BOX = 0.9;

export const STORY_VN_BUBBLE_GLYPHS = Object.freeze({
  "!": '<path d="M10 3h4l-1 11h-2L10 3zm1 13h2v3h-2z" fill="currentColor"/>',
  "?": '<path d="M8 7a4 4 0 1 1 6 3.4c-1 .6-1 1.1-1 2.6h-2c0-2.1.1-2.9 1.4-3.8A2 2 0 1 0 10 7H8zm3 8h2v3h-2z" fill="currentColor"/>',
  "...": '<path d="M5 11h3v3H5zm5.5 0h3v3h-3zm5.5 0h3v3h-3z" fill="currentColor"/>',
  heart: '<path d="M12 20s-7-4.4-7-9.6C5 7.6 7 6 9 6c1.4 0 2.4.7 3 1.7C12.6 6.7 13.6 6 15 6c2 0 4 1.6 4 4.4C19 15.6 12 20 12 20z" fill="currentColor"/>',
  note: '<path d="M10 4v10.2A3 3 0 1 0 12 17V8l6-1.6v5.8A3 3 0 1 0 20 15V3l-10 1z" fill="currentColor"/>',
  sad: '<path d="M12 4c2.6 3.6 4.5 6.4 4.5 9a4.5 4.5 0 0 1-9 0c0-2.6 1.9-5.4 4.5-9z" fill="currentColor"/>',
  spark: '<path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z" fill="currentColor"/>',
  anger: '<path d="M4 9l4-1-1-4 3 3 2-3 1 4 4-1-3 3 4 2-4 1 1 4-3-3-2 3-1-4-4 1 3-3z" fill="currentColor"/>'
});

const NAVI_SVG = `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false" class="cm-vn-bust__navi"><g fill="none" stroke="#7ff3dc" stroke-width="3" stroke-linecap="round"><path d="M48 8 L82 28 L82 66 L48 88 L14 66 L14 28 Z"/><path d="M48 24 L66 34 L66 56 L48 68 L30 56 L30 34 Z" opacity=".7"/></g><circle cx="48" cy="46" r="8" fill="#7ff3dc"/><path d="M36 60 Q48 70 60 60" stroke="#eaf5f2" stroke-width="3" fill="none" stroke-linecap="round"/><g fill="#56e3c2" opacity=".85"><rect x="22" y="14" width="4" height="4"/><rect x="70" y="78" width="4" height="4"/><rect x="10" y="46" width="3" height="3"/><rect x="84" y="40" width="3" height="3"/></g></svg>`;

function el(doc, tag, className, html) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

// ---- motion loading -----------------------------------------------------------
// Keep fetched metadata local to the chapter. The browser caches atlas bytes.
export function loadStoryVnMotion(speciesIndex, { href = globalThis.location?.href, fetchImpl, signal, detail = true } = {}) {
  const speciesId = showcaseSpeciesId(speciesIndex);
  if (!speciesId || !showcaseMotionAvailable(speciesId, href)) return Promise.reject(new Error("STORY_VN_MOTION_UNAVAILABLE"));
  return loadShowcaseMotion(speciesId, { baseUrl: href, sequences: detail ? STORY_SEQUENCES : [0], detail, signal, fetchImpl });
}

/**
 * Where a bust's art sits in its frame: the head square of the hero art is
 * placed at (0.5, headY) of the frame, `headSpan` frame widths across, and the
 * art is mirrored so the head turns toward the middle of the screen.
 */
export function storyVnBustLayout(portrait, { frameWidth, frameHeight, side = "left", headY = 0.3, headSpan = 0.44, faceRight = null } = {}) {
  if (!portrait?.width || !portrait?.height || !frameWidth || !frameHeight) return null;
  const face = Array.isArray(portrait.face) && portrait.face[2] > 0 ? portrait.face
    : [portrait.width * 0.5, portrait.height * 0.32, Math.min(portrait.width, portrait.height) * 0.42];
  // The art fills at least 68 % of the frame's height (a short figure or a cropped expression must
  // still reach down behind the dialogue box), but never grows past 1.35 frame widths.
  const scale = Math.min(Math.max((frameWidth * headSpan) / face[2], (frameHeight * 0.68) / portrait.height), (frameWidth * 1.35) / portrait.width);
  const right = faceRight ?? face[0] / portrait.width >= 0.5;
  // A left bust looks right (into the screen), a right bust looks left.
  const mirror = side === "left" ? !right : right;
  const cx = mirror ? portrait.width - face[0] : face[0];
  return Object.freeze({
    scale, mirror,
    width: portrait.width * scale, height: portrait.height * scale,
    left: frameWidth * 0.5 - cx * scale,
    // Head at headY, unless that leaves the art's bottom edge (a crop line) above the frame's foot:
    // then the art stands on the foot, slightly past it, where the dialogue box covers it.
    top: Math.max(frameHeight * headY - face[1] * scale, frameHeight - portrait.height * scale + 8)
  });
}

/** Ai-chan's approved idle portrait in a form, shaped like a hero portrait (face = [cx, cy, size]). */
export function guidePortrait(form) {
  const art = AI_CHAN_PORTRAITS[resolveGuideAppearance(form)];
  return Object.freeze({ src: art.src, width: art.width, height: art.height, face: [art.face.cx, art.face.cy, art.face.size] });
}

/** Cover by default. A frameTop protects a landmark above the actors in short, wide windows. */
export function storyVnPlateLayout({ naturalWidth, naturalHeight, ground = 0.78, focus = 0.5, frameTop }, { width, height, groundInBox = STORY_VN_GROUND_IN_BOX }) {
  if (!naturalWidth || !naturalHeight || !width || !height) return null;
  const maxScale = frameTop == null ? Infinity : height * groundInBox / ((ground - frameTop) * naturalHeight);
  const scale = Math.max(Math.min(width / naturalWidth, maxScale), height / naturalHeight);
  const w = naturalWidth * scale, h = naturalHeight * scale;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const left = w < width ? (width - w) / 2 : clamp(width * 0.5 - focus * w, width - w, 0);
  const top = clamp(height * groundInBox - ground * h, height - h, 0);
  return Object.freeze({ scale, width: w, height: h, left, top, groundY: top + ground * h });
}

export function createStoryVnStage({
  host, doc = host?.ownerDocument ?? globalThis.document, reducedMotion = false,
  loadMotion = loadStoryVnMotion, expressionOf = storyVnExpression, motionPlates = true,
  timeline = null, audio = {}, locale = "zh-Hant", timeScale = 1, stills = {}
} = {}) {
  if (!host) throw new TypeError("STORY_VN_STAGE_HOST");
  reducedMotion ||= !motionPlates;
  const motionOk = !reducedMotion;
  timeScale = timeScale === .25 ? .25 : 1;
  const clock = timeline ?? createStageClock(doc, timeScale);
  const { after: setTimer, cancel: clearTimer } = clock;
  const loading = new AbortController(), motions = new Map();
  // Living plates: a looping 2.5D parallax clip over its still (the still shows until the clip
  // plays, and alone under reduced motion or the saver tier).
  const playClips = motionOk && motionPlates;
  const scene = el(doc, "div", "cm-vn-scene");
  scene.setAttribute("aria-hidden", "true");
  const makeSlot = () => {
    const slot = el(doc, "div", "cm-vn-scene__plate"); slot.dataset.on = "false";
    const img = el(doc, "img", "cm-vn-scene__still"); img.alt = ""; img.decoding = "async"; img.draggable = false;
    const video = el(doc, "video", "cm-vn-scene__clip");
    video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true; video.preload = "auto";
    for (const flag of ["muted", "playsinline", "loop", "disablepictureinpicture"]) video.setAttribute(flag, "");
    video.dataset.live = "false";
    video.addEventListener("playing", () => { video.dataset.live = "true"; });
    slot.append(img, video);
    return { slot, img, video };
  };
  const plates = [makeSlot(), makeSlot()];
  const ambient = el(doc, "div", "cm-vn-ambient");
  for (let i = 0; i < (reducedMotion ? 0 : 18); i++) { const mote = el(doc, "i", "cm-vn-ambient__mote"); mote.style.setProperty("--i", String(i)); ambient.append(mote); }
  const shade = el(doc, "div", "cm-vn-scene__shade");
  const ground = el(doc, "div", "cm-vn-scene__ground");
  const fx = el(doc, "div", "cm-vn-fx", '<i class="cm-vn-fx__noise"></i><i class="cm-vn-fx__scan"></i><i class="cm-vn-fx__flash"></i><i class="cm-vn-fx__glow"></i>');
  const taps = el(doc, "div", "cm-vn-taps");
  const far = el(doc, "div", "cm-vn-far"), near = el(doc, "div", "cm-vn-near");
  const canvas = el(doc, "canvas", "cm-vn-strike");
  canvas.hidden = true;
  far.append(...plates.map(plate => plate.slot), ambient, shade);
  near.append(ground, canvas);
  scene.append(far, near, fx, taps);
  const busts = { left: el(doc, "figure", "cm-vn-bust"), right: el(doc, "figure", "cm-vn-bust") };
  for (const [side, figure] of Object.entries(busts)) { figure.dataset.side = side; figure.hidden = true; figure.setAttribute("aria-hidden", "true"); }
  host.append(scene, busts.left, busts.right);

  const actors = new Map(), sizing = new Map();
  let zoom = 3, count = 1;
  const ratioOf = species => sizing.get(species)?.ratio ?? storyBody(species).ratio;
  const portraits = createBusts({ doc, busts, clock, reduced: reducedMotion, actors, ratioOf, expressionOf,
    guidePortrait, appearance: resolveGuideAppearance, navi: NAVI_SVG });
  const props = createStoryProps({ host, clock, actors, audio, reduced: reducedMotion,
    plate: () => plates[plateIndex].slot, scenery: () => plateSpec?.props });
  const setBust = portraits.set;
  clock.onFrame(delta => {
    for (const actor of actors.values()) {
      if (actor.frozen || !actor.cells?.length) continue;
      actor.time += delta;
      if (actor.wrap.dataset.covered === "true") continue;
      const frame = Math.floor(actor.time / (1000/60));
      if (frame === actor.frame) continue;
      actor.frame = frame;
      for (const cell of actor.cells) cell.currentTime = actor.time;
    }
  });
  const timers = new Set();
  let disposed = false, plateIndex = 0, plateSpec = null, plateLayout = null, groundY = null, speakingKey = null;
  const later = (fn, ms) => { const t = setTimer(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  const wait = (ms, instant) => clock.play(instant || disposed ? 0 : ms);
  let geometry = { w: 390, h: 560, groundY: 448 };
  const size = () => geometry;
  const camera = createStoryCamera({ clock, far, near, size, actors, motion: motionOk });
  const atmosphere = createAtmosphere({ clock, host, scene, near, far, reduced: reducedMotion, audio, plateOf: storyVnBackground });
  const names = createNameSignal({ host, clock, reduced: reducedMotion, audio, locale });
  const blows = createStrike({ canvas, clock, size, actors, play, face: setFacing, audio, reduced: reducedMotion });
  let releaseImage = null, beatSerial = 0;
  function finishBeat() {
    beatSerial++;
    const active = clock.finish() || Boolean(releaseImage);
    releaseImage?.();
    for (const actor of actors.values()) for (const anim of actor.runs) anim.finish();
    return active;
  }
  function updateGeometry() {
    geometry = { ...box(), groundY };
    for (const actor of actors.values()) { if (actor.lift) elevate(actor, actor.lift); hangRig(actor); }
    camera.layout(); blows.resize();
  }
  const resizer = typeof globalThis.ResizeObserver === "function" ? new globalThis.ResizeObserver(() => { if (!disposed) relayout(); }) : null;
  resizer?.observe(scene);

  function box() { return { w: Math.max(240, scene.clientWidth || host.clientWidth || 390), h: Math.max(200, scene.clientHeight || host.clientHeight || 560) }; }
  function placePlate(plate) {
    const { w, h } = box();
    const layout = plateSpec && storyVnPlateLayout({ ...plateSpec, naturalWidth: plate.img.naturalWidth, naturalHeight: plate.img.naturalHeight }, { width: w, height: h });
    plateLayout = layout;
    plate.slot.classList.toggle("cm-vn-scene__plate--wide", Boolean(layout && layout.width < w - 1));
    if (!layout) { plate.slot.removeAttribute("style"); groundY = h * STORY_VN_GROUND_IN_BOX; }
    else {
      Object.assign(plate.slot.style, { width: `${Math.round(layout.width)}px`, height: `${Math.round(layout.height)}px`, transform: `translate(${Math.round(layout.left)}px, ${Math.round(layout.top)}px)` });
      groundY = layout.groundY;
    }
    ground.style.transform = `translateY(${Math.round(groundY)}px)`;
  }
  let placeTap = null;
  function relayout() {
    const live = plates[plateIndex];
    if (live?.slot.dataset.on === "true") placePlate(live); else groundY = box().h * STORY_VN_GROUND_IN_BOX;
    updateGeometry();
    zoom = storyZoom(sizing.values(), count, geometry);
    for (const actor of actors.values()) {
      placeActor(actor);
      if (!actor.sprite) {
        actor.bodyHeight = actor.species == null ? portraitHeight(actor.spec) : (sizing.get(actor.species)?.height ?? 16) * zoom;
        actor.radius = actor.bodyHeight*.42;
        actor.wrap.style.setProperty("--head", actor.bodyHeight + 8 + "px");
        if (actor.body.firstElementChild) actor.body.firstElementChild.style.height = actor.bodyHeight + "px";
      }
      if (actor.sprite && !actor.runs.size) {
        const scale = zoom / actor.metrics.density;
        const factor = scale / actor.sprite.scale;
        actor.body.style.scale = String(factor);
        measureActor(actor);
        actor.wrap.style.setProperty("--head", Math.round(actor.bodyHeight + 8) + "px");
      }
    }
    distribute();
    if (ground.dataset.detail) ground.dispatchEvent(new Event("vn-relayout"));
    placeTap?.();
    for (const side of ["left", "right"]) portraits.layout(side);
  }

  // ---- plates ----
  // One set of flakes travels between the train plate and its two inserts.
  // Each pane clips its own drift, even during camera moves and rotation.
  let snow, stopSnow;
  function clearSnow() {
    stopSnow?.(); stopSnow = null;
    snow?.remove(); snow = null;
  }
  function windowSnow(slot) {
    snow = el(doc, "div", "cm-vn-window-snow");
    slot.append(snow);
    const flakes = [];
    for (const count of [3, 9, 6]) {
      const pane = el(doc, "div", "cm-vn-window-snow__pane");
      snow.append(pane);
      for (let i = 0; i < count; i++) {
        const flake = el(doc, "i", "cm-vn-window-snow__flake");
        flake.style.left = (i + .5) * 100 / count + "%";
        pane.append(flake);
        flakes.push(flake);
      }
    }
    let elapsed = 0;
    function drift(dt) {
      elapsed += dt;
      flakes.forEach((flake, i) => {
        const t = (elapsed / (1750 + i % 5 * 310) + i * .618) % 1;
        flake.style.transform = `translate(${12 - 24*t + 3*Math.sin(6*t+i)}%, ${105*t-4}%)`;
      });
    }
    drift(0);
    if (motionOk) stopSnow = clock.onFrame(drift);
  }
  async function setPlate(id, { cut = "fade", instant = false, view } = {}) {
    const spec = storyVnBackground(id, view);
    const serial = beatSerial;
    if (!spec || disposed) return;
    const next = plates[1 - plateIndex], prev = plates[plateIndex];
    plateSpec = spec;
    camera.set("wide", null, 0);
    atmosphere.clear(); portraits.reset(); props.clear();
    atmosphere.weather(spec.weather ?? "none"); atmosphere.crowd("gone", true);
    scene.dataset.plate = id;
    scene.dataset.ambient = spec.ambient ?? "none";
    scene.classList.toggle("cm-vn-scene--still", !spec.motion && Boolean(spec.ambient));
    // Phones upright show a blurred copy of the scene behind the bust band (ui/storyVn.css).
    // Absolute: a relative url() in a custom property would resolve against the stylesheet's folder.
    const backdrop = `url("${new URL(spec.src, doc.baseURI ?? globalThis.location?.href).href}")`;
    host.style?.setProperty?.("--vn-backdrop", backdrop);
    host.style?.setProperty?.("--vn-ground", String(spec.ground ?? 0.8));
    // Keep each side fill paired with its own image throughout the crossfade.
    next.slot.style.setProperty("--vn-backdrop", backdrop);
    await new Promise(resolve => {
      let done = false; const finish = () => { if (!done) { done = true; resolve(); } };
      releaseImage = finish;
      next.img.onload = () => {
        next.img.hidden = false;
        if (!disposed && plates[plateIndex] === next) relayout();
        finish();
      };
      next.img.onerror = () => { next.img.hidden = true; finish(); };
      next.img.src = spec.src;
      if (next.img.complete && next.img.naturalWidth) finish();
      later(finish, 360);
    });
    if (disposed) return;
    releaseImage = null;
    instant ||= serial !== beatSerial;
    placePlate(next); updateGeometry();
    clearSnow();
    if (spec.windowSnow) windowSnow(next.slot);
    zoom = storyZoom(sizing.values(), count, geometry);
    next.video.dataset.live = "false";
    // A skip can reuse the sea slot before the previous clip's delayed cleanup.
    if (!spec.motion && next.video.hasAttribute("src")) {
      next.video.pause();
      next.video.removeAttribute("src");
      next.video.load();
    }
    if (playClips && spec.motion && !instant) {
      next.video.src = spec.motion;
      try { next.video.play()?.catch?.(() => {}); } catch { /* autoplay refused: the still stays */ }
    }
    if (!instant && motionOk && cut === "glitch") { scene.dataset.cut = "glitch"; await wait(240); }
    next.slot.dataset.on = "true"; prev.slot.dataset.on = "false";
    plateIndex = 1 - plateIndex;
    // The old clip stops once its fade is over and lets go of its file.
    later(() => {
      if (prev.slot.dataset.on !== "false") return;
      try { prev.video.pause(); } catch { /* gone */ }
      prev.video.removeAttribute("src"); prev.video.dataset.live = "false";
      try { prev.video.load(); } catch { /* gone */ }
    }, 700);
    if (scene.dataset.cut) later(() => { delete scene.dataset.cut; }, 360);
  }

  // ---- actors ----
  function xPx(x) { return geometry.w * x; }
  // Actors live in the ground layer (already moved down to the ground line): only x moves.
  function placeActor(actor, x = actor.x) {
    actor.wrap.style.transform = `translate(${Math.round(xPx(x))}px, 0px)`;
  }
  function portraitHeight(spec) {
    return Math.min(155, geometry.h*.35, geometry.w*.19);
  }
  function distribute() {
    for (const [actor,x] of storyPositions(actors.values(), geometry.w, geometry.h)) {
      if (actor.runs.size) continue;
      if (actor.x !== x) {
        actor.x = x;
        placeActor(actor);
      }
      camera.trim(actor);
    }
  }
  function measureActor(actor) {
    const { height, ratio, density, offset } = actor.metrics;
    actor.bodyHeight = height * zoom;
    actor.ratio = ratio;
    const idle = actor.motion.sequences.get(0);
    actor.radius = offset ? (actor.metrics.half ?? 7)*zoom : Math.max(...idle.map(f => Math.max(-f.ox, f.ox+f.w))) * zoom / density;
    actor.wrap.style.setProperty("--footprint", Math.max(20, actor.radius*1.6) + "px");
    actor.wrap.style.setProperty("--tag-width", Math.min(106, geometry.w/count-4) + "px");
    actor.wrap.dataset.small = String(ratio < .8);
    actor.wrap.dataset.ratio = String(ratio);
    if (offset) actor.body.style.translate = offset.x*zoom + "px " + (offset.y-1)*zoom + "px";
  }
  function request(species) {
    if (!motions.has(species)) motions.set(species, Promise.resolve().then(async () => {
      const signal = loading.signal;
      const motion = await loadMotion(species, { signal });
      if (!motion) return null;
      const ranch = motion.reviewed && !Object.hasOwn(STORY_HEIGHTS,species)
        ? await loadMotion(species, { signal, detail: false }).catch(() => motion) : motion;
      return { motion, metrics: storyBody(species, motion, ranch) };
    }).catch(() => null));
    return motions.get(species);
  }
  async function frameCast(roster, peak) {
    // Only metadata, no decoded atlases. If a network stalls, use one
    // conservative zoom for the entire shot, even after the request returns.
    count = Math.max(1, peak);
    const ids = [...new Set(roster.filter(i => i != null))];
    sizing.clear();
    const ready = await new Promise(resolve => {
      const done = () => resolve(null);
      releaseImage = done;
      const handle = later(done, 600);
      Promise.all(ids.map(request)).then(values => {
        clearTimer(handle); timers.delete(handle); resolve(values);
      });
    });
    releaseImage = null;
    if (disposed) return;
    ids.forEach((id,i) => sizing.set(id, ready?.[i]?.metrics ?? {
      ...storyBody(id), fit: { density: 1, bounds: {left:-18,right:18,top:-25,bottom:0} }
    }));
    zoom = storyZoom(sizing.values(), count, geometry);
  }
  function portraitBody(actor) {
    actor.sprite?.dispose(); actor.sprite = null;
    actor.body.style.scale = "";
    actor.body.style.translate = ""; actor.cells = null;
    const portrait = actor.key === "partner" ? null : actor.spec.portrait ?? (actor.spec.guide ? guidePortrait(actor.spec.form) : null);
    const fallback = () => {
      if (disposed || actors.get(actor.key) !== actor) return;
      actor.portrait = null;
      const shape = el(doc, "i", actor.spec.art ? "cm-vn-silhouette" : "cm-vn-standin");
      if (actor.spec.art) shape.style.height = actor.bodyHeight + "px";
      actor.body.replaceChildren(shape);
      actor.wrap.dataset.art = "standin";
    };
    actor.bodyHeight = actor.species == null ? portraitHeight(actor.spec) : (sizing.get(actor.species)?.height ?? 16) * zoom;
    actor.radius = actor.bodyHeight*.42;
    actor.wrap.style.setProperty("--head", actor.bodyHeight + 8 + "px");
    if (!portrait?.src) { fallback(); return; }
    const img = actor.portrait = el(doc, "img", "cm-vn-actor__portrait");
    img.alt = ""; img.onerror = fallback; img.src = portrait.src; img.decoding = "async"; img.draggable = false;
    img.style.height = actor.bodyHeight + "px";
    actor.facesRight = Boolean(actor.spec.art || actor.spec.portrait || actor.spec.guide);
    if ((actor.facing > 0) !== actor.facesRight) img.style.transform = "scaleX(-1)";
    actor.body.replaceChildren(img);
    actor.wrap.dataset.art = "portrait";
  }
  async function buildBody(actor, loaded = null) {
    actor.body.replaceChildren();
    actor.sprite?.dispose(); actor.sprite = null;
    let motion = loaded?.motion ?? null;
    if (loaded) actor.metrics = loaded.metrics;
    if (!loaded && actor.species != null) {
      const pending = request(actor.species);
      // A cold or missing atlas must not load a different art family.
      motion = await new Promise(resolve => {
        const timer = later(() => resolve(null), 380);
        releaseImage = () => resolve(null);
        pending.then(value => {
          clearTimer(timer); timers.delete(timer);
          actor.metrics = value?.metrics;
          resolve(value?.motion);
        });
      });
      releaseImage = null;
    }
    if (disposed || actors.get(actor.key) !== actor) return;
    if (motion) {
      // Trimmed cells can extend a few pixels below the native pivot. Correct
      // the ground contact per cell, preserving the vertical arc of a jump.
      // Egg cells are untrimmed. Their original foot pivot excludes transparent
      // padding (27–34 source pixels in the eight starter atlases).
      if (!/^species-00[0-7]$/.test(motion.speciesId)) {
        motion = { ...motion, sequences: new Map([...motion.sequences].map(([id, cells]) =>
          [id, cells.map(cell => id === 4 ? cell : { ...cell, oy: -cell.h })])) };
      }
      actor.motion = motion;
      const scale = zoom / actor.metrics.density;
      const sprite = createSpriteMotion({ doc, motion, scale, reducedMotion, grounded: false });
      sprite.element.classList.add("cm-vn-actor__sprite");
      actor.body.append(sprite.element);
      actor.sprite = sprite;
      measureActor(actor);
      sprite.setFacing(actor.facing);
      for (const flip of sprite.element.getAnimations?.() ?? []) flip.cancel();
      play(actor, "idle");
      actor.wrap.dataset.art = "motion";
    } else {
      portraitBody(actor);
      // A tap can beat a cold first fetch. Restore any live species actor instead of leaving a dark standin bean.
      if (actor.species != null) {
        request(actor.species).then(ready => {
          if (!ready || disposed || actors.get(actor.key) !== actor || actor.sprite) return;
          buildBody(actor, ready).then(() => {
            if (disposed || actors.get(actor.key) !== actor) return;
            distribute();
            if (ground.dataset.detail === "grove") ground.dispatchEvent(new Event("vn-relayout"));
          });
        });
      }
    }
    actor.wrap.style.setProperty("--head", Math.round(actor.bodyHeight + 8) + "px");
  }
  function setFacing(actor, face) {
    if (!face) return;
    actor.facing = face === "right" ? 1 : -1;
    actor.sprite?.setFacing(actor.facing);
    for (const flip of actor.sprite?.element.getAnimations?.() ?? []) {
      // The sprite already set its final facing. A tween through zero erases the silhouette.
      flip.cancel();
    }
    if (actor.portrait) actor.portrait.style.transform = (actor.facing > 0) !== actor.facesRight ? "scaleX(-1)" : "";
    actor.wrap.dataset.facing = face;
  }
  function play(actor, action, { loop = action === "idle" || action === "walk", onEnd = null } = {}) {
    actor.shield?.remove(); actor.shield = null;
    actor.wrap.dataset.action = action;
    if (action !== "hide") { actor.concealed = false; actor.wrap.style.opacity = ""; }
    if (!actor.sprite) { onEnd?.(); return; }
    const id = resolveAction(actor.motion, action).id ?? 0;
    actor.wrap.dataset.sequence = String(id);
    actor.sprite.play(id, { loop, onEnd });
    actor.time = 0; actor.frame = -1;
    actor.cells = actor.sprite.element.firstElementChild?.getAnimations?.() ?? [];
    for (const cell of actor.cells) cell.pause();
    // CSS background failures have no error event. Probe the pages in use.
    for (const cell of actor.motion.sequences.get(id) ?? []) {
      if (actor.probes.has(cell.url)) continue;
      const img = doc.createElement("img");
      actor.probes.set(cell.url, img);
      img.onerror = () => { if (!disposed && actors.get(actor.key) === actor && actor.sprite) portraitBody(actor); };
      img.src = cell.url;
    }
  }
  function walkMs(a, b, actor) {
    const speed = actor.ratio >= 1.45 ? WALK_SPEED.boss : actor.ratio > 1.05 ? WALK_SPEED.heavy : WALK_SPEED.light;
    return Math.round(Math.abs(b - a) / speed * 1000);
  }
  function animateTo(actor, x, ms, instant) {
    const from = actor.wrap.style.transform;
    actor.x = x; placeActor(actor, x); camera.trim(actor);
    if (instant || !motionOk || ms <= 0 || typeof actor.wrap.animate !== "function") return Promise.resolve();
    const dest = actor.wrap.style.transform;
    const run = actor.wrap.animate([{ transform: from }, { transform: dest }], { duration: ms, easing: "ease-in-out", fill: "both" });
    run.pause(); actor.runs.add(run);
    return clock.play(ms, t => { run.currentTime = t * ms; }).then(() => {
      actor.runs.delete(run); run.cancel();
    });
  }

  function elevate(actor, lift) {
    actor.lift = lift;
    actor.wrap.style.translate = "0 " + Math.round(-geometry.groundY * lift) + "px";
    actor.wrap.dataset.raised = String(lift > 0);
  }
  /** The truss stays where its actor was hung, also after they have been lifted down. */
  function hangRig(actor) {
    actor.rig?.style.setProperty("--rig-height", (geometry.groundY * actor.rigLift + portraitHeight(actor.spec)*.91) + "px");
  }
  async function enter(key, { lift = 0, rig = false, species, spec = {}, x = 0.6, from = null, face = "left", tag = null, instant = false } = {}) {
    if (disposed) return;
    const existing = actors.get(key);
    if (existing) removeActor(existing);
    const wrap = el(doc, "div", "cm-vn-actor");
    wrap.dataset.actor = key;
    if (spec.overwritten) wrap.dataset.overwritten = "true";
    if (spec.faction) wrap.dataset.faction = spec.faction;
    const shadow = el(doc, "i", "cm-vn-actor__shadow");
    const body = el(doc, "div", "cm-vn-actor__body");
    const tagNode = el(doc, "span", "cm-vn-actor__tag"); tagNode.hidden = !tag; tagNode.textContent = tag ?? "";
    const bubble = el(doc, "span", "cm-vn-actor__bubble"); bubble.hidden = true;
    wrap.append(shadow, body, tagNode, bubble);
    const actor = { key, species, spec, probes: new Map(), wrap, body, tag: tagNode, bubble, sprite: null, x, mark: x, facing: face === "right" ? 1 : -1, bodyHeight: 80, runs: new Set(), bubbleTimer: null };
    actors.set(key, actor);
    if (rig) {
      const lights = el(doc, "img", "cm-vn-rig");
      lights.alt = ""; lights.src = "assets/production/story/props/stage.truss-cdb2d819e0fd5543.webp";
      ground.append(lights);
      actor.rig = lights; actor.rigLift = lift;
      hangRig(actor);
    }
    elevate(actor, lift);
    wrap.dataset.facing = face;
    wrap.style.visibility = "hidden";
    ground.append(wrap);
    const serial = beatSerial;
    await buildBody(actor);
    instant ||= serial !== beatSerial;
    wrap.style.visibility = "";
    if (disposed || actors.get(key) !== actor) return;
    distribute(); x = actor.x;
    // A late entrance can extend the row beyond the previous crop.
    if (actors.size >= 2) camera.layout(instant ? 0 : 240);
    if (from === "warp" || from === "rift") {
      placeActor(actor, x);
      wrap.dataset.arrive = from;
      if (!instant && motionOk) await wait(520);
      delete wrap.dataset.arrive;
      return;
    }
    if (from === "left" || from === "right") {
      const start = from === "left" ? -0.12 : 1.12;
      placeActor(actor, start); actor.x = start;
      setFacing(actor, start < x ? "right" : "left");
      play(actor, "walk");
      await animateTo(actor, x, walkMs(start, x, actor), instant);
      setFacing(actor, face);
      play(actor, "idle");
      return;
    }
    placeActor(actor, x);
  }
  async function move(key, x, { lift, ms: duration, instant = false, face = null } = {}) {
    const actor = actors.get(key); if (!actor || disposed) return;
    const from = actor.x;
    actor.mark = x;
    const positions = storyPositions(actors.values(), geometry.w, geometry.h);
    x = positions.get(actor) ?? x;
    if (Math.abs(x - from) > 0.01) setFacing(actor, x > from ? "right" : "left");
    play(actor, "walk");
    const ms = duration ?? walkMs(from, x, actor);
    // A step may also displace the neighbour. Move both on the same clock.
    const moves = [animateTo(actor, x, ms, instant)];
    if (lift != null) {
      const start = actor.lift;
      moves.push(clock.play(instant || reducedMotion ? 0 : ms, t => elevate(actor, start+(lift-start)*t*t*(3-2*t))));
    }
    for (const [other, dest] of positions) {
      if (other !== actor && other.x !== dest && !other.runs.size) moves.push(animateTo(other, dest, ms, instant));
    }
    await Promise.all(moves);
    distribute();
    if (actors.size >= 2) camera.layout(instant ? 0 : 180);
    if (face) setFacing(actor, face);
    if (actors.get(key) === actor) play(actor, "idle");
  }
  async function act(key, action, { holdAt, face = null, instant = false } = {}) {
    const actor = actors.get(key); if (!actor || disposed) return;
    setFacing(actor, face ?? (action === "turn" ? (actor.facing > 0 ? "left" : "right") : null));
    const clip = resolveAction(actor.sprite && actor.motion, action);
    const duration = Math.min(1050, Math.max(320, clip.ms || 380));
    const hold = ["down", "sleep", "hide"].includes(action);
    const loop = ["walk", "idle", "run", "sleep"].includes(action);
    // The knight guards with her own shield, drawn over the standing pose.
    const shield = key === "subaruMon" && action === "guard";
    play(actor, shield ? "idle" : action, { loop: shield || loop });
    if (shield) {
      actor.wrap.dataset.action = action;
      const sprite = el(doc, "img", "cm-vn-guard");
      sprite.alt = ""; sprite.src = "assets/production/story/props/stage.shield-2f10e524a6cbd036.webp";
      sprite.style.height = actor.bodyHeight*.69+"px";
      sprite.style.left = actor.facing*actor.bodyHeight*.21+"px";
      sprite.style.setProperty("--side", String(-actor.facing));
      actor.wrap.append(sprite);
      actor.shield = sprite;
      const stop = holdAt ?? 1;
      await clock.play(instant || reducedMotion ? 0 : 640*stop, t => {
        const raise = Math.sin(t*stop*Math.PI);
        sprite.style.bottom = actor.bodyHeight*(.05+.28*raise)+"px";
        sprite.style.rotate = actor.facing*(20-26*raise)+"deg";
      });
      if (holdAt == null && actor.shield === sprite) play(actor, "idle");
      return;
    }
    if (clip.id === null) performGesture(actor, action, duration, instant || reducedMotion, clock);
    else actor.body.style.transform = "";
    if (action === "idle" || action === "walk") return;
    await wait(duration, instant || reducedMotion);
    if (!disposed && actors.get(key) === actor && !hold) play(actor, "idle");
  }
  function removeActor(actor) {
    for (const run of actor.runs) run.cancel();
    for (const img of actor.probes.values()) { img.onerror = null; img.removeAttribute("src"); }
    actor.probes.clear();
    if (actor.portrait) { actor.portrait.onerror = null; actor.portrait.removeAttribute("src"); }
    actor.rig?.remove(); actor.sprite?.dispose(); actor.wrap.remove(); actors.delete(actor.key);
  }
  async function exit(key, to = "warp", { instant = false } = {}) {
    const actor = actors.get(key); if (!actor) return;
    if (to === "left" || to === "right") await move(key, to === "left" ? -0.14 : 1.14, { instant });
    else if (!instant && motionOk) { actor.wrap.dataset.leave = to; await wait(460); }
    if (actors.get(key) === actor) removeActor(actor);
  }
  function clearActors() { for (const actor of actors.values()) removeActor(actor); speakingKey = null; }

  // Neither the old face nor a wipe of it is visible during the reveal.
  async function reveal(key, spec, instant) {
    const actor = actors.get(key);
    if (!actor) return;
    const src = spec.portrait?.src;
    if (src && !instant) {
      portraits.reset();
      const img = doc.createElement("img"); img.src = src;
      await new Promise(resolve => {
        releaseImage = resolve;
        const timer = later(resolve, 500);
        Promise.resolve(img.decode?.()).catch(() => {}).then(() => {
          clearTimer(timer); timers.delete(timer); resolve();
        });
      });
      releaseImage = null;
      img.removeAttribute("src");
      if (disposed || actors.get(key) !== actor) return;
    }
    if (!instant) props.shed();
    actors.delete(key);
    actor.key = "saku"; actor.spec = spec;
    actor.wrap.dataset.actor = actor.key;
    actor.wrap.dataset.covered = "false";
    actors.set(actor.key, actor);
    portraitBody(actor);
    actor.tag.hidden = false; actor.tag.textContent = ""; actor.tag.dataset.state = "blank";
  }

  return Object.freeze({
    element: scene,
    frameCast, setPlate, enter, exit, move, act, clearActors, finishBeat, reveal,
    prepare: portraits.warm, portraitStats: portraits.stats,
    placeSnow(parent) {
      if (snow) (parent ?? plates[plateIndex].slot).append(snow);
    },
    archive: props.archive, prop: props.play, moon: props.rise, putAway: props.putAway, resetForeground() { portraits.reset(); props.clear(); },
    pause: ms => wait(ms, false),
    hold(on) {
      clock.hold(on); portraits.hold(on);
      // Sprites and held WAAPI tracks sample the same paused clock.
      const video = plates[plateIndex].video;
      if (video.hasAttribute("src")) { if (on) video.pause(); else video.play()?.catch?.(() => {}); }
    },
    cam(to, who, ms) { return camera.set(to, who, ms); },
    weather: atmosphere.weather, light: atmosphere.light, crowd: atmosphere.crowd,
    picture(beat, species) {
      // The player's own partner is always the moving figure, never a drawn picture (Owner 2026-12-21).
      const portrait = beat.type !== "cutin" || beat.who === "partner" ? null
        : beat.who === "aichan" ? guidePortrait(actors.get("aichan")?.spec.form)
        : actors.get(beat.who)?.spec.portrait
          ?? (species != null ? (expressionOf(species, beat.mood) ?? expressionOf(species, "angry") ?? expressionOf(species, "shock") ?? expressionOf(species, "serious") ?? expressionOf(species, "happy")) : null);
      const src = Object.hasOwn(stills, beat.id) ? stills[beat.id] : STORY_VN_STILLS[beat.id]?.file;
      if (beat.type === "cutin" && !portrait?.src && species == null) return false;
      return atmosphere.picture({ ...beat, portrait, species, src });
    },
    clearPicture: atmosphere.clear, pictureReady: atmosphere.pictureReady, newLine: props.newLine,
    strike: blows.strike, nameEvent: names.name,
    signal: (from, prompt, answer, onFirst) => names.signal(from, prompt, actors.get("partner")?.x, answer, onFirst),
    face(key, face) { const actor = actors.get(key); if (actor) setFacing(actor, face); },
    viewScale: camera.viewScale,
    // A line can briefly frame part of the cast on the existing ground.
    // No actor changes parent, logical position or long-term camera target.
    contactPlane: () => ({ ground, actors, size }),
    partnerClip(action) {
      const actor = actors.get("partner");
      if (actor?.sprite) play(actor, action, { loop: true });
    },
    partnerActor: () => actors.get("partner"),
    has: key => actors.has(key),
    keys: () => [...actors.keys()],
    xOf: key => actors.get(key)?.x ?? null,
    bubble(key, glyph) {
      const actor = actors.get(key); if (!actor) return;
      actor.bubble.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${STORY_VN_BUBBLE_GLYPHS[glyph] ?? STORY_VN_BUBBLE_GLYPHS["!"]}</svg>`;
      actor.bubble.dataset.glyph = glyph; actor.bubble.hidden = false;
      actor.bubble.classList.remove("is-live"); void actor.bubble.offsetWidth; actor.bubble.classList.add("is-live");
      clearTimer(actor.bubbleTimer); timers.delete(actor.bubbleTimer);
      actor.bubbleTimer = later(() => { actor.bubble.hidden = true; }, 1700);
    },
    async setTag(key, text, { glitch = true, instant = false, state = "" } = {}) {
      const actor = actors.get(key); if (!actor) return;
      actor.tag.hidden = !text && state !== "blank";
      if (glitch && !instant && motionOk) { actor.tag.dataset.glitch = "on"; await wait(420); }
      actor.tag.textContent = text ?? "";
      camera.trim(actor);
      actor.tag.dataset.state = state;
      delete actor.tag.dataset.glitch;
    },
    tagText: key => actors.get(key)?.tag.textContent ?? null,
    speaking(key, portrait) {
      const previous = actors.get(speakingKey);
      previous?.wrap.removeAttribute("data-speaking");
      if (previous?.spec.portrait?.src && previous.portrait) previous.portrait.src = previous.spec.portrait.src;
      speakingKey = key;
      const actor = actors.get(key);
      camera.follow(actor);
      if (!actor) return;
      actor.wrap.dataset.speaking = "true";
      // Ai's expression crops are busts. Her standing body always uses the full pose.
      if (portrait?.src && actor.portrait) actor.portrait.src = portrait.src;
    },
    setBust, bustMood: portraits.mood,
    /** Hide whichever bust shows this cast member (it left the scene). */
    dropBustOf(key) { for (const side of ["left", "right"]) if (busts[side].dataset.key?.endsWith(`:${key}`)) setBust(side, null); },
    bustKey: side => (busts[side].hidden ? null : busts[side].dataset.key ?? null),
    fx(kind, { on = true } = {}) {
      if (kind === "noise") { scene.dataset.noise = on ? "on" : "off"; return; }
      if (kind === "shake") { scene.dataset.shake = "on"; later(() => { delete scene.dataset.shake; }, 480); return; }
      if (kind === "flash") return; // Tap targets already give local contact feedback.
      if (kind === "resonance") { scene.dataset.resonance = "on"; later(() => { delete scene.dataset.resonance; }, 1600); }
    },
    /** A pulsing tap point at stage percent [x, y] or over an actor; resolves when tapped. Returns { node, done, cancel }. */
    tapTarget(target, { label = "", avoidActors = false, signal = null } = {}) {
      const node = el(doc, "button", "cm-vn-tap"); node.type = "button";
      node.innerHTML = `<i class="cm-vn-tap__ring"></i><i class="cm-vn-tap__ring cm-vn-tap__ring--late"></i><span class="cm-vn-tap__label"></span>`;
      node.querySelector(".cm-vn-tap__label").textContent = label;
      node.setAttribute("aria-label", label || "tap");
      taps.append(node);
      if (Array.isArray(target.at)) {
        placeTap = () => {
          const { w, h } = box(), L = plateLayout;
          let x = (L?.left ?? 0) + target.at[0] / 100 * (L?.width ?? w);
          let y = (L?.top ?? 0) + target.at[1] / 100 * (L?.height ?? h);
          const caption = node.querySelector(".cm-vn-tap__label");
          const half = avoidActors ? Math.max(32, caption.offsetWidth / 2) + 6 : 24;
          const below = avoidActors ? 38 + caption.offsetHeight + 6 : 24;
          x = Math.max(half, Math.min(w - half, x));
          y = Math.max(24, Math.min(h - below, y));
          if (avoidActors) {
            // The keys float free of the plate. Include the caption and leave
            // room for the idle cycle, name tags and the theatre controls.
            const frame = scene.getBoundingClientRect();
            const top = (host.parentElement.querySelector(".cm-vn__top")?.getBoundingClientRect().bottom ?? frame.top) - frame.top + 40;
            // The cropped plate can put the authored y above the toolbar.
            // Evaluate alternate columns at a usable height even then.
            y = Math.max(y, top);
            const bodies = [...actors.values()].flatMap(a => [a.body.firstElementChild, a.tag])
              .filter(e => e && !e.hidden).map(e => e.getBoundingClientRect());
            const ceiling = cx => Math.min(y, ...bodies.filter(b => b.right > frame.left + cx - half && b.left < frame.left + cx + half)
              .map(b => b.top - frame.top - below));
            // Short screens can fit the two keys at their original x marks
            // by keeping the label beside the ring in the clear upper band.
            const beside = ceiling(x) < top && x > caption.offsetWidth + 44 &&
              bodies.every(b => b.top - frame.top >= top + 38);
            caption.style.left = beside ? "auto" : "";
            caption.style.right = beside ? "100%" : "";
            caption.style.top = beside ? "50%" : "";
            caption.style.translate = beside ? "-6px -50%" : "";
            const right = Math.min(w - half, x + w * .19);
            if (!beside) x = [x, right, w - half, half].find(cx => ceiling(cx) >= top) ?? x;
            y = beside ? top : Math.max(top, ceiling(x));
          }
          node.style.left = Math.round(x) + "px";
          node.style.top = Math.round(y) + "px";
        };
        placeTap();
      }
      else {
        const actor = actors.get(target.who);
        const y = (groundY ?? box().h * STORY_VN_GROUND_IN_BOX) - (actor?.bodyHeight ?? 80) * 0.5;
        node.style.left = `${Math.round(xPx(actor?.x ?? 0.5))}px`; node.style.top = `${Math.round(y)}px`;
      }
      let finish;
      const done = new Promise(resolve => { finish = resolve; }).then(hit => { placeTap = null; return hit; });
      const handler = event => { event.preventDefault(); event.stopPropagation(); node.dataset.hit = "true"; later(() => node.remove(), 320); finish(true); };
      node.addEventListener("click", handler, { once: true });
      signal?.addEventListener?.("abort", () => { node.remove(); finish(false); }, { once: true });
      try { node.focus({ preventScroll: true }); } catch { /* not focusable yet */ }
      return { node, done, cancel: () => { node.remove(); finish(false); } };
    },
    relayout,
    /** The scene box: the exploration field (storyVnField.js) lives in it, under the busts and the box. */
    fieldHost: () => scene,
    /** While the player walks, the scene holds the controls: people, things and the two edge keys. */
    walking(on) { if (on) scene.removeAttribute("aria-hidden"); else scene.setAttribute("aria-hidden", "true"); },
    dispose() {
      if (disposed) return; disposed = true;
      resizer?.disconnect();
      loading.abort(); motions.clear(); releaseImage?.();
      clearSnow();
      clock.dispose(); portraits.reset(); props.dispose(); names.dispose(); blows.dispose(); atmosphere.dispose();
      host.getAnimations?.({ subtree: true }).forEach(a => a.cancel());
      host.style.removeProperty("--vn-backdrop");
      host.style.removeProperty("--vn-ground");
      for (const img of host.querySelectorAll("img")) { img.onload = img.onerror = null; img.removeAttribute("src"); }
      for (const t of timers) clearTimer(t); timers.clear();
      clearActors();
      // load() after dropping src is what makes WebKit free the decoder buffers now.
      for (const plate of plates) { try { plate.video.pause(); } catch { /* gone */ } plate.video.removeAttribute("src"); try { plate.video.load(); } catch { /* gone */ } }
      scene.remove(); busts.left.remove(); busts.right.remove();
    }
  });
}
