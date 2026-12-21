import { showcaseSharedNative, showcaseDensity, showcaseDrawnBounds } from "../juicy/spriteMotionPlayer.js";
import { raisingOriginalBodyOffset, raisingOriginalBodyScale } from "../intRh2/raisingNativeSizing.js";

// GR23's ranch idle is 83 packed pixels high. Height is measured over the
// whole idle loop once, never per pose. Detail art has independent density.
const unit = 83 / 5.0411215574548915;
/** A growth-stage body (GR23 idle) in ranch native px: ratio 1 on the stage and in the field. */
export const STORY_UNIT = unit;
export const STORY_HEIGHTS = Object.freeze({
  50: 1, 169: 1.38, 92: 1.38, 175: 1, 176: 1.15, 88: 1, 52: 1.07,
  65: 1, 153: 1.15, 99: 1, 157: 1.15, 145: 1.47, 166: 1.47,
  96: 1.33, 180: 1.35, 148: 1.35, 222: 1.35
});
const sizing = { evidence: "COMPLETED_ORIGINAL_DENSITY4_LOCAL_PLAY" };
const idleHeight = motion => Math.max(1, ...motion.sequences.get(0).map(f => f.h));

// Owner 2026-12-21: a 幼生體 stood as tall as a grown partner. Eggs and babies (species 0-33) keep their own old pages,
// which put them at 0.56-1.47 of a 成長體 (GR23). On the stage they are drawn into one small band below it instead:
// the middle one at `at`, the spread kept in order but halved (square root), and never past `max`.
const SMALL_BAND = Object.freeze({ egg: { mid: 0.9, at: 0.48, min: 0.42, max: 0.56 }, baby: { mid: 0.91, at: 0.62, min: 0.5, max: 0.78 } });
export function storySmallRatio(species, ratio) {
  const band = !Number.isInteger(species) || species < 0 ? null : species < 8 ? SMALL_BAND.egg : species < 34 ? SMALL_BAND.baby : null;
  return band ? Math.min(band.max, Math.max(band.min, band.at * Math.sqrt(ratio / band.mid))) : ratio;
}

export function storyBody(species, motion, ranch = motion) {
  if (!motion) {
    // Busts and a stalled load read this too: a baby keeps its band before its pages arrive.
    const ratio = storySmallRatio(species, STORY_HEIGHTS[species] ?? 1);
    return { height: ratio*unit, ratio, density: 1 };
  }
  if (species < 8) {
    // Do not fit the transparent 96 x 88 egg page to the stage.
    const id = "e00" + species + "_digitama";
    const native = [45.75,65.5,47.5,52.75,55.5,55,59.25,68.25][species]*raisingOriginalBodyScale(id, sizing);
    const k = storySmallRatio(species, native/unit) * unit / native;
    const factor = raisingOriginalBodyScale(id, sizing) * k;
    const base = raisingOriginalBodyOffset(id, sizing);
    const offset = base && { x: base.x * k, y: 1 - (1 - base.y) * k };
    const density = showcaseDensity(motion) / factor;
    const visible = native * k, half = 7 * k;
    // `half` is the shell's half width on the ground: spacing and the floor shadow follow the smaller egg.
    return { density, height: visible, ratio: visible/unit, offset, half, fit: {
      density: 1, bounds: { left: -half, right: half, top: -visible, bottom: 0 }
    }};
  }
  const raw = STORY_HEIGHTS[species] ? STORY_HEIGHTS[species]*unit : idleHeight(ranch)/showcaseDensity(ranch);
  const height = storySmallRatio(species, raw/unit) * unit;
  const density = idleHeight(motion)/height;
  return { height, ratio: height/unit, density, fit: { ...motion, density } };
}

// Compute once per backdrop. A late entrance, a jump or a crouch cannot
// change this camera. Orientation changes recompute against the same roster.
export function storyZoom(bodies, count, { w, h }) {
  const row = [...bodies].map(body => body.fit).filter(Boolean);
  const width = Math.min(185, (w>1.6*h ? w*.52 : w) * Math.min(.33, .97/Math.max(1,count)));
  return showcaseSharedNative(row, { width, height: Math.min(170,h*.42), minNative: .5, maxNative: 5 });
}

// The walkable field draws every figure with ONE zoom, so a 幼生體 stands below a grown partner there too. A growth-stage
// body (ratio 1) gets the shorter side of the old box (0.3 of the field's width, 0.24 of its height), snapped to half
// native pixels. Only a figure whose idle frames would pass 0.6 of the width or 0.4 of the height is shrunk on its own.
// Walk frames count only for the walker: some detail sets draw them 2-3 times the idle size, and nobody else plays them.
export function storyFieldZoom({ w, h }) {
  return Math.max(.5, Math.floor(Math.min(h*.24, w*.3) / unit * 2) / 2);
}
export function storyFieldScale(motion, metrics, { w, h }, walks = false) {
  const drawn = showcaseDrawnBounds(motion, walks ? [0, 2] : [0]);
  const across = 2*Math.max(-drawn.left, drawn.right, 1), up = Math.max(-drawn.top, 1);
  return Math.min(storyFieldZoom({ w, h }) / metrics.density, w*.6/across, h*.4/up);
}

// Distribute any missing space equally around close pairs, respecting the
// scripted order and the edge. Distant actors retain their blocking marks.
export function storyPositions(actors, width, height = width) {
  const inset = width > 1.6*height ? .24 : 0;
  const span = 1-2*inset;
  const row = [...actors].filter(a => a.mark >= 0 && a.mark <= 1).sort((a,b) => a.mark-b.mark);
  // Reserve the idle silhouette plus breathing room. Share a tight lane
  // proportionally so a wide partner can use space a small neighbour leaves.
  const sizes = row.map(a => Math.max(16, a.radius || 24) + 5);
  const fit = Math.min(1, width * span * .97 / (2 * sizes.reduce((sum, r) => sum + r, 0)));
  const radius = sizes.map(r => r * fit / width);
  const x = row.map((a,i) => inset+Math.min(span-radius[i],Math.max(radius[i],a.mark*span)));
  for (let i=1; i<row.length; i++) x[i] = Math.max(x[i],x[i-1]+radius[i-1]+radius[i]);
  const n = row.length-1;
  if (n >= 0) x[n] = Math.min(x[n],1-inset-radius[n]);
  for (let i=n-1; i>=0; i--) x[i] = Math.min(x[i],x[i+1]-radius[i]-radius[i+1]);
  return new Map(row.map((actor,i) => [actor,x[i]]));
}

