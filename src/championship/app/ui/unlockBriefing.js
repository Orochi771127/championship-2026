// ONBOARDING_UNLOCK_BRIEFING_20261227:
//   1. showUnlockBriefing(): Ai-chan 3-second feature unlock explanation modal
//      ("What is it for? / 3-step How to play / What do you get? + Try it now!").
//   2. showRookiePlaybook(): Anytime-accessible closed-loop playbook featuring the
//      4-node Core Loop diagram, live Level-Up vs Star-Up tracker, and 10-mode catalog.
import { uiText } from "../../text/uiText.js";
import { createAiChanPortrait, getGuideAppearance, onGuideAppearanceChange } from "../../presentation/aiChanGuide.js";
import { requestArcadeFx } from "./arcadeFx.js";
import { firstStepLockText } from "./firstStepLocks.js";
import { UNLOCK_BRIEFING_IDS, UNLOCK_BRIEFINGS, BRIEFING_ICONS, CORE_LOOP_NODES } from "./unlockBriefingData.js";

let liveBriefing = null;
let livePlaybook = null;

function el(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function imgNode(doc, src, className) {
  const img = doc.createElement("img");
  if (className) img.className = className;
  img.src = src;
  img.alt = "";
  img.decoding = "sync";
  img.draggable = false;
  return img;
}

/**
 * Show the 3-second Ai-chan Unlock Briefing modal for any core or unlocked feature.
 *
 * @param {object} options
 * @param {string} options.id            key of UNLOCK_BRIEFINGS
 * @param {boolean} [options.replay]     opened from Playbook/Help rather than fresh unlock
 * @param {boolean} [options.locked]     previewing a feature not yet unlocked
 * @param {string} [options.lockText]    human-readable unlock requirement when locked
 * @param {(id: string) => void} [options.onGo]    1-tap navigation to this feature
 * @param {(how: string) => void} [options.onClose]
 */
export function showUnlockBriefing({
  id,
  replay = false,
  locked = false,
  lockText = "",
  onGo = null,
  onClose = null,
  doc = globalThis.document
} = {}) {
  const spec = UNLOCK_BRIEFINGS[id];
  if (!spec || !doc?.body) return null;
  liveBriefing?.close("replaced");
  const view = doc.defaultView ?? globalThis;
  const opener = doc.activeElement ?? null;
  let closed = false;

  const layer = el(doc, "div", "cm-briefing");
  layer.dataset.briefing = id;
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  layer.setAttribute("aria-label", uiText(`BRIEF_${id}_NAME`));

  const card = el(doc, "section", "cm-briefing__card");

  // ---- Hero Header with sunburst halo, break-out icon, and Ai-chan buddy tip ----
  const hero = el(doc, "header", "cm-briefing__hero");
  const rays = el(doc, "span", "cm-briefing__rays");
  rays.setAttribute("aria-hidden", "true");

  const heroTop = el(doc, "div", "cm-briefing__hero-top");
  const iconWrap = el(doc, "span", "cm-briefing__icon-wrap");
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.append(imgNode(doc, spec.icon, "cm-briefing__icon"));

  const titles = el(doc, "div", "cm-briefing__titles");
  const kickerKey = locked ? "BRIEF_KICKER_PREVIEW" : replay ? "BRIEF_KICKER_GUIDE" : `BRIEF_${id}_KICKER`;
  titles.append(
    el(doc, "span", "cm-briefing__kicker", uiText(kickerKey)),
    el(doc, "h2", "cm-briefing__name", uiText(`BRIEF_${id}_NAME`)),
    el(doc, "p", "cm-briefing__sub", uiText(`BRIEF_${id}_SUB`))
  );
  heroTop.append(iconWrap, titles);

  const quoteBar = el(doc, "div", "cm-briefing__quote");
  const aiPortrait = createAiChanPortrait({ doc, mode: "half", appearance: getGuideAppearance() });
  aiPortrait.root.classList.add("cm-briefing__ai");
  const stopAppearance = onGuideAppearanceChange((next) => aiPortrait.setAppearance(next));
  const bubble = el(doc, "p", "cm-briefing__bubble");
  bubble.append(
    el(doc, "b", "cm-briefing__ai-name", uiText("BRIEF_AICHAN_NAME")),
    doc.createTextNode(" " + uiText(`BRIEF_${id}_QUOTE`))
  );
  quoteBar.append(aiPortrait.root, bubble);
  hero.append(rays, heroTop, quoteBar);

  // ---- 1. What is it for? ----
  const whatBlock = el(doc, "div", "cm-briefing__block");
  const whatLbl = el(doc, "div", "cm-briefing__label");
  whatLbl.append(el(doc, "i", "cm-briefing__dot cm-briefing__dot--cyan"), doc.createTextNode(uiText("BRIEF_SEC_WHAT")));
  whatBlock.append(whatLbl, el(doc, "p", "cm-briefing__what", uiText(`BRIEF_${id}_WHAT`)));

  // ---- 2. How to play? (3 visual step chips) ----
  const howBlock = el(doc, "div", "cm-briefing__block");
  const howLbl = el(doc, "div", "cm-briefing__label");
  howLbl.append(el(doc, "i", "cm-briefing__dot cm-briefing__dot--amber"), doc.createTextNode(uiText("BRIEF_SEC_HOW")));
  const stepGrid = el(doc, "div", "cm-briefing__steps");
  spec.steps.forEach((step, idx) => {
    const chip = el(doc, "div", "cm-briefing__step");
    chip.dataset.step = String(idx + 1);
    chip.append(
      el(doc, "span", "cm-briefing__step-num", `0${idx + 1}`),
      imgNode(doc, step.icon, "cm-briefing__step-ic"),
      el(doc, "span", "cm-briefing__step-txt", uiText(step.textKey))
    );
    stepGrid.append(chip);
  });
  howBlock.append(howLbl, stepGrid);

  // ---- Visual Delta / Screenshot Strip ----
  const demo = el(doc, "div", "cm-briefing__demo");
  if (spec.demoKind === "level" || spec.demoKind === "star") {
    const ic = imgNode(doc, spec.demoKind === "level" ? BRIEFING_ICONS.exp : BRIEFING_ICONS.starBurst, "cm-briefing__demo-emblem");
    const copy = el(doc, "div", "cm-briefing__demo-copy");
    const row = el(doc, "div", "cm-briefing__demo-row");
    row.append(
      el(doc, "span", "cm-briefing__demo-main", uiText(`BRIEF_${id}_DEMO_MAIN`)),
      el(doc, "span", "cm-briefing__demo-up", uiText(`BRIEF_${id}_DEMO_UP`))
    );
    copy.append(row, el(doc, "p", "cm-briefing__demo-note", uiText(`BRIEF_${id}_DEMO_NOTE`)));
    demo.append(ic, copy);
  } else if (spec.shot) {
    const shot = imgNode(doc, spec.shot, "cm-briefing__demo-shot");
    shot.addEventListener("error", () => { shot.hidden = true; }, { once: true });
    const copy = el(doc, "div", "cm-briefing__demo-copy");
    copy.append(
      el(doc, "div", "cm-briefing__demo-main", uiText(`BRIEF_${id}_DEMO_MAIN`)),
      el(doc, "p", "cm-briefing__demo-note", uiText(`BRIEF_${id}_DEMO_NOTE`))
    );
    demo.append(shot, copy);
  }

  // ---- 3. What do you get? ----
  const rewBlock = el(doc, "div", "cm-briefing__block");
  const rewLbl = el(doc, "div", "cm-briefing__label");
  rewLbl.append(el(doc, "i", "cm-briefing__dot cm-briefing__dot--green"), doc.createTextNode(uiText("BRIEF_SEC_REWARD")));
  const pills = el(doc, "div", "cm-briefing__rewards");
  for (const r of spec.rewards) {
    const pill = el(doc, "span", `cm-briefing__pill cm-briefing__pill--${r.tone}`);
    pill.append(imgNode(doc, r.icon, "cm-briefing__pill-ic"), doc.createTextNode(uiText(r.textKey)));
    pills.append(pill);
  }
  rewBlock.append(rewLbl, pills);

  // ---- Lock note when previewing a locked mode ----
  const lockBanner = locked && lockText ? el(doc, "p", "cm-briefing__lock-note", lockText) : null;

  // ---- Bottom 2-Key Arcade Action Bar ----
  const actions = el(doc, "footer", "cm-briefing__actions");
  const closeBtn = el(doc, "button", "cm-briefing__close cm-arcade-key", uiText(replay ? "關閉" : "BRIEF_BTN_GOT_IT"));
  closeBtn.type = "button";
  closeBtn.dataset.sfx = "back";

  let goBtn = null;
  if (!locked && typeof onGo === "function") {
    goBtn = el(doc, "button", "cm-briefing__go cm-arcade-key", uiText(`BRIEF_${id}_GO`));
    goBtn.type = "button";
    goBtn.addEventListener("click", () => {
      close("go");
      try { onGo(id); } catch { /* destination never traps the briefing */ }
    });
    actions.append(closeBtn, goBtn);
  } else {
    actions.dataset.single = "true";
    actions.append(closeBtn);
  }

  card.append(hero, whatBlock, howBlock, demo, rewBlock, ...(lockBanner ? [lockBanner] : []), actions);
  layer.append(card);

  function close(how = "dismiss") {
    if (closed) return;
    closed = true;
    view.removeEventListener?.("keydown", onKey, true);
    stopAppearance?.();
    layer.remove();
    if (liveBriefing === handle) liveBriefing = null;
    if (how !== "replaced" && how !== "go" && opener?.isConnected) opener.focus?.({ preventScroll: true });
    try { onClose?.(how); } catch { /* safe close */ }
  }

  function onKey(event) {
    if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); close("escape"); return; }
    if (event.key === "Tab" && goBtn) {
      event.preventDefault();
      (doc.activeElement === goBtn ? closeBtn : goBtn).focus({ preventScroll: true });
    }
  }

  closeBtn.addEventListener("click", () => close("dismiss"));
  layer.addEventListener("click", (event) => { if (event.target === layer) close("scrim"); });
  view.addEventListener?.("keydown", onKey, true);

  const handle = Object.freeze({ element: layer, id, close, dispose: () => close("replaced") });
  liveBriefing = handle;
  doc.body.append(layer);
  requestArcadeFx(card, "open");
  view.requestAnimationFrame?.(() => { if (!closed) (goBtn ?? closeBtn).focus({ preventScroll: true }); });
  return handle;
}

export const liveUnlockBriefing = () => liveBriefing;

/**
 * Show the anytime-accessible Rookie Playbook:
 *  - 4-node Core Loop interactive diagram
 *  - Live Level-Up vs Star-Up tracker for the player's lead partner
 *  - All 10 Feature Unlock Briefing cards (unlocked = replay/go, locked = preview + unlock goal)
 */
export function showRookiePlaybook({
  getPartnerSummary = null,
  getFeatureLock = null,
  onOpenBriefing = null,
  onGo = null,
  onClose = null,
  doc = globalThis.document
} = {}) {
  if (!doc?.body) return null;
  livePlaybook?.close("replaced");
  const view = doc.defaultView ?? globalThis;
  const opener = doc.activeElement ?? null;
  let closed = false;

  const layer = el(doc, "div", "cm-playbook");
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  layer.setAttribute("aria-label", uiText("PLAYBOOK_TITLE"));

  const sheet = el(doc, "section", "cm-playbook__sheet");

  // ---- Header ----
  const head = el(doc, "header", "cm-playbook__head");
  const headLeft = el(doc, "div", "cm-playbook__head-left");
  const aiFace = createAiChanPortrait({ doc, mode: "avatar", appearance: getGuideAppearance() });
  aiFace.root.classList.add("cm-playbook__face");
  const stopAppearance = onGuideAppearanceChange((next) => aiFace.setAppearance(next));
  const headTxt = el(doc, "div", "cm-playbook__head-txt");
  headTxt.append(
    el(doc, "h2", "cm-playbook__title", uiText("PLAYBOOK_TITLE")),
    el(doc, "p", "cm-playbook__sub", uiText("PLAYBOOK_SUB"))
  );
  headLeft.append(aiFace.root, headTxt);
  const closeTop = el(doc, "button", "cm-playbook__x cm-arcade-key", "×");
  closeTop.type = "button";
  closeTop.dataset.sfx = "back";
  closeTop.setAttribute("aria-label", uiText("關閉"));
  head.append(headLeft, closeTop);

  const body = el(doc, "div", "cm-playbook__body");

  // ---- Section 1: 4-Node Core Loop Diagram ----
  const loopBox = el(doc, "section", "cm-playbook__loop");
  const loopHead = el(doc, "div", "cm-playbook__loop-head");
  loopHead.append(
    el(doc, "span", "cm-playbook__loop-title", uiText("PLAYBOOK_LOOP_TITLE")),
    el(doc, "span", "cm-playbook__loop-hint", uiText("PLAYBOOK_LOOP_HINT"))
  );
  const loopGrid = el(doc, "div", "cm-playbook__loop-grid");
  const callout = el(doc, "div", "cm-playbook__callout");
  const calloutTxt = el(doc, "p", "cm-playbook__callout-txt");
  const calloutBtn = el(doc, "button", "cm-playbook__callout-btn cm-arcade-key", uiText("PLAYBOOK_VIEW_BRIEF"));
  calloutBtn.type = "button";
  callout.append(calloutTxt, calloutBtn);

  let selectedLoop = CORE_LOOP_NODES[1]; // default to Level-Up node!
  const loopBtns = new Map();

  function makeLoopNode(nodeSpec) {
    const btn = el(doc, "button", "cm-playbook__node cm-arcade-key");
    btn.type = "button";
    btn.dataset.loop = nodeSpec.id;
    const textWrap = el(doc, "span", "cm-playbook__node-txt");
    textWrap.append(
      el(doc, "b", "", uiText(`PLAYBOOK_NODE_${nodeSpec.id.toUpperCase()}_TITLE`)),
      el(doc, "span", "", uiText(`PLAYBOOK_NODE_${nodeSpec.id.toUpperCase()}_SUB`))
    );
    btn.append(imgNode(doc, nodeSpec.icon, "cm-playbook__node-ic"), textWrap);
    btn.addEventListener("click", () => selectLoop(nodeSpec));
    loopBtns.set(nodeSpec.id, btn);
    return btn;
  }
  const arrow = (glyph, delay) => {
    const sp = el(doc, "span", `cm-playbook__arrow cm-playbook__arrow--d${delay}`, glyph);
    sp.setAttribute("aria-hidden", "true");
    return sp;
  };
  // Clockwise 2x2 cycle: care -> level / battle <- star
  loopGrid.append(
    makeLoopNode(CORE_LOOP_NODES[0]), arrow("→", 1), makeLoopNode(CORE_LOOP_NODES[1]),
    arrow("↑", 4), el(doc, "span", "cm-playbook__spacer"), arrow("↓", 2),
    makeLoopNode(CORE_LOOP_NODES[3]), arrow("←", 3), makeLoopNode(CORE_LOOP_NODES[2])
  );

  function selectLoop(nodeSpec) {
    selectedLoop = nodeSpec;
    for (const [id, btn] of loopBtns) btn.setAttribute("aria-pressed", String(id === nodeSpec.id));
    calloutTxt.textContent = uiText(`PLAYBOOK_NODE_${nodeSpec.id.toUpperCase()}_DESC`);
  }
  selectLoop(selectedLoop);
  calloutBtn.addEventListener("click", () => openCard(selectedLoop.briefId));
  loopBox.append(loopHead, loopGrid, callout);

  // ---- Section 2: Level-Up vs Star-Up Quick Tracker ----
  const partner = typeof getPartnerSummary === "function" ? getPartnerSummary() : null;
  const duet = el(doc, "section", "cm-playbook__duet");
  const capped = Boolean(partner && partner.level >= partner.cap);
  const duetHead = el(doc, "div", "cm-playbook__sec-head");
  duetHead.append(
    el(doc, "h3", "cm-playbook__sec-title", uiText("PLAYBOOK_DUET_TITLE")),
    el(doc, "span", "cm-playbook__sec-pill", partner
      ? uiText("PLAYBOOK_DUET_STATUS", { name: partner.name, lv: partner.level, cap: partner.cap, stars: partner.stars })
      : uiText("PLAYBOOK_DUET_HINT"))
  );
  const duetGrid = el(doc, "div", "cm-playbook__duet-grid");
  const makeDuetCard = ({ briefId, icon, titleKey, descKey, focus, ctaKey }) => {
    const box = el(doc, "div", "cm-playbook__track");
    box.dataset.focus = String(focus);
    const top = el(doc, "div", "cm-playbook__track-top");
    top.append(imgNode(doc, icon, "cm-playbook__track-ic"), el(doc, "b", "cm-playbook__track-title", uiText(titleKey)));
    const btn = el(doc, "button", "cm-playbook__track-btn cm-arcade-key", uiText(ctaKey));
    btn.type = "button";
    btn.dataset.focus = String(focus);
    btn.addEventListener("click", () => openCard(briefId));
    box.append(top, el(doc, "p", "cm-playbook__track-desc", uiText(descKey)), btn);
    return box;
  };
  duetGrid.append(
    makeDuetCard({
      briefId: "SYNC_TOWER",
      icon: BRIEFING_ICONS.tower,
      titleKey: "PLAYBOOK_TRACK_LV_TITLE",
      descKey: "PLAYBOOK_TRACK_LV_DESC",
      focus: !capped,
      ctaKey: "PLAYBOOK_TRACK_LV_BTN"
    }),
    makeDuetCard({
      briefId: "FUSION",
      icon: BRIEFING_ICONS.starBurst,
      titleKey: "PLAYBOOK_TRACK_STAR_TITLE",
      descKey: "PLAYBOOK_TRACK_STAR_DESC",
      focus: capped,
      ctaKey: "PLAYBOOK_TRACK_STAR_BTN"
    })
  );
  duet.append(duetHead, duetGrid);

  // ---- Section 3: All 10 Feature Briefings Encyclopedia ----
  const ency = el(doc, "section", "cm-playbook__ency");
  let openCount = 0;
  const grid = el(doc, "div", "cm-playbook__grid");
  for (const id of UNLOCK_BRIEFING_IDS) {
    const spec = UNLOCK_BRIEFINGS[id];
    const lock = spec.featureLock && typeof getFeatureLock === "function" ? getFeatureLock(spec.featureLock) : null;
    if (!lock) openCount += 1;
    const cardBtn = el(doc, "button", "cm-playbook__card cm-arcade-key");
    cardBtn.type = "button";
    cardBtn.dataset.briefId = id;
    cardBtn.dataset.locked = String(Boolean(lock));
    const top = el(doc, "div", "cm-playbook__card-top");
    top.append(
      imgNode(doc, lock ? BRIEFING_ICONS.lockLevel : spec.icon, "cm-playbook__card-ic"),
      el(doc, "span", "cm-playbook__card-name", uiText(`BRIEF_${id}_SHORT`))
    );
    const sub = el(doc, "span", "cm-playbook__card-sub", lock ? firstStepLockText(lock) : uiText(`BRIEF_${id}_SUB`));
    const badge = el(doc, "span", "cm-playbook__card-badge", uiText(lock ? "PLAYBOOK_CARD_PREVIEW" : "PLAYBOOK_CARD_REPLAY"));
    cardBtn.append(top, sub, badge);
    cardBtn.addEventListener("click", () => openCard(id, lock));
    grid.append(cardBtn);
  }
  const encyHead = el(doc, "div", "cm-playbook__sec-head");
  encyHead.append(
    el(doc, "h3", "cm-playbook__sec-title", uiText("PLAYBOOK_ENCY_TITLE")),
    el(doc, "span", "cm-playbook__sec-pill", uiText("PLAYBOOK_ENCY_COUNT", { open: openCount, total: UNLOCK_BRIEFING_IDS.length }))
  );
  ency.append(encyHead, grid);

  body.append(loopBox, duet, ency);
  sheet.append(head, body);
  layer.append(sheet);

  function openCard(briefId, lock = null) {
    const resolvedLock = lock ?? (UNLOCK_BRIEFINGS[briefId]?.featureLock && typeof getFeatureLock === "function"
      ? getFeatureLock(UNLOCK_BRIEFINGS[briefId].featureLock)
      : null);
    if (typeof onOpenBriefing === "function") {
      onOpenBriefing(briefId, resolvedLock);
      return;
    }
    showUnlockBriefing({
      id: briefId,
      doc,
      replay: true,
      locked: Boolean(resolvedLock),
      lockText: resolvedLock ? firstStepLockText(resolvedLock) : "",
      onGo: typeof onGo === "function" ? (targetId) => { close("go"); onGo(targetId); } : null
    });
  }

  function close(how = "dismiss") {
    if (closed) return;
    closed = true;
    view.removeEventListener?.("keydown", onKey, true);
    stopAppearance?.();
    layer.remove();
    if (livePlaybook === handle) livePlaybook = null;
    if (how !== "replaced" && how !== "go" && opener?.isConnected) opener.focus?.({ preventScroll: true });
    try { onClose?.(how); } catch { /* safe close */ }
  }

  function onKey(event) {
    if (event.key === "Escape" && !liveBriefing) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close("escape");
    }
  }
  closeTop.addEventListener("click", () => close("dismiss"));
  layer.addEventListener("click", (event) => { if (event.target === layer) close("scrim"); });
  view.addEventListener?.("keydown", onKey, true);

  const handle = Object.freeze({ element: layer, close, dispose: () => close("replaced") });
  livePlaybook = handle;
  doc.body.append(layer);
  requestArcadeFx(sheet, "open");
  view.requestAnimationFrame?.(() => { if (!closed) closeTop.focus({ preventScroll: true }); });
  return handle;
}

export const liveRookiePlaybook = () => livePlaybook;
