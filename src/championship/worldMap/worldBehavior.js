// World map: a small behaviour-tree runtime and utility scoring (2026-11-30).
//
// Who uses which (plan, "誰用什麼決策方式"): minions switch between a few plain states
// and never come here. Elites, bosses, the partner and AI tamers pick their broad course
// with a tree (flee, cast, chase, go home) and pick WHICH move and WHICH target by score.
//
// A tree is built once per body and ticked on that body's decision step, not every frame.
// Nodes hold only their own progress; everything about the world is read from the
// blackboard handed to tick(), so ticking allocates nothing.

export const BT_SUCCESS = 1, BT_FAILURE = 0, BT_RUNNING = 2;

/** Leaf: a test. test(board) -> truthy. */
export const condition = test => ({ tick: board => (test(board) ? BT_SUCCESS : BT_FAILURE), reset() {} });

/** Leaf: work that may take several ticks. run(board, dt) -> one of the three statuses. */
export const action = (run, onReset = null) => ({ tick: run, reset(board) { onReset?.(board); } });

/** AND: stops at the first child that does not succeed. Remembers a running child. */
export function sequence(...children) {
  let at = 0;
  return {
    tick(board, dt) {
      for (; at < children.length; at++) {
        const status = children[at].tick(board, dt);
        if (status === BT_RUNNING) return BT_RUNNING;
        if (status === BT_FAILURE) { at = 0; return BT_FAILURE; }
      }
      at = 0;
      return BT_SUCCESS;
    },
    reset(board) { for (const child of children) child.reset(board); at = 0; }
  };
}

/**
 * OR, checked from the top on every tick, so a more urgent branch interrupts a lower one
 * that was running (the lower one is reset).
 */
export function selector(...children) {
  let running = -1;
  return {
    tick(board, dt) {
      for (let i = 0; i < children.length; i++) {
        const status = children[i].tick(board, dt);
        if (status === BT_FAILURE) continue;
        if (running >= 0 && running !== i) children[running].reset(board);
        running = status === BT_RUNNING ? i : -1;
        return status;
      }
      if (running >= 0) { children[running].reset(board); running = -1; }
      return BT_FAILURE;
    },
    reset(board) { for (const child of children) child.reset(board); running = -1; }
  };
}

/** Lets its child start at most once every `seconds` of board.now. */
export function cooldown(seconds, child) {
  let readyAt = -Infinity, busy = false;
  return {
    tick(board, dt) {
      if (!busy && board.now < readyAt) return BT_FAILURE;
      const status = child.tick(board, dt);
      busy = status === BT_RUNNING;
      if (status === BT_SUCCESS) readyAt = board.now + (typeof seconds === 'function' ? seconds(board) : seconds);
      return status;
    },
    reset(board) { child.reset(board); busy = false; }
  };
}

// ---- Utility scoring: every consideration is 0..1 -------------------------------------

const clamp01 = value => (value < 0 ? 0 : value > 1 ? 1 : value);
export const curves = Object.freeze({
  /** 0 at `zero`, 1 at `one` (either order). */
  linear: (value, zero, one) => clamp01((value - zero) / (one - zero)),
  quadratic: (value, zero, one) => { const t = clamp01((value - zero) / (one - zero)); return t * t; },
  smooth: (value, zero, one) => { const t = clamp01((value - zero) / (one - zero)); return t * t * (3 - 2 * t); },
  /** S-curve: 0.5 at `mid`; larger k is a sharper switch. */
  sigmoid: (value, mid, k = 8) => 1 / (1 + Math.exp(-k * (value - mid)))
});

/**
 * Product of considerations with compensation, so an option with many considerations is
 * not marked down only for having many (Dave Mark's make-up value).
 */
export function combine(scores, count = scores.length) {
  let product = 1;
  for (let i = 0; i < count; i++) product *= clamp01(scores[i]);
  if (count <= 1) return product;
  const makeUp = (1 - product) * (1 - 1 / count);
  return product + makeUp * product;
}

/**
 * Best-scoring option of a list. score(option, board) -> 0..1 or more. The option chosen
 * last time gets `stick` added so near-ties do not flip every decision.
 */
export function choose(options, board, score, { last = null, stick = 0.08, floor = 0 } = {}) {
  let best = null, bestScore = floor;
  for (let i = 0; i < options.length; i++) {
    const option = options[i];
    const base = score(option, board);
    if (base <= 0) continue; // A rejected target cannot regain eligibility through stickiness.
    const value = base + (option === last ? stick : 0);
    if (value > bestScore) { bestScore = value; best = option; }
  }
  return best;
}
