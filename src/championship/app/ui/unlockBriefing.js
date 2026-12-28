// ONBOARDING_UNLOCK_BRIEFING_20261227:
//   1. showUnlockBriefing(): one feature on one card: what it is in a line, a picture, three steps, three gains.
//   2. showRookiePlaybook(): the way a partner grows (four stops), what to do next, and the ten cards again.
// Words stay few (Owner: numbers first, no long sentences); the pictures and icons carry the rest.
import { uiText } from "../../text/uiText.js";
import { createAiChanPortrait, getGuideAppearance, onGuideAppearanceChange } from "../../presentation/aiChanGuide.js";
import { requestArcadeFx } from "./arcadeFx.js";
import { firstStepLockText } from "./firstStepLocks.js";
import { UNLOCK_BRIEFING_IDS, UNLOCK_BRIEFINGS, BRIEFING_ICONS, CORE_LOOP_NODES } from "./unlockBriefingData.js";

let liveBriefing = null;
let livePlaybook = null;
const MAX_STAR = 5;

/** Tab and Shift+Tab go round the dialog's own keys, also when the focus was left outside it. */
function keepFocusIn(layer, doc, event) {
  if (event.key !== "Tab") return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const keys = [...layer.querySelectorAll("button:not([disabled])")];
  if (keys.length === 0) return;
  const at = keys.indexOf(doc.activeElement), step = event.shiftKey ? -1 : 1;
  keys[at < 0 ? (event.shiftKey ? keys.length - 1 : 0) : (at + step + keys.length) % keys.length].focus({ preventScroll: true });
}
/** Enter and Space never reach a key that lies under the dialog. */
function holdPress(layer, doc, event) {
  if ((event.key === "Enter" || event.key === " ") && !layer.contains(doc.activeElement)) { event.preventDefault(); event.stopImmediatePropagation(); }
}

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
 * Show the card of one feature.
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
  if (locked || !replay) titles.append(el(doc, "span", "cm-briefing__kicker", uiText(locked ? "BRIEF_KICKER_PREVIEW" : "BRIEF_KICKER_NEW")));
  titles.append(el(doc, "h2", "cm-briefing__name", uiText(`BRIEF_${id}_NAME`)));
  heroTop.append(iconWrap, titles);

  const quoteBar = el(doc, "div", "cm-briefing__quote");
  const aiPortrait = createAiChanPortrait({ doc, mode: "half", appearance: getGuideAppearance() });
  aiPortrait.root.classList.add("cm-briefing__ai");
  const stopAppearance = onGuideAppearanceChange((next) => aiPortrait.setAppearance(next));
  const bubble = el(doc, "p", "cm-briefing__bubble", uiText(`BRIEF_${id}_QUOTE`));
  quoteBar.append(aiPortrait.root, bubble);
  hero.append(rays, heroTop, quoteBar);

  // ---- How to play: three steps ----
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

  // ---- What changes, or what the mode looks like ----
  let demo = null;
  if (spec.demoKind) {
    demo = el(doc, "div", "cm-briefing__demo");
    demo.append(
      imgNode(doc, spec.demoKind === "level" ? BRIEFING_ICONS.exp : BRIEFING_ICONS.starBurst, "cm-briefing__demo-emblem"),
      el(doc, "span", "cm-briefing__demo-main", uiText(`BRIEF_${id}_DEMO_MAIN`)),
      el(doc, "span", "cm-briefing__demo-up", uiText(`BRIEF_${id}_DEMO_UP`))
    );
  } else if (spec.shot) {
    demo = imgNode(doc, spec.shot, "cm-briefing__shot");
    const picture = demo;
    picture.addEventListener("error", () => { picture.hidden = true; }, { once: true });
  }

  // ---- What it pays ----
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
    goBtn = el(doc, "button", "cm-briefing__go cm-arcade-key", uiText("BRIEF_BTN_GO"));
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

  card.append(hero, ...(demo ? [demo] : []), howBlock, rewBlock, ...(lockBanner ? [lockBanner] : []), actions);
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
    keepFocusIn(layer, doc, event);
    holdPress(layer, doc, event);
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
 * Show the playbook. An open mode's card can go there; a held one is a preview that says which goal opens it.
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
  headTxt.append(el(doc, "h2", "cm-playbook__title", uiText("PLAYBOOK_TITLE")));
  headLeft.append(aiFace.root, headTxt);
  const closeTop = el(doc, "button", "cm-playbook__x cm-arcade-key", "×");
  closeTop.type = "button";
  closeTop.dataset.sfx = "back";
  closeTop.setAttribute("aria-label", uiText("關閉"));
  head.append(headLeft, closeTop);

  const body = el(doc, "div", "cm-playbook__body");

  // ---- The way a partner grows: four stops in a ring, each opens its card ----
  const loopBox = el(doc, "section", "cm-playbook__loop");
  loopBox.append(el(doc, "h3", "cm-playbook__loop-title", uiText("PLAYBOOK_LOOP_TITLE")));
  const loopGrid = el(doc, "div", "cm-playbook__loop-grid");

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
    btn.addEventListener("click", () => openCard(nodeSpec.briefId));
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

  loopBox.append(loopGrid);

  // ---- The lead partner now, and the one thing that raises it next ----
  const partner = typeof getPartnerSummary === "function" ? getPartnerSummary() : null;
  const capped = Boolean(partner && partner.level >= partner.cap);
  let next = null;
  if (partner && !(capped && partner.stars >= MAX_STAR)) {
    next = el(doc, "button", "cm-playbook__next cm-arcade-key");
    next.type = "button";
    const copy = el(doc, "span", "cm-playbook__next-txt");
    copy.append(
      el(doc, "b", "", uiText("PLAYBOOK_DUET_STATUS", { name: partner.name, lv: partner.level, cap: partner.cap, stars: partner.stars })),
      el(doc, "span", "", uiText(capped ? "PLAYBOOK_NEXT_STAR" : "PLAYBOOK_NEXT_LEVEL"))
    );
    next.append(imgNode(doc, capped ? BRIEFING_ICONS.starBurst : BRIEFING_ICONS.exp, "cm-playbook__next-ic"), copy,
      el(doc, "span", "cm-playbook__next-cta", uiText("PLAYBOOK_VIEW_BRIEF")));
    next.addEventListener("click", () => openCard(capped ? "FUSION" : "SYNC_TOWER"));
  }

  // ---- Every card ----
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
    cardBtn.append(top, sub);
    cardBtn.addEventListener("click", () => openCard(id, lock));
    grid.append(cardBtn);
  }
  const encyHead = el(doc, "div", "cm-playbook__sec-head");
  encyHead.append(
    el(doc, "h3", "cm-playbook__sec-title", uiText("PLAYBOOK_ENCY_TITLE")),
    el(doc, "span", "cm-playbook__sec-pill", uiText("PLAYBOOK_ENCY_COUNT", { open: openCount, total: UNLOCK_BRIEFING_IDS.length }))
  );
  ency.append(encyHead, grid);

  body.append(loopBox, ...(next ? [next] : []), ency);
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
    if (liveBriefing) return; // the card over the playbook answers the keys
    if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); close("escape"); return; }
    keepFocusIn(layer, doc, event);
    holdPress(layer, doc, event);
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

/**
 * The unlock card and the briefing a claimed goal leads to, one after the other. They belong to the screen they
 * began on: `moved()` (every screen publication) and `drop()` (back to the title) end what waits and what is up.
 *
 * @param {object} options
 * @param {() => string} options.screen     the screen the game is on
 * @param {() => boolean} [options.blocked] another layer is up: the briefing waits for it
 * @param {(id: string) => void} [options.onGo]
 */
export function createBriefingRun({ screen, blocked = () => false, onGo = null, show = showUnlockBriefing, openPlaybook = showRookiePlaybook,
  later = (run, ms) => setTimeout(run, ms), forget = (id) => clearTimeout(id) } = {}) {
  const timers = new Set();
  let run = 0, home = null, card = null;
  const wait = (ms, next) => { const id = later(() => { timers.delete(id); next(); }, ms); timers.add(id); };
  function drop() {
    run += 1; home = null;
    for (const id of timers) forget(id);
    timers.clear();
    const held = card; card = null;
    held?.dispose?.();
    liveBriefing?.dispose();
    livePlaybook?.dispose();
  }
  return Object.freeze({
    claim({ unlocks = [], briefId = null, playCard = null } = {}) {
      drop();
      home = screen();
      const mine = run;
      const brief = () => {
        if (mine !== run || !briefId || screen() !== home) return;
        if (blocked()) { wait(BRIEF_RETRY_MS, brief); return; }
        show({ id: briefId, onGo });
      };
      // The reward's float text reads first, then the card says what opened and its icon goes home.
      if (unlocks.length > 0 && playCard) wait(REWARD_READ_MS, () => { card = playCard(() => { if (mine === run) wait(CARD_LEAVE_MS, brief); }); });
      else wait(REWARD_READ_MS, brief);
    },
    playbook(options = {}) { drop(); home = screen(); return openPlaybook({ ...options, onGo }); },
    moved() { if (home !== null && screen() !== home) drop(); },
    drop
  });
}
const REWARD_READ_MS = 650, CARD_LEAVE_MS = 960, BRIEF_RETRY_MS = 1500;
