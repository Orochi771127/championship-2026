// The six zones as one main line (JOURNEY_MAIN_LINE_20261208, Owner authorisation 2026-12-08).
//
// NOT original behaviour: a product layout. Each Journey zone is drawn as a map with its six stages on a dotted
// route, and the part-one story chapters ride on that route instead of a Journey tab of their own:
//
//   zone 1 綠野林間  chapter 1 before 1-1, chapter 2 after the 1-6 boss
//   zone 2 海島淺灘  chapter 3 before 2-1, with its two side stories
//   zone 3 熔岩裂谷  chapter 4      zone 4 冰原浮洲  chapter 5
//   zone 5 砂岩荒漠  chapter 6      zone 6 競技石庭  chapter 7
//
// No lock is added: a chapter opens exactly as the story map opens it (the rift chapter 1 seen flag and the
// story:vn1:* reward ledger), and a zone opens exactly as the campaign opens it. Pure data and pure functions.
import { deepFreeze } from "../contracts/championshipContracts.js";

/** Chapter nodes per zone. `at` is where it sits on the route; `play` is what the story theatre plays. */
export const JOURNEY_ZONE_CHAPTERS = deepFreeze({
  1: [{ id: "chapter1", at: "lead", kind: "chapter", number: 1, play: { chapterId: "chapter1-first-rift" } },
    { id: "chapter2", at: "end", kind: "chapter", number: 2, play: { vnChapterId: "vn1-c1" } }],
  2: [{ id: "chapter3", at: "lead", kind: "chapter", number: 3, play: { vnChapterId: "vn1-c2" } },
    { id: "side1", at: "side1", kind: "side", number: 3, play: { vnChapterId: "vn1-s1" } },
    { id: "side2", at: "side2", kind: "side", number: 3, play: { vnChapterId: "vn1-s2" } }],
  3: [{ id: "chapter4", at: "lead", kind: "chapter", number: 4, play: { vnChapterId: "vn1-c3" } }],
  4: [{ id: "chapter5", at: "lead", kind: "chapter", number: 5, play: { vnChapterId: "vn1-c4" } }],
  5: [{ id: "chapter6", at: "lead", kind: "chapter", number: 6, play: { vnChapterId: "vn1-c5" } }],
  6: [{ id: "chapter7", at: "lead", kind: "chapter", number: 7, play: { vnChapterId: "vn1-c6" } }]
});

/**
 * The route on a portrait map, in percent of the map (x from the left, y from the top), climbing from the lead
 * point at the bottom to the end point at the top. Even zones are drawn mirrored so no two maps look the same.
 * On a short landscape screen the route runs left to right on its own two rows (LANDSCAPE): a phone's 3:2 frame is
 * about 336 x 224 px, too short for the portrait zigzag turned on its side, so the stages alternate between a top
 * and a bottom row and a mark never touches its neighbour (52 px stages, a 60 px boss, 44 px chapters).
 */
const ROUTE = deepFreeze({
  lead: [50, 92], 1: [25, 80], 2: [66, 70], 3: [33, 58], 4: [72, 47], 5: [36, 35], 6: [62, 22], end: [42, 9],
  side1: [84, 86], side2: [12, 66]
});
// [lx, ly] in percent of the landscape map, for an odd zone; an even zone flips it top to bottom. The side stories
// exist only in zone 2 (even), so theirs are written so that the flip puts them in the free corners.
const LANDSCAPE = deepFreeze({
  lead: [8, 50], 1: [20, 26], 2: [31, 74], 3: [42, 26], 4: [53, 74], 5: [64, 26], 6: [76, 72], end: [91, 40],
  side1: [8, 86], side2: [91, 14]
});
export const JOURNEY_ZONE_ROUTE_POINTS = Object.freeze(["lead", 1, 2, 3, 4, 5, 6, "end"]);

/** Where `point` sits on `zone`'s map: {x, y} in portrait percent and {lx, ly} in landscape percent. */
export function journeyZoneRoutePoint(zone, point) {
  const base = ROUTE[point];
  if (!base) return null;
  const mirror = Number(zone) % 2 === 0;
  const x = mirror ? 100 - base[0] : base[0], y = base[1], [lx, ly] = LANDSCAPE[point];
  return Object.freeze({ x, y, lx, ly: mirror ? 100 - ly : ly });
}

/**
 * The dotted route through the stages, as SVG path data in a 100 x 100 box (portrait and landscape). With
 * `through` (a stage 1..6) it stops there: the part of the route already walked.
 */
export function journeyZoneRoutePath(zone, orientation = "portrait", through = null) {
  const last = Number.isInteger(through) ? JOURNEY_ZONE_ROUTE_POINTS.indexOf(through) : JOURNEY_ZONE_ROUTE_POINTS.length - 1;
  const points = JOURNEY_ZONE_ROUTE_POINTS.slice(0, Math.max(1, last) + 1).map((point) => journeyZoneRoutePoint(zone, point));
  const at = (p) => (orientation === "landscape" ? [p.lx, p.ly] : [p.x, p.y]);
  const [first, ...rest] = points.map(at);
  // A gentle curve between neighbours: each segment bends through a control point halfway along, pushed sideways.
  let d = `M${first[0]} ${first[1]}`, previous = first;
  for (const next of rest) {
    const mx = (previous[0] + next[0]) / 2, my = (previous[1] + next[1]) / 2;
    const cx = orientation === "landscape" ? mx : mx + (next[0] > previous[0] ? -6 : 6);
    const cy = orientation === "landscape" ? my + (next[1] > previous[1] ? -6 : 6) : my;
    d += ` Q${Math.round(cx * 10) / 10} ${Math.round(cy * 10) / 10} ${next[0]} ${next[1]}`;
    previous = next;
  }
  return d;
}

/**
 * The chapter nodes of `zone` with their state, read from the story's own records:
 *   vnStates      storyVnChapterStates(...) rows ({id, state: 'cleared' | 'open' | 'locked'})
 *   chapter1Seen  the rift chapter 1 seen flag (preference storyRiftChapter1Seen)
 * `unread` marks an open chapter not watched yet (it glows on the map).
 */
export function journeyZoneStoryNodes(zone, { vnStates = [], chapter1Seen = false } = {}) {
  const rows = JOURNEY_ZONE_CHAPTERS[zone] ?? [];
  const stateOf = (id) => vnStates.find((row) => row?.id === id)?.state ?? "locked";
  return Object.freeze(rows.map((row) => {
    const state = row.play.chapterId ? (chapter1Seen ? "cleared" : "open") : stateOf(row.play.vnChapterId);
    const point = journeyZoneRoutePoint(zone, row.at);
    return Object.freeze({ ...row, play: { ...row.play }, state, unread: state === "open", point });
  }));
}

/** The chapter a zone's chart button opens on: its first chapter not watched yet, else its first chapter. */
export function journeyZoneFocusChapter(zone, story = {}) {
  const nodes = journeyZoneStoryNodes(zone, story).filter((node) => node.kind === "chapter");
  const pick = nodes.find((node) => node.state === "open") ?? nodes[0] ?? null;
  return pick ? pick.play.vnChapterId ?? pick.play.chapterId : null;
}

/** The main chapter that has to be watched before `node` opens (for the locked note), or null. */
export function journeyChapterNeeds(node) {
  if (!node || node.state !== "locked") return null;
  return node.kind === "side" ? node.number : Math.max(1, node.number - 1);
}

/** Zone map art: one cropped Blender hunt-map render per zone (assets/production/journey/zone-maps-r1). */
export const JOURNEY_ZONE_MAP_BASE = "assets/production/journey/zone-maps-r1/";
export function journeyZoneMapSrc(zone) {
  return Number.isInteger(zone) && zone >= 1 && zone <= 6 ? `${JOURNEY_ZONE_MAP_BASE}zone${zone}.webp` : null;
}
