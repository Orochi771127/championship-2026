// Title parade (Owner 2026-10-26): the arcade rebuild's partners strolling along the
// foot of the title, drawn with each character's own in-game walk animation.
//
// Art comes only through the existing approved path: the public character catalog
// (hash-selected), the original-runtime location gate, the runtime's SHA-256 and
// the public render validation -- the same steps the Data Arena takes. Anywhere the
// gate refuses, or with data saving / the saver quality, there is simply no parade.
//
// It runs only while the title is shown: walkers load one at a time after the
// title can be entered (so the game's own preload goes first), each appears when
// ready, and leaving the title aborts loading and stops the frame loop. The loop is
// presentation-only and never touches simulation, input or the Pixi ticker.

import { publicCharacterConfigs, publicCharacterConfig } from "../presentation/publicCharacterCatalog.js";
import { isOriginalRuntimeLocation } from "../presentation/originalRuntimeLocation.js";
import { speciesNameForId } from "../text/zhHant.js";
import { loadReviewedDomFrames, reviewedCharacterSelection } from "../presentation/reviewedSelection.js";
import { raisingNativeScreenPixels, initialRaisingReferenceViewport } from "../presentation/intRh2/raisingFieldViewport.js";

/** The in-game walk request (Data Arena and Battle sequence id 2). */
export const TITLE_PARADE_WALK_SEQUENCE = 2;
export const TITLE_PARADE_SIZE = 4;
/** The rebuild's six strollers where the screen is wide enough. */
export const TITLE_PARADE_WIDE_SIZE = 6;
const TICK_HZ = 60;
// The ranch board as raisingNativeScreenPixels sizes it (raisingRanchArtPlan productGrid).
/** CSS px between the walkers' feet (the parade's ground line) and the top of the title menu, portrait. */
export const TITLE_PARADE_MENU_GAP = 14;
const RANCH_SIZING_FIELD = Object.freeze({ nativePixelWorldScale: 4, productGrid: Object.freeze({ sizingHeightNative: 192 }) });

/**
 * CSS px per native px the ranch draws partners at on this screen (Owner 2026-10-29:
 * the parade shows partners at their in-game size, never enlarged). Same whole-pixel
 * rule as the ranch: 3 on a typical phone, 2 on desktop and short screens.
 */
export function paradeNativeScreenPixels(view = globalThis) {
  const width = Number(view?.innerWidth), height = Number(view?.innerHeight);
  const reference = initialRaisingReferenceViewport({ width, height: height + 169 });
  return raisingNativeScreenPixels(RANCH_SIZING_FIELD, { width: reference.width, height: reference.height, referenceViewport: reference });
}

/** Draws one walk frame onto its walker canvas (reviewed crops by pivot; a mirrored crop flipped into its place). */
export function drawParadeFrame(ctx, canvas, current) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (current.place && current.mirror) {
    ctx.save(); ctx.translate(current.place.x + current.rect.w, current.place.y); ctx.scale(-1, 1);
    ctx.drawImage(current.image, current.rect.x, current.rect.y, current.rect.w, current.rect.h, 0, 0, current.rect.w, current.rect.h);
    ctx.restore();
  } else if (current.place) ctx.drawImage(current.image, current.rect.x, current.rect.y, current.rect.w, current.rect.h, current.place.x, current.place.y, current.rect.w, current.rect.h);
  else ctx.drawImage(current.image, current.rect.x, current.rect.y, current.rect.w, current.rect.h, 0, 0, canvas.width, canvas.height);
}

/**
 * Catalog entries the parade may show: species drawn with reviewed (chibi-pixel) artwork here.
 * OLD_ART_LEAKS_20261211: the original runtime pages are retired (Owner 2026-11-26: the chibi set is the
 * action animation everywhere), so a species without a reviewed set never walks; it used to walk its
 * October original (e.g. MA34's old lava form, the babies).
 */
export function paradeDrawableConfigs(configs, href) {
  return configs.filter((entry) => entry?.speciesId && reviewedCharacterSelection(entry.speciesId, href));
}

/** Pick `count` distinct catalog species, the walk sequence permitting. */
export function pickParadeSpecies(configs, count = TITLE_PARADE_SIZE, random = Math.random) {
  const pool = configs.filter((entry) => entry?.speciesId && !/digitama|egg/i.test(entry.entityId ?? ""));
  const picked = [];
  while (pool.length && picked.length < count) picked.push(pool.splice(Math.floor(random() * pool.length), 1)[0].speciesId);
  return picked;
}

/** One walker's frames: [{ image, rect, ticks }], or null when the art is not available. */
export async function loadParadeWalker(speciesId, { href, fetchImpl = globalThis.fetch, signal, loadImage } = {}) {
  const config = publicCharacterConfig(speciesId);
  if (!config || !href || !isOriginalRuntimeLocation(href)) return null;
  // Only reviewed artwork walks: the original pages are retired (OLD_ART_LEAKS_20261211).
  const reviewed = await loadReviewedDomFrames(speciesId, { href, fetchImpl, signal, sequences: [TITLE_PARADE_WALK_SEQUENCE] });
  return reviewed ? reviewedParadeWalker(speciesId, reviewed, { signal, loadImage }) : null;
}

/** Reviewed frames are trimmed crops: place each on one shared canvas by its pivot. */
async function reviewedParadeWalker(speciesId, reviewed, { signal, loadImage }) {
  const steps = reviewed.sequences.get(TITLE_PARADE_WALK_SEQUENCE);
  const left = Math.min(...steps.map((s) => s.place[0])), top = Math.min(...steps.map((s) => s.place[1]));
  const width = Math.max(...steps.map((s) => s.place[0] + s.rect[2])) - left, height = Math.max(...steps.map((s) => s.place[1] + s.rect[3])) - top;
  const images = new Map();
  const frames = [];
  for (const step of steps) {
    if (!images.has(step.url)) images.set(step.url, await loadImage(step.url, signal));
    const [x, y, w, h] = step.rect;
    frames.push({ image: images.get(step.url), rect: { x, y, w, h }, ticks: step.ticks, place: { x: step.place[0] - left, y: step.place[1] - top }, mirror: step.mirror === true });
  }
  return { speciesId, name: speciesNameForId(speciesId), frames, canvas: { w: width, h: height }, facesRight: reviewed.facesRight, density: reviewed.density,
    anchor: { x: -left / width, y: -top / height } };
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
    image.onerror = () => { signal?.removeEventListener("abort", abort); reject(Error("TITLE_PARADE_IMAGE")); };
    image.src = src;
  });
}

/**
 * Install once. Watches the title; while it is shown and enterable, a parade walks
 * along its foot. Returns a disposer.
 */
export function installTitleParade({ doc = globalThis.document, view = globalThis, href = () => view.location?.href, fetchImpl = globalThis.fetch?.bind(globalThis), random = Math.random } = {}) {
  const title = doc?.getElementById?.("cm-title");
  const login = doc?.getElementById?.("cm-login");
  if (!title || typeof view.requestAnimationFrame !== "function") return () => {};
  let host = null, controller = null, frame = 0, last = 0;
  const walkers = [];

  const saving = () => doc.documentElement?.dataset.quality === "saver" || view.navigator?.connection?.saveData === true;
  const reduced = () => doc.documentElement?.dataset.motion === "reduced";
  const titleReady = () => !title.hidden && (login ? !login.disabled || login.hidden : true);

  function start() {
    if (controller || saving() || !titleReady()) return;
    controller = new AbortController();
    host = doc.createElement("div");
    host.className = "cm-title__parade";
    host.setAttribute("aria-hidden", "true");
    (title.querySelector(".cm-title__panel") ?? title).append(host);
    const signal = controller.signal;
    const size = (view.innerWidth ?? 0) > 900 ? TITLE_PARADE_WIDE_SIZE : TITLE_PARADE_SIZE;
    const species = pickParadeSpecies(paradeDrawableConfigs(publicCharacterConfigs(), href()), size, random);
    (async () => {
      for (const speciesId of species) {
        if (signal.aborted) return;
        try {
          const art = await loadParadeWalker(speciesId, { href: href(), fetchImpl, signal, loadImage: loadImageElement(doc) });
          if (art && !signal.aborted) addWalker(art);
        } catch (error) {
          if (signal.aborted) return;
          // A walker that cannot load is left out; the title never waits on it.
        }
      }
    })();
  }

  function addWalker(art) {
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "cm-title__walker";
    button.tabIndex = -1;
    const canvas = doc.createElement("canvas");
    // Drawn 1:1 from the 4x atlas; CSS scales it down smoothly (nearest downscaling shimmers).
    const height = art.canvas?.h ?? art.frames[0].rect.h, scale = 1;
    canvas.width = Math.round((art.canvas?.w ?? art.frames[0].rect.w) * scale);
    canvas.height = height;
    // In-game size: packed px -> native px -> the ranch's CSS px per native px.
    if (art.density > 0) canvas.style.height = `${Math.round(height * paradeNativeScreenPixels(view) / art.density)}px`;
    button.append(canvas);
    host.append(button);
    const walker = { art, button, canvas, ctx: canvas.getContext("2d"), scale, x: 0.08 + random() * 0.84, dir: random() < 0.5 ? -1 : 1,
      speed: 0.025 + random() * 0.03, pause: random() * 1.5, frameIndex: 0, tick: 0, drawn: -1 };
    button.addEventListener("pointerdown", () => { walker.pause = 1.2; });
    walkers.push(walker);
    if (!frame) { last = 0; frame = view.requestAnimationFrame(step); }
  }

  // Portrait (Owner 2026-12-01): the walkers' feet must stand on the plaza floor, never on or behind the
  // menu. The parade's ground line (its bottom) is kept a clear gap above the top of the title actions.
  let groundChecked = -1;
  function keepGroundAboveMenu(now) {
    if (!host || now - groundChecked < 500) return;
    groundChecked = now;
    if (doc.body?.hasAttribute?.("data-landscape-entry")) { host.style.top = ""; return; }
    const parent = host.offsetParent;
    if (!parent) return;
    // The menu is the start button before sign-in, then the continue / new-game actions.
    const tops = [...title.querySelectorAll(".cm-title__login, .cm-title__actions .cm-button")]
      .map((node) => node.getBoundingClientRect()).filter((rect) => rect.height > 0 && rect.width > 0).map((rect) => rect.top);
    const menuTop = tops.length ? Math.min(...tops) : 0, box = parent.getBoundingClientRect();
    if (!(menuTop > 0) || !(host.offsetHeight > 0)) return;
    host.style.top = "";
    const ground = host.getBoundingClientRect().bottom, limit = menuTop - TITLE_PARADE_MENU_GAP;
    if (ground > limit) host.style.top = `${Math.round(limit - box.top - host.offsetHeight)}px`;
  }

  function draw(walker) {
    const current = walker.art.frames[walker.frameIndex];
    if (walker.drawn === walker.frameIndex || !walker.ctx) return;
    walker.drawn = walker.frameIndex;
    drawParadeFrame(walker.ctx, walker.canvas, current);
  }

  function step(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    for (const walker of walkers) {
      if (walker.pause > 0) {
        walker.pause -= dt;
        walker.frameIndex = 0;
      } else {
        if (!reduced()) walker.x += walker.dir * walker.speed * dt;
        if (walker.x < 0.04 || walker.x > 0.96) { walker.dir *= -1; walker.x = Math.min(0.96, Math.max(0.04, walker.x)); walker.pause = 0.6 + random(); }
        else if (random() < dt * 0.12) walker.pause = 0.8 + random() * 1.6;
        // The art's own walk timing at its 60 Hz tick rate.
        walker.tick += dt * TICK_HZ;
        const frames = walker.art.frames;
        while (walker.tick >= frames[walker.frameIndex].ticks) { walker.tick -= frames[walker.frameIndex].ticks; walker.frameIndex = (walker.frameIndex + 1) % frames.length; }
      }
      draw(walker);
      // Art faces left (reviewed sets drawn facing right say so); mirror while walking the other way.
      walker.button.style.transform = `translateX(-50%) scaleX(${(walker.dir > 0) !== Boolean(walker.art.facesRight) ? -1 : 1})`;
      walker.button.style.left = `${(walker.x * 100).toFixed(3)}%`;
      walker.button.dataset.walking = walker.pause > 0 ? "false" : "true";
    }
    keepGroundAboveMenu(now);
    frame = walkers.length ? view.requestAnimationFrame(step) : 0;
  }

  function stop() {
    controller?.abort();
    controller = null;
    if (frame) view.cancelAnimationFrame?.(frame);
    frame = 0;
    walkers.length = 0;
    host?.remove();
    host = null;
  }

  function sync() { if (titleReady()) start(); else stop(); }
  const observer = typeof view.MutationObserver === "function" ? new view.MutationObserver(sync) : null;
  observer?.observe(title, { attributes: true, attributeFilter: ["hidden"] });
  if (login) observer?.observe(login, { attributes: true, attributeFilter: ["disabled", "hidden"] });
  sync();
  return () => { observer?.disconnect(); stop(); };
}
