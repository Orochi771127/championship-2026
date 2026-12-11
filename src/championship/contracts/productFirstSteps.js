// FIRST_STEPS_20261211 (Owner 2026-12-11 「照你的建議」; plan 「新手引導重整規劃」, decisions 2 and 3): a new
// game's goal line. One goal shows at a time, each of them something the player does in the real game; the
// ranch names it, counts it and offers a key that goes there.
//
// Only a new game carries the slice (progression.firstSteps). A save without it is an older game with every
// goal behind it: nothing shows and nothing is counted.
//
// A goal is met either by a fact read from the save (`facts`) or by a count of things done since the new game
// (`counts`). The counts run whichever goal is showing, so a player who hunts before the first battle is not
// asked to hunt again. Meeting a goal moves the line on by itself; nothing here is spent or granted.
//
// Batch 1 ships the first two goals: the first battle (Journey 1-1, which closes the first ten minutes) and
// two catches made without the guide.

export const FIRST_STEPS_VERSION = 1;
const COUNT_LIMIT = 9999;
const COUNT_KEYS = Object.freeze(["catch"]);

/**
 * `go` names where the line's key leads; the application maps it to a screen.
 * `read(state, facts)` is the goal's progress, counted up to `target`.
 */
export const FIRST_STEP_GOALS = Object.freeze([
  Object.freeze({ id: "FIRST_BATTLE", target: 1, go: "JOURNEY", read: (state, facts) => (facts?.campaignStars?.["1-1"] > 0 ? 1 : 0) }),
  Object.freeze({ id: "CATCH_TWO", target: 2, go: "HUNT", read: (state) => state.counts.catch })
]);

const count = (value) => (Number.isSafeInteger(value) && value > 0 ? Math.min(value, COUNT_LIMIT) : 0);
const counts = (value) => Object.freeze(Object.fromEntries(COUNT_KEYS.map((key) => [key, count(value?.[key])])));

/** A new game's line: the first goal, nothing counted. */
export function createFirstSteps() {
  return Object.freeze({ version: FIRST_STEPS_VERSION, index: 0, counts: counts(null) });
}

/** The saved slice, or null when there is none (an older game) or it cannot be read. */
export function normalizeFirstSteps(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || value.version !== FIRST_STEPS_VERSION) return null;
  if (!Number.isSafeInteger(value.index) || value.index < 0) return null;
  return Object.freeze({ version: FIRST_STEPS_VERSION, index: Math.min(value.index, FIRST_STEP_GOALS.length), counts: counts(value.counts) });
}

/** One more of `kind` done (a catch brought home, ...). Unknown kinds and an absent slice change nothing. */
export function recordFirstStep(state, kind, amount = 1) {
  if (!state || !COUNT_KEYS.includes(kind) || !Number.isSafeInteger(amount) || amount <= 0) return state;
  return Object.freeze({ ...state, counts: Object.freeze({ ...state.counts, [kind]: count(state.counts[kind] + amount) }) });
}

/** Past every goal already met. Returns the same object when nothing moved. */
export function advanceFirstSteps(state, facts = null) {
  if (!state) return state;
  let index = state.index;
  while (index < FIRST_STEP_GOALS.length && FIRST_STEP_GOALS[index].read(state, facts) >= FIRST_STEP_GOALS[index].target) index += 1;
  return index === state.index ? state : Object.freeze({ ...state, index });
}

/**
 * What the line shows: the goal in play, how far along it is and where its key leads. Null when there is no
 * line (an older game, or every goal met).
 */
export function firstStepFrame(state, facts = null) {
  const settled = advanceFirstSteps(state, facts);
  if (!settled || settled.index >= FIRST_STEP_GOALS.length) return null;
  const goal = FIRST_STEP_GOALS[settled.index];
  return Object.freeze({ index: settled.index, total: FIRST_STEP_GOALS.length, id: goal.id, go: goal.go,
    count: Math.min(goal.read(settled, facts), goal.target), target: goal.target });
}
