// Loading walker (Owner 2026-10-27): a loading screen is a bar with a partner
// walking along it, drawn with the partner's own in-game walk animation.
//
// The art comes through the title parade's approved path (loadParadeWalker:
// public catalog, original-runtime location gate, runtime SHA-256, render
// validation). A partner whose files this page already fetched is preferred,
// so the walker rarely competes with the download it decorates. Anywhere the
// art is refused, with data saving, or the saver quality, the bar stands alone.
// Presentation only: it never touches loading, simulation, input or the Pixi ticker.
//
// UX_POLISH_20261208 (iOS Safari): the walker used to be a small canvas whose
// element moved every frame (a fractional `left` plus a scaleX(-1) flip), and
// Retina iPhones left 1px vertical streaks behind it. Now the lane holds one
// still, full-width canvas sized to the device pixel ratio; each changed frame
// clears the whole canvas and draws the (mirrored) frame at its place. No
// element moves, so nothing is left behind.

import { publicCharacterConfigs } from "../../presentation/publicCharacterCatalog.js";
import { drawParadeFrame, loadParadeWalker, paradeDrawableConfigs, pickParadeSpecies } from "../titleParade.js";
import { reviewedCharacterSelection } from "../../presentation/reviewedSelection.js";

const TICK_HZ = 60;
/** The walker's height on screen, in CSS pixels (the height its own canvas used to have). */
export const LOADING_WALKER_HEIGHT = 44;
/** Room the lane canvas keeps below the lane's floor for the 3px drop shadow (see `.cm-load-walker`). */
export const LOADING_WALKER_SHADOW_ROOM = 4;
const SHADOW = Object.freeze({ color: "rgba(0, 0, 0, 0.35)", offset: 3 });
const MAX_DPR = 3;

/**
 * Where a frame lands on the lane canvas, in device pixels: feet on the lane's
 * floor, centred on the progress point `x` (0..1) and kept wholly inside the
 * canvas. Whole pixels, so the walker never straddles a device pixel.
 */
export function loadingWalkerPlacement({ x, width, height, spriteWidth, spriteHeight, dpr = 1 }) {
  const h = Math.max(1, Math.round(LOADING_WALKER_HEIGHT * dpr));
  const w = Math.max(1, Math.round(h * spriteWidth / Math.max(1, spriteHeight)));
  const floor = height - Math.round(LOADING_WALKER_SHADOW_ROOM * dpr);
  const left = Math.round(Math.min(1, Math.max(0, x)) * width) - Math.round(w / 2);
  return Object.freeze({ x: Math.max(0, Math.min(width - w, left)), y: floor - h, w, h });
}

/**
 * Prefer a partner whose animation file this page already fetched (it is cached). Only partners drawn
 * with reviewed (chibi-pixel) artwork walk (OLD_ART_LEAKS_20261211); the cache match reads their
 * reviewed set's path, since the original runtime pages are no longer fetched.
 */
export function pickLoadingWalkerSpecies(configs, fetched = [], random = Math.random, href = globalThis.location?.href) {
  const drawable = paradeDrawableConfigs(configs, href);
  const seen = [...new Set(fetched.map((url) => { try { return new URL(url).pathname; } catch { return url; } }))];
  const cached = drawable.filter((entry) => {
    const path = reviewedCharacterSelection(entry.speciesId, href)?.path?.replace(/^\.?\//, "");
    return path && seen.some((url) => url.endsWith(path));
  });
  return pickParadeSpecies(cached.length ? cached : drawable, 1, random)[0] ?? null;
}

function loadImageElement(doc) {
  return (src, signal) => new Promise((resolve, reject) => {
    const image = doc.createElement("img");
    try {
      const base = doc?.baseURI ?? globalThis.location?.href;
      if (base && new URL(src, base).origin !== new URL(base).origin) image.crossOrigin = "anonymous";
    } catch { /* ignore */ }
    image.decoding = "async";
    const abort = () => { image.src = ""; reject(new DOMException("aborted", "AbortError")); };
    signal?.addEventListener("abort", abort, { once: true });
    image.onload = () => { signal?.removeEventListener("abort", abort); resolve(image); };
    image.onerror = () => { signal?.removeEventListener("abort", abort); reject(Error("LOADING_WALKER_IMAGE")); };
    image.src = src;
  });
}

/**
 * A partner walking along `track` (the bar). setProgress(0..1) moves it to the
 * fill's edge; setProgress(null) lets it pace while the size is unknown.
 */
export function mountLoadingWalker(track, { doc = globalThis.document, view = globalThis, href = () => view.location?.href,
  fetchImpl = globalThis.fetch?.bind(globalThis), random = Math.random } = {}) {
  const none = Object.freeze({ setProgress() {}, dispose() {}, get ready() { return false; } });
  if (!track || typeof view?.requestAnimationFrame !== "function") return none;
  const root = doc.documentElement;
  if (root?.dataset.quality === "saver" || view.navigator?.connection?.saveData === true) return none;
  const controller = new AbortController();
  // `canvas`/`ctx` hold the current frame at the art's own size (drawParadeFrame places
  // pivot crops there); `stage` is the lane's one full-width canvas the player sees.
  let art = null, ctx = null, canvas = null, stage = null, stageCtx = null, observer = null;
  let frame = 0, last = 0, tick = 0, index = 0, drawn = -1, painted = "", dpr = 1;
  let target = null, x = 0, dir = 1;
  const reduced = () => root?.dataset.motion === "reduced" || Boolean(view.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const ratio = () => Math.max(1, Math.min(MAX_DPR, Number(view.devicePixelRatio) || 1));

  function fit() {
    if (!stage) return;
    dpr = ratio();
    const w = Math.max(1, Math.round((stage.clientWidth || track.clientWidth || 0) * dpr));
    const h = Math.max(1, Math.round((stage.clientHeight || LOADING_WALKER_HEIGHT + LOADING_WALKER_SHADOW_ROOM) * dpr));
    if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; painted = ""; }
  }
  function paint() {
    if (!art || !stageCtx) return;
    if (ratio() !== dpr) fit();
    const place = loadingWalkerPlacement({ x, width: stage.width, height: stage.height, spriteWidth: canvas.width, spriteHeight: canvas.height, dpr });
    // Art faces left (reviewed sets drawn facing right say so); mirror while walking the other way.
    const flip = (dir > 0) !== Boolean(art.facesRight);
    const key = `${index}|${place.x}|${place.y}|${flip}|${stage.width}x${stage.height}`;
    if (key === painted) return;
    painted = key;
    if (drawn !== index) { drawn = index; drawParadeFrame(ctx, canvas, art.frames[index]); }
    stageCtx.setTransform(1, 0, 0, 1, 0, 0);
    stageCtx.clearRect(0, 0, stage.width, stage.height);
    stageCtx.save();
    stageCtx.imageSmoothingQuality = "high";
    // Canvas shadow offsets ignore the transform, so the mirrored frame still casts its shadow downward.
    stageCtx.shadowColor = SHADOW.color; stageCtx.shadowBlur = 0; stageCtx.shadowOffsetX = 0; stageCtx.shadowOffsetY = Math.round(SHADOW.offset * dpr);
    if (flip) { stageCtx.translate(place.x + place.w, place.y); stageCtx.scale(-1, 1); stageCtx.drawImage(canvas, 0, 0, place.w, place.h); }
    else stageCtx.drawImage(canvas, place.x, place.y, place.w, place.h);
    stageCtx.restore();
  }
  function step(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    const still = reduced();
    if (target === null) {
      // Size unknown: pace the bar, turning at its ends.
      if (!still) x += dir * 0.18 * dt;
      if (x > 0.96 || x < 0.04) { dir *= -1; x = Math.min(0.96, Math.max(0.04, x)); }
    } else {
      const goal = Math.min(0.97, Math.max(0.03, target));
      dir = goal >= x ? 1 : -1;
      x = still ? goal : x + (goal - x) * Math.min(1, dt * 4);
    }
    const walking = !still && (target === null || Math.abs((target ?? x) - x) > 0.002 || target < 1);
    if (walking) {
      tick += dt * TICK_HZ;
      while (tick >= art.frames[index].ticks) { tick -= art.frames[index].ticks; index = (index + 1) % art.frames.length; }
    } else index = 0;
    paint();
    frame = view.requestAnimationFrame(step);
  }

  (async () => {
    try {
      const fetched = view.performance?.getEntriesByType?.("resource")?.map((entry) => entry.name) ?? [];
      const speciesId = pickLoadingWalkerSpecies(publicCharacterConfigs(), fetched, random, href());
      if (!speciesId) return;
      const loaded = await loadParadeWalker(speciesId, { href: href(), fetchImpl, signal: controller.signal, loadImage: loadImageElement(doc) });
      if (!loaded || controller.signal.aborted) return;
      art = loaded;
      canvas = doc.createElement("canvas");
      // Reviewed crops share one pivot-placed canvas (art.canvas), as in the title parade.
      canvas.width = art.canvas?.w ?? art.frames[0].rect.w;
      canvas.height = art.canvas?.h ?? art.frames[0].rect.h;
      ctx = canvas.getContext("2d");
      stage = doc.createElement("canvas");
      stage.className = "cm-load-walker";
      stage.setAttribute("aria-hidden", "true");
      stage.dataset.ready = "true";
      track.append(stage);
      stageCtx = stage.getContext("2d");
      fit();
      if (typeof view.ResizeObserver === "function") { observer = new view.ResizeObserver(fit); observer.observe(stage); }
      else view.addEventListener?.("resize", fit);
      frame = view.requestAnimationFrame(step);
    } catch { /* the bar stands alone */ }
  })();

  return Object.freeze({
    setProgress(value) { target = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : null; },
    get ready() { return Boolean(art); },
    dispose() {
      controller.abort();
      if (frame) view.cancelAnimationFrame?.(frame);
      frame = 0;
      observer?.disconnect(); observer = null;
      view.removeEventListener?.("resize", fit);
      stage?.remove();
    }
  });
}
