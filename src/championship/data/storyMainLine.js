// The one main line (Owner 2026-12-19): the nineteen chapters and the thirty-six zone stages in a single order.
//
// NOT original behaviour: a product layout, designed with Codex. Until now the story and the six zones ran side by
// side and never met. Here a won stage leads into the next chapter, and a chapter leads into the next stage.
//
// Nothing new is saved. A stage is done once the campaign holds a star for it, a chapter once its story reward was
// claimed, chapter 1 once the rift flag says it was watched. A step already done always stays open for a replay, so
// an older save keeps every star and every chapter and simply continues at its first gap.
// Pure data and pure functions; the host hands the records in.

const deepFreeze = (value) => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) { Object.values(value).forEach(deepFreeze); Object.freeze(value); }
  return value;
};

/** Chapters between the stages: `after` is the stage won just before (null = before 1-1). `zone` is the map it sits on. */
export const MAIN_LINE_CHAPTERS = deepFreeze([
  { id: "chapter1", number: 1, play: { chapterId: "chapter1-first-rift" }, after: null, zone: 1, at: "lead" },
  { id: "chapter2", number: 2, play: { vnChapterId: "vn1-c1" }, after: "1-6", zone: 1, at: "end" },
  { id: "chapter3", number: 3, play: { vnChapterId: "vn1-c2" }, after: "2-2", zone: 2, at: "2+" },
  { id: "chapter4", number: 4, play: { vnChapterId: "vn1-c3" }, after: "2-6", zone: 2, at: "end" },
  { id: "chapter5", number: 5, play: { vnChapterId: "vn1-c4" }, after: "3-2", zone: 3, at: "2+" },
  { id: "chapter6", number: 6, play: { vnChapterId: "vn1-c5" }, after: "3-3", zone: 3, at: "3+" },
  { id: "chapter7", number: 7, play: { vnChapterId: "vn1-c6" }, after: "3-6", zone: 3, at: "end" },
  { id: "chapter8", number: 8, play: { vnChapterId: "vn2-c1" }, after: "3-6", zone: 4, at: "lead" },
  { id: "chapter9", number: 9, play: { vnChapterId: "vn2-c2" }, after: "4-3", zone: 4, at: "3+" },
  { id: "chapter10", number: 10, play: { vnChapterId: "vn2-c3" }, after: "4-5", zone: 4, at: "5+" },
  { id: "chapter11", number: 11, play: { vnChapterId: "vn2-c4" }, after: "4-6", zone: 4, at: "end" },
  { id: "chapter12", number: 12, play: { vnChapterId: "vn2-c5" }, after: "5-3", zone: 5, at: "3+" },
  { id: "chapter13", number: 13, play: { vnChapterId: "vn2-c6" }, after: "5-6", zone: 5, at: "end" },
  { id: "chapter14", number: 14, play: { vnChapterId: "vn3-c1" }, after: "5-6", zone: 6, at: "lead" },
  { id: "chapter15", number: 15, play: { vnChapterId: "vn3-c2" }, after: "6-2", zone: 6, at: "2+" },
  { id: "chapter16", number: 16, play: { vnChapterId: "vn3-c3" }, after: "6-3", zone: 6, at: "3+" },
  { id: "chapter17", number: 17, play: { vnChapterId: "vn3-c4" }, after: "6-4", zone: 6, at: "4+" },
  { id: "chapter18", number: 18, play: { vnChapterId: "vn3-c5" }, after: "6-4", zone: 6, at: "4++" },
  { id: "chapter19", number: 19, play: { vnChapterId: "vn3-c6" }, after: "6-6", zone: 6, at: "end" }
]);

/** The reward key the last chapter leaves in the save: the harder gatekeepers open with it (BOSS_TIERS_20261220). */
export const MAIN_LINE_LAST_REWARD = "story:vn3:c6";

const ZONES = [1, 2, 3, 4, 5, 6], STAGES = [1, 2, 3, 4, 5, 6];

/** Every step in order: {kind:'chapter', ...row} and {kind:'stage', id:'2-3', zone, stage}. */
export const MAIN_LINE_STEPS = deepFreeze((() => {
  const steps = [];
  const chaptersAfter = (stage) => MAIN_LINE_CHAPTERS.filter((row) => row.after === stage).map((row) => ({ kind: "chapter", ...row }));
  steps.push(...chaptersAfter(null));
  for (const zone of ZONES) for (const stage of STAGES) {
    const id = `${zone}-${stage}`;
    steps.push({ kind: "stage", id, zone, stage }, ...chaptersAfter(id));
  }
  return steps;
})());

const INDEX = new Map(MAIN_LINE_STEPS.map((step, index) => [step.id, index]));
const CHAPTER_BY_VN = new Map(MAIN_LINE_CHAPTERS.filter((row) => row.play.vnChapterId).map((row) => [row.play.vnChapterId, row]));

/** The stage that has to be won before a story chapter opens ('2-2'), or null. */
export const mainLineStageBefore = (vnChapterId) => CHAPTER_BY_VN.get(vnChapterId)?.after ?? null;

/**
 * Where a save stands on the main line.
 *   stars          the campaign's own record {'1-1': 3, ...}
 *   clearedStory   ids of the story chapters already claimed ('vn1-c1', ...), an array or a Set
 *   chapter1Seen   the rift chapter 1 flag
 * Returns {steps: [{id, kind, done, open}], next: the first step not done (or null), done, total}.
 * Chapter 1 can be watched at any time and never holds zone 1 back: a new player may go straight into 1-1.
 * Chapter 2, and everything after it, waits until chapter 1 is seen.
 */
export function mainLineState({ stars = {}, clearedStory = [], chapter1Seen = false } = {}) {
  const claimed = clearedStory instanceof Set ? clearedStory : new Set(clearedStory ?? []);
  // A battle can still be the tutorial. Catch up on chapter 1 before reading chapter 2.
  const intro = chapter1Seen || claimed.has("vn1-c1");
  let clear = true, next = null, done = 0;
  const steps = MAIN_LINE_STEPS.map((step) => {
    const first = step.id === "chapter1";
    if (step.id === "chapter2" && !intro) clear = false;
    const isDone = step.kind === "stage" ? Number(stars?.[step.id] ?? 0) > 0
      : first ? Boolean(chapter1Seen) : claimed.has(step.play.vnChapterId);
    const row = Object.freeze({ id: step.id, kind: step.kind, done: isDone, open: isDone || clear });
    if (isDone) done += 1;
    // Suggest the intro at the start and again at the end of the tutorial zone.
    else if (next === null && !(first && (intro || (stars?.["1-1"] > 0 && !stars?.["1-6"])))) next = step;
    if (!isDone && !first) clear = false;
    return row;
  });
  return Object.freeze({ steps: Object.freeze(steps), next, done, total: steps.length });
}

/** One step's row out of `mainLineState`. */
export const mainLineStep = (state, id) => state?.steps?.[INDEX.get(id)] ?? null;

/**
 * What a locked step waits for: the first step before it that is not done, as {kind, id, number?}. Null when it is open.
 * The map turns it into "watch chapter 3 first" or "win 2-2 first".
 */
export function mainLineNeeds(state, id) {
  const row = mainLineStep(state, id);
  if (!row || row.open) return null;
  const end = INDEX.get(id);
  for (let i = 0; i < end; i += 1) {
    const step = MAIN_LINE_STEPS[i];
    if (state.steps[i].done || (step.id === "chapter1" && (end <= INDEX.get("1-6") || mainLineStep(state, "chapter2")?.done || !mainLineStep(state, "1-6")?.done))) continue;
    return Object.freeze(step.kind === "stage" ? { kind: "stage", id: step.id } : { kind: "chapter", id: step.id, number: step.number });
  }
  return null;
}

/**
 * FIRST_EGG_20261222: who plays the player's partner in a story scene. The selected partner if it has hatched, else the
 * first hatched one, else null: an egg (species 0-7) never acts, walks or speaks. `speciesOf(entry)` is its species index.
 */
export function storyActorOf(residents, selectedId, speciesOf) {
  const hatched = (residents ?? []).filter((entry) => Number(speciesOf(entry) ?? -1) >= 8);
  return hatched.find((entry) => entry.creatureId === selectedId) ?? hatched[0] ?? null;
}

/** The chapter that waits between two stages, if the next step is one: the map's main key reads it instead of fighting. */
export function mainLineChapterNext(state) {
  return state?.next?.kind === "chapter" ? state.next : null;
}

/**
 * How far the partner's name has faded when a chapter or a stage starts: 0 whole .. 5 blank. Every zone boss from 1 to 5
 * takes a little more; the last fight gives it back. It belongs to the step, not to the save, so a replay looks right.
 */
export function mainLineNameFade(id) {
  const at = INDEX.get(id);
  if (at === undefined || at > INDEX.get("6-6")) return 0;
  return MAIN_LINE_STEPS.slice(0, at).filter((step) => step.kind === "stage" && step.stage === 6).length;
}

/** Scene-local changes happen inside the chapter or on the far side of a win.
 * The first hit belongs to chapter 2, not the tree's defeat. */
export function storySceneFade(id, part = "before") {
  if (id === "chapter2") return 0;
  if (part === "after" && id.endsWith("-6")) {
    if (id === "6-6" || id === "1-6") return 0;
    return mainLineNameFade(id) + 1;
  }
  return mainLineNameFade(id);
}
