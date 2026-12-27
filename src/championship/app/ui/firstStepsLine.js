// FIRST_STEPS_20261211 (Owner 2026-12-11 「照你的建議」): the new player's goal line on the ranch, under the
// status bar. One goal, how far along it is, and one key. Ai-chan's face marks it as hers, so the guide who
// led the first ten minutes is the one still pointing the way.
//
// It shows what contracts/productFirstSteps.js says and decides nothing: `getGoal()` is the application's
// frame ({index, id, go, count, target, met, bits, unlocks} or null).
//   - a goal still open: the key reads 前往 and `onGo(goal)` opens the place it is done;
//   - a goal met (GOAL_CHAIN_20261211): the count gives way to its reward, the key reads 領取 and
//     `onClaim(goal, element)` takes it. What the claim pays and opens is played by the caller.
//
// Two short beats, both once:
//   - a goal that turned met since the line was last on screen pops with the "level up" effect;
//   - the guided session's hand-over (`takeWelcome()`) hangs one line of Ai-chan's under the goal for a few
//     seconds, or until the player taps the goal.
//
// FIRST_EGG_20261222: while every partner is still an egg the goal is the egg (HATCH_EGG). A ring and an arrow then sit
// on the egg itself (`cue`, laid over the field by the caller; `eggRect()` is where it is on screen, or null), and each
// tap that counts makes the ring jump. The key brings the egg to the middle of the view.
import { setLabel, setText, uiText } from "../../text/uiText.js";
import { createAiChanPortrait, getGuideAppearance, onGuideAppearanceChange } from "../../presentation/aiChanGuide.js";
import { requestArcadeFx } from "./arcadeFx.js";
import { BRIEFING_ICONS } from "./unlockBriefingData.js";

const READ_MS = 500, WELCOME_MS = 7000, MET_MS = 1600;
// The goal last on screen in this page and whether it was met, so a goal met in another mode still gets its
// beat on the way back, and one already waiting when the page opened does not.
let lastShown = null;

const goalText = (id) => `FIRST_STEPS_${id}`;

export function createFirstStepsLine({ doc = globalThis.document, getGoal, onGo, onClaim = null, onOpenGuide = null, takeWelcome = null, eggRect = null } = {}) {
  const view = doc.defaultView ?? globalThis;
  const el = (tag, className) => { const node = doc.createElement(tag); node.className = className; return node; };
  const root = el("div", "int-rh2-goal");
  root.hidden = true;
  root.setAttribute("role", "region");
  setLabel(root, "aria-label", "FIRST_STEPS_LABEL");
  const row = el("div", "int-rh2-goal__row");
  const go = el("button", "int-rh2-goal__go");
  go.type = "button";
  const face = createAiChanPortrait({ doc, mode: "avatar", appearance: getGuideAppearance() });
  face.root.classList.add("int-rh2-goal__face");
  const tag = el("span", "int-rh2-goal__tag");
  setText(tag, "FIRST_STEPS_TAG");
  const text = el("span", "int-rh2-goal__text");
  const count = el("b", "int-rh2-goal__count");
  const reward = el("b", "int-rh2-goal__reward");
  reward.hidden = true;
  const cta = el("span", "int-rh2-goal__cta");
  go.append(face.root, tag, text, count, reward, cta);
  row.append(go);
  let guide = null;
  if (typeof onOpenGuide === "function") {
    guide = el("button", "int-rh2-goal__guide");
    guide.type = "button";
    const guideIcon = doc.createElement("img");
    guideIcon.className = "int-rh2-goal__guide-ic";
    guideIcon.src = BRIEFING_ICONS.tamerBadge;
    guideIcon.alt = "";
    guideIcon.decoding = "async";
    guideIcon.draggable = false;
    const guideLbl = el("span", "int-rh2-goal__guide-lbl");
    setText(guideLbl, "FIRST_STEPS_GUIDE_BTN");
    setLabel(guide, "aria-label", "FIRST_STEPS_GUIDE_LABEL");
    guide.append(guideIcon, guideLbl);
    guide.addEventListener("click", () => {
      if (disposed) return;
      hideSay();
      onOpenGuide();
    });
    row.append(guide);
  }
  const say = el("p", "int-rh2-goal__say");
  say.hidden = true;
  say.setAttribute("role", "status");
  root.append(row, say);
  const cue = el("span", "int-rh2-egg-cue");
  cue.hidden = true;
  cue.setAttribute("aria-hidden", "true");
  cue.append(el("i", "int-rh2-egg-cue__ring"), el("i", "int-rh2-egg-cue__arrow"));
  let cueTaps = 0;
  /** Keep the ring on the egg. Called with every paint and on the ranch's slow beat, so a swiped view carries it along. */
  function follow() {
    const box = !disposed && shown?.id === "HATCH_EGG" && typeof eggRect === "function" ? eggRect() : null;
    if (!box) { if (!cue.hidden) cue.hidden = true; cueTaps = 0; return; }
    cue.style.left = `${Math.round(box.x)}px`;
    cue.style.top = `${Math.round(box.y)}px`;
    cue.style.width = `${Math.round(box.width)}px`;
    cue.style.height = `${Math.round(box.height)}px`;
    if (cue.hidden) cue.hidden = false;
    if (shown.count > cueTaps) jump();
    cueTaps = shown.count;
  }
  /** One jump of the ring: a tap that counted, or the goal's key pressed with the egg already in view. */
  function jump() {
    cue.dataset.beat = cue.dataset.beat === "a" ? "b" : "a";
  }

  let disposed = false, shown = null, readAt = -Infinity, read = null, sayTimer = null, metTimer = null, shownKey = null;
  const stopAppearance = onGuideAppearanceChange((next) => face.setAppearance(next));
  const hideSay = () => { view.clearTimeout(sayTimer); sayTimer = null; if (!say.hidden) say.hidden = true; };
  go.addEventListener("click", () => {
    if (disposed || !shown) return;
    hideSay();
    if (shown.met) {
      onClaim?.(shown, root);
      // Whatever the claim did, the next paint reads the frame again instead of waiting out the interval.
      readAt = -Infinity;
    } else {
      if (shown.id === "HATCH_EGG") jump();
      onGo?.(shown);
    }
  });

  function paint(blocked) {
    if (disposed) return;
    const clock = view.performance?.now?.() ?? Date.now();
    if (clock - readAt >= READ_MS || clock < readAt) { readAt = clock; read = typeof getGoal === "function" ? getGoal() : null; }
    const goal = blocked ? null : read;
    if (!goal) {
      shown = null;
      if (!root.hidden) { root.hidden = true; hideSay(); }
      follow();
      return;
    }
    shown = goal;
    const met = goal.met === true;
    const key = `${goal.id}:${goal.index ?? ""}/${goal.total ?? ""}:${goal.label ?? ""}:${goal.count}/${goal.target}:${met}`;
    if (key !== shownKey) {
      shownKey = key;
      root.dataset.goal = goal.id;
      root.dataset.state = met ? "met" : "open";
      if (goal.id !== "HATCH_EGG" && goal.id !== "MAIN_LINE" && Number.isInteger(goal.index) && Number.isInteger(goal.total) && goal.total > 0) {
        delete tag.dataset.i18nKey;
        tag.textContent = uiText("FIRST_STEPS_STEP_TAG", { n: goal.index + 1, total: goal.total });
      } else {
        setText(tag, "FIRST_STEPS_TAG");
      }
      if (typeof goal.label === "string" && goal.label.length > 0) {
        delete text.dataset.i18nKey;
        text.textContent = goal.label;
      } else {
        setText(text, goalText(goal.id));
      }
      // Numbers only where there is something to count; a met goal shows what it pays instead.
      count.hidden = met || goal.target <= 1;
      count.textContent = !met && goal.target > 1 ? `${goal.count}/${goal.target}` : "";
      reward.hidden = !met || !(goal.bits > 0);
      reward.textContent = met && goal.bits > 0 ? uiText("FIRST_STEPS_REWARD", { n: goal.bits }) : "";
      setText(cta, met ? "FIRST_STEPS_CLAIM" : "RANCH_GLANCE_GO");
      setLabel(go, "aria-label", met ? "FIRST_STEPS_CLAIM_LABEL" : "FIRST_STEPS_GO_LABEL");
    }
    if (root.hidden) root.hidden = false;
    // A goal that turned met while the line was away, or in front of the player: one beat.
    if (met && lastShown && lastShown.id === goal.id && !lastShown.met) {
      root.dataset.beat = "met";
      view.clearTimeout(metTimer);
      metTimer = view.setTimeout(() => { delete root.dataset.beat; }, MET_MS);
      requestArcadeFx(root, "levelup", uiText("FIRST_STEPS_MET"));
    }
    lastShown = { id: goal.id, met };
    follow();
    // Ai-chan's hand-over line, once, the first time the line is on screen after the guided session.
    const welcome = say.hidden && sayTimer === null && typeof takeWelcome === "function" ? takeWelcome() : null;
    if (welcome) {
      setText(say, welcome.completed ? "FIRST_STEPS_WELCOME_DONE" : "FIRST_STEPS_WELCOME_LEFT");
      say.hidden = false;
      sayTimer = view.setTimeout(hideSay, WELCOME_MS);
    }
  }

  return Object.freeze({
    element: root,
    cue,
    paint,
    follow,
    /** Read the frame on the next paint (a claim, or a goal the caller knows just moved). */
    refresh() { readAt = -Infinity; },
    dispose() {
      disposed = true;
      view.clearTimeout(sayTimer);
      view.clearTimeout(metTimer);
      stopAppearance?.();
      root.remove();
      cue.remove();
    }
  });
}

/** Test seam: forget the goal last shown in this page. */
export function resetFirstStepsLineMemory() { lastShown = null; }
