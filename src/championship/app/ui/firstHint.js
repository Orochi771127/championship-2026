// FIRST_HINTS_20261212 (Owner 2026-12-11 「照你的建議」; plan 「新手引導重整規劃」, batch 4:
// 「每個觸發時亮起對應工具，並給一行提示。」): one first-time hint on the page.
//
// A yellow frame sits on the key the hint is about and a one-line bubble points at it. Nothing is blocked: the
// game under the hint plays on, and the hint leaves when the lit key is pressed, when the bubble is pressed,
// or after a while. A key reached through a menu is a chain (the menu key, then its entry): whichever of them
// can be pressed right now is the one lit, the entry first.
//
// The frame and the bubble are their own elements over the page (the keys keep their look, whatever skin
// draws them), and they hide while something covers the key.

import { requestArcadeFx } from "./arcadeFx.js";

/** How long a hint with a lit key stays when nothing is pressed, and one with no key (the night). */
export const FIRST_HINT_HOLD_MS = 30000;
export const FIRST_HINT_QUIET_HOLD_MS = 12000;
const FOLLOW_MS = 100;
const EDGE = 8;
const GAP = 12;
// The tip stays this far inside the bubble's ends, and may point this far off the key's middle.
const TIP_INSET = 18;
const TIP_SLACK = 12;

let live = null;

/** The hint on the page, or null. */
export function liveFirstHint() { return live; }

const onPage = (element) => Boolean(element?.isConnected) && element.getClientRects().length > 0 && !element.closest?.("[hidden],[inert]");
/** On the page, able to be pressed, with nothing over its middle (a sheet, a dialog) but the hint's own pieces. */
function reachable(element, doc, own = []) {
  if (!onPage(element) || element.disabled || element.getAttribute?.("aria-disabled") === "true") return false;
  const box = element.getBoundingClientRect();
  const hit = doc.elementFromPoint?.(box.left + box.width / 2, box.top + box.height / 2);
  return !hit || hit === element || element.contains(hit) || own.some((piece) => piece === hit || piece.contains(hit));
}

/**
 * Show a hint.
 *
 *   id       the hint's name (kept on the elements for the gates)
 *   text     the line, already in the player's language
 *   targets  CSS selectors of the keys to press, in order (a menu key, then its entry); the last one that can
 *            be pressed is lit. Empty for a hint that lights nothing.
 *   anchor   selector of what the bubble sits over when there is no key to light
 *   avoid    selectors of things the bubble must not lie on (the ranch's Go key, its growth row): it slides
 *            sideways off them while its tip still reaches the lit key, and otherwise sits over them with no
 *            tip (the frame still marks the key)
 *   hold     selectors of page states the hint steps aside for (a partner's card open on the ranch, which sits
 *            where the bubble lands): not shown while one matches, and out of the way while it lasts
 *   dismiss  what a press on the bubble does, in the player's language (its tooltip)
 *   onDone   called once with how it ended: "done" (the last key was pressed), "dismissed" (the bubble was),
 *            "timeout", "replaced" or "disposed"
 *
 * Returns { id, element, ring, lit(), end(how), dispose() }, or null when no key of the chain can be pressed
 * right now (the caller tries again later, and the hint stays owed).
 */
export function showFirstHint({ id, text, targets = [], anchor = null, avoid = [], hold = [], dismiss = "", doc = globalThis.document, onDone = null,
  holdMs = targets.length > 0 ? FIRST_HINT_HOLD_MS : FIRST_HINT_QUIET_HOLD_MS } = {}) {
  const view = doc?.defaultView;
  if (!doc?.body || !view || typeof text !== "string" || text.length === 0) return null;
  const find = (selector) => { try { return doc.querySelector(selector); } catch { return null; } };
  const held = () => hold.some((selector) => find(selector));
  if (held() || !(targets.length > 0 ? targets : [anchor]).some((selector) => reachable(find(selector), doc))) return null;
  live?.end("replaced");

  const bubble = doc.createElement("button");
  bubble.type = "button";
  bubble.className = "cm-first-hint";
  bubble.dataset.hint = id;
  bubble.dataset.sfx = "back";
  bubble.setAttribute("aria-live", "polite");
  if (dismiss) bubble.title = dismiss;
  const line = doc.createElement("span");
  line.className = "cm-first-hint__text";
  line.textContent = text;
  const tip = doc.createElement("i");
  tip.className = "cm-first-hint__tip";
  tip.setAttribute("aria-hidden", "true");
  bubble.append(line, tip);
  const ring = doc.createElement("i");
  ring.className = "cm-first-hint__ring";
  ring.dataset.hint = id;
  ring.setAttribute("aria-hidden", "true");
  ring.hidden = true;
  doc.body.append(ring, bubble);

  let lit = null, ended = false;
  const press = (event) => {
    // A key of the chain was pressed: the last one ends the hint, an earlier one opens the way to the next.
    const at = targets.findIndex((selector) => event.target?.closest?.(selector));
    if (at < 0) return;
    if (at >= targets.length - 1) end("done");
    else view.setTimeout(follow, 0);
  };
  const light = (element) => {
    if (lit === element) return;
    if (lit) delete lit.dataset.firstHint;
    lit = element;
    if (lit) lit.dataset.firstHint = "true";
  };
  /** Put the frame on the last key of the chain that can be pressed, and the bubble beside it. */
  function follow() {
    if (ended) return;
    const pieces = [ring, bubble];
    let target = null;
    for (let index = targets.length - 1; index >= 0 && !target; index -= 1) {
      const candidate = find(targets[index]);
      if (reachable(candidate, doc, pieces)) target = candidate;
    }
    const quiet = targets.length === 0 ? find(anchor) : null;
    const base = held() ? null : target ?? (quiet && reachable(quiet, doc, pieces) ? quiet : null);
    // Nothing to point at just now (a sheet or a dialog is over the keys, a card is where the bubble lands): out of
    // the way until it is back.
    if (!base) { light(null); ring.hidden = true; bubble.hidden = true; return; }
    const box = base.getBoundingClientRect();
    const wide = view.innerWidth, tall = view.innerHeight;
    light(target);
    ring.hidden = !target;
    if (target) {
      ring.style.left = `${box.left - 4}px`; ring.style.top = `${box.top - 4}px`;
      ring.style.width = `${box.width + 8}px`; ring.style.height = `${box.height + 8}px`;
      // As round as the key it frames (a round tool key, a squarer menu entry).
      const round = view.getComputedStyle?.(target)?.borderRadius ?? "";
      ring.style.borderRadius = /^[\d.]+px$/.test(round) ? `${parseFloat(round) + 4}px` : /^[\d.]+%$/.test(round) ? round : "";
    }
    bubble.hidden = false;
    // The laid-out size: the entry animation scales the bubble, and that must not move where it lands.
    const own = { width: bubble.offsetWidth, height: bubble.offsetHeight };
    const centre = box.left + box.width / 2;
    let left = Math.max(EDGE, Math.min(centre - own.width / 2, wide - own.width - EDGE));
    // Over a lit key; over the anchor's top edge when nothing is lit; under either when there is no room above.
    const above = box.top - GAP - own.height;
    const below = above < EDGE;
    let top = below ? Math.min(box.bottom + GAP, tall - own.height - EDGE) : above;
    // Never on another key or line: sideways off it while the tip still reaches (give or take a few pixels), else over it.
    let over = false;
    const reaches = (x) => centre - x >= TIP_INSET - TIP_SLACK && centre - x <= own.width - TIP_INSET + TIP_SLACK;
    for (const selector of avoid) {
      const other = find(selector);
      if (!onPage(other) || other === target) continue;
      const taken = other.getBoundingClientRect();
      if (taken.width <= 0 || taken.height <= 0) continue;
      if (!(left < taken.right + 4 && left + own.width > taken.left - 4 && top < taken.bottom + 4 && top + own.height > taken.top - 4)) continue;
      const toLeft = taken.left - 6 - own.width, toRight = taken.right + 6;
      if (toLeft >= EDGE && reaches(toLeft)) left = toLeft;
      else if (toRight + own.width <= wide - EDGE && reaches(toRight)) left = toRight;
      else { top = Math.max(EDGE, taken.top - 6 - own.height); over = true; }
    }
    bubble.dataset.side = over ? "over" : below ? "below" : "above";
    bubble.style.left = `${left}px`; bubble.style.top = `${top}px`;
    bubble.style.setProperty("--tip-x", `${Math.max(TIP_INSET, Math.min(centre - left, own.width - TIP_INSET))}px`);
  }
  function end(how) {
    if (ended) return;
    ended = true;
    view.clearInterval(timer); view.clearTimeout(stay);
    view.removeEventListener("resize", follow);
    doc.removeEventListener("click", press, true);
    doc.removeEventListener("animationend", follow, true);
    doc.removeEventListener("transitionend", follow, true);
    light(null);
    ring.remove(); bubble.remove();
    if (live === api) { live = null; if (doc.documentElement) delete doc.documentElement.dataset.firstHint; }
    try { onDone?.(how); } catch { /* the host's own error; the hint is gone either way */ }
  }
  const api = Object.freeze({ id, element: bubble, ring, lit: () => lit, end, dispose: () => end("disposed") });
  bubble.addEventListener("click", () => end("dismissed"));
  doc.addEventListener("click", press, true);
  doc.addEventListener("animationend", follow, true);
  doc.addEventListener("transitionend", follow, true);
  view.addEventListener("resize", follow);
  const timer = view.setInterval(follow, FOLLOW_MS);
  const stay = view.setTimeout(() => end("timeout"), holdMs);
  live = api;
  // The page knows a hint is up (the ranch's tool caption steps aside for it).
  if (doc.documentElement) doc.documentElement.dataset.firstHint = id;
  follow();
  requestArcadeFx(bubble, "open");
  return api;
}
