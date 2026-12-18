// The New Game opening's reading script. Pure data: no DOM, save, router or ticker.
//
// Owner 2026-12-18/19: the player first watches somebody else's match, a replay on their own phone
// (小滿 is NOT the player's partner); the Association's video call brings Ai-chan; the player's partner is
// the egg that answers afterwards (openingPresentation.js). Each page names one scene, which
// openingStoryScenes.js draws:
//
// scene    replay (a match video on the phone) | river (the player holding that phone) | call (Ai-chan's video call)
//          | world (the phone's frame falls away: where the photos and wishes went)
// speaker  commentator | player | phone | ai
// guide    null | cat | catgirl | chosen (the form the player picked)
// kind     dialogue | choice (Ai-chan's two looks) | answer (the ringing phone: the player picks up)
// film     the approved background film's connection grid runs round and round behind Ai-chan in the call
const GRID = Object.freeze({ range: Object.freeze([32.2, 49.8]), loop: true });

const page = (id, section, scene, speaker, extra = {}) => Object.freeze({ id, kind: "dialogue", section, scene, speaker, guide: null, film: null, ...extra });
const call = (id, speaker, guide, extra = {}) => page(id, "call", "call", speaker, { guide, film: GRID, ...extra });

export const OPENING_STORY_BACKGROUND = Object.freeze({
  src: "assets/production/opening/ai-chan-layered-v3-20261103/background.mp4",
  width: 1280, height: 720, durationSeconds: 80, fps: 24
});
const ART = "assets/production/opening/match-replay-r1-20261219/";
const BACK = { width: 1536, height: 1024 };
const art = (name, width, height, box = null) => Object.freeze({ src: `${ART}${name}.webp`, width, height, box: box && Object.freeze(box) });
/**
 * The pictures, in the order they are needed. A match page is two or three layers of one 1536 x 1024 painting;
 * `box` is where a trimmed layer lies in it (left, top, width, height as fractions).
 */
export const OPENING_STORY_PICTURES = Object.freeze({
  fallenBack: art("fallen-back", BACK.width, BACK.height),
  fallen: art("fallen-front", 1186, 866, [0.1074, 0, 0.7721, 0.8457]),
  lostBack: art("lost-back", BACK.width, BACK.height),
  lost: art("lost-front", 1186, 866, [0.11, 0, 0.7721, 0.8457]),
  handBack: art("hand-back", BACK.width, BACK.height),
  hand: art("hand-front", 1517, 809, [0, 0.0107, 0.9876, 0.79]),
  tap: art("tap-front", 1517, 809, [0, 0.0107, 0.9876, 0.79]),
  winBack: art("win-back", BACK.width, BACK.height),
  winDragon: art("win-dragon", 1051, 644, [0, 0.3223, 0.6842, 0.6289]),
  win: art("win-hero", 1049, 508, [0.0905, 0.0273, 0.6829, 0.4961]),
  match: art("phone-match", 960, 640),
  river: art("river", 1280, 720),
  world: art("world", 1024, 1536),
  worldFront: art("world-front", 1024, 1536)
});
/** The snapshots and paper wishes that fly out of the phone (openingStoryFx.js asks for them by name). */
export const OPENING_STORY_PHOTOS = Object.freeze(Object.fromEntries(
  ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9", "w1", "w2", "w3"].map(name => [name, `${ART}photos/${name}.webp`])));

export const OPENING_STORY_BEATS = Object.freeze([
  page("replay-hit", "replay", "replay", "commentator"),
  page("replay-lost", "replay", "replay", "commentator"),
  page("replay-noise", "replay", "replay", "commentator"),
  page("replay-tap", "replay", "replay", "commentator"),
  page("replay-win", "replay", "replay", "commentator"),
  page("river-wish", "river", "river", "player"),
  page("river-ring", "river", "river", "phone", { kind: "answer" }),
  call("call-cat", "player", "cat"),
  call("call-desk", "ai", "cat"),
  // She changes form, then lets the player choose; both forms are the same guide.
  call("call-form", "ai", "catgirl", { kind: "choice" }),
  call("call-welcome", "ai", "chosen"),
  call("call-partner", "player", "chosen"),
  // Owner 2026-12-19: the photos and wishes people left online gathered into a WORLD; partners live there.
  page("world-gather", "world", "world", "ai", { guide: "chosen", film: GRID }),
  page("world-born", "world", "world", "ai"),
  page("world-egg", "world", "world", "ai"),
  call("call-entry", "ai", "chosen", { section: "entry" })
]);
/**
 * How long a page's words (and their second line) wait for its picture, in milliseconds: the tail lands
 * before the commentator cries out, both taps are heard before anyone names them, and the line "became this
 * world" starts as the world appears.
 */
export const OPENING_STORY_PACE = Object.freeze({
  "replay-hit": Object.freeze({ start: 620 }),
  "replay-tap": Object.freeze({ start: 1150 }),
  "call-welcome": Object.freeze({ line2: 900 }),
  "world-gather": Object.freeze({ start: 400 }),
  "world-born": Object.freeze({ line2: 1050 }),
  "world-egg": Object.freeze({ start: 500 })
});
export const OPENING_STORY_BEAT_IDS = Object.freeze(OPENING_STORY_BEATS.map(beat => beat.id));
export const OPENING_STORY_FIRST_GUIDE_BEAT = OPENING_STORY_BEAT_IDS.indexOf("call-cat");
export const OPENING_STORY_CHOICE_BEAT = OPENING_STORY_BEAT_IDS.indexOf("call-form");
/** The beat index a stored resume id points at, or 0 for anything unknown. */
export function openingStoryResumeIndex(id) {
  const index = OPENING_STORY_BEAT_IDS.indexOf(id);
  return index < 0 ? 0 : index;
}

/**
 * Where the skip key goes. Until the player has picked Ai-chan's form, skipping
 * still meets her (a skip can never take the choice away for good): before her
 * greeting it jumps to the greeting, between the greeting and the choice it
 * jumps to the choice. Afterwards, or once a form is chosen, it ends the story.
 */
export function openingStorySkipTarget(index, chosen) {
  if (chosen) return null;
  if (index < OPENING_STORY_FIRST_GUIDE_BEAT) return OPENING_STORY_FIRST_GUIDE_BEAT;
  if (index < OPENING_STORY_CHOICE_BEAT) return OPENING_STORY_CHOICE_BEAT;
  return null;
}
