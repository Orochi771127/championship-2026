import { withGameIcon } from "../uiIconArt.js";
// CyberMorphEvolutionRunner -- the arcade evolution / back-to-egg moment
// (Owner direction 2026-10-28; rebuilt 2026-10-29, re-timed 2026-12-19,
// presentation only).
//
// One DOM node per run over a positioned host. The partner is its REAL in-game
// idle motion (the public character runtime, spriteMotionPlayer.js), never a
// still. The run has one peak, the burst at 2600 ms, and everything leads to it
// or falls away from it:
//   0-1000     the old form breathes in full colour, then crouches;
//   1000-2200  it lifts off as a pure white <-> deep black silhouette with a
//              cyan rim, trading places with the new form ever faster, and the
//              silhouette grows (or shrinks) from the old size to the new;
//   2200-2600  rings, motes and light are drawn in to the body and hold;
//   2600       burst: rings, shards and a flash from the body's centre, and the
//              new form in colour;
//   2840       its feet hit the plinth; then the nameplate, the panel, a cheer;
//   afterwards the stage goes quiet so the result can be read.
// Multilingual "evolution" words and the Owner-selected evolution glyphs
// (CP-G01..G04, assets/production/evolution-glyphs-v1, chosen 2026-10-13 for the
// Raising evolution writing) stream past in depth layers behind it all.
//
// Both forms share one native zoom (showcaseSharedNative), so the new form is
// drawn bigger or smaller exactly as its species is.
//
// The stage is depth-sorted: the far half of each ring, the light column and
// the far half of each mote's orbit behind the partner; the near halves
// (thicker, white-cored, with travelling tick blocks) in front of it. A partner
// without public motion here (another host, a load failure, an egg) uses its
// Database portrait through the same strobe.
//
// It is shared by the real Raising evolution (mode "live": the native
// evolution clock still owns the form change; the caller may speed that clock
// through onSpeed and hands the real stat change over with setStats) and by
// the Dex showcase (mode "preview": nothing is written anywhere).
//
// Static CSS (ui/juicyShowcase.css) is every part's FINAL state; the timeline
// is Web Animations, so settling is finish() and disposal is cancel(). There is
// no requestAnimationFrame loop, no canvas and no WebGL; filters sit only on the
// partner's own small box, never on a full-screen layer.
import glyphManifest from "../../../../assets/production/public-runtime/evolution-glyphs.v1.json" with { type: "json" };
import { EVOLUTION_STREAM_WORDS } from "../../text/evolutionPresentationText.js";
import { speciesTaxonomy } from "../../contracts/speciesTaxonomy.js";
import { ceremonyAudioOutput, ceremonyEnvironment, playCeremonySound } from "../ceremony/ceremonyRunner.js";
import { primeGameSfxGroup } from "../gameSfxSampleBank.js";
import { flashScale } from "../presentationPreferences.js";
import { juicyText } from "../../text/juicyShowcaseText.js";
import { juicyNode, juicyPaletteCss } from "./juicyArt.js";
import { createSpriteMotion, loadShowcaseMotionShared, showcaseDensity, showcaseDrawnBounds, showcaseMotionAvailable, showcaseSharedNative,
  showcaseSpeciesId } from "./spriteMotionPlayer.js";

export const CYBER_MORPH_TIMING = Object.freeze({ stage1: 1000, inhale: 2200, hold: 2520, stage2: 2600, colour: 2660, contact: 2840,
  plate: 2960, landed: 3020, panel: 3180, length: 3600, holdMs: 2200, statsTimeoutMs: 6000 });
// Form swaps in Stage 2: old, new, old, new ... ever quicker, then the burst.
export const CYBER_MORPH_SWAPS = Object.freeze([1000, 1250, 1480, 1690, 1880, 2050, 2200, 2330, 2440, 2530, 2600]);
// White <-> black runs on its own clock: ever quicker too, but never more than
// three flashes (a lightening and a darkening) in any one second, however fast
// the forms swap (photosensitivity limit).
export const CYBER_MORPH_POLARITY = Object.freeze([[1000, "white"], [1360, "black"], [1680, "white"], [1960, "black"], [2200, "white"],
  [2390, "black"], [2520, "white"]].map(Object.freeze));
// When each cue starts. The rise lasts until the burst. The morph cue breaks 740 ms in, which is the burst;
// its four notes before that fall on the last swaps.
export const CYBER_MORPH_SOUND = Object.freeze({ charge: 860, morph: 1860, revert: 2600 });
const ORBIT = Object.freeze({ full: 5, saver: 0, reduced: 0 });
const RISERS = Object.freeze({ full: 2, saver: 1, reduced: 0 });
const PULSES = Object.freeze({ full: 2, saver: 0, reduced: 0 });
const INBOUND = Object.freeze({ full: 8, saver: 4, reduced: 0 });
const OUTBOUND = Object.freeze({ full: 12, saver: 6, reduced: 0 });
const REBIRTH_MOTES = Object.freeze({ full: 12, saver: 0, reduced: 0 });
// The partner's feet: the plinth's centre, 18 % above the stage's bottom edge.
const FOOT = 0.18;
// Screen px per native pixel: as large as the stage allows, up to this.
const MAX_NATIVE = 12, MIN_NATIVE = 2;
// How long the stage waits for a form's real motion before it shows the portrait instead.
const PORTRAIT_WAIT_MS = 600;
const IDLE = 0, CHEER = 33;

/**
 * The words that stream behind the stage: the Raising evolution writing's own
 * rows and further languages (text/evolutionPresentationText.js, Owner
 * 2026-10-29). Product copy only -- no other game's trademarked term.
 */
export const CYBER_MORPH_WORDS = EVOLUTION_STREAM_WORDS;
/** The Owner-selected evolution glyphs, in their approved order. */
export const CYBER_MORPH_GLYPHS = Object.freeze(glyphManifest.assets.map(asset => Object.freeze({ id: asset.id, src: asset.src })));

/**
 * The text lanes in depth order: far (small, slow, faint) to near (large,
 * fast, soft). `axis` x runs across, y falls; `tilt` turns the lane; `ms` is
 * the time it takes to travel 1000 px; `saver` lanes stay on the saver tier.
 * None of them crosses the partner's legs or the plinth.
 */
export const CYBER_MORPH_LANES = Object.freeze([
  { depth: "far", axis: "x", size: 11, at: 4, tilt: 0, ms: 16000, dir: -1, saver: true },
  { depth: "far", axis: "x", size: 11, at: 27, tilt: 0, ms: 18000, dir: 1 },
  { depth: "far", axis: "x", size: 11, at: 71, tilt: 0, ms: 17000, dir: -1, saver: true },
  { depth: "far", axis: "x", size: 11, at: 96, tilt: 0, ms: 15000, dir: 1 },
  { depth: "mid", axis: "y", size: 15, at: 6, tilt: 0, ms: 9000, dir: 1, saver: true },
  { depth: "mid", axis: "y", size: 15, at: 94, tilt: 0, ms: 10500, dir: 1, saver: true },
  { depth: "mid", axis: "x", size: 17, at: 19, tilt: -16, ms: 9000, dir: 1 },
  { depth: "mid", axis: "x", size: 17, at: 84, tilt: -16, ms: 10000, dir: -1 },
  { depth: "near", axis: "x", size: 46, at: 14, tilt: -6, ms: 4200, dir: -1, saver: true },
  { depth: "near", axis: "x", size: 52, at: 88, tilt: -6, ms: 3800, dir: 1 }
].map(Object.freeze));
/** A lane's light while the forms change, and at rest behind the result. */
export const CYBER_MORPH_LANE_LIGHT = Object.freeze({ far: Object.freeze([0.5, 0.2]), mid: Object.freeze([0.62, 0.24]), near: Object.freeze([0.34, 0.12]) });
const LANES_FOR = Object.freeze({ full: () => true, saver: lane => lane.saver === true, reduced: lane => lane.depth === "far" });

const ELEMENT_PALETTE = Object.freeze({ METAL: "metal", WOOD: "nature", EARTH: "earth", WATER: "water", FIRE: "fire", SUN: "light", ICE: "ice",
  WIND: "wind", THUNDER: "thunder", MOON: "dark" });

const node = juicyNode;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** Offsets of one form's visible spans (start, end in ms) in Stage 2. */
export function cyberMorphSilhouetteSpans(which) {
  const spans = [];
  for (let i = 0; i < CYBER_MORPH_SWAPS.length - 1; i++) {
    const showsNew = i % 2 === 1;
    if ((which === "to") === showsNew) spans.push([CYBER_MORPH_SWAPS[i], CYBER_MORPH_SWAPS[i + 1]]);
  }
  return spans;
}

// One filter shape for every look, so a step never interpolates between lists.
export const CYBER_MORPH_LOOKS = Object.freeze({
  colour: "brightness(1) invert(0) drop-shadow(0 0 0 rgba(95, 243, 255, 0)) drop-shadow(0 0 0 rgba(95, 243, 255, 0))",
  white: "brightness(0) invert(1) drop-shadow(0 0 3px rgba(191, 249, 255, 0.95)) drop-shadow(0 0 12px rgba(95, 243, 255, 0.9))",
  // Near #080A12: black lifted 4 %, rimmed in cyan.
  black: "brightness(0) invert(0.04) drop-shadow(0 0 1.5px rgb(95, 243, 255)) drop-shadow(0 0 7px rgba(95, 243, 255, 0.7))"
});

/**
 * The strobe of one form over the run: [{ at, opacity, look }], stepped. The
 * old form shows in colour through Stage 1; in Stage 2 the forms swap on
 * CYBER_MORPH_SWAPS while white and black alternate on CYBER_MORPH_POLARITY
 * (`steady`, the soft-flash setting, keeps the silhouette white); the new form
 * lands in colour after the burst. An encrypted new form stays white.
 */
export function cyberMorphStrobe(which, { encrypted = false, steady = false } = {}) {
  const T = CYBER_MORPH_TIMING;
  const steps = [{ at: 0, opacity: which === "from" ? 1 : 0, look: which === "from" ? "colour" : "white" }];
  const edges = [...new Set([...CYBER_MORPH_SWAPS.slice(0, -1), ...CYBER_MORPH_POLARITY.map(([at]) => at)])].sort((a, b) => a - b);
  for (const at of edges) {
    const span = CYBER_MORPH_SWAPS.findLastIndex(swap => swap <= at);
    const look = steady ? "white" : CYBER_MORPH_POLARITY.findLast(([from]) => from <= at)[1];
    const step = { at, opacity: (which === "to") === (span % 2 === 1) ? 1 : 0, look };
    if (step.opacity !== steps.at(-1).opacity || step.look !== steps.at(-1).look) steps.push(step);
  }
  if (which === "from") steps.push({ at: T.stage2, opacity: 0, look: "white" });
  else steps.push({ at: T.stage2, opacity: 1, look: "white" }, { at: T.colour, opacity: 1, look: encrypted ? "white" : "colour" });
  return steps;
}

function strobeKeyframes(steps, length) {
  const frames = steps.map(step => ({ offset: Math.min(1, step.at / length), opacity: step.opacity, filter: CYBER_MORPH_LOOKS[step.look], easing: "step-end" }));
  const last = steps.at(-1);
  frames.push({ offset: 1, opacity: last.opacity, filter: CYBER_MORPH_LOOKS[last.look] });
  return frames;
}

const EASE = Object.freeze({ in: "cubic-bezier(.55,0,.9,.45)", out: "cubic-bezier(.12,.75,.3,1)", inOut: "cubic-bezier(.45,0,.35,1)" });

/**
 * A part's whole course as [ms, keyframe, easing to the next beat]. The easing
 * belongs to each keyframe: an easing on the animation itself would warp the
 * clock, and every beat would come early.
 */
export function cyberMorphTrack(beats, length = CYBER_MORPH_TIMING.length) {
  const frames = beats.map(([ms, style, easing = "linear"]) => ({ ...style, offset: Math.min(1, ms / length), easing }));
  if (frames[0].offset > 0) frames.unshift({ ...frames[0], offset: 0, easing: "linear" });
  if (frames.at(-1).offset < 1) frames.push({ ...frames.at(-1), offset: 1 });
  return frames;
}

/** The size of the silhouette between the old body (1) and the new one (`grow`) at `ms`. */
export function cyberMorphGrowth(ms, grow) {
  const t = clamp((ms - CYBER_MORPH_TIMING.stage1) / (CYBER_MORPH_TIMING.hold - CYBER_MORPH_TIMING.stage1), 0, 1);
  return grow ** (t * t * (3 - 2 * t));
}

function artImage(doc, className, portrait, onGone) {
  if (!portrait?.src) return null;
  const image = node(doc, "img", `cm-morph__art ${className}`);
  image.alt = "";
  image.decoding = "async";
  image.draggable = false;
  image.src = portrait.src;
  image.addEventListener("error", onGone, { once: true });
  return image;
}

function shardRing(doc, parent, count, className) {
  const shards = [];
  for (let i = 0; i < count; i++) {
    const shard = node(doc, "i", className);
    shard.style.setProperty("--a", `${(360 / count) * i + (i % 2) * 9}deg`);
    shard.style.setProperty("--r", `${96 + (i % 3) * 34}px`);
    parent.append(shard);
    shards.push(shard);
  }
  return shards;
}

/** One glyph as a small masked mark in its lane's colour. */
function glyphMark(doc, glyph) {
  const mark = node(doc, "i", "cm-morph__glyph");
  mark.dataset.glyph = glyph.id;
  const url = `url("${String(glyph.src).replace(/"/g, "%22")}")`;
  mark.style.setProperty("-webkit-mask-image", url);
  mark.style.setProperty("mask-image", url);
  return mark;
}

// A word's advance in em: full-width scripts take a whole em a letter, others about two thirds.
const wordEm = word => [...word].reduce((sum, letter) => sum + (letter.codePointAt(0) >= 0x2e80 ? 1.08 : 0.72), 0);

/**
 * The depth lanes of words and glyphs. Each track holds its run twice and
 * slides one run's length, and a run is only as long as its lane shows. The
 * words are dealt out lane after lane, the large near lanes first, so all the
 * languages pass by.
 */
function textLanes(doc, parent, motion, view, lowPlinth) {
  // A phone held sideways, and a rebirth, have their plinth low on the screen: no lane runs across there.
  const sideways = view.width > view.height && view.height <= 520, bottom = sideways ? 95 : lowPlinth ? 80 : 0;
  const chosen = CYBER_MORPH_LANES.filter(lane => LANES_FOR[motion](lane) && !(lane.axis === "x" && lane.at > 60 && lane.at < bottom));
  const lanes = [];
  let deal = 0;
  for (const lane of [...chosen].sort((a, b) => b.size - a.size)) {
    const element = node(doc, "div", `cm-morph__lane cm-morph__lane--${lane.depth} cm-morph__lane--${lane.axis}`);
    const size = lane.depth === "near" ? Math.round(Math.max(28, lane.size * Math.min(1, view.width / 560))) : lane.size;
    element.style.setProperty("--size", `${size}px`);
    element.style.setProperty("--at", `${lane.at}%`);
    element.style.setProperty("--tilt", `${lane.tilt}deg`);
    element.style.opacity = String(CYBER_MORPH_LANE_LIGHT[lane.depth][1]);
    const picks = [];
    const need = (lane.axis === "x" ? view.width : view.height) * 1.2;
    let long = 0;
    while (long < need || picks.length < 2) {
      const word = CYBER_MORPH_WORDS[deal % CYBER_MORPH_WORDS.length];
      picks.push([word, CYBER_MORPH_GLYPHS[deal % CYBER_MORPH_GLYPHS.length]]);
      // The word, its glyph (1.1 em) and two gaps (0.7 em each).
      long += (wordEm(word) + 2.5) * size;
      deal++;
    }
    const track = node(doc, "div", "cm-morph__lane-track");
    for (let copy = 0; copy < 2; copy++) {
      const run = node(doc, "span", "cm-morph__lane-run");
      for (const [word, glyph] of picks) run.append(node(doc, "span", "cm-morph__word", word), glyphMark(doc, glyph));
      if (copy) run.setAttribute("aria-hidden", "true");
      track.append(run);
    }
    element.append(track);
    lanes.push({ element, track, lane, ms: Math.round(lane.ms * long / 1000) });
  }
  // Painted far to near.
  for (const { element } of [...lanes].reverse()) parent.append(element);
  return lanes;
}

/** A ring's half: the far half sits behind the partner, the near half in front. */
function ringHalf(doc, parent, side, variant) {
  const half = node(doc, "div", `cm-morph__ring3d cm-morph__ring3d--${side} cm-morph__ring3d--${variant}`);
  const band = node(doc, "i", "cm-morph__ring3d-band");
  half.append(band);
  parent.append(half);
  return { half, band };
}

/** The species' motion, when this host may show it. */
function defaultLoadMotion(ref) {
  const speciesId = showcaseSpeciesId(ref);
  return speciesId && showcaseMotionAvailable(speciesId) ? loadShowcaseMotionShared(speciesId, { victoryCheer: true }) : null;
}

/**
 * Decode the sheets the show plays, so a body never appears half-loaded.
 * Without its idle sheet a motion is no motion (null: the portrait stands in);
 * without its cheer it only skips the cheer.
 */
async function decodeMotion(doc, motion) {
  const decoded = async id => {
    const urls = new Set((motion.sequences?.get?.(id) ?? []).map(frame => frame.url));
    const sheets = await Promise.all([...urls].map(url => {
      const image = doc.createElement("img");
      if (typeof image.decode !== "function") return true;
      image.src = url;
      // A sheet that arrived but would not decode early still draws.
      return image.decode().then(() => true, () => image.naturalWidth > 0);
    }));
    return sheets.every(Boolean);
  };
  const [idle, cheers] = await Promise.all([decoded(IDLE), decoded(CHEER)]);
  return idle ? { motion, cheers } : null;
}

/** Rolling ticker rows: the real before/after of each stat (live mode). */
function statRows(doc, stats) {
  const list = node(doc, "dl", "cm-morph__stats");
  const nums = [];
  for (const stat of stats) {
    const row = node(doc, "div", "cm-morph__stat");
    const delta = stat.after - stat.before;
    row.dataset.trend = delta > 0 ? "up" : delta < 0 ? "down" : "flat";
    const value = node(doc, "dd", "cm-morph__stat-value");
    const num = node(doc, "span", "cm-morph__num");
    num.style.setProperty("--cm-morph-n", String(stat.after));
    num.dataset.from = String(stat.before);
    num.dataset.to = String(stat.after);
    num.setAttribute("aria-label", String(stat.after));
    value.append(num, node(doc, "span", "cm-morph__delta", delta === 0 ? "±0" : `${delta > 0 ? "+" : ""}${delta}`));
    row.append(node(doc, "dt", "cm-morph__stat-label", stat.label), value);
    list.append(row);
    nums.push(num);
  }
  return { list, nums };
}

/**
 * Start one run.
 * @param {object} options
 * @param {HTMLElement} options.host   positioned element the overlay fills
 * @param {{name:string, portrait:object|null, speciesIndex?:number}} options.from
 * @param {{name:string, stageLabel?:string, portrait:object|null, speciesIndex?:number}} options.to
 * @param {Array<{label:string, before:number, after:number}>|null} [options.statsDiff]
 * @param {string[]|null} [options.traits]    preview: the route's growth tags
 * @param {{name:string}|null} [options.special]
 * @param {"live"|"preview"} [options.mode]
 * @param {boolean} [options.revert]          back to an egg instead of forward
 * @param {boolean} [options.encrypted]       the new form stays a white silhouette
 * @param {string|null} [options.lockedNote]  the closing tip for a locked preview
 * @param {(rate:number) => void} [options.onSpeed]  live: ask the caller to hurry the native clock
 * @param {() => void} [options.onDone]
 * @param {(speciesRef) => Promise|null} [options.loadMotion]  the idle motion source (tests inject one)
 */
export function playCyberMorphEvolution({ host, from, to, statsDiff = null, traits = null, special = null, mode = "preview",
  revert = false, encrypted = false, lockedNote = null, onSpeed = null, onDone = null, fullscreen = false, doc = host?.ownerDocument ?? globalThis.document,
  setTimer = globalThis.setTimeout?.bind(globalThis), clearTimer = globalThis.clearTimeout?.bind(globalThis), loadMotion = defaultLoadMotion }) {
  if (!host || !from || !to) throw new TypeError("CYBER_MORPH_INPUT");
  const env = ceremonyEnvironment(doc);
  const T = CYBER_MORPH_TIMING;
  const length = T.length;
  const moves = env.motion !== "reduced", rich = env.motion === "full";
  const flashes = flashScale(doc);
  // Fullscreen (the real evolution) covers the HUD as the original sequence
  // took the whole screen; previews stay inside their own sandbox.
  const root = node(doc, "div", fullscreen ? "cm-morph cm-morph--fullscreen" : "cm-morph");
  root.dataset.mode = mode;
  root.dataset.motion = env.motion;
  root.dataset.state = "playing";
  root.dataset.kind = revert ? "revert" : "evolve";
  if (encrypted) root.dataset.encrypted = "true";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-label", revert ? juicyText("evolution.revert") : juicyText("evolution.done"));
  root.tabIndex = -1;

  // An egg, or an encrypted target without art, never loads: no outline may leak.
  const refs = {
    from: from.speciesIndex ?? from.portrait?.speciesIndex ?? null,
    to: revert || (encrypted && !to.portrait) ? null : to.speciesIndex ?? to.portrait?.speciesIndex ?? null
  };
  // The burst takes the new form's element colour (gold for a rebirth, the stage's own cyan while it is secret).
  const element = encrypted || refs.to === null ? null : speciesTaxonomy(refs.to)?.element;
  if (ELEMENT_PALETTE[element]) {
    const palette = juicyPaletteCss(ELEMENT_PALETTE[element]);
    root.style.setProperty("--morph-hit", palette.main);
    root.style.setProperty("--morph-hit-core", palette.core);
    root.dataset.element = element;
  }

  // Backdrop: a static lattice, travelling pulse rings, the word lanes, speed lines.
  const tunnel = node(doc, "div", "cm-morph__tunnel");
  const pulses = Array.from({ length: PULSES[env.motion] }, () => {
    const ring = node(doc, "i", "cm-morph__pulse");
    tunnel.append(ring);
    return ring;
  });
  const lanesHost = node(doc, "div", "cm-morph__lanes");
  lanesHost.setAttribute("aria-hidden", "true");
  const hostBox = (fullscreen ? doc.documentElement : host).getBoundingClientRect?.() ?? {};
  const lanes = textLanes(doc, lanesHost, env.motion, {
    width: (fullscreen ? doc.defaultView?.innerWidth : 0) || hostBox.width || 400,
    height: (fullscreen ? doc.defaultView?.innerHeight : 0) || hostBox.height || 700 }, revert);
  const speed = node(doc, "div", "cm-morph__speed");

  // The 3-D stage, back to front: glow, rays, plinth, light column, far ring
  // halves and risers, motes on the far side, the partner, near ring halves and
  // risers, motes on the near side, the flash, the shock ring and the shards.
  const core = node(doc, "div", "cm-morph__core");
  core.style.setProperty("--foot", `${FOOT * 100}%`);
  const aura = node(doc, "i", "cm-morph__aura");
  const rays = moves ? node(doc, "i", "cm-morph__rays") : null;
  const plinth = node(doc, "div", "cm-morph__plinth");
  const ripple = moves ? node(doc, "i", "cm-morph__ripple") : null;
  const pillar = node(doc, "i", "cm-morph__pillar");
  core.append(...[aura, rays, plinth, ripple, pillar].filter(Boolean));
  const rings = { back: [ringHalf(doc, core, "back", "main"), ringHalf(doc, core, "back", "outer")], front: [] };
  const risers = [];
  for (let i = 0; i < RISERS[env.motion]; i++) risers.push({ back: ringHalf(doc, core, "back", "riser") });
  // Each mote is drawn once per side; only the side it is on shows.
  const orbits = [node(doc, "div", "cm-morph__orbit"), node(doc, "div", "cm-morph__orbit cm-morph__orbit--front")];
  const motesAround = Array.from({ length: ORBIT[env.motion] }, (_, i) => orbits.map(side => {
    const mote = node(doc, "i", "cm-morph__orbit-mote");
    mote.style.setProperty("--lift", `${8 + (i % 4) * 16}%`);
    side.append(mote);
    return mote;
  }));
  core.append(orbits[0]);
  const converge = node(doc, "div", "cm-morph__converge");
  const inbound = shardRing(doc, converge, INBOUND[env.motion], "cm-morph__shard");
  const figure = node(doc, "div", "cm-morph__figure");
  const fromSlot = node(doc, "div", "cm-morph__form cm-morph__form--from");
  const toSlot = node(doc, "div", "cm-morph__form cm-morph__form--to");
  figure.append(fromSlot, toSlot);
  core.append(converge, figure);
  rings.front.push(ringHalf(doc, core, "front", "main"), ringHalf(doc, core, "front", "outer"));
  for (const riser of risers) riser.front = ringHalf(doc, core, "front", "riser");
  const flash = moves ? node(doc, "i", "cm-morph__flash") : null;
  const shock = moves ? node(doc, "i", "cm-morph__shock") : null;
  const burst = node(doc, "div", "cm-morph__burst");
  // A rebirth draws its light in; only an evolution throws shards out.
  const outbound = revert ? [] : shardRing(doc, burst, OUTBOUND[env.motion], "cm-morph__shard cm-morph__shard--out");
  const motes = revert ? shardRing(doc, burst, REBIRTH_MOTES[env.motion], "cm-morph__mote") : [];
  core.append(...[orbits[1], flash, shock, burst].filter(Boolean));

  // Nameplate and panel.
  const plate = node(doc, "div", "cm-morph__plate");
  plate.append(node(doc, "span", "cm-morph__plate-kicker", revert ? juicyText("evolution.revert") : juicyText("evolution.done")));
  const shownName = to.name || "？？？？";
  const plateTitle = node(doc, "strong", "cm-morph__plate-title");
  const paintPlate = stage => {
    plateTitle.textContent = `【${stage ? juicyText("evolution.plate", { name: shownName, stage }) : shownName}】`;
  };
  paintPlate(to.stageLabel);
  plate.append(plateTitle);
  if (encrypted) plate.append(node(doc, "span", "cm-morph__cipher-tag", juicyText("encrypted")));
  const panel = node(doc, "div", "cm-morph__panel");
  let rolling = [], badge = null, released = false;
  // Live mode waits for the native form write (an evolution's and a rebirth's
  // alike); any arrival settles it, even an empty one, so the overlay can
  // always be dismissed.
  let statsArrived = mode !== "live" || (Array.isArray(statsDiff) && statsDiff.length > 0);
  /** The new special's badge; late details swap it alone, so the rolling numbers never restart. */
  function paintBadge() {
    if (!special?.name || revert) return;
    const next = node(doc, "div", "cm-morph__badge");
    next.append(node(doc, "span", "cm-morph__badge-kicker", juicyText("evolution.special")),
      node(doc, "strong", "cm-morph__badge-name", encrypted ? "？？？？" : special.name));
    if (badge) { badge.after(next); badge.remove(); }
    else panel.append(next);
    badge = next;
  }
  function fillPanel(stats) {
    panel.replaceChildren();
    rolling = [];
    badge = null;
    if (revert) {
      panel.append(node(doc, "p", "cm-morph__inherit", `▲ ${juicyText("evolution.inherit")}`));
    } else if (Array.isArray(stats) && stats.length) {
      const { list, nums } = statRows(doc, stats);
      panel.append(list);
      rolling = nums;
    } else if (Array.isArray(traits) && traits.length) {
      panel.append(node(doc, "p", "cm-morph__panel-title", juicyText("evolution.traits")));
      const chips = node(doc, "div", "cm-morph__traits");
      for (const trait of traits.slice(0, 6)) chips.append(node(doc, "span", "cm-morph__trait", trait));
      panel.append(chips);
    } else if (mode === "live" && !statsArrived && !released) {
      panel.append(node(doc, "p", "cm-morph__saving", juicyText("evolution.saving")));
    }
    paintBadge();
    if (lockedNote) panel.append(withGameIcon(node(doc, "p", "cm-morph__locked", lockedNote), "lock", 18, doc));
  }
  fillPanel(statsDiff);
  const hint = node(doc, "span", "cm-morph__hint", juicyText(mode === "live" ? "hint.speed" : "hint.continue"));
  const said = node(doc, "p", "cm-visually-hidden");
  said.setAttribute("role", "status");
  said.textContent = revert ? juicyText("evolution.revert") : `${juicyText("evolution.done")} ${shownName}`;
  root.append(tunnel, lanesHost, speed, core, plate, panel, hint, said);
  host.append(root);

  // ------------------------------------------------------------- timeline
  let phase = "playing", endTimer = null, exitTimer = null, safety = null, patience = null, revealed = false;
  const timeline = [], loops = [], laneRuns = [], orbitRuns = [], bandRuns = [];
  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());
  // The run's own clock is an animation like every part: on a slow phone the
  // first frame comes late and all parts start with it, so a body that loads
  // later must ask this clock, not the wall's.
  const started = now(), clock = typeof root.animate === "function" ? root.animate([{ visibility: "visible" }, { visibility: "visible" }], { duration: 600000 }) : null;
  const elapsed = () => (typeof clock?.currentTime === "number" ? clock.currentTime : now() - started);
  // The show waits for its actors: while a body loads, only the backdrop is up
  // and every part holds at its first beat (begin() lets them go together).
  let held = false, hurried = false;
  const animate = (target, keyframes, options, loop = false) => {
    if (!target || typeof target.animate !== "function") return null;
    const animation = target.animate(keyframes, { fill: "both", ...options });
    (loop ? loops : timeline).push(animation);
    if (held && !loop) animation.pause();
    return animation;
  };
  /** A part that arrives late shares the run's start: a new animation left alone would only start with its first painted frame. */
  const inStep = animation => {
    try {
      if (phase !== "playing") animation?.finish();
      else if (animation && typeof clock?.startTime === "number") animation.startTime = clock.startTime;
    } catch { /* a fake or finished clock */ }
    return animation;
  };
  /** Lay a part's whole course on the run's clock. */
  const track = (target, beats) => inStep(animate(target, cyberMorphTrack(beats), { duration: length, easing: "linear" }));
  const drop = animation => {
    if (!animation) return;
    animation.cancel();
    const at = timeline.indexOf(animation);
    if (at >= 0) timeline.splice(at, 1);
  };
  if (moves) {
    animate(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
    if (clock) { held = true; clock.pause(); }
    // Two pairs of rings travel outwards while the forms change; none are left for the burst.
    pulses.forEach((ring, i) => animate(ring, [
      { opacity: 0, transform: "scale(0.15)", easing: "cubic-bezier(.4,0,1,1)" },
      { opacity: 0.8, offset: 0.35, transform: "scale(0.75)", easing: "linear" },
      { opacity: 0, transform: "scale(2.4)" }
    ], { duration: 1000, delay: 160 + i * 500, iterations: 2 }));
    // Word lanes: far ones drift, near ones rush; they hurry in Stage 2, are drawn out by the hold and rest behind the result.
    for (const { element: strip, track: words, lane, ms } of lanes) {
      const [a, b] = lane.dir < 0 ? ["0%", "-50%"] : ["-50%", "0%"], axis = lane.axis === "x" ? "X" : "Y";
      laneRuns.push(animate(words, [{ transform: `translate${axis}(${a})` }, { transform: `translate${axis}(${b})` }],
        { duration: ms, iterations: Infinity, easing: "linear" }, true));
      const [bright, rest] = CYBER_MORPH_LANE_LIGHT[lane.depth];
      track(strip, [[lane.depth === "near" ? 160 : 60, { opacity: 0 }, EASE.out], [520, { opacity: bright }], [T.inhale, { opacity: bright }, EASE.in],
        [T.hold, { opacity: bright * 0.35 }], [T.stage2, { opacity: bright * 0.35 }, EASE.out], [T.contact, { opacity: bright }, EASE.inOut], [T.panel, { opacity: rest }]]);
    }
    track(speed, [
      [0, { opacity: 0, transform: "rotate(0deg) scale(1)" }],
      [320, { opacity: 0.3, transform: "rotate(2deg) scale(1)" }],
      [T.stage1, { opacity: 0.3, transform: "rotate(5deg) scale(1)" }, EASE.in],
      [T.hold, { opacity: 0.75, transform: "rotate(13deg) scale(1)" }],
      [T.stage2, { opacity: 0.2, transform: "rotate(13deg) scale(0.96)" }, EASE.out],
      [T.stage2 + 70, { opacity: 0.9, transform: "rotate(14deg) scale(1.06)" }, EASE.out],
      [T.landed, { opacity: 0.12, transform: "rotate(15deg) scale(1.1)" }]
    ]);
    track(plinth, [[60, { opacity: 0, transform: "translateX(-50%) scale(0, 1)" }, "cubic-bezier(.2,.9,.3,1.2)"],
      [420, { opacity: 1, transform: "translateX(-50%) scale(1, 1)" }], [T.contact, { opacity: 1, transform: "translateX(-50%) scale(1, 1)" }, EASE.out],
      [T.contact + 50, { opacity: 1, transform: "translateX(-50%) scale(1.08, 1.16)" }, EASE.out], [T.landed + 60, { opacity: 1, transform: "translateX(-50%) scale(1, 1)" }]]);
    // The column climbs out of the plinth, narrows to a thread in the hold and flares at the burst.
    const column = (x, y) => `translateX(-50%) scale(${x}, ${y})`;
    track(pillar, [
      [0, { opacity: 0, transform: column(1, 0) }, EASE.out],
      [700, { opacity: 0.42, transform: column(1, 0.8) }],
      [T.stage1, { opacity: 0.42, transform: column(1, 0.8) }, EASE.inOut],
      [T.inhale, { opacity: 0.95, transform: column(1, 1.06) }, EASE.in],
      [T.hold, { opacity: 1, transform: column(0.4, 1.12) }],
      [T.stage2, { opacity: 1, transform: column(0.34, 1.12) }, EASE.out],
      [T.colour, { opacity: revert ? 0.8 : 1, transform: column(revert ? 1 : 1.35, 1.14) }, EASE.out],
      [T.landed, { opacity: 0.2, transform: column(1, 1) }]
    ]);
    // The ring halves rise into place together, draw in, hold, and are thrown open by the burst.
    for (const { half, band } of [...rings.back, ...rings.front]) {
      const outer = half.classList.contains("cm-morph__ring3d--outer"), open = revert ? (outer ? 1.22 : 1.14) : outer ? 1.58 : 1.4;
      const at = (opacity, scale, rise = 0) => ({ opacity, translate: `0 ${rise}px`, scale: String(scale) });
      track(half, [
        [outer ? 90 : 0, at(0, 0.7, 26), EASE.out], [outer ? 680 : 600, at(1, 1), EASE.inOut], [T.stage1 - 40, at(1, 0.9), EASE.out], [T.stage1 + 220, at(1, 1)],
        [T.inhale, at(1, 1), EASE.in], [T.hold, at(1, 0.74)], [T.stage2, at(1, 0.72), EASE.out],
        [T.stage2 + 130, at(1, open), EASE.inOut], [T.landed + 120, at(0.5, 1.06)]
      ]);
      bandRuns.push(animate(band, [{ transform: "rotate(0deg)" }, { transform: `rotate(${outer ? -360 : 360}deg)` }],
        { duration: outer ? 3400 : 2400, iterations: Infinity, easing: "linear" }, true));
    }
    // Risers: thin rings that climb the column twice each, both halves together, until the hold.
    risers.forEach((riser, i) => {
      const delay = 300 + i * 560;
      for (const { half } of [riser.back, riser.front]) {
        animate(half, [
          { opacity: 0, translate: "0 0", scale: "1.05", easing: "cubic-bezier(.3,0,.7,1)" },
          { opacity: 0.85, offset: 0.25, translate: "0 -12%", scale: "0.95", easing: "cubic-bezier(.3,0,.7,1)" },
          { opacity: 0, translate: "0 -62%", scale: "0.55" }
        ], { duration: (T.inhale + 200 - delay) / 2, delay, iterations: 2 });
      }
    });
    // Motes circle the partner; the hold draws them into it and the burst has spent them.
    motesAround.forEach((sides, i) => {
      const turns = 12, phase0 = (i / motesAround.length) * Math.PI * 2;
      sides.forEach((mote, front) => {
        const frames = [];
        for (let k = 0; k <= turns; k++) {
          const angle = phase0 + (k / turns) * Math.PI * 2, near = Math.sin(angle) > 0;
          frames.push({ offset: k / turns, opacity: near === Boolean(front) ? (near ? 1 : 0.55) : 0,
            transform: `translate(calc(var(--orbit-rx) * ${Math.cos(angle).toFixed(3)}), calc(var(--orbit-ry) * ${Math.sin(angle).toFixed(3)} - ${(Math.sin((k / turns) * Math.PI) * 26).toFixed(1)}px)) scale(${near ? 1.25 : 0.7})` });
        }
        orbitRuns.push(animate(mote, frames, { duration: 1700 + (i % 3) * 300, iterations: Infinity, easing: "linear" }, true));
      });
    });
    if (motesAround.length) for (const side of orbits) track(side, [[260, { opacity: 0, transform: "scale(1)" }, EASE.out], [700, { opacity: 1, transform: "scale(1)" }],
      [T.inhale, { opacity: 1, transform: "scale(1)" }, EASE.in], [T.hold, { opacity: 0, transform: "scale(0.15)" }]]);
    track(aura, [[0, { opacity: 0, scale: "0.8" }, EASE.out], [600, { opacity: 0.8, scale: "1" }], [T.inhale, { opacity: 0.9, scale: "1" }, EASE.in],
      [T.hold, { opacity: 0.6, scale: "0.6" }], [T.stage2, { opacity: 0.6, scale: "0.55" }, EASE.out], [T.colour + 40, { opacity: 1, scale: "1.3" }, EASE.inOut],
      [T.panel, { opacity: 0.8, scale: "1" }]]);
    // The hold draws the last light in to the body's centre...
    inbound.forEach((shard, i) => animate(shard, [
      { opacity: 0, transform: "rotate(var(--a)) translateX(var(--r)) scale(1)", easing: EASE.in },
      { opacity: 1, offset: 0.3, transform: "rotate(var(--a)) translateX(calc(var(--r) * 0.86)) scale(1)", easing: EASE.in },
      { opacity: 0, transform: "rotate(var(--a)) translateX(0) scale(0.2)" }
    ], { duration: 360, delay: T.hold - 400 + (i % 4) * 14 }));
    motes.forEach((mote, i) => animate(mote, [
      { opacity: 0, transform: "rotate(var(--a)) translateY(calc(var(--r) * -1.5)) scale(0.5)", easing: "ease-out" },
      { opacity: 1, offset: 0.3, transform: "rotate(calc(var(--a) + 40deg)) translateY(calc(var(--r) * -1.2)) scale(1)", easing: EASE.in },
      { opacity: 0, transform: "rotate(calc(var(--a) + 150deg)) translateY(0) scale(0.3)" }
    ], { duration: 1300, delay: 1060 + (i % 6) * 36 }));
    // ...and the burst opens from there: flash, shock ring, rays and shards.
    const glow = flashes * (revert ? 0.7 : 1);
    track(flash, [
      [0, { opacity: 0, transform: "translate(-50%, -50%) scale(0.2)" }], [T.stage2 - 20, { opacity: 0, transform: "translate(-50%, -50%) scale(0.2)" }, EASE.out],
      [T.stage2 + 40, { opacity: 0.95 * glow, transform: "translate(-50%, -50%) scale(1)" }, EASE.out],
      [T.stage2 + 120, { opacity: 0.22 * glow, transform: "translate(-50%, -50%) scale(1.3)" }], [T.stage2 + 280, { opacity: 0, transform: "translate(-50%, -50%) scale(1.5)" }]
    ]);
    track(shock, [
      [0, { opacity: 0, transform: "translate(-50%, -50%) scale(0.2)" }], [T.stage2, { opacity: 0, transform: "translate(-50%, -50%) scale(0.2)" }],
      [T.stage2 + 20, { opacity: revert ? 0.5 : 1, transform: "translate(-50%, -50%) scale(0.3)" }, EASE.out],
      [T.stage2 + 460, { opacity: 0, transform: `translate(-50%, -50%) scale(${revert ? 1.2 : 1.9})` }]
    ]);
    track(rays, [
      [0, { opacity: 0, transform: "translate(-50%, -50%) rotate(0deg) scale(0.3)" }], [T.stage2, { opacity: 0, transform: "translate(-50%, -50%) rotate(0deg) scale(0.3)" }, EASE.out],
      [T.colour + 60, { opacity: 0.95 * (revert ? 0.6 : 1), transform: "translate(-50%, -50%) rotate(8deg) scale(1.06)" }, EASE.out],
      [T.panel, { opacity: 0.34, transform: "translate(-50%, -50%) rotate(16deg) scale(1)" }]
    ]);
    outbound.forEach((shard, i) => animate(shard, [
      { opacity: 1, transform: "rotate(var(--a)) translateX(12px) scale(0.5)", easing: EASE.out },
      { opacity: 1, offset: 0.35, transform: "rotate(var(--a)) translateX(calc(var(--r) * 1.1)) scale(1.2) rotate(70deg)", easing: "ease-in" },
      { opacity: 0, transform: "rotate(var(--a)) translateX(calc(var(--r) * 1.45)) scale(0.7) rotate(160deg)" }
    ], { duration: 560, delay: T.stage2 + (i % 4) * 12, fill: "forwards" }));
    // The stage shudders once with the burst and dips once under the landing.
    if (rich && !revert) track(core, [[T.stage2, { translate: "0 0" }], [T.stage2 + 28, { translate: "-5px 3px" }], [T.stage2 + 64, { translate: "4px -3px" }],
      [T.stage2 + 104, { translate: "-3px 2px" }], [T.stage2 + 148, { translate: "2px -1px" }], [T.stage2 + 190, { translate: "0 0" }],
      [T.contact, { translate: "0 0" }, EASE.out], [T.contact + 36, { translate: "0 5px" }, EASE.inOut], [T.landed, { translate: "0 0" }]]);
    if (!revert) track(ripple, [[T.contact, { opacity: 0, transform: "translateX(-50%) scale(0.5)" }], [T.contact + 16, { opacity: 0.95, transform: "translateX(-50%) scale(0.56)" }, EASE.out],
      [T.contact + 440, { opacity: 0, transform: "translateX(-50%) scale(1.5)" }]]);
    track(plate, [
      [T.plate, { opacity: 0, transform: "skewX(-12deg) scale(1.3)" }, EASE.in],
      [T.plate + 130, { opacity: 1, transform: "skewX(-12deg) scale(0.97)" }, EASE.out],
      [T.plate + 230, { opacity: 1, transform: "skewX(-12deg) scale(1)" }]
    ]);
    track(panel, [[T.panel, { opacity: 0, transform: "translateY(16px)" }, EASE.out], [T.panel + 240, { opacity: 1, transform: "translateY(0)" }]]);
  } else {
    animate(root, [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  }
  const timelineEnd = moves ? length : 160;

  function rollNumbers(delay) {
    if (!moves) return;
    for (const num of rolling) {
      const fromValue = Number(num.dataset.from), toValue = Number(num.dataset.to);
      animate(num, [{ "--cm-morph-n": fromValue }, { "--cm-morph-n": toValue }],
        { duration: 640, delay, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  }
  rollNumbers(moves ? T.panel + 120 : 0);

  const beats = [];
  let sounds = [], resolveDone;
  const done = new Promise(resolve => { resolveDone = resolve; });
  const hush = () => { for (const sound of sounds) sound?.stop?.(); sounds = []; };

  // The overlay may leave once the write has reported, or once the safety has
  // given up on it; a report that comes after that is still shown.
  function ready() { return statsArrived || released; }
  const paintHint = () => { hint.textContent = juicyText(ready() ? "hint.continue" : "hint.speed"); };
  // Timers are animation clocks on the root when Web Animations exist, so the
  // run's pacing follows the document timeline (a hidden tab or a slowed
  // timeline keeps the beats in step); plain timers otherwise.
  function clockAfter(ms, fn) {
    if (typeof root.animate === "function") {
      const beat = root.animate([{ visibility: "visible" }, { visibility: "visible" }], { duration: Math.max(1, ms) });
      beat.finished.then(fn, () => {});
      return beat;
    }
    const id = setTimer?.(fn, ms);
    return { cancel: () => clearTimer?.(id) };
  }
  /** A beat of the run itself: it holds and starts with the rest. */
  function beatAt(ms, fn) {
    const beat = clockAfter(ms, fn);
    if (held) beat.pause();
    return beat;
  }
  /** Every actor is on the stage: all the held parts start on the same frame. */
  function begin() {
    if (!held) return;
    held = false;
    for (const part of [clock, ...timeline, ...beats, endTimer, safety]) if (part?.playState === "paused") part.play();
    if (hurried) settle();
  }

  // ------------------------------------------------------------- the bodies
  // Each form is its real idle loop. One that has none (an egg, a cipher, a
  // failed load) shows its portrait; one that is merely late is waited for a
  // moment, so an illustration never turns into the partner in plain view.
  const form = (which, slot, portrait) => ({ which, slot, portrait, ref: refs[which], motion: null, cheers: false, settled: refs[which] === null, art: null, kind: "none",
    sprite: null, size: 0, height: 0, strobe: null, course: null });
  const forms = { from: form("from", fromSlot, from.portrait), to: form("to", toSlot, to.portrait) };
  const pair = [forms.from, forms.to];
  let native = 0, waited = false, calmed = false, lift = null, newcomer = false;
  function setArt(target, art, kind) {
    const first = !target.art;
    target.art?.remove();
    target.art = art;
    target.kind = kind;
    target.slot.append(art);
    root.dataset[`${target.which}Art`] = kind;
    if (!moves) return;
    // The strobe rides on the art itself, a small box.
    drop(target.strobe);
    target.strobe = inStep(animate(art, strobeKeyframes(cyberMorphStrobe(target.which, { encrypted: encrypted && !revert, steady: flashes < 1 }), length), { duration: length }));
    if (first && target.which === "from" && phase === "playing") animate(target.slot, [{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], { duration: 240, easing: "ease-out" });
  }
  /** What stands in for a form without motion: its portrait, else a drawn egg or a generic data body (never a real outline). */
  function mountStill(target) {
    const egg = revert && target.which === "to", side = `cm-morph__art--${target.which}`;
    const drawn = () => {
      setArt(target, node(doc, "div", `cm-morph__art ${side} ${egg ? "cm-morph__egg" : "cm-morph__sil-body--cipher"}`), egg ? "egg" : "cipher");
      // A secret form is a plain glowing shape; its question mark says it is no egg.
      if (!encrypted || target.which !== "to" || egg) return;
      const mark = node(doc, "span", "cm-morph__cipher-mark", "？");
      mark.setAttribute("aria-hidden", "true");
      target.slot.append(mark);
      if (moves) track(mark, [[T.colour, { opacity: 0 }, EASE.out], [T.landed, { opacity: 1 }]]);
    };
    const image = artImage(doc, egg ? `${side} cm-morph__egg-art` : side, target.portrait, () => { if (target.art === image && phase !== "gone") drawn(); });
    if (image) setArt(target, image, egg ? "egg-art" : "portrait"); else drawn();
  }
  function mountSprite(target) {
    const scale = native / showcaseDensity(target.motion), box = showcaseDrawnBounds(target.motion, [IDLE]);
    const sprite = createSpriteMotion({ doc, motion: target.motion, scale, reducedMotion: !moves });
    sprite.play(IDLE);
    sprite.element.classList.add("cm-morph__art");
    sprite.element.classList.add(`cm-morph__art--${target.which}`);
    target.sprite?.dispose();
    target.sprite = sprite;
    target.height = -box.top * scale;
    target.size = Math.sqrt(Math.max(1, (box.right - box.left) * scale * target.height));
    setArt(target, sprite.element, "sprite");
    if (calmed && target === forms.from) sprite.suspend();
  }
  /** The free space round the partner's feet. */
  function sceneRoom() {
    const box = core.getBoundingClientRect?.() ?? { width: 0, height: 0 }, wide = root.getBoundingClientRect?.().width || box.width;
    return box.width > 0 && box.height > 0 ? { width: Math.min(box.width * 1.1, wide - 24), height: Math.max(40, box.height * (1 - FOOT) - 34) } : { width: 260, height: 220 };
  }
  function arrange() {
    if (phase === "gone") return;
    const open = waited || pair.every(target => target.settled), loaded = pair.filter(target => target.motion);
    if (open && loaded.length) {
      const zoom = showcaseSharedNative(loaded.map(target => target.motion), { ...sceneRoom(), maxNative: MAX_NATIVE, minNative: MIN_NATIVE, sequences: [IDLE, CHEER] });
      const rescale = zoom !== native;
      native = zoom;
      for (const target of loaded) if (!target.sprite || rescale) mountSprite(target);
    }
    for (const target of pair) if (!target.art && !target.motion && (target.settled || waited)) mountStill(target);
    if (revert) {
      const egg = Math.round(clamp(forms.from.height * 0.85 || 140, 84, 190));
      core.style.setProperty("--egg-h", `${egg}px`);
      forms.to.height = egg;
      forms.to.size = forms.from.size ? egg * 0.88 : 0;
    }
    // The light, the flash and the shards all open from the middle of the body.
    core.style.setProperty("--body-mid", `${Math.round((forms.to.height || forms.from.height || 220) / 2)}px`);
    if (moves) layCourses();
    if (revealed) reveal();
    if (open) begin();
  }
  /** The bodies' own movement, from their feet: crouch, lift, grow from the old size to the new, burst, land. */
  function layCourses() {
    const grow = forms.from.size && forms.to.size ? clamp(forms.to.size / forms.from.size, 0.4, 2.5) : 1;
    const s = (x, y = x) => ({ transform: `scale(${x.toFixed(3)}, ${y.toFixed(3)})` });
    const during = [1250, 1480, 1690, 1880, 2050, 2200, 2330];
    for (const target of pair) drop(target.course);
    forms.from.course = track(fromSlot, [[0, s(0.96), EASE.out], [260, s(1)], [780, s(1), EASE.in], [T.stage1 - 50, s(1.07, 0.88), EASE.out],
      [T.stage1 + 90, s(0.96, 1.06), EASE.inOut], ...during.map(ms => [ms, s(cyberMorphGrowth(ms, grow))]), [T.hold, s(grow)]]);
    forms.to.course = track(toSlot, [[0, s(1 / grow)], [T.stage1, s(1 / grow)], ...during.map(ms => [ms, s(cyberMorphGrowth(ms, grow) / grow)]),
      [T.hold, s(1), EASE.in], [T.stage2, s(0.94), EASE.out],
      ...(revert ? [[T.colour + 60, s(1.04), EASE.inOut], [T.landed, s(1)]]
        : [[T.colour, s(1.07, 1.14), EASE.inOut], [T.contact, s(0.96, 1.06), EASE.out], [T.contact + 50, s(1.1, 0.86), EASE.inOut],
          [T.contact + 150, s(0.97, 1.05), EASE.inOut], [T.contact + 240, s(1)]])]);
    const up = clamp((forms.to.height || forms.from.height || 160) * 0.11, 10, 24), y = px => ({ translate: `0 ${(-px).toFixed(1)}px` });
    drop(lift);
    lift = track(figure, [[0, y(0)], [T.stage1 - 50, y(0), EASE.out], [T.stage1 + 200, y(up * 0.5), EASE.inOut], [T.inhale, y(up * 0.7), EASE.inOut], [T.hold, y(up)],
      ...(revert ? [[T.stage2, y(up), EASE.inOut], [T.landed, y(0)]] : [[T.stage2, y(up), EASE.out], [T.colour + 20, y(up * 1.4), EASE.in], [T.contact, y(0)]])]);
  }
  for (const target of pair) {
    if (target.ref === null) continue;
    let request = null;
    try { request = loadMotion?.(target.ref); } catch { request = null; }
    if (!request) { target.settled = true; continue; }
    void Promise.resolve(request).then(motion => (motion ? decodeMotion(doc, motion) : null)).catch(() => null).then(loaded => arrived(target, loaded));
  }
  /** A load ended. After the wait, a body only changes where nobody sees it change: as a silhouette. */
  function arrived(target, loaded) {
    target.settled = true;
    if (phase === "gone") return;
    if (waited && target.art) {
      if (!loaded || (moves && (phase !== "playing" || elapsed() >= T.hold))) return;
      newcomer = moves && elapsed() < T.stage1;
    }
    if (loaded) { target.motion = loaded.motion; target.cheers = loaded.cheers; }
    if (!newcomer) arrange();
  }
  /** Bring on the body that came late, now that the silhouettes hide the change. */
  function welcome() {
    if (!newcomer) return;
    newcomer = false;
    arrange();
  }

  // Once it has landed the new form cheers, once, then idles.
  function reveal() {
    revealed = true;
    const sprite = forms.to.sprite;
    if (!sprite || encrypted || !forms.to.cheers || sprite.getSequence() === CHEER) return;
    sprite.play(CHEER, { loop: false, onEnd: () => sprite.play(IDLE) });
  }
  /** After the burst the stage only drifts: slow words, slow rings, no motes, and the old body stops. */
  function calm() {
    calmed = true;
    for (const run of laneRuns) run?.updatePlaybackRate?.(0.3);
    for (const run of bandRuns) run?.updatePlaybackRate?.(0.35);
    for (const run of orbitRuns.splice(0)) { run?.cancel(); loops.splice(loops.indexOf(run), 1); }
    forms.from.sprite?.suspend();
  }
  if (moves) {
    primeGameSfxGroup("ceremony", ceremonyAudioOutput(), { keys: ["rise", revert ? "revert" : "morph"] });
    beats.push(beatAt(CYBER_MORPH_SOUND.charge, () => { sounds.push(playCeremonySound("rise", doc)); }),
      beatAt(revert ? CYBER_MORPH_SOUND.revert : CYBER_MORPH_SOUND.morph, () => { sounds.push(playCeremonySound(revert ? "revert" : "morph", doc)); }),
      beatAt(T.stage1, () => { welcome(); for (const run of laneRuns) run?.updatePlaybackRate?.(2.2); }),
      beatAt(T.stage2 + 40, calm),
      beatAt(T.landed, () => { if (!revealed) reveal(); }));
  } else reveal();

  /** The result stays its whole reading time in view: never while the tab is hidden, nor before the report. */
  function scheduleDismiss(delay) {
    endTimer?.cancel();
    endTimer = ready() && !doc.hidden ? clockAfter(delay, () => dismiss(false)) : null;
  }
  function settle() {
    if (phase !== "playing") return false;
    if (held) { hurried = true; return true; }
    phase = "settled";
    root.dataset.state = "settled";
    // No beat of the skipped part may still fire on the settled stage.
    for (const beat of beats) beat.cancel();
    welcome();
    for (const animation of [...timeline]) { try { animation.finish(); } catch { /* an infinite or cancelled animation */ } }
    calm();
    if (!revealed) reveal();
    hush();
    paintHint();
    scheduleDismiss(T.holdMs);
    return true;
  }
  function finish(skipped) {
    if (phase === "gone") return;
    phase = "gone";
    endTimer?.cancel(); safety?.cancel(); patience?.cancel(); clearTimer?.(exitTimer);
    for (const beat of beats) beat.cancel();
    for (const animation of [...timeline, ...loops]) { try { animation?.cancel(); } catch { /* already gone */ } }
    timeline.length = loops.length = laneRuns.length = bandRuns.length = orbitRuns.length = 0;
    for (const target of pair) { target.sprite?.dispose(); target.sprite = null; }
    hush();
    // Drop decoded portrait pixels with the node.
    for (const image of root.querySelectorAll("img")) image.removeAttribute("src");
    clock?.cancel();
    root.remove();
    doc.removeEventListener?.("keydown", onKey, true);
    doc.removeEventListener?.("visibilitychange", onVisibility);
    resolveDone(Object.freeze({ mode, skipped, elapsedMs: Math.round(elapsed()) }));
    onDone?.();
  }
  function dismiss(skipped = true) {
    if (phase === "gone" || phase === "leaving") return;
    phase = "leaving";
    root.dataset.state = "leaving";
    endTimer?.cancel(); endTimer = null;
    const leave = root.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: env.motion === "reduced" ? 120 : 220, fill: "forwards" });
    if (leave) loops.push(leave);
    exitTimer = setTimer?.(() => finish(skipped), env.motion === "reduced" ? 120 : 220);
  }
  function onTap(event) {
    event.preventDefault();
    event.stopPropagation();
    if (phase === "playing") {
      if (mode === "live") onSpeed?.(6);
      settle();
    } else if (phase === "settled") {
      if (ready()) dismiss(true);
      else onSpeed?.(6);
    }
  }
  function onKey(event) {
    if (phase === "gone" || !["Escape", "Enter", " "].includes(event.key)) return;
    event.stopPropagation();
    event.preventDefault();
    // A held key is one tap, not a tap to hurry and another to leave.
    if (!event.repeat) onTap(event);
  }
  function onVisibility() {
    if (doc.hidden) { settle(); endTimer?.cancel(); endTimer = null; }
    else if (phase === "settled") scheduleDismiss(T.holdMs);
  }
  root.addEventListener("pointerdown", onTap);
  doc.addEventListener?.("keydown", onKey, true);
  doc.addEventListener?.("visibilitychange", onVisibility);
  endTimer = beatAt(timelineEnd, () => {
    if (phase !== "playing") return;
    phase = "settled";
    root.dataset.state = "settled";
    paintHint();
    scheduleDismiss(T.holdMs);
  });
  // Live safety: should the form write never report, the overlay still lets go.
  if (!statsArrived) safety = beatAt(timelineEnd + T.statsTimeoutMs, () => {
    if (ready() || phase === "gone") return;
    released = true;
    if (!revert) fillPanel(null);
    if (phase !== "settled") return;
    paintHint();
    scheduleDismiss(T.holdMs);
  });
  arrange();
  // Not paused with the rest: it is what ends the wait.
  patience = pair.every(target => target.settled) ? null : clockAfter(PORTRAIT_WAIT_MS, () => { waited = true; arrange(); });
  try { root.focus({ preventScroll: true }); } catch { /* focus is a courtesy */ }

  return Object.freeze({
    element: root,
    done,
    settle,
    dismiss: () => dismiss(true),
    dispose: () => finish(true),
    /** Live mode: the real stat change, once the native clock wrote the form. */
    setStats(stats) {
      if (phase === "gone" || phase === "leaving" || (mode === "live" && statsArrived)) return false;
      statsArrived = true;
      safety?.cancel(); safety = null;
      // A rebirth's panel already says all it will say: only the wait ends.
      if (!revert) fillPanel(Array.isArray(stats) && stats.length ? stats : null);
      const late = elapsed() >= T.panel || phase !== "playing";
      if (!revert && late && env.motion !== "reduced") {
        animate(panel, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 240, easing: "ease-out" });
      }
      rollNumbers(late ? 60 : Math.max(0, T.panel + 120 - elapsed()));
      if (phase === "settled") { paintHint(); scheduleDismiss(T.holdMs + (rolling.length && moves ? 700 : 0)); }
      return true;
    },
    /** Details resolved after start (stage label, the new special); the plate and badge update in place. */
    setDetails({ stageLabel = null, special: nextSpecial = null } = {}) {
      if (phase === "gone") return false;
      if (stageLabel) paintPlate(stageLabel);
      if (nextSpecial?.name && !revert) { special = nextSpecial; paintBadge(); }
      return true;
    },
    getState: () => Object.freeze({ phase, mode, statsArrived, released, held, motion: env.motion, animations: timeline.length + loops.length,
      art: Object.freeze({ from: forms.from.kind, to: forms.to.kind }), revealed })
  });
}
