// GOAL_CHAIN_20261211 (plan 「新手引導重整規劃」, batch 2): the unlock card a claimed goal plays.
// 「完成時播放解鎖演出：圖示飛進選單，配音效，維持同一畫風。」
//
// A card names what opened; then one icon per destination leaves the card and lands on the key that
// destination is reached by, which answers with the "snap" beat. The icon is the key's own drawing (its
// glyph, or the picture its menu cell wears), so nothing here is new art. The card never takes a press:
// the ranch under it keeps working, and a second claim simply replaces it.
import { uiText } from "../../text/uiText.js";
import { tamerEmblem } from "../../presentation/tamerEmblemArt.js";
import { requestArcadeFx } from "./arcadeFx.js";
import { firstStepFeatureText } from "./firstStepLocks.js";
import { menuEntryGlyph } from "./menuEntryGlyphs.js";

const HOLD_MS = 1000, FLY_MS = 520, AFTER_MS = 700, LEAVE_MS = 240, STILL_MS = 1900;
const reduced = (doc) => doc.documentElement?.dataset?.motion === "reduced"
  || (doc.documentElement?.dataset?.motion === undefined && doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true);
let live = null;

/** The destination's own drawing, or the picture the key that reaches it wears, as a free-standing icon. */
function iconOf(doc, anchor, entryId) {
  const own = entryId ? menuEntryGlyph(doc, entryId) : null;
  if (own) return own;
  const glyph = anchor?.querySelector?.(".cm-toolbar__entry-glyph");
  if (glyph) return glyph.cloneNode(true);
  const picture = anchor ? doc.defaultView?.getComputedStyle?.(anchor, "::before")?.backgroundImage : null;
  if (picture && picture !== "none") {
    const span = doc.createElement("span");
    span.style.backgroundImage = picture;
    return span;
  }
  return tamerEmblem("exp-crystal", { size: 30, doc }) ?? doc.createElement("span");
}

/**
 * @param {object} options
 * @param {string[]} options.unlocks      the features the goal held
 * @param {(feature: string) => Element|null} options.anchorOf  the key a feature is reached by, if it is on screen
 * @param {(feature: string) => string|null} [options.entryOf]  the menu entry a feature is reached by (its drawing)
 * @param {() => void} [options.onLanded] the icons are home (padlocks can come off)
 */
export function playFirstStepUnlock({ doc = globalThis.document, unlocks = [], anchorOf = () => null, entryOf = () => null, onLanded = null } = {}) {
  live?.dispose();
  if (!doc?.body || unlocks.length === 0) { onLanded?.(); return null; }
  const view = doc.defaultView ?? globalThis;
  const timers = new Set();
  const later = (ms, run) => { const id = view.setTimeout(() => { timers.delete(id); run(); }, ms); timers.add(id); };
  let landed = false;
  const land = () => { if (!landed) { landed = true; onLanded?.(); } };

  const layer = doc.createElement("div");
  layer.className = "cm-goal-unlock";
  layer.setAttribute("role", "status");
  const card = doc.createElement("div");
  card.className = "cm-goal-unlock__card";
  const title = doc.createElement("span");
  title.className = "cm-goal-unlock__title";
  title.textContent = uiText("FIRST_STEPS_UNLOCK_TITLE");
  const icons = doc.createElement("span");
  icons.className = "cm-goal-unlock__icons";
  const names = doc.createElement("b");
  names.className = "cm-goal-unlock__names";
  names.textContent = unlocks.map(firstStepFeatureText).join("・");
  // One icon per key: two modes behind the same key share it.
  const seen = new Set();
  const places = unlocks.map((feature) => ({ anchor: anchorOf(feature) ?? null, entryId: entryOf(feature) ?? null }))
    .filter((place) => { const key = place.entryId ?? place.anchor; if (seen.has(key)) return false; seen.add(key); return true; });
  const slots = places.map(({ anchor, entryId }) => {
    const icon = iconOf(doc, anchor, entryId);
    icon.classList.add("cm-goal-unlock__icon");
    icon.setAttribute("aria-hidden", "true");
    icons.append(icon);
    return { anchor, icon };
  });
  card.append(title, icons, names);
  layer.append(card);
  doc.body.append(layer);
  requestArcadeFx(card, "sparkle");

  const handle = {
    element: layer,
    dispose() {
      for (const id of timers) view.clearTimeout(id);
      timers.clear();
      layer.remove();
      if (live === handle) live = null;
      land();
    }
  };
  live = handle;
  const leave = (after) => later(after, () => { layer.dataset.state = "leaving"; later(LEAVE_MS, () => handle.dispose()); });

  if (reduced(doc) || typeof card.animate !== "function") {
    land();
    leave(STILL_MS);
    return handle;
  }
  later(HOLD_MS, () => {
    let flying = 0;
    for (const { anchor, icon } of slots) {
      if (!anchor?.isConnected) continue;
      const from = icon.getBoundingClientRect(), to = anchor.getBoundingClientRect();
      if (!(from.width > 0) || !(to.width > 0)) continue;
      const token = icon.cloneNode(true);
      token.classList.add("cm-goal-unlock__token");
      token.style.left = `${from.left}px`;
      token.style.top = `${from.top}px`;
      token.style.width = `${from.width}px`;
      token.style.height = `${from.height}px`;
      layer.append(token);
      icon.style.visibility = "hidden";
      const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
      // A short rise before the dive, so the icon reads as thrown, not slid.
      const flight = token.animate([
        { transform: "translate(0, 0) scale(1)", offset: 0 },
        { transform: `translate(${dx * 0.35}px, ${Math.min(dy * 0.35, 0) - 46}px) scale(1.25)`, offset: 0.4 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.7)`, offset: 1 }
      ], { duration: FLY_MS, easing: "cubic-bezier(0.45, 0, 0.75, 0.55)", fill: "forwards" });
      flying += 1;
      const arrive = () => { token.remove(); if (anchor.isConnected) { requestArcadeFx(anchor, "snap"); requestArcadeFx(anchor, "sparkle"); } };
      flight.finished.then(arrive, arrive);
    }
    if (flying > 0) requestArcadeFx(card, "open");
    later(flying > 0 ? FLY_MS : 0, land);
    leave((flying > 0 ? FLY_MS : 0) + AFTER_MS);
  });
  return handle;
}
