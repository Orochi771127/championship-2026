// FIRST_STEPS_20261211 (Owner 2026-12-11 「照你的建議」; plan 「新手引導重整規劃」, decisions 2 and 3): a new
// game's goal line. One goal shows at a time, each of them something the player does in the real game; the
// ranch names it, counts it and offers a key that goes there.
//
// GOAL_CHAIN_20261211 (batch 2 of the same plan): a goal that is met waits to be claimed. The claim pays its
// reward and opens the modes it holds; until then those modes show a padlock and the goal that opens them.
// `index` is the number of goals claimed, so what is open is read from it alone and can never drift from
// what was paid.
//
// Only a new game carries the slice (progression.firstSteps). A save without it is an older game with every
// goal behind it: nothing shows, nothing is counted and nothing is locked.
//
// A goal is met either by a fact read from the save (`facts`) or by a count of things done since the new game
// (`counts`). The counts run whichever goal is showing, so a player who hunts or trains before the line asks
// is not asked again.
//
// MODE_CARDS_20261212 (batch 3 of the same plan): seven modes greet their first visit with three picture
// cards. The slice remembers which of them were shown (`cards`, kept only once there is one), so the cards
// are a new game's: an older game owes none, and its Help page can still replay them.
//
// FIRST_HINTS_20261212 (batch 4 of the same plan): seven things a new player meets later each get one line and
// a lit key the first time they happen (droppings, illness or injury, the first night, food about to spoil, a
// bait or a sleep shot taken on a hunt, a partner that can grow, a talent point). The slice remembers which
// were shown (`hints`), so each is said once and an older game is told none.
//
// GOAL_ORDER_20261228 (version 2): the tower goal is new and fusion moved in front of training. A version 1 slice
// is read by which goals it had claimed, never by its bare number. `early` names the goals claimed before the
// line gets to them in today's order: they stay paid, what they opened stays open, and the line steps over them.

import { CAMPAIGN_STAGES, stageKey } from "./productCampaign.js";

export const FIRST_STEPS_VERSION = 2;
const COUNT_LIMIT = 9999;
// catch: partners brought home from a hunt. train: training sessions a partner started on the ranch.
// fuse: partner fusions completed in the roster or on a hunt result.
// story: story chapters played to their end or skipped. title: title matches entered.
const COUNT_KEYS = Object.freeze(["catch", "train", "fuse", "story", "title"]);

/** Every mode a goal can hold shut. Anything not named here (including JOURNEY and STORY) is open from the start. */
export const FIRST_STEP_FEATURES = Object.freeze(["SHOP", "GACHA", "LAND", "CAGE_LAYOUT", "ARENA",
  "TALENTS", "SKILL_CARDS", "HUNT_MAP_2", "WORLD_MAP", "CHAMPIONSHIP", "SCHEDULE"]);

/** The modes whose first visit shows three picture cards, in the order a new player reaches them. */
export const MODE_CARD_IDS = Object.freeze(["JOURNEY", "GACHA", "CAGE_LAYOUT", "STORY", "TITLE_MATCH", "TALENTS", "WORLD_MAP"]);

const cleared = (facts, zone, stage) => (facts?.campaignStars?.[stageKey(zone, stage)] > 0 ? 1 : 0);
const zoneCleared = (facts, zone) => Array.from({ length: CAMPAIGN_STAGES }, (_, i) => cleared(facts, zone, i + 1)).reduce((a, b) => a + b, 0);
const level = (facts) => (Number.isSafeInteger(facts?.tamerLevel) && facts.tamerLevel > 0 ? facts.tamerLevel : 0);

/**
 * In the order they are asked.
 * `go` names where the line's key leads (the application maps it to a screen).
 * `read(state, facts)` is the goal's progress, counted up to `target`.
 * `bits` is paid once, on the claim; `unlocks` are the modes the claim opens.
 */
export const FIRST_STEP_GOALS = Object.freeze([
  // STORY_TIMELINE_20261223 + ONBOARDING_FLOW_20261227:
  // Story & Rift Star Map are open from the start.
  // Phase 1 (Core 5-min closed loop): Ch.1 (Shop) -> 1-1 -> Sync Tower 1F (Level-Up!) -> Catch 2 (Gacha) -> Fuse 1 (Star-Up & Land).
  // Phase 2 & 3: Train 3 -> 1-3 (Cage Layout) -> Zone 1 (Arena) -> Ch.2 (Talents) -> Tamer Lv.5 -> Zone 2 -> Title Entry.
  { id: "STORY_ONE", target: 1, go: "STORY", read: (state, facts) => (state.counts.story > 0 || facts?.chapter1Seen || facts?.storyRead ? 1 : 0), bits: 300, unlocks: ["SHOP"] },
  { id: "FIRST_BATTLE", target: 1, go: "JOURNEY", read: (state, facts) => cleared(facts, 1, 1), bits: 300, unlocks: [] },
  { id: "SYNC_TOWER_ONE", target: 1, go: "TOWER", read: (state, facts) => (Number.isSafeInteger(facts?.towerBest) && facts.towerBest > 0 ? 1 : 0), bits: 400, unlocks: [] },
  { id: "CATCH_TWO", target: 2, go: "HUNT", read: (state) => state.counts.catch, bits: 500, unlocks: ["GACHA"] },
  { id: "FUSE_ONE", target: 1, go: "FUSE", read: (state) => state.counts.fuse, bits: 600, unlocks: ["LAND"] },
  { id: "TRAIN_THREE", target: 3, go: "TRAIN", read: (state) => state.counts.train, bits: 500, unlocks: [] },
  { id: "JOURNEY_1_3", target: 1, go: "JOURNEY", read: (state, facts) => cleared(facts, 1, 3), bits: 800, unlocks: ["CAGE_LAYOUT"] },
  { id: "ZONE_ONE", target: CAMPAIGN_STAGES, go: "JOURNEY", read: (state, facts) => zoneCleared(facts, 1), bits: 1000, unlocks: ["ARENA"] },
  { id: "STORY_TWO", target: 1, go: "STORY", read: (state, facts) => (facts?.chapter2Seen || state.counts.story >= 2 ? 1 : 0), bits: 1000, unlocks: ["TALENTS"] },
  { id: "TAMER_FIVE", target: 5, go: "JOURNEY", read: (state, facts) => level(facts), bits: 1500, unlocks: ["SKILL_CARDS", "HUNT_MAP_2"] },
  { id: "ZONE_TWO", target: CAMPAIGN_STAGES, go: "JOURNEY", read: (state, facts) => zoneCleared(facts, 2), bits: 1500, unlocks: ["WORLD_MAP"] },
  // Last on purpose: a new tamer's title matches open by the real clock (weeklyTitleSchedule.js, daytime slots),
  // so a goal that waits for one must not stand in front of another mode.
  { id: "TITLE_ENTRY", target: 1, go: "TITLE", read: (state) => state.counts.title, bits: 2000, unlocks: ["CHAMPIONSHIP", "SCHEDULE"] }
].map((goal) => Object.freeze({ ...goal, unlocks: Object.freeze(goal.unlocks) })));

/**
 * The first-time hints, in the order they are offered when several are owed at once (what hurts a partner comes
 * first). `where` is the screen that shows it: the ranch, a hunt, or the ranch's own growth row. `light` names
 * the key that is lit: a care tool, a hunt tool, or a toolbar menu and its entry; the night has none.
 */
export const FIRST_HINTS = Object.freeze([
  { id: "COLLAPSED", where: "RANCH", light: { tool: "medicine" } },
  { id: "ILLNESS", where: "RANCH", light: { tool: "medicine" } },
  { id: "INJURY", where: "RANCH", light: { tool: "woundMedicine" } },
  { id: "WASTE", where: "RANCH", light: { tool: "clean" } },
  { id: "FOOD_OLD", where: "RANCH", light: { tool: "clean" } },
  { id: "NIGHT", where: "RANCH", light: null },
  { id: "TALENT_POINT", where: "RANCH", light: { menu: "MANAGEMENT", entry: "tamer" } },
  { id: "GROWTH", where: "ROW", light: null },
  { id: "HUNT_BAIT", where: "HUNT", light: { huntTool: "ENTRAP" } },
  { id: "HUNT_SLEEP_SHOT", where: "HUNT", light: { huntTool: "SHOT" } }
].map((hint) => Object.freeze({ ...hint, text: `FIRST_HINT_${hint.id}`, light: hint.light && Object.freeze(hint.light) })));
export const FIRST_HINT_IDS = Object.freeze(FIRST_HINTS.map((hint) => hint.id));
/** Food is 「快腐壞了」 once three of its four hours are gone: a quarter of a fresh food's 1440 freshness is left. */
export const FIRST_HINT_FOOD_FRESHNESS = 360;

// The goal that opens each mode, by its place in the chain.
const HOLDER = Object.freeze(Object.fromEntries(FIRST_STEP_GOALS.flatMap((goal, index) => goal.unlocks.map((feature) => [feature, index]))));

// The order version 1 was claimed in (live 2026-12-27 to 12-28), and what its training goal opened.
const V1_ORDER = Object.freeze(["STORY_ONE", "FIRST_BATTLE", "CATCH_TWO", "TRAIN_THREE", "JOURNEY_1_3", "FUSE_ONE", "ZONE_ONE",
  "STORY_TWO", "TAMER_FIVE", "ZONE_TWO", "TITLE_ENTRY"]);
// The opening's own order (live 2026-12-24 to 12-26). It had no fusion goal, so its slices have no fusion count.
const V1_FIRST_ORDER = Object.freeze(["STORY_ONE", "FIRST_BATTLE", "CATCH_TWO", "JOURNEY_1_3", "TRAIN_THREE", "ZONE_ONE",
  "STORY_TWO", "TAMER_FIVE", "ZONE_TWO", "TITLE_ENTRY"]);
const EARLY_OPENS = Object.freeze({ TRAIN_THREE: Object.freeze(["LAND"]) });
const GOAL_IDS = Object.freeze(FIRST_STEP_GOALS.map((goal) => goal.id));

/** Past every goal already claimed: {index, early} with only the claims still ahead of the line kept. */
function stepOver(index, early) {
  let next = Math.min(index, GOAL_IDS.length);
  while (next < GOAL_IDS.length && early.includes(GOAL_IDS[next])) next += 1;
  return { index: next, early: GOAL_IDS.filter((id, at) => at > next && early.includes(id)) };
}
/** A version 1 number in today's order. A goal its own order never had is asked only of a player not yet past its place. */
function fromV1(index, kept) {
  const first = !Object.hasOwn(kept ?? {}, "fuse"), claimed = (first ? V1_FIRST_ORDER : V1_ORDER).slice(0, index);
  if (claimed.includes("CATCH_TWO")) claimed.push("SYNC_TOWER_ONE");
  if (first && claimed.includes("JOURNEY_1_3")) claimed.push("FUSE_ONE");
  return stepOver(0, claimed);
}

const count = (value) => (Number.isSafeInteger(value) && value > 0 ? Math.min(value, COUNT_LIMIT) : 0);
const counts = (value) => Object.freeze(Object.fromEntries(COUNT_KEYS.map((key) => [key, count(value?.[key])])));
// The cards already shown, in the list's own order; unknown names and repeats drop out.
const shownCards = (value) => (Array.isArray(value) ? MODE_CARD_IDS.filter((id) => value.includes(id)) : []);
const shownHints = (value) => (Array.isArray(value) ? FIRST_HINT_IDS.filter((id) => value.includes(id)) : []);
// The slice as it is saved: the two lists are kept only once they hold something.
const slice = (base, cards, hints) => Object.freeze({ version: base.version, index: base.index, counts: base.counts,
  ...(base.early?.length > 0 ? { early: Object.freeze([...base.early]) } : null),
  ...(cards.length > 0 ? { cards: Object.freeze(cards) } : null), ...(hints.length > 0 ? { hints: Object.freeze(hints) } : null) });

/** A new game's line: the first goal, nothing counted. */
export function createFirstSteps() {
  return Object.freeze({ version: FIRST_STEPS_VERSION, index: 0, counts: counts(null) });
}

/** The saved slice, or null when there is none (an older game) or it cannot be read. */
export function normalizeFirstSteps(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || (value.version !== FIRST_STEPS_VERSION && value.version !== 1)) return null;
  if (!Number.isSafeInteger(value.index) || value.index < 0) return null;
  const place = value.version === 1 ? fromV1(value.index, value.counts) : stepOver(value.index, Array.isArray(value.early) ? value.early : []);
  return slice({ version: FIRST_STEPS_VERSION, ...place, counts: counts(value.counts) },
    shownCards(value.cards), shownHints(value.hints));
}

/** One more of `kind` done (a catch brought home, ...). Unknown kinds and an absent slice change nothing. */
export function recordFirstStep(state, kind, amount = 1) {
  if (!state || !COUNT_KEYS.includes(kind) || !Number.isSafeInteger(amount) || amount <= 0) return state;
  return Object.freeze({ ...state, counts: Object.freeze({ ...state.counts, [kind]: count(state.counts[kind] + amount) }) });
}

/**
 * What the line shows: the goal in play, how far along it is, whether it waits to be claimed, what the claim
 * pays and opens, and where its key leads. Null when there is no line (an older game, or every goal claimed).
 */
export function firstStepFrame(state, facts = null) {
  if (!state || state.index >= FIRST_STEP_GOALS.length) return null;
  const goal = FIRST_STEP_GOALS[state.index];
  const done = Math.min(goal.read(state, facts), goal.target);
  return Object.freeze({ index: state.index, total: FIRST_STEP_GOALS.length, id: goal.id, go: goal.go,
    count: done, target: goal.target, met: done >= goal.target, bits: goal.bits, unlocks: stillShut(state, goal) });
}

/** What a claim of `goal` opens now: a mode an earlier claim already opened is not announced again. */
function stillShut(state, goal) {
  return goal.unlocks.every((feature) => firstStepLock(state, feature)) ? goal.unlocks
    : Object.freeze(goal.unlocks.filter((feature) => firstStepLock(state, feature)));
}

/** What an egg needs: three taps (nativeRaisingActor.js hatches it on the third; the new game's own egg also hatches by itself). */
export const EGG_TAPS = 3;

/**
 * FIRST_EGG_20261222: while every partner on the ranch is still an egg there is nobody to fight, train or act in the
 * story, so the line asks for the egg first. Read from the live ranch only: nothing is saved, `index` stays where it
 * is and there is nothing to claim. `actors` are the ranch's live actors ({speciesIndex, eggTouches, eggPhase}).
 * The same frame comes back when somebody has hatched, when a goal waits to be claimed, or when the ranch is unread.
 */
export function eggStepFrame(frame, actors = []) {
  if (!frame || frame.met || !Array.isArray(actors) || actors.length === 0) return frame;
  if (actors.some((actor) => !Number.isInteger(actor?.speciesIndex) || actor.speciesIndex >= 8)) return frame;
  const taps = Math.max(...actors.map((actor) => (actor.eggPhase === 1 ? EGG_TAPS : count(actor.eggTouches))));
  // The main-line compass brings its own words; the egg's line has none, so its own text shows.
  const { label, ...bare } = frame;
  return Object.freeze({ ...bare, id: "HATCH_EGG", go: "EGG", count: Math.min(taps, EGG_TAPS), target: EGG_TAPS,
    met: false, bits: 0, unlocks: Object.freeze([]) });
}

/**
 * Claim the goal in play. Returns {state, goal, index} with the line moved on, or null when there is nothing to
 * claim (no line, or the goal is not met yet). The caller pays `goal.bits` in the same save.
 */
export function claimFirstStep(state, facts = null) {
  const frame = firstStepFrame(state, facts);
  if (!frame?.met) return null;
  const goal = FIRST_STEP_GOALS[frame.index];
  return Object.freeze({ state: slice({ ...state, ...stepOver(state.index + 1, state.early ?? []) }, shownCards(state.cards), shownHints(state.hints)),
    goal: frame.unlocks === goal.unlocks ? goal : Object.freeze({ ...goal, unlocks: frame.unlocks }), index: frame.index });
}

/**
 * Null when `feature` is open: an older game, a mode no goal holds, or its goal claimed. Otherwise the goal
 * that opens it: {feature, id, index}.
 */
export function firstStepLock(state, feature) {
  if (!state || !Object.hasOwn(HOLDER, feature)) return null;
  const index = HOLDER[feature], early = state.early ?? [];
  if (early.some((id) => EARLY_OPENS[id]?.includes(feature) || FIRST_STEP_GOALS[index].id === id)) return null;
  return state.index > index ? null : Object.freeze({ feature, id: FIRST_STEP_GOALS[index].id, index });
}

/** Every mode still shut, in chain order ({feature, id, index}); empty for an older game. */
export function firstStepLocks(state) {
  return Object.freeze(FIRST_STEP_FEATURES.map((feature) => firstStepLock(state, feature)).filter(Boolean));
}

/** True while `id`'s first-visit cards are owed: a new game that has not shown them. An older game owes none. */
export function modeCardsDue(state, id) {
  return Boolean(state) && MODE_CARD_IDS.includes(id) && !(state.cards ?? []).includes(id);
}

/** The slice with `id`'s cards shown; the same slice when nothing changes. */
export function markModeCardsShown(state, id) {
  if (!modeCardsDue(state, id)) return state;
  return slice(state, shownCards([...(state.cards ?? []), id]), shownHints(state.hints));
}

/**
 * The hint to show on `where` ("RANCH", "HUNT" or the ranch's growth "ROW"): the first one not yet shown whose
 * fact holds (`facts` is keyed by hint id). Null when there is none, and always for an older game.
 */
export function firstHintDue(state, where, facts) {
  if (!state || !facts) return null;
  const shown = state.hints ?? [];
  return FIRST_HINTS.find((hint) => hint.where === where && facts[hint.id] === true && !shown.includes(hint.id)) ?? null;
}

/** The slice with hint `id` shown; the same slice when nothing changes. */
export function markFirstHintShown(state, id) {
  if (!state || !FIRST_HINT_IDS.includes(id) || (state.hints ?? []).includes(id)) return state;
  return slice(state, shownCards(state.cards), shownHints([...(state.hints ?? []), id]));
}
