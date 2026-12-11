// GOAL_CHAIN_20261211 (Owner 2026-12-11 「照你的建議」): how a mode the goal chain still holds is shown.
// It stays where it is, with one padlock and the goal that opens it; pressing it says the same in a toast.
// The lock itself is the application's (`app.getFirstStepLock(feature)` -> null or {feature, id, index});
// nothing here decides what is open.
import { uiText } from "../../text/uiText.js";
import { tamerEmblem } from "../../presentation/tamerEmblemArt.js";
import { requestArcadeFx } from "./arcadeFx.js";

const LOCK_CLASS = "cm-goal-lock";

/** What has to be done, in the player's words: 「抓到 2 隻拍檔」. */
export const firstStepGoalText = (lock) => (lock?.id ? uiText(`FIRST_STEPS_NEED_${lock.id}`) : "");
/** The whole line: 「完成「抓到 2 隻拍檔」後開放」. */
export const firstStepLockText = (lock) => (lock?.id ? uiText("FIRST_STEPS_LOCKED", { goal: firstStepGoalText(lock) }) : "");
/** A held mode's name, for the unlock card. */
export const firstStepFeatureText = (feature) => uiText(`FIRST_STEPS_FEATURE_${feature}`);

/**
 * Mark `node` as held (padlock sticker, the goal as its title) or clear the mark when `lock` is null.
 * The node keeps working as a button, so a press can answer with `refuseFirstStepLock`.
 */
export function markFirstStepLock(node, lock, { size = 18 } = {}) {
  if (!node) return node;
  const old = [...(node.children ?? [])].find((child) => child.classList?.contains(LOCK_CLASS));
  if (!lock) {
    old?.remove();
    if (node.dataset?.firstStepLock !== undefined) { delete node.dataset.firstStepLock; node.removeAttribute?.("title"); }
    return node;
  }
  node.dataset.firstStepLock = lock.id;
  node.title = firstStepLockText(lock);
  if (!old) {
    const badge = tamerEmblem("lock-level", { size, doc: node.ownerDocument });
    if (badge) { badge.classList.add(LOCK_CLASS); node.append(badge); }
  }
  return node;
}

/** The answer to a press on a held mode: the "denied" beat and the goal in a toast. */
export function refuseFirstStepLock(target, lock) {
  const doc = target?.ownerDocument ?? globalThis.document;
  requestArcadeFx(target?.isConnected ? target : doc?.body, "denied", firstStepLockText(lock));
}
