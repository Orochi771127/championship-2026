// MODE_CARDS_20261212 (plan 「新手引導重整規劃」, batch 3): a mode's first visit, as three picture cards.
// 「7 個玩法第一次進入時，給 3 張可跳過的圖卡，每張配一句不超過 12 字的說明。」
// 「圖卡用遊戲內的實際畫面加標示，不另外畫新圖。」
//
// One card at a time over the mode that just opened: a picture of that mode's own screen, a frame round the
// thing the line is about, and the line. A press on the picture, the Next key, a swipe or the arrow keys
// turn the card; Skip, Escape and the last card's key end it. Whoever opened it decides what "seen" means:
// this module only shows the cards and says when they are over.
import { uiText } from "../../text/uiText.js";
import { requestArcadeFx } from "./arcadeFx.js";
import { MODE_CARD_SETS, modeCardArt } from "./modeCardSets.js";

const SWIPE_PX = 36;
let live = null;

function node(doc, tag, className, text) {
  const made = doc.createElement(tag);
  if (className) made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
}

/**
 * @param {object} options
 * @param {string} options.id            a key of MODE_CARD_SETS
 * @param {boolean} [options.replay]     opened from Help: the last key closes instead of starting
 * @param {(how: "done"|"skipped"|"replaced") => void} [options.onDone]
 * @returns {{element: HTMLElement, step: () => number, turn: (by: number) => void, end: (how: string) => void, dispose: () => void}|null}
 */
export function showModeCards({ id, replay = false, onDone = null, doc = globalThis.document } = {}) {
  const set = MODE_CARD_SETS[id];
  if (!set || !doc?.body) return null;
  live?.end("replaced");
  const view = doc.defaultView ?? globalThis;
  const total = set.cards.length;
  const opener = doc.activeElement ?? null;
  let step = 0, over = false;

  const layer = node(doc, "div", "cm-mode-cards");
  layer.dataset.mode = id;
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  layer.setAttribute("aria-label", uiText(set.title));
  const card = node(doc, "div", "cm-mode-cards__card");
  const head = node(doc, "header", "cm-mode-cards__head");
  const title = node(doc, "span", "cm-mode-cards__title", uiText(set.title));
  const skip = node(doc, "button", "cm-mode-cards__skip cm-arcade-key", uiText("MODE_CARDS_SKIP"));
  skip.type = "button";
  skip.dataset.sfx = "back";
  head.append(title, skip);

  const stage = node(doc, "div", "cm-mode-cards__stage");
  const shots = set.cards.map((entry, index) => {
    const shot = node(doc, "figure", "cm-mode-cards__shot");
    shot.dataset.card = String(index);
    const image = node(doc, "img");
    image.alt = "";
    // Decoded before it is painted: a turned card never shows an empty picture first.
    image.decoding = "sync";
    image.draggable = false;
    // A picture that cannot load leaves its line to speak alone.
    image.addEventListener("error", () => { shot.dataset.missing = "true"; }, { once: true });
    const source = modeCardArt(entry.art);
    if (source) image.src = source; else shot.dataset.missing = "true";
    shot.append(image);
    for (const mark of entry.marks) {
      const frame = node(doc, "i", "cm-mode-cards__mark");
      frame.setAttribute("aria-hidden", "true");
      frame.style.left = `${mark.x}%`;
      frame.style.top = `${mark.y}%`;
      frame.style.width = `${mark.w}%`;
      frame.style.height = `${mark.h}%`;
      shot.append(frame);
    }
    stage.append(shot);
    return shot;
  });

  const line = node(doc, "p", "cm-mode-cards__text");
  line.setAttribute("aria-live", "polite");
  const foot = node(doc, "footer", "cm-mode-cards__foot");
  const dots = node(doc, "span", "cm-mode-cards__dots");
  const pips = set.cards.map(() => { const pip = node(doc, "i"); dots.append(pip); return pip; });
  const next = node(doc, "button", "cm-mode-cards__next cm-arcade-key");
  next.type = "button";
  foot.append(dots, next);
  card.append(head, stage, line, foot);
  layer.append(card);

  function paint() {
    layer.dataset.step = String(step);
    shots.forEach((shot, index) => { shot.hidden = index !== step; });
    pips.forEach((pip, index) => { pip.dataset.on = String(index === step); });
    line.textContent = uiText(set.cards[step].text);
    dots.setAttribute("aria-label", uiText("MODE_CARDS_STEP", { n: step + 1, total }));
    next.textContent = uiText(step < total - 1 ? "MODE_CARDS_NEXT" : replay ? "關閉" : "MODE_CARDS_START");
  }

  function end(how) {
    if (over) return;
    over = true;
    view.removeEventListener?.("keydown", onKey, true);
    layer.remove();
    if (live === handle) live = null;
    if (how !== "replaced" && opener?.isConnected) opener.focus?.({ preventScroll: true });
    try { onDone?.(how); } catch { /* the cards never break the mode under them */ }
  }
  /** Forward past the last card ends the set; back from the first stays there. */
  function turn(by, { silent = false } = {}) {
    if (over) return;
    const target = step + by;
    if (target >= total) { end("done"); return; }
    if (target < 0 || target === step) return;
    step = target;
    paint();
    if (!silent) requestArcadeFx(card, "toggle");
  }

  // The cards are modal: every key stops here, so the mode under them (Journey's Escape, the world map's
  // walking keys) hears none of it.
  function onKey(event) {
    event.stopImmediatePropagation();
    if (event.key === "Escape") { event.preventDefault(); end("skipped"); return; }
    if (event.key === "ArrowRight") { event.preventDefault(); turn(1); return; }
    if (event.key === "ArrowLeft") { event.preventDefault(); turn(-1); return; }
    if (event.key === "Tab") {
      // Two keys, kept in the cards while they are up.
      event.preventDefault();
      (doc.activeElement === next ? skip : next).focus({ preventScroll: true });
      return;
    }
    // Enter or Space with the focus left outside the cards still turns the card.
    if ((event.key === "Enter" || event.key === " ") && !layer.contains(doc.activeElement)) { event.preventDefault(); turn(1); }
  }
  view.addEventListener?.("keydown", onKey, true);
  // The keys make their own press sound.
  skip.addEventListener("click", () => end("skipped"));
  next.addEventListener("click", () => turn(1, { silent: true }));

  // The picture turns the card on a press and on a swipe; a swipe back returns to the card before. A press
  // is the click, the last event of its gesture, so the set never ends with part of a press still to land
  // on the mode under it.
  let downX = null, swiped = false;
  stage.addEventListener("pointerdown", (event) => { downX = event.clientX; swiped = false; });
  stage.addEventListener("pointercancel", () => { downX = null; });
  stage.addEventListener("pointerup", (event) => {
    if (downX === null) return;
    const moved = event.clientX - downX;
    downX = null;
    if (Math.abs(moved) <= SWIPE_PX) return;
    swiped = true;
    turn(moved > 0 ? -1 : 1);
  });
  stage.addEventListener("click", () => {
    if (swiped) { swiped = false; return; }
    turn(1);
  });

  const handle = { element: layer, step: () => step, turn: (by) => turn(by), end, dispose: () => end("replaced") };
  live = handle;
  paint();
  doc.body.append(layer);
  requestArcadeFx(card, "open");
  // After the mode under the cards has placed its own focus.
  view.requestAnimationFrame?.(() => { if (!over) next.focus({ preventScroll: true }); });
  if (typeof view.requestAnimationFrame !== "function") next.focus?.({ preventScroll: true });
  return handle;
}

/** The cards on screen now, if any. */
export const liveModeCards = () => live;
