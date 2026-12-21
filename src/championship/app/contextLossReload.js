// A lost GPU context the browser never hands back (a GPU process that keeps
// failing, or WebKit under memory pressure) leaves the stage hidden and the game
// frozen. Give the browser a few seconds to restore it; if it does not while the
// page is in view, save and reload: the session checkpoint brings the player back.
//
// A reload is only automatic when nothing can be lost by it. A hunt, a match or
// a trip is in no save until it ends, and a write can also fail; then the player
// is asked first. Until 2026-12-20 the page reloaded anyway and the trip was
// gone without a word (review finding on PR 261).
export const CONTEXT_RESTORE_GRACE_MS = 6000;
// A page younger than this never reloads itself, so a context that is lost again
// right after a reload cannot loop.
export const CONTEXT_LOSS_MIN_UPTIME_MS = 60000;
// After "not now" the question stays away this long. Most screen buttons still
// work, so a player who leaves the hunt meanwhile is saved and reloaded unasked.
export const CONTEXT_LOSS_ASK_AGAIN_MS = 30000;

/**
 * @param {object} deps
 * @param {() => boolean} deps.isLost whether the context is still missing
 * @param {() => boolean} deps.inUse whether the screen in front of the player draws on the lost stage
 * @param {() => boolean} deps.save writes what can be written; true when a reload loses nothing
 * @param {(signal: AbortSignal, saved: boolean) => Promise<boolean|null>} deps.ask the player's own
 *   choice: true reloads, false waits, null means the question could not be shown
 * @param {() => void} deps.reload
 */
export function createContextLossReload({ isLost, inUse, save, ask, reload, doc = globalThis.document,
  uptime = () => globalThis.performance.now(), setTimer = globalThis.setTimeout.bind(globalThis),
  clearTimer = globalThis.clearTimeout.bind(globalThis) }) {
  let timer = null, question = null, refused = false, lostAt = 0;
  const onVisible = () => { lostAt = uptime(); wait(); };

  function stop() {
    if (timer !== null) clearTimer(timer);
    timer = null;
    doc.removeEventListener("visibilitychange", onVisible);
    question?.abort();
    question = null;
  }
  function wait(delay = CONTEXT_RESTORE_GRACE_MS) {
    stop();
    timer = setTimer(() => { timer = null; void due(); }, delay);
  }
  async function due(pressed = false) {
    if (!isLost()) return;
    // Hidden: wait until the player looks again, then give the browser its grace once more.
    if (doc.visibilityState !== "visible") { doc.addEventListener("visibilitychange", onVisible, { once: true }); return; }
    // The shop, the cage editor or a story's dialogue still works: leave it alone and look again.
    if (!pressed && !inUse()) { wait(); return; }
    const saved = save();
    if (saved && !refused && uptime() >= CONTEXT_LOSS_MIN_UPTIME_MS) { reload(); return; }
    const mine = question = new AbortController();
    const choice = await ask(mine.signal, saved).catch(() => null);
    if (question !== mine) return; // the context came back, or a newer loss took over
    question = null;
    if (!isLost()) return;
    if (choice === true) { reload(); return; }
    // A no to a reload that loses nothing is a no to the reload itself: from then on only a yes reloads.
    if (choice === false && saved) refused = true;
    wait(choice === false ? CONTEXT_LOSS_ASK_AGAIN_MS : CONTEXT_RESTORE_GRACE_MS);
  }
  return Object.freeze({
    /** The context is lost. */
    arm() { refused = false; lostAt = uptime(); wait(); },
    /** The context is back. */
    disarm: stop,
    /** The player pressed something that needs the lost picture: answer now, unless the browser still has its few seconds. */
    look() { if (uptime() - lostAt < CONTEXT_RESTORE_GRACE_MS) return; stop(); void due(true); }
  });
}
