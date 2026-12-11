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
import { setLabel, setText, uiText } from "../../text/uiText.js";
import { createAiChanPortrait, getGuideAppearance, onGuideAppearanceChange } from "../../presentation/aiChanGuide.js";
import { requestArcadeFx } from "./arcadeFx.js";

const READ_MS = 500, WELCOME_MS = 7000, MET_MS = 1600;
// The goal last on screen in this page and whether it was met, so a goal met in another mode still gets its
// beat on the way back, and one already waiting when the page opened does not.
let lastShown = null;

const goalText = (id) => `FIRST_STEPS_${id}`;

export function createFirstStepsLine({ doc = globalThis.document, getGoal, onGo, onClaim = null, takeWelcome = null } = {}) {
  const view = doc.defaultView ?? globalThis;
  const el = (tag, className) => { const node = doc.createElement(tag); node.className = className; return node; };
  const root = el("div", "int-rh2-goal");
  root.hidden = true;
  root.setAttribute("role", "region");
  setLabel(root, "aria-label", "FIRST_STEPS_LABEL");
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
  const say = el("p", "int-rh2-goal__say");
  say.hidden = true;
  say.setAttribute("role", "status");
  root.append(go, say);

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
    } else onGo?.(shown);
  });

  function paint(blocked) {
    if (disposed) return;
    const clock = view.performance?.now?.() ?? Date.now();
    if (clock - readAt >= READ_MS || clock < readAt) { readAt = clock; read = typeof getGoal === "function" ? getGoal() : null; }
    const goal = blocked ? null : read;
    if (!goal) {
      shown = null;
      if (!root.hidden) { root.hidden = true; hideSay(); }
      return;
    }
    shown = goal;
    const met = goal.met === true;
    const key = `${goal.id}:${goal.count}/${goal.target}:${met}`;
    if (key !== shownKey) {
      shownKey = key;
      root.dataset.goal = goal.id;
      root.dataset.state = met ? "met" : "open";
      setText(text, goalText(goal.id));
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
    paint,
    /** Read the frame on the next paint (a claim, or a goal the caller knows just moved). */
    refresh() { readAt = -Infinity; },
    dispose() {
      disposed = true;
      view.clearTimeout(sayTimer);
      view.clearTimeout(metTimer);
      stopAppearance?.();
      root.remove();
    }
  });
}

/** Test seam: forget the goal last shown in this page. */
export function resetFirstStepsLineMemory() { lastShown = null; }
