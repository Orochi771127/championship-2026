import { withGameIcon } from "../presentation/uiIconArt.js";
import { placeCareNotice, placeTrainingLabel } from '../presentation/intRh2/ranchPixelIndicators.js';
import { createTransientHint, consumeRaisingHintDuration } from './transientHint.js';
import {getLocale} from '../text/locale.js';
import {mountRanchDiscoveryJournal} from './ranchDiscoveryJournal.js';
import {mountRanchStoryBadge} from './ranchStoryBadge.js';
import {PARTNER_MOODS,PARTNER_HABITATS,PARTNER_MOOD_TIERS,PARTNER_MOOD_REASONS} from '../raising/ranchPartnerLife.js';
import {productFormText} from '../text/productFormText.js';
const evolutionChoiceTitle=()=>productFormText('choose');
import { downloadSaveBackup } from './downloadSaveBackup.js';
import { isNativeRanchLayout } from "../cage/ranchExpansion.js";
import { retranslate, setLabel, setText, uiText } from "../text/uiText.js";
import {raisingMessageText,raisingMessageSender} from '../text/raisingMessages.zhHant.js';
import { speciesName } from "../text/zhHant.js";
import { originalCageLocationArt } from '../presentation/originalCageLocationArt.js';
import { prefersReducedMotion } from '../presentation/presentationPreferences.js';
import { playCeremony } from '../presentation/ceremony/ceremonyRunner.js';
import { buildEvolve } from '../presentation/ceremony/ceremonyScenes.js';
import { taxonomyGlyph, TAXONOMY_COLORS } from '../presentation/taxonomyBadgeArt.js';
import { menuEntryGlyph } from './ui/menuEntryGlyphs.js';
import { partnerCardIcon } from './ui/partnerCardIcon.js';
import { createFirstStepsLine } from './ui/firstStepsLine.js';
import { eggStepFrame } from '../contracts/productFirstSteps.js';
import { starEmblem, starLevelGauge } from '../presentation/starEmblemArt.js';
import { tamerEmblem } from '../presentation/tamerEmblemArt.js';
import { taxonomyText } from '../text/taxonomyText.js';
// INT-RH2 — Codex-owned P1R DOM presentation.
//
// This module consumes only the published Raising presentation seam. It never
// imports the standalone app, Raising domain, save port, forensic catalogs, or
// Pixi bootstrap. The field presenter is injected by the Claude-owned runtime
// integration and remains the sole Pixi authority.
//
// 2026-09-29 layout: the habitat is the whole screen between the shared status
// bar and toolbar. Nothing is held back for a readout any more. With nobody
// picked the screen shows the habitat and the tools only; picking a resident
// raises a compact card over the margin below the board (or above it, when the
// resident stands where the card would go); "詳細" opens the full record as a
// sheet. None of the three states resizes the field, so the board never moves
// under a finger.

// Owner 2026-09-16 removed the standing save line. DIRTY/CLEAN/SAVED are states
// the player no longer needs narrated; only a save that did not happen is worth
// interrupting them for.
const SAVE_COPY = Object.freeze({
  SAVE_FAILED: "Save did not complete. You can try again.",
  CONFLICT: "另一個分頁已更新存檔。請先匯出這裡的進度，再重新載入並選擇繼續遊戲。"
});
const NOTICE_HOLD_MS = 4000;
// A lifecycle message rides on every later frame until the next one replaces
// it, and this view is rebuilt each time the player comes back to the ranch.
// Remember the messages already shown (by identity, across mounts), so an
// evolution reveal or "partner disappeared" plays once, not on every return.
const announcedLifecycleMessages = new WeakSet();
const announced = (message) => Boolean(message) && typeof message === "object" && announcedLifecycleMessages.has(message);
const markAnnounced = (message) => { if (message && typeof message === "object") announcedLifecycleMessages.add(message); };

// Labels are remembered (setText / setLabel), so a language switch can
// relabel this screen in place: the habitat is not remounted.
function node(tag, className = "", text = undefined) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) setText(element, String(text));
  return element;
}

function button(className, text, label = null) {
  const element = node("button", className, text);
  element.type = "button";
  if (label) setLabel(element, "aria-label", label);
  return element;
}

const SEASON_NAMES = Object.freeze(["春季", "夏季", "秋季", "冬季"]);

function assertPresentationSource(source) {
  if (!source || typeof source.getFrame !== "function" || typeof source.subscribe !== "function") {
    throw new TypeError("INT-RH2 requires a getFrame/subscribe presentation source");
  }
  const intents = source.intents;
  for (const name of ["selectCreature", "relocateCreature", "careForCreature", "requestSave"]) {
    if (typeof intents?.[name] !== "function") {
      throw new TypeError(`INT-RH2 presentation source is missing intent: ${name}`);
    }
  }
  return source;
}

function selectedResident(frame) {
  const id = frame?.selection?.creatureId ?? null;
  return frame?.residents?.find((resident) => resident.creatureId === id) ?? null;
}

function cageName(frame, cageId) {
  return frame?.cages?.find((cage) => cage.cageId === cageId)?.name ?? "Raising Home";
}

/**
 * Mount the P1R screen UI around the one Claude-owned Pixi field presenter.
 *
 * @param {object} options
 * @param {HTMLElement} options.root
 * @param {object} options.source getFrame/subscribe/intents seam
 * @param {(args: {host: HTMLElement, source: object}) => object|Promise<object>} options.mountField
 * @param {(creatureId: string) => object|null} [options.getRosterEntry] the roster record for the detail sheet
 * @param {(container: HTMLElement, entry: object) => void} [options.renderCreatureDetail] shared detail rows
 * @param {() => void} [options.openRoster] opens the Digimon roster
 */
export async function createRaisingHomeP1RView({ root, source, mountField, hudArt=null, getRosterEntry=null,
  renderCreatureDetail=null, openRoster=null, selectTool=null, getGlanceAction=null, markGlanceFirst=null, openPatrol=null, getFirstStep=null, openFirstStep=null, claimFirstStep=null, openGuide=null, takeGoalWelcome=null, firstRunHint=false, nextHintDuration=consumeRaisingHintDuration, storySeen=null,
  evolutionCinematic=null, actionPortraits=null, mountPartnerPointer=null } = {}) {
  if (!root) throw new TypeError("INT-RH2 P1R view requires a root element");
  const presentation = assertPresentationSource(source);
  if (typeof mountField !== "function") {
    throw new TypeError("INT-RH2 P1R view requires the Claude-owned field mount function");
  }

  root.replaceChildren();
  root.className = "int-rh2-root";
  root.dataset.uiAuthority = "P1R_DOM";
  root.dataset.selection = "none";

  const shell = node("main", "int-rh2-shell");
  shell.dataset.rendererSplit = "DOM_UI_PIXI_FIELD";

  // Owner 2026-09-16: no title band and no SAVE button here. The status bar
  // above names the screen and carries the clock, the toolbar's System menu
  // still has Save & Quit, and the application writes the save when the page
  // is hidden.
  const fieldFrame = node("section", "int-rh2-field-frame");
  setLabel(fieldFrame, "aria-label", "Playable Raising field");
  const fieldHost = node("div", "int-rh2-field-host");
  fieldHost.dataset.rendererAuthority = "PIXI_SINGLE_FIELD";
  fieldFrame.append(fieldHost);

  // Brief entry guidance. This is visual-only and never takes a field tap.
  const hint = node("p", "int-rh2-hint", "點選夥伴查看狀態・左右滑動查看牧場");
  hint.setAttribute("aria-hidden", "true");
  // The app enables entry guidance, not a gameplay/calendar predicate. The
  // first actual playable display lasts 5s; later view entries last 3s.
  let hintStarted = false, disposed = false, hintFocusReturn = null;
  function restoreHintFocus() {
    if (root.ownerDocument?.activeElement !== hint) return;
    if (hintFocusReturn?.isConnected) hintFocusReturn.focus?.();
    else hint.blur?.();
  }
  function syncHintOverflow() {
    if (disposed) return;
    const overflowing = !hint.hidden && hint.scrollHeight > hint.clientHeight + 1;
    hint.dataset.scroll = String(overflowing);
    hint.tabIndex = overflowing ? 0 : -1;
    hint.setAttribute('aria-hidden', String(!overflowing));
    if (!overflowing) restoreHintFocus();
  }
  hint.addEventListener('focus', event => { hintFocusReturn = event.relatedTarget; });
  let onHintPhaseDone = null;
  const hintTimer = createTransientHint(hint, {
    beforeHide: restoreHintFocus,
    onPhaseChange: () => { syncHintOverflow(); onHintPhaseDone?.(); }
  });
  const dismissHintOnTouch = () => { if (!hint.hidden) { hintStarted = true; hintTimer.hide(); } };
  fieldHost.addEventListener?.('pointerdown', dismissHintOnTouch, { passive: true });
  function updateEntryHint(frame) {
    if (disposed || hintStarted || !firstRunHint || field.isPlayable === false) return;
    if (root.ownerDocument?.hidden || fieldHost.getAttribute('aria-busy') === 'true') return;
    const lifecycle = frame?.lifecycle;
    if (selectedResident(frame) || lifecycle?.day || lifecycle?.evolution || lifecycle?.confirmation || lifecycle?.mailbox?.activeId) return;
    const body = root.ownerDocument?.body;
    if (body?.hasAttribute?.('data-tutorial-guide')) return;
    hintStarted = true;
    hintTimer.show(nextHintDuration());
  }

  // ---- The resident card (a resident is picked) -------------------------
  const companion = node("section", "int-rh2-companion");
  companion.setAttribute("aria-live", "polite");
  setLabel(companion, "aria-label", "選取的夥伴");
  companion.dataset.open = "false";
  companion.dataset.expanded = "false";
  companion.dataset.placement = "bottom";
  companion.setAttribute("aria-hidden", "true");
  const portraitSlot=node('div','int-rh2-companion__portrait');
  const portrait=node('img');portrait.alt='';portrait.hidden=true;portraitSlot.append(portrait);
  // A picture that fails to load takes its well with it rather than leaving a blank square.
  portrait.addEventListener('error',()=>{portraitSlot.hidden=true;});
  // The name area is the way into the full record: one large target instead
  // of a separate small button, so the card stays two rows tall.
  const companionCopy = node("button", "int-rh2-companion__copy");
  companionCopy.type = "button";
  companionCopy.setAttribute("aria-haspopup", "dialog");
  const heading = node("span", "int-rh2-companion__head");
  const companionName = node("span", "int-rh2-companion__name", "SELECT A RESIDENT");
  const companionSpecies = node("span", "int-rh2-companion__species");
  heading.append(companionName, companionSpecies);
  const companionLocation = node("span", "int-rh2-companion__location", "Touch a resident in the habitat.");
  const ranchIcon = node('img', 'int-rh2-companion__ranch-icon');
  ranchIcon.alt = ''; ranchIcon.hidden = true;
  const placeChip = node('span', 'int-rh2-companion__place');
  placeChip.append(ranchIcon, companionLocation);
  // Owner 2026-10-28: mood emote, habitat fit and affection hearts read from the
  // partner's own fields (ranchPartnerLife.js); hidden while partner life is off.
  const moodChip = node('span', 'int-rh2-companion__mood');
  const homeIcon = node('span', 'int-rh2-companion__home-icon');
  const moodEmoji = node('span', 'int-rh2-companion__mood-emoji');
  const moodLabel = node('span', 'int-rh2-companion__mood-label');
  const moodHearts = node('span', 'int-rh2-companion__hearts');
  moodHearts.setAttribute('aria-hidden', 'true');
  // The expression reads the overall tier independently of the current care need.
  const moodMeter = node('span', 'int-rh2-companion__mood-meter');
  moodMeter.setAttribute('aria-hidden', 'true');
  moodChip.id = 'int-rh2-partner-status';
  companionCopy.setAttribute('aria-describedby', moodChip.id);
  moodChip.append(homeIcon, moodEmoji, moodLabel, moodMeter, moodHearts); moodChip.hidden = true;
  // Owner 2026-10-29: a race habitat lights its chip beside the place label.
  const habitatChip = node('span', 'cm-habitat-chip int-rh2-companion__habitat'); habitatChip.hidden = true;
  // Owner 2026-11-04: a cage too full for the next form says so here instead of evolution silently waiting.
  const crowdedChip = node('span', 'int-rh2-companion__crowded', uiText('差 {g} G 才能進化：融合或擴地', { g: 0 })); crowdedChip.hidden = true;
  crowdedChip.title = uiText('RANCH_FULL_NO_EVOLVE_HOW');
  const placeRow = node('span', 'int-rh2-companion__place-row');
  // ROADMAP_R3_20261118: the partner's stars as a small emblem and a count beside its place.
  const starsChip = node('span', 'int-rh2-companion__stars'); starsChip.hidden = true;
  // ROADMAP_R2_20261118: ready to evolve, but its Sync Level is under the stage's gate.
  const levelChip = node('span', 'int-rh2-companion__evolve-level'); levelChip.hidden = true;
  const fusionChip = node('span', 'int-rh2-companion__fusion'); fusionChip.hidden = true;
  const collapseChip = node('span', 'int-rh2-companion__collapse'); collapseChip.hidden = true;
  const goalChip = node('span', 'int-rh2-companion__goal'); goalChip.hidden = true;
  const goalLabel = node('span');
  placeRow.append(placeChip, starsChip, collapseChip, moodChip, fusionChip, goalChip, habitatChip, levelChip, crowdedChip);
  const more = node("span", "int-rh2-companion__more", "詳細");
  more.setAttribute("aria-hidden", "true");

  // OVL18 0211F790 uses the individual's current/max HP and TP. Its AP
  // readout is a constant full bar, not a fabricated combat AP value; the
  // card leaves it to the detail sheet, where it sits with the full record.
  const vitals = node("dl", "int-rh2-vitals");
  vitals.id = "int-rh2-companion-vitals";
  function meter(stat, label, parent = vitals) {
    const term = node("dt", "int-rh2-vitals__label", label);
    term.dataset.stat = stat;
    const value = node("dd", "int-rh2-vitals__value");
    value.dataset.stat = stat;
    const bar = node("span", "int-rh2-vitals__bar");
    bar.dataset.stat = stat;
    const text = node("span", "int-rh2-vitals__num", "--");
    bar.append(text);
    value.append(bar);
    parent.append(term, value);
    return { term, value, bar, text };
  }
  const hp = meter('hp', 'HP');
  const tp = meter('tp', 'TP');
  const ap = meter('ap', 'AP');
  const capacity = meter('capacity', '容量');
  setLabel(ap.bar, 'aria-label', 'AP');
  ap.text.hidden = true;
  companionCopy.append(heading, placeRow, more);
  const details = companionCopy;

  // The generic CARE button was removed on 2026-09-03 at the Owner's direction:
  // the original has no such control. Care there is "pick a tool, touch the
  // target" over six distinct tools; the intent seam (careForCreature) stays.
  const actions = node("div", "int-rh2-companion__actions");
  const previous = button("int-rh2-companion__nav", "‹", "上一隻夥伴");
  previous.dataset.direction = "previous";
  const next = button("int-rh2-companion__nav", "›", "下一隻夥伴");
  next.dataset.direction = "next";
  const close = button("int-rh2-companion__close", "×", "取消選取");
  // Landscape-only disclosure: presentation state, never a selection/camera
  // intent. Portrait keeps its existing always-visible meters and controls.
  const cardToggle = button("int-rh2-companion__nav int-rh2-companion__toggle", "", "選取的夥伴");
  cardToggle.setAttribute("aria-controls", vitals.id);
  cardToggle.setAttribute("aria-expanded", "false");
  cardToggle.addEventListener("click", () => {
    const expanded = companion.dataset.expanded !== "true";
    companion.dataset.expanded = String(expanded);
    cardToggle.setAttribute("aria-expanded", String(expanded));
  });
  actions.append(previous, next, cardToggle, close);
  // Owner 2026-11-03: gachapon chips and evolution metals are used from the partner itself --
  // the bag opens on its chips with this partner already chosen.
  const boost = node('button', 'int-rh2-companion__boost');
  boost.type = 'button';
  boost.append(menuEntryGlyph(document, 'backpack'), node('span', 'int-rh2-companion__boost-label', uiText('使用晶片／進化金屬催化')));
  boost.dataset.action = 'partner-boost';
  boost.addEventListener('click', () => {
    const id = companion.dataset.creatureId;
    if (id) document.dispatchEvent(new CustomEvent('cm-open-backpack', { detail: { tab: 'chips', partnerId: id } }));
  });
  companion.append(portraitSlot, companionCopy, actions, vitals, boost);

  // What the removed status line alone used to carry: a save that failed or
  // was overtaken by another tab, and the day's lifecycle events. An ordinary
  // event leaves again; a failed save stays until the port reports otherwise.
  const notice = node("div", "int-rh2-notice");
  notice.hidden = true;
  notice.setAttribute("role", "status");
  notice.setAttribute("aria-live", "polite");
  const noticeText = node("p", "int-rh2-notice__text");
  const recovery=button('int-rh2-system-button','匯出未存成功的進度');recovery.hidden=true;
  const recoveryResult = node('p', 'int-rh2-notice__text'); recoveryResult.hidden = true;
  recovery.addEventListener('click',()=>{
    const outcome = downloadSaveBackup(() => presentation.intents.exportRecovery?.());
    setText(recoveryResult, outcome.key); recoveryResult.hidden = false;
  });
  notice.append(noticeText, recovery, recoveryResult);

  // ---- The full record (a sheet; bottom on phones, side on tablets) ------
  const detail = node("dialog", "int-rh2-detail");
  detail.setAttribute("aria-labelledby", "int-rh2-detail-name");
  const detailHead = node("header", "int-rh2-detail__head");
  const detailTitle = node("div", "int-rh2-detail__titles");
  const detailName = node("h2", "int-rh2-detail__name");
  detailName.id = "int-rh2-detail-name";
  const detailSpecies = node("p", "int-rh2-detail__species");
  detailTitle.append(detailName, detailSpecies);
  const detailClose = button("int-rh2-detail__close", "×", "收合詳細資料");
  detailHead.append(detailTitle, detailClose);
  const detailMeters = node("dl", "int-rh2-vitals int-rh2-detail__vitals");
  const dHp = meter('hp', 'HP', detailMeters);
  const dTp = meter('tp', 'TP', detailMeters);
  const dAp = meter('ap', 'AP', detailMeters);
  const dCapacity = meter('capacity', '容量', detailMeters);
  dAp.text.hidden = true;
  const detailRows = node("dl", "cm-partner-detail int-rh2-detail__rows");
  const detailBody = node("div", "int-rh2-detail__body");
  detailBody.append(detailMeters, detailRows);
  const detailFooter = node("footer", "int-rh2-detail__footer");
  const collapse = button("cm-screen-back int-rh2-detail__collapse", "收合");
  detailFooter.append(collapse);
  if (typeof openRoster === "function") {
    const toRoster = button("cm-screen-primary int-rh2-detail__roster", "夥伴名單");
    toRoster.addEventListener("click", () => { closeDetail(); openRoster(); });
    detailFooter.append(toRoster);
  }
  detail.append(detailHead, detailBody, detailFooter);

  // Non-blocking, dismissible single-line return prompt above the toolbar.
  const glance = node("div", "int-rh2-glance");
  glance.hidden = true;
  glance.setAttribute("role", "region");
  const glanceGo = node("button", "int-rh2-glance__go");
  glanceGo.type = "button";
  const glanceCopy = node("span", "int-rh2-glance__text");
  const glanceCta = node("span", "int-rh2-glance__cta", "RANCH_GLANCE_GO");
  glanceGo.append(glanceCopy, glanceCta);
  const glanceDismiss = button("int-rh2-glance__dismiss", "×", "RANCH_GLANCE_DISMISS");
  glance.append(glanceGo, glanceDismiss);
  let activeGlance = null, dismissedGlanceKey = null, lastGlanceKey = null;
  const GLANCE_READ_MS = 500;
  let glanceReadAt = -Infinity, glanceRead = null;
  const glanceActionKey = (action) => action ? `${action.kind}:${action.partnerId ?? ""}:${action.amount ?? action.count ?? action.need ?? ""}` : null;
  glanceGo.addEventListener("click", () => {
    if (!activeGlance) return;
    glance.dataset.first = "false";
    if (activeGlance.kind === "PATROL_READY") openPatrol?.();
    else openRoster?.(activeGlance.partnerId ?? null);
  });
  glanceDismiss.addEventListener("click", () => {
    dismissedGlanceKey = glanceActionKey(activeGlance);
    writeHidden(glance, true);
  });

  // FIRST_STEPS_20261211: the new player's goal line, under the status bar (ui/firstStepsLine.js).
  // FIRST_EGG_20261222: while every partner is an egg, the goal is the egg and its key looks at it.
  const ranchActors = () => (presentation.getFrame()?.residents ?? []).map((resident) => ({ creatureId: resident.creatureId, ...presentation.getActorFrame?.(resident.creatureId) }));
  const eggBox = () => {
    const id = ranchActors()[0]?.creatureId, box = id ? field.actorScreenRect?.(id) : null;
    return box ? { ...box, x: box.x + fieldHost.offsetLeft, y: box.y + fieldHost.offsetTop } : null;
  };
  const goalNow = () => typeof getFirstStep === "function" ? eggStepFrame(getFirstStep(), ranchActors()) : null;
  const goalLine = typeof getFirstStep === "function"
    ? createFirstStepsLine({ doc: root.ownerDocument, getGoal: goalNow, eggRect: eggBox,
        onGo: (goal) => { if (goal.go === "EGG") field.focusResident?.(ranchActors()[0]?.creatureId, { reducedMotion: reducedMotion(), center: true }); else openFirstStep?.(goal); },
        onClaim: (goal, element) => claimFirstStep?.(goal, element), onOpenGuide: openGuide, takeWelcome: takeGoalWelcome }) : null;
  if (goalLine) fieldFrame.append(goalLine.cue);
  // RANCH_PARTNER_POINTER_20261212: while no partner is in view, a key on the edge it walked past brings it back.
  // (`mountPartnerPointer` is ui/ranchPartnerPointer.js, handed in by the page like the goal line's ports.)
  const partnerPointer = typeof mountPartnerPointer !== "function" ? null : mountPartnerPointer({ doc: root.ownerDocument ?? document, portraits: actionPortraits,
    onGo: (creatureId) => { field.focusResident?.(creatureId, { reducedMotion: reducedMotion(), center: true }); } });
  if (partnerPointer) fieldFrame.append(partnerPointer.element);
  // The band of the field that is under neither the status bar nor the tool dock.
  const POINTER_TOP = 60, POINTER_DOCK = 90;
  const pointerView = () => ({ width: fieldHost.clientWidth, height: fieldHost.clientHeight, top: POINTER_TOP,
    bottom: fieldHost.clientHeight - POINTER_DOCK, offsetX: fieldHost.offsetLeft, offsetY: fieldHost.offsetTop });
  const pointerRect = (creatureId) => field.actorScreenRect?.(creatureId) ?? null;
  // Batch 1 (2026-12-27): Ranch emergency collapse alert banner (WHO, WHY, TIME LEFT, 1-TAP RESCUE).
  const collapseAlert = node("div", "int-rh2-collapse-alert");
  collapseAlert.hidden = true;
  collapseAlert.setAttribute("role", "alert");
  collapseAlert.setAttribute("aria-live", "assertive");
  const collapseDot = node("span", "int-rh2-collapse-alert__dot");
  collapseDot.setAttribute("aria-hidden", "true");
  const collapseBody = node("div", "int-rh2-collapse-alert__body");
  const collapseTitle = node("p", "int-rh2-collapse-alert__title");
  const collapseMeta = node("p", "int-rh2-collapse-alert__meta");
  collapseBody.append(collapseTitle, collapseMeta);
  const collapseAction = button("int-rh2-collapse-alert__action", "");
  collapseAlert.append(collapseDot, collapseBody, collapseAction);
  let activeCollapseTarget = null;
  collapseAction.addEventListener("click", () => {
    const target = activeCollapseTarget;
    if (!target) return;
    field.focusResident?.(target.creatureId, { reducedMotion: reducedMotion(), center: true });
    const tool = target.collapse?.rescueTool;
    if (tool && tool !== "infirmary") {
      selectTool?.(tool);
    } else {
      presentation.intents.selectCreature?.(target.creatureId);
    }
  });

  // Batch 1 (2026-12-27): Clear departure / rebirth explanation card (never just one fleeting line).
  const departureOverlay = node("div", "int-rh2-departure-overlay");
  departureOverlay.hidden = true;
  const departureCard = node("section", "int-rh2-departure-card");
  departureCard.setAttribute("role", "dialog");
  departureCard.setAttribute("aria-modal", "true");
  departureCard.setAttribute("aria-labelledby", "int-rh2-departure-title");
  const departureKicker = node("span", "int-rh2-departure-card__kicker");
  const departureTitle = node("h2", "int-rh2-departure-card__title");
  departureTitle.id = "int-rh2-departure-title";
  const departureSpecies = node("p", "int-rh2-departure-card__species");
  const departureCause = node("p", "int-rh2-departure-card__cause");
  const departureNote = node("p", "int-rh2-departure-card__note");
  const departureOk = button("int-rh2-departure-card__ok", "DEPARTURE_CARD_OK");
  departureCard.append(departureKicker, departureTitle, departureSpecies, departureCause, departureNote, departureOk);
  departureOverlay.append(departureCard);
  let activeDepartureEvent = null;
  let pendingDeparture = null;
  function dismissDepartureCard() {
    if (departureOverlay.hidden) return;
    if (activeDepartureEvent) markAnnounced(activeDepartureEvent);
    activeDepartureEvent = null;
    writeHidden(departureOverlay, true);
    render(presentation.getFrame());
  }
  departureOk.addEventListener("click", dismissDepartureCard);
  const onDepartureKey = (event) => {
    if (event.key === "Escape" && !departureOverlay.hidden) { event.preventDefault(); dismissDepartureCard(); }
  };
  root.ownerDocument?.addEventListener?.("keydown", onDepartureKey);

  function formatCollapseTime(collapse) {
    if (!collapse) return "";
    if (collapse.paused) return uiText("COLLAPSE_TIME_PAUSED");
    const sec = collapse.remainingSeconds;
    if (sec === null || sec === undefined) {
      const mins = Math.max(0, Math.ceil((collapse.remainingUnits ?? 0) / 60));
      return mins < 1 ? uiText("COLLAPSE_TIME_SOON") : uiText("COLLAPSE_TIME_M", { m: mins });
    }
    if (sec < 60) return uiText("COLLAPSE_TIME_SOON");
    const totalMin = Math.ceil(sec / 60);
    const h = Math.floor(totalMin / 60), m = totalMin % 60;
    return h > 0 ? uiText("COLLAPSE_TIME_HM", { h, m }) : uiText("COLLAPSE_TIME_M", { m: totalMin });
  }

  function paintCollapseAlert(frame) {
    const lifecycle = frame?.lifecycle;
    const blocked = disposed || !frame || !departureOverlay.hidden
      || Boolean((frame.tutorial && !frame.tutorial.finished)
      || root.ownerDocument?.body?.hasAttribute?.("data-tutorial-guide")
      || root.ownerDocument?.body?.hasAttribute?.("data-story-stage")
      || lifecycle?.day || lifecycle?.evolution || lifecycle?.confirmation || lifecycle?.mailbox?.activeId);
    if (blocked) { activeCollapseTarget = null; writeHidden(collapseAlert, true); return; }
    const collapsedList = (frame.residents ?? []).filter((r) => Boolean(r.partner?.collapse));
    if (!collapsedList.length) { activeCollapseTarget = null; writeHidden(collapseAlert, true); return; }
    collapsedList.sort((a, b) => {
      const pa = a.partner.collapse.paused ? 1 : 0, pb = b.partner.collapse.paused ? 1 : 0;
      if (pa !== pb) return pa - pb;
      return (a.partner.collapse.remainingUnits ?? 0) - (b.partner.collapse.remainingUnits ?? 0);
    });
    const top = collapsedList[0], info = top.partner.collapse;
    activeCollapseTarget = { creatureId: top.creatureId, collapse: info };
    writeData(collapseAlert, "paused", String(Boolean(info.paused)));
    writeData(collapseAlert, "urgent", String(Boolean(info.urgent)));
    writeData(collapseAlert, "cause", info.cause);
    const more = collapsedList.length > 1 ? uiText("COLLAPSE_BANNER_MORE", { n: collapsedList.length - 1 }) : "";
    writeText(collapseTitle, uiText(`COLLAPSE_BANNER_${info.cause}`, { name: top.displayName }) + more);
    writeText(collapseMeta, formatCollapseTime(info));
    writeText(collapseAction, uiText(`COLLAPSE_ACTION_${info.rescueTool}`));
    writeHidden(collapseAlert, false);
  }

  function openDepartureCard(event, frame) {
    if (!event) return;
    activeDepartureEvent = event;
    const member = (frame?.residents ?? []).find((r) => r.creatureId === event.instanceId);
    const name = event.partnerName || member?.displayName || (Number.isInteger(event.speciesIndex) ? speciesName(event.speciesIndex) : uiText("拍檔"));
    const speciesLabel = Number.isInteger(event.speciesIndex) ? speciesName(event.speciesIndex) : "";
    const isReborn = event.kind === "REBORN", isReturned = event.kind === "RETURNED";
    const isProtected = isReborn && event.protectedRebirth === true;
    const kept = event.firstPartner === true ? "FIRST" : "PROTECTED";
    const causeCode = event.cause || "LIFETIME_END";
    writeData(departureCard, "kind", isProtected || isReturned ? "protected" : isReborn ? "reborn" : "disappeared");
    writeData(departureCard, "cause", causeCode);
    writeText(departureKicker, uiText(isProtected || isReturned ? `DEPARTURE_KICKER_${kept}` : isReborn ? "DEPARTURE_KICKER_REBORN" : "DEPARTURE_KICKER_DISAPPEARED"));
    writeText(departureTitle, uiText(isReturned ? "DEPARTURE_TITLE_RETURNED" : isReborn ? "DEPARTURE_TITLE_REBORN" : "DEPARTURE_TITLE_DISAPPEARED", { name }));
    writeText(departureSpecies, speciesLabel && speciesLabel !== name ? speciesLabel : "");
    writeHidden(departureSpecies, !departureSpecies.textContent);
    writeText(departureCause, isReturned ? "" : uiText(`DEPARTURE_CAUSE_${causeCode}`));
    writeHidden(departureCause, isReturned);
    const noteText = isReturned
      ? uiText("DEPARTURE_NOTE_RETURNED", { level: event.preservedLevel ?? 1, star: event.preservedStar ?? 1 })
      : isProtected
      ? uiText(`DEPARTURE_NOTE_${kept}`, { level: event.preservedLevel ?? 1, star: event.preservedStar ?? 1 })
      : isReborn ? uiText("DEPARTURE_NOTE_REBORN") : uiText("DEPARTURE_NOTE_DISAPPEARED");
    writeText(departureNote, noteText);
    writeText(departureOk, uiText("DEPARTURE_CARD_OK"));
    writeHidden(departureOverlay, false);
    departureOk.focus?.();
  }

  shell.append(fieldFrame, hint, glance, collapseAlert, companion, notice);
  if (goalLine) shell.append(goalLine.element);
  root.append(shell, detail, departureOverlay);
  const discoveryJournal=mountRanchDiscoveryJournal(root,presentation);
  // Story theater entry (Owner 2026-10-28): the rift-watch badge under the journal.
  const storyBadge=mountRanchStoryBadge(root,{isSeen:()=>storySeen?.()===true});
  // Only genuinely overflowing text becomes a bounded scroll/focus surface.
  // Ordinary short hints stay transparent to field gestures.
  const hintSizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(syncHintOverflow) : null;
  hintSizeObserver?.observe(hint, { box: 'border-box' });
  if (!hintSizeObserver) root.ownerDocument?.defaultView?.addEventListener?.('resize', syncHintOverflow);

  let noticeTimer = null;
  let stickyNotice = null;
  function showNotice(text, { sticky = false } = {}) {
    if (sticky) stickyNotice = text;
    noticeText.textContent = text;
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = null;
    if (sticky) return;
    noticeTimer = setTimeout(() => {
      noticeTimer = null;
      if (stickyNotice !== null) { noticeText.textContent = stickyNotice; return; }
      notice.hidden = true;
    }, NOTICE_HOLD_MS);
  }
  function clearStickyNotice() {
    if (stickyNotice === null) return;
    stickyNotice = null;
    if (noticeTimer === null) notice.hidden = true;
  }
  const transition=node('div','int-rh2-lifecycle');transition.hidden=true;transition.setAttribute('aria-live','polite');
  const transitionText=node('p','int-rh2-lifecycle__text');
  const evolutionChoice=node('div','int-rh2-evolution-choice');evolutionChoice.hidden=true;
  evolutionChoice.setAttribute('role','dialog');evolutionChoice.setAttribute('aria-modal','true');evolutionChoice.setAttribute('aria-label',evolutionChoiceTitle());
  evolutionChoice.addEventListener('keydown',event=>{
    if(event.key!=='Tab')return;
    const options=Array.from(evolutionChoice.children).filter(child=>child.dataset?.speciesIndex);
    if(!options.length)return;
    const index=options.indexOf(document.activeElement);
    if(event.shiftKey?(index<=0):(index===options.length-1||index<0)){
      event.preventDefault();options[event.shiftKey?options.length-1:0].focus();
    }
  });
  transition.append(evolutionChoice);
  const retry=button('int-rh2-system-button','Retry');retry.hidden=true;
  retry.addEventListener('click',()=>presentation.intents.requestSave());transition.append(transitionText,retry);root.append(transition);
  const calendar=node('button','int-rh2-calendar');calendar.type='button';calendar.hidden=true;setLabel(calendar,'aria-label','確認新日期，返回育成');
  const dateTitle=node('div','int-rh2-calendar__date'),calendarGrid=node('div','int-rh2-calendar__grid');calendar.append(dateTitle,calendarGrid);transition.append(calendar);
  calendar.addEventListener('click',()=>presentation.intents.acknowledgeCalendar());
  const dayConfirm=node('div','int-rh2-day-confirm');dayConfirm.hidden=true;dayConfirm.setAttribute('role','dialog');setLabel(dayConfirm,'aria-label','結束今天');dayConfirm.setAttribute('aria-modal','true');
  const yes=button('int-rh2-system-button','是'),no=button('int-rh2-system-button','否');
  yes.addEventListener('click',()=>presentation.intents.confirmDayEnd(true));no.addEventListener('click',()=>presentation.intents.confirmDayEnd(false));
  dayConfirm.append(node('p','int-rh2-day-confirm__question','要結束今天嗎？'),yes,no);transition.append(dayConfirm);
  const mailIcon=button('int-rh2-mail-icon','','開啟信件');mailIcon.hidden=true;
  mailIcon.addEventListener('click',()=>presentation.intents.openMail());root.append(mailIcon);
  const letter=node('section','int-rh2-letter');letter.hidden=true;letter.setAttribute('role','dialog');setLabel(letter,'aria-label','信件');letter.setAttribute('aria-modal','true');
  const sender=node('p','int-rh2-letter__sender'),letterText=node('p','int-rh2-letter__text'),letterAck=button('int-rh2-letter__ack','確認');
  letterAck.addEventListener('click',()=>presentation.intents.acknowledgeMail());letter.append(sender,letterText,letterAck);transition.append(letter);

  const trainingLayer=node('div','int-rh2-training-labels');trainingLayer.setAttribute('aria-hidden','true');fieldHost.append(trainingLayer);
  // Ordered by the native command table, corroborated by Cage descriptions.
  // Owner 2026-11-10: kinds 0-2 are faction reputation (裂隙 / 心輝 / 黑鐵), 3-10 race points, in the taxonomy's words.
  const trainingTaxonomy=['faction.RIFT','faction.LUMEN','faction.IRON','race.DRAGON','race.BEAST','race.AQUATIC','race.AVIAN','race.MECHANOID','race.ASTRAL','race.SYLVAN','race.NETHER'];
  const trainingName=kind=>kind<3?taxonomyText('label.reputation',{faction:taxonomyText(trainingTaxonomy[kind])}):kind<11?taxonomyText(trainingTaxonomy[kind]):uiText(trainingNames[kind]);
  const trainingNames=['','','','','','','','','','','','耐熱','耐寒','耐雷','耐暗','耐光','HP','TP','攻擊','防禦','智力','速度','飽足','HP','壓力','親密','友情','疲勞'];
  const trainingNodes=new Map();
  function renderTrainingLabels(labels,space){
    const live=new Set(),rows=[];
    for(const label of labels){
      const body=space?.bodies.get(label.creatureId);
      // A resident outside the camera must not pin a number to its edge.
      if(space&&!body)continue;
      live.add(label.id);
      let entry=trainingNodes.get(label.id);
      if(!entry){
        const text=node('span','int-rh2-training-label');
        trainingLayer.append(text);entry={text};trainingNodes.set(label.id,entry);
      }
      const {text}=entry,c=label.command;
      const value=`${trainingName(c.kind)} ${c.outcome==='MAX'?'MAX':c.outcome==='MIN'?'MIN':c.delta>0?'＋'+c.delta:String(c.delta)}`;
      const size=Math.min(labels.length>2?18:22,Math.max(12,12*label.scale));
      if(entry.value!==value||entry.size!==size){
        text.textContent=value;text.dataset.positive=String(c.delta>=0);
        text.style.fontSize=`${size}px`;entry.value=value;entry.size=size;entry.width=null;
      }
      rows.push({entry,label,body});
    }
    for(const [id,entry] of trainingNodes)if(!live.has(id)){entry.text.remove();trainingNodes.delete(id);}
    // Measure localized text only on a changed label, after all DOM writes.
    for(const {entry} of rows)if(entry.width===null){
      entry.width=entry.text.offsetWidth;entry.height=entry.text.offsetHeight;
    }
    for(const {entry,label,body} of rows){
      let {x,y}=label;
      if(body){
        const box=placeTrainingLabel(label,body,entry,space,entry.last);
        entry.last=box;space.occupied.push(box);
        x=box.x+box.width/2;y=box.y+box.height-3;
      }
      const style=entry.text.style;
      style.left=`${x}px`;style.top=`${y}px`;style.opacity=String(label.alpha);
    }
  }
  // AUTO_CARE_3D_20261103 (Owner 2026-11-03: no banner over the partners): a small translucent countdown over each
  // running 3D machine (drawn icons, never emoji or pictures). A tap opens its time left and a battery (+1 hour).
  // Pops follow the machines: +bits for a sweep, -1 meat and +affection for a feed, a "!" when a robot spots a dropping.
  const cageBadgeLayer=node('div','int-rh2-cage-badges');fieldHost.append(cageBadgeLayer);
  const cageBadgeNodes=new Map();let lastAutomationSerial=null,openTag=null;
  fieldHost.addEventListener('pointerdown',()=>{openTag=null;});
  const runClock=seconds=>{const s=Math.max(0,Math.floor(seconds)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=s%60;
    return h?`${h}:${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`:`${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`;};
  function tagDetail(tag){
    const panel=node('div','int-rh2-care-tag__detail');
    // The time left is rewritten in place every second (renderCageBadges), never by rebuilding the card.
    panel.append(node('strong','int-rh2-care-tag__name',uiText(tag.kind==='FEED'?'智慧自動餵食機':'奈米掃地機器人')),
      node('span','int-rh2-care-tag__left',uiText('剩餘 {time}',{time:runClock(tag.seconds)})));
    if(tag.noMeat)panel.append(node('span','int-rh2-care-tag__hint',uiText('缺肉待補：到商店買肉')));
    const battery=node('button','int-rh2-care-tag__battery');battery.type='button';
    battery.append(node('span','int-rh2-care-tag__cell'),node('span','',uiText('續航 +1 小時（背包 ×{n}）',{n:tag.owned})));
    battery.disabled=tag.owned<1||!tag.extendable||typeof presentation.intents.deployCore!=='function';
    battery.addEventListener('click',event=>{event.stopPropagation();
      const result=presentation.intents.deployCore?.(tag.coreId,tag.instanceId);
      showNotice(result?.ok?uiText('已延長 +1 小時'):uiText('沒有可用的模組或已達 24 小時上限'));openTag=null;});
    panel.append(battery);
    return panel;
  }
  // Read the visible HUD at the instant a notice starts. Narrow screens can
  // wrap the title and the currency onto different rows. Pixi positions use
  // unscaled field coordinates, DOM rectangles use viewport coordinates.
  function careHudBounds(width){
    const field=fieldHost.getBoundingClientRect();
    if(!field.width||!field.height)return [];
    const sx=width/field.width,sy=fieldHost.clientHeight/field.height;
    const boxes=[];
    for(const el of root.ownerDocument.querySelectorAll(
      '.cm-status-bar__matches,.cm-status-bar__currencies,.cm-status-bar__season,.cm-status-bar__day,'+
      '.cm-status-bar__time,.cm-status-bar__save-slot,.cm-toolbar,.cm-toolbar__quick-toggle,'+
      '.int-rh2-companion,.int-rh2-glance,.cm-tutorial-guidance,.int-rh2-entry-hint')){
      const b=el.getBoundingClientRect();
      if(!b.width||!b.height||b.bottom<=field.top||b.top>=field.bottom)continue;
      boxes.push({x:(b.left-field.left)*sx-3,y:(b.top-field.top)*sy-3,width:b.width*sx+6,height:b.height*sy+6});
    }
    return boxes;
  }
  const activeNotices=new Set();
  // A hint can open after the meal, and a text-scale change may resize
  // both halves of a visible notice. Repack once on the next scene tick.
  let noticesDirty=false,noticeLayout=null;
  const measured=new WeakMap();
  const noticeObserver=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{
    for(const {target,borderBoxSize} of entries){
      const box=borderBoxSize?.[0];
      const size=box?Math.round(box.inlineSize)+'x'+Math.round(box.blockSize):target.offsetWidth+'x'+target.offsetHeight;
      if(measured.has(target)&&measured.get(target)!==size)noticesDirty=true;
      measured.set(target,size);
    }
  }):null;
  if(noticeObserver){
    for(const el of [fieldHost,glance,hint,root.ownerDocument.querySelector?.('.cm-status-bar__matches')]){
      if(el)noticeObserver.observe(el,{box:'border-box'});
    }
  }
  function renderCageBadges(badges,events=[],space=null){
    // Read layout once before writing any machine badge positions.
    const fieldWidth=fieldHost.clientWidth||0;
    const live=new Set();
    for(const tag of badges){
      live.add(tag.id);let item=cageBadgeNodes.get(tag.id);
      if(!item){
        const button=node('button','int-rh2-care-tag');button.type='button';button.dataset.kind=tag.kind;button.dataset.machine=tag.id;
        const icon=node('span','int-rh2-care-tag__icon'),time=node('span','int-rh2-care-tag__time');
        button.append(icon,time);
        button.addEventListener('pointerdown',event=>event.stopPropagation());
        button.addEventListener('click',event=>{event.stopPropagation();openTag=openTag===tag.id?null:tag.id;item.detailKey=null;});
        item={node:button,time,detail:null,detailKey:null};cageBadgeLayer.append(button);cageBadgeNodes.set(tag.id,item);
      }
      item.node.dataset.noMeat=String(Boolean(tag.noMeat));item.node.dataset.alert=String(Boolean(tag.alert));
      const label=tag.noMeat?uiText('缺肉待補'):runClock(tag.seconds);
      if(item.time.textContent!==label)item.time.textContent=label;
      item.node.setAttribute('aria-label',uiText(tag.kind==='FEED'?'智慧自動餵食機 剩餘 {time}':'奈米掃地機器人 剩餘 {time}',{time:runClock(tag.seconds)}));
      const left=`${Math.round(tag.x)}px`,top=`${Math.round(tag.y)}px`;
      if(item.node.style.left!==left)item.node.style.left=left;
      if(item.node.style.top!==top)item.node.style.top=top;
      const edge=tag.x<110?'left':fieldWidth&&tag.x>fieldWidth-110?'right':'';
      if(item.node.dataset.edge!==edge)item.node.dataset.edge=edge;
      const open=openTag===tag.id,detailKey=open?`${tag.owned}:${tag.extendable}:${tag.noMeat}:${getLocale()}`:null;
      item.node.setAttribute('aria-expanded',String(open));
      if(item.detailKey!==detailKey){item.detail?.remove();item.detail=open?tagDetail(tag):null;if(item.detail)item.node.append(item.detail);item.detailKey=detailKey;}
      else if(item.detail){const left=item.detail.querySelector('.int-rh2-care-tag__left'),text=uiText('剩餘 {time}',{time:runClock(tag.seconds)});
        if(left&&left.textContent!==text)left.textContent=text;}
    }
    for(const [id,item] of cageBadgeNodes)if(!live.has(id)){item.node.remove();cageBadgeNodes.delete(id);if(openTag===id)openTag=null;}
    const newest=events.reduce((max,event)=>Math.max(max,event.serial),0);
    if(lastAutomationSerial===null){lastAutomationSerial=newest;return;}
    const time=performance.now();
    for(const group of activeNotices)if(time>=group.until){
      for(const el of group.parts){noticeObserver?.unobserve(el);el.remove();}
      activeNotices.delete(group);
    }
    const pending=[];
    for(const event of events)if(event.serial>lastAutomationSerial){
      const text=event.kind==='CLEAN'?uiText('+{n} 位元幣',{n:event.bits})
        :event.kind==='FEED'?(event.meat?uiText('親密 +{n}',{n:event.affection}):uiText('自動給食・親密 +{n}',{n:event.affection}))
        :event.kind==='LOCK'?'!':event.kind==='EXPIRE'?uiText('電力耗盡'):null;
      if(text===null)continue;
      const pop=node('span','int-rh2-auto-pop',text);
      pop.dataset.kind=event.kind;
      const parts=[pop];
      if(event.kind==='FEED'&&event.meat){
        const spent=node('span','int-rh2-auto-pop int-rh2-auto-pop--meat',`−${event.meat}`);spent.prepend(node('span','int-rh2-care-tag__icon'));
        spent.dataset.kind='MEAT';parts.push(spent);
        // The toolbar's 餵食 key counts down with the same −1 (main.js).
        fieldHost.dispatchEvent(new CustomEvent('cm-stock-spent',{bubbles:true,detail:{tool:'feed',spent:event.meat}}));
      }
      cageBadgeLayer.append(...parts);
      pending.push({event,parts});
    }
    // ResizeObserver runs after the frame. Catch changes to the visible
    // card or text scale in this tick without forcing another layout read.
    if(activeNotices.size||pending.length){
      const scale=root.ownerDocument.documentElement.style.getPropertyValue('--text-scale');
      const layout=[fieldWidth,scale,glance.hidden,hint.hidden,lastGlanceKey].join('|');
      if(layout!==noticeLayout){noticesDirty=true;noticeLayout=layout;}
    }
    if(pending.length||(noticesDirty&&activeNotices.size)){
      const area=space?.area??{left:2,right:fieldWidth-2,top:62,bottom:fieldHost.clientHeight-68};
      const reserved=careHudBounds(fieldWidth);
      const previous=new Set(Array.from(activeNotices,g=>g.placed));
      const occupied=(space?.occupied??[]).filter(b=>!previous.has(b));
      if(noticesDirty)pending.unshift(...activeNotices);
      else reserved.push(...previous);
      const ceiling=occupied.reduce((y,box)=>Math.min(y,box.y),Infinity);
      // Batch measurements and allow for offsetWidth rounding down.
      for(const group of pending)group.sizes=group.parts.map(el=>({width:el.offsetWidth+1,height:el.offsetHeight}));
      for(const group of pending){
        const {event,parts,sizes}=group;
        const {placed,centres,y}=placeCareNotice(event,sizes,area,occupied,ceiling,reserved);
        reserved.push(placed);
        parts.forEach((el,i)=>{
          el.style.left=`${centres[i]}px`;el.style.top=`${y}px`;
          if(!group.until){
            measured.set(el,(sizes[i].width-1)+'x'+sizes[i].height);
            noticeObserver?.observe(el,{box:'border-box'});
          }
        });
        group.placed=placed;
        group.until??=time+2000;
        activeNotices.add(group);
      }
    }
    noticesDirty=false;
    lastAutomationSerial=Math.max(lastAutomationSerial,newest);
    return activeNotices.size?Array.from(activeNotices,group=>group.placed):null;
  }
  const field = await mountField({ host: fieldHost, recoveryHost: root, source: presentation,onTrainingFrame:renderTrainingLabels,onCageBadgeFrame:renderCageBadges,isHatchGoal:()=>goalNow()?.id==='HATCH_EGG' });
  if (!field || typeof field.render !== "function" || typeof field.dispose !== "function") {
    throw new TypeError("Claude-owned field presenter must expose render(frame) and dispose()");
  }

  // A save that succeeded says nothing: the player asked for the running
  // commentary to go. A save that did not happen still has to interrupt them,
  // and it stays up until the port reports otherwise.
  function paintSaveStatus(saveStatus) {
    const phase = saveStatus?.phase ?? "CLEAN";
    const failed = phase === "SAVE_FAILED";
    writeHidden(recovery, !failed || typeof presentation.intents.exportRecovery !== 'function');
    if (!failed) writeHidden(recoveryResult, true);
    // The same sticky notice rides on every frame while it holds: show it once.
    const sticky = saveStatus?.conflict ? uiText(SAVE_COPY.CONFLICT) : failed ? uiText(SAVE_COPY.SAVE_FAILED) : null;
    if (sticky !== null && stickyNotice === sticky && !notice.hidden) return;
    if (saveStatus?.conflict) showNotice(uiText(SAVE_COPY.CONFLICT), { sticky: true });
    else if (failed) showNotice(uiText(SAVE_COPY.SAVE_FAILED), { sticky: true });
    else clearStickyNotice();
  }

  // The resolved motion preference (settings), else the system setting.
  const reducedMotion = () => prefersReducedMotion();
  const percent = (current, max) => `${max > 0 ? Math.max(0, Math.min(100, Math.round(current / max * 100))) : 0}%`;
  // Write-if-changed (memory audit 2026-11-17): render() runs on every native tick, about
  // 17 times a second, and almost every value is the same each time. A same-value write
  // still replaces a text node or queues an attribute mutation and style work, so only a
  // change is written.
  const writeText = (el, value) => { const text = String(value ?? ''); if (el.textContent !== text) el.textContent = text; };
  const writeHidden = (el, value) => { const hidden = Boolean(value); if (el.hidden !== hidden) el.hidden = hidden; };
  const writeData = (el, key, value) => { const text = String(value); if (el.dataset[key] !== text) el.dataset[key] = text; };
  const writeVar = (el, name, value) => { if (el.style.getPropertyValue?.(name) !== value) el.style.setProperty(name, value); };
  function paintMeters(set, resident) {
    const stats = resident?.stats ?? null;
    const currentTp = stats ? stats.currentTp ?? stats.maxTp : 0;
    writeText(set.hp.text, uiText(stats ? `${stats.currentHp} / ${stats.maxHp}` : "--"));
    writeText(set.tp.text, uiText(stats ? `${currentTp} / ${stats.maxTp}` : "--"));
    writeVar(set.hp.bar, '--fill', stats ? percent(stats.currentHp, stats.maxHp) : '0%');
    writeVar(set.tp.bar, '--fill', stats ? percent(currentTp, stats.maxTp) : '0%');
    // Low HP is the one meter state worth a colour change, and it keeps its number.
    writeData(set.hp.bar, 'low', Boolean(stats && stats.maxHp > 0 && stats.currentHp / stats.maxHp <= 0.25));
    writeVar(set.ap.bar, '--fill', resident ? '100%' : '0%');
    writeText(set.capacity.text, Number.isInteger(resident?.displayCapacityG) ? `${resident.displayCapacityG} G` : '--');
  }

  // The card sits on the edge where it does not cover the resident it
  // describes: chosen when the resident is picked, and moved to the other
  // edge only when that resident walks under it and the other edge is clear.
  // A move waits PLACE_DWELL_MS after the last one, so the card never flickers,
  // and the resident being touched with the hand is never under its own card.
  const PLACE_DWELL_MS = 1500;
  let placedFor = null, placedAt = 0;
  // A card that appears under the finger must not take the click the touch on the
  // habitat leaves behind (it opened the detail sheet on 844x390). That click has no
  // press on the card itself; a real tap on the card always does.
  const ARM_MS = 350;
  let openedAt = 0, pressedSinceOpen = false;
  companion.addEventListener("pointerdown", () => { pressedSinceOpen = true; }, true);
  companion.addEventListener("click", (event) => {
    if (!event.isTrusted || pressedSinceOpen || Date.now() - openedAt >= ARM_MS) return;
    event.stopPropagation();
    event.preventDefault();
  }, true);
  function covers(rect, placement, hostHeight, cardHeight) {
    return placement === "bottom"
      ? rect.y + rect.height > hostHeight - cardHeight - 20
      : rect.y < cardHeight + 12 + 20;
  }
  function placeCard(resident) {
    if (!resident) { placedFor = null; return; }
    const rect = field.actorScreenRect?.(resident.creatureId) ?? null;
    const hostHeight = fieldHost.clientHeight || 0;
    if (!rect || hostHeight <= 0) {
      if (placedFor !== resident.creatureId) { placedFor = resident.creatureId; companion.dataset.placement = "bottom"; }
      return;
    }
    const cardHeight = companion.offsetHeight || 132;
    const now = Date.now();
    if (placedFor !== resident.creatureId) {
      placedFor = resident.creatureId;
      placedAt = now;
      companion.dataset.placement = covers(rect, "bottom", hostHeight, cardHeight) ? "top" : "bottom";
      return;
    }
    if (now - placedAt < PLACE_DWELL_MS) return;
    const current = companion.dataset.placement === "top" ? "top" : "bottom";
    const other = current === "top" ? "bottom" : "top";
    if (covers(rect, current, hostHeight, cardHeight) && !covers(rect, other, hostHeight, cardHeight)) {
      companion.dataset.placement = other;
      placedAt = now;
    }
  }

  let lastRosterKey = null;
  function paintStatusIcon(slot, kind, label) {
    if (slot.dataset.icon !== kind) {
      if (slot === moodMeter) slot.replaceChildren(partnerCardIcon(kind));
      else {
        slot.replaceChildren();
        const status = slot === homeIcon ? PARTNER_HABITATS : PARTNER_MOODS;
        withGameIcon(slot, status[kind].icon, 18);
      }
      slot.dataset.icon = kind;
    }
    if (slot.title !== label) slot.title = label;
  }

  function paintPartnerMood(partner) {
    const collapse = partner?.collapse ?? null;
    writeData(companion, 'collapsed', String(Boolean(collapse)));
    writeHidden(collapseChip, !collapse);
    if (collapse) {
      writeData(collapseChip, 'paused', String(Boolean(collapse.paused)));
      writeText(collapseChip, uiText('COLLAPSE_CARD_CHIP', { time: formatCollapseTime(collapse) }));
    }
    writeHidden(moodChip, !partner || Boolean(collapse));
    writeHidden(habitatChip, !partner?.raceHabitat);
    writeHidden(crowdedChip, !partner?.crowded);
    if (partner?.crowded) writeText(crowdedChip, uiText('差 {g} G 才能進化：融合或擴地', { g: partner.crowdedG }));
    writeHidden(starsChip, !partner?.star);
    if (partner?.star && starsChip.dataset.star !== String(partner.star)) {
      starsChip.dataset.star = String(partner.star);
      const count = node('b', 'int-rh2-companion__stars-count', String(partner.star));
      starsChip.replaceChildren(starEmblem({ on: true, size: 16 }), count);
      starsChip.setAttribute('aria-label', `★${partner.star}`);
    }
    const fusionCount = Number(partner?.fusionCount) || 0;
    const starCapped = Boolean(partner?.starCapped);
    const showFusion = fusionCount > 0 || starCapped;
    writeHidden(fusionChip, !showFusion);
    if (showFusion) {
      const mode = fusionCount > 0 && starCapped ? 'star-up' : fusionCount > 0 ? 'fuse' : 'capped';
      writeData(fusionChip, 'mode', mode);
      const label = mode === 'star-up'
        ? uiText('RANCH_FUSION_STAR_UP', { count: fusionCount })
        : mode === 'fuse'
          ? uiText('RANCH_FUSION_AVAILABLE', { count: fusionCount })
          : uiText('RANCH_STAR_CAPPED');
      writeText(fusionChip, label);
    }
    writeHidden(levelChip, !partner?.evolveLevel);
    if (partner?.evolveLevel && levelChip.dataset.need !== `${partner.evolveLevel.need}:${partner.evolveLevel.level}`) {
      levelChip.dataset.need = `${partner.evolveLevel.need}:${partner.evolveLevel.level}`;
      // Drawn, not written: the evolve-ready emblem and the level against the gate; the words are the label.
      const ready = tamerEmblem('evolve-ready', { size: 18 });
      levelChip.replaceChildren(...(ready ? [ready] : []), starLevelGauge({ level: partner.evolveLevel.level, cap: partner.evolveLevel.need }));
      levelChip.setAttribute('aria-label', uiText('進化需 Lv.{need}', { need: partner.evolveLevel.need }));
      levelChip.title = uiText('條件已達成。同步 Lv.{level}，Lv.{need} 進化；出戰或融合同種可升級。', partner.evolveLevel);
    }
    if (partner?.raceHabitat && habitatChip.dataset.race !== partner.raceHabitat) {
      habitatChip.dataset.race = partner.raceHabitat;
      const glyph = taxonomyGlyph(`race.${partner.raceHabitat}`, 16); glyph.style.setProperty('--tax-color', TAXONOMY_COLORS[`race.${partner.raceHabitat}`]);
      const label = document.createElement('span'); label.textContent = taxonomyText('habitat.badge', { race: taxonomyText(`race.${partner.raceHabitat}`) });
      habitatChip.replaceChildren(glyph, label);
      habitatChip.title = taxonomyText('habitat.desc');
    }
    if (!partner) {
      if (moodChip.title) {
        moodChip.title = '';
        moodChip.removeAttribute('aria-label');
        writeText(moodLabel, '');
      }
      return;
    }
    const mood = PARTNER_MOODS[partner.mood] ?? PARTNER_MOODS.calm, habitat = PARTNER_HABITATS[partner.habitat] ?? PARTNER_HABITATS.neutral;
    writeData(moodChip, 'mood', partner.mood); writeData(moodChip, 'habitat', partner.habitat);
    const heartsChanged = moodChip.dataset.hearts !== String(partner.hearts) || moodHearts.childElementCount !== 5;
    writeData(moodChip, 'hearts', partner.hearts);
    paintStatusIcon(homeIcon, PARTNER_HABITATS[partner.habitat] ? partner.habitat : 'neutral', uiText(habitat.label));
    paintStatusIcon(moodEmoji, PARTNER_MOODS[partner.mood] ? partner.mood : 'calm', uiText(mood.label));
    if (heartsChanged) moodHearts.replaceChildren(...Array.from({ length: 5 }, (_, i) => partnerCardIcon(i < partner.hearts ? 'heart-full' : 'heart-empty', 12)));
    const tier = PARTNER_MOOD_TIERS.find((t) => t.id === partner.moodTier) ?? null;
    writeData(moodChip, 'tier', tier?.id ?? '');
    writeHidden(moodMeter, !tier);
    if (tier) paintStatusIcon(moodMeter, tier.id, uiText(tier.label));
    let description = uiText('{mood}・{habitat}・親密度 {affection}/100', { mood: uiText(mood.label), habitat: uiText(habitat.label), affection: partner.affection });
    if (tier) {
      const reasons = (partner.moodReasons ?? []).map((key) => uiText(PARTNER_MOOD_REASONS[key] ?? key));
      description += '・' + (reasons.length ? uiText('{tier}：{reasons}', { tier: uiText(tier.label), reasons: reasons.join(uiText('、')) }) : uiText(tier.label));
    }
    writeText(moodLabel, description);
    if (moodChip.getAttribute('aria-label') !== description) { moodChip.title = description; moodChip.setAttribute('aria-label', description); }
  }

  function paintDetail(resident) {
    if (!detail.open || !resident) return;
    const entry = getRosterEntry?.(resident.creatureId) ?? null;
    detailName.textContent = resident.displayName ?? "";
    detailSpecies.textContent = uiText(entry?.identity?.speciesName ?? "");
    detailSpecies.hidden = !entry?.identity?.speciesName;
    paintMeters({ hp: dHp, tp: dTp, ap: dAp, capacity: dCapacity }, resident);
    const key = entry ? JSON.stringify([entry.instanceId, entry.displayName, entry.stats]) : null;
    if (key === lastRosterKey) return;
    lastRosterKey = key;
    detailRows.replaceChildren();
    if (entry && typeof renderCreatureDetail === "function") renderCreatureDetail(detailRows, entry);
    else detailRows.append(node("p", "int-rh2-detail__empty", "這隻夥伴的詳細資料暫時無法顯示。"));
  }

  function openDetail() {
    const resident = selectedResident(presentation.getFrame());
    if (!resident || detail.open) return;
    lastRosterKey = null;
    root.dataset.detail = "open";
    if (typeof detail.showModal === "function") detail.showModal(); else detail.setAttribute("open", "");
    paintDetail(resident);
    detailClose.focus?.();
  }
  function closeDetail() {
    if (!detail.open) return;
    if (typeof detail.close === "function") detail.close(); else detail.removeAttribute("open");
  }
  detail.addEventListener("close", () => {
    delete root.dataset.detail;
    // Back to the card that opened it, if the resident is still picked.
    if (companion.dataset.open === "true") details.focus?.();
  });
  detail.addEventListener("click", (event) => { if (event.target === detail) closeDetail(); });
  detailClose.addEventListener("click", closeDetail);
  collapse.addEventListener("click", closeDetail);
  // Owner 2026-11-09: the card's › goes straight to the partner's page in the roster (one page, not a second sheet);
  // the sheet stays only where no roster can open.
  details.addEventListener("click", () => {
    const resident = selectedResident(presentation.getFrame());
    if (resident && typeof openRoster === "function") openRoster(resident.creatureId); else openDetail();
  });
  close.addEventListener("click", () => presentation.intents.selectCreature(null));

  // Step through the residents in the order the habitat lists them, and
  // bring each into view.
  function step(direction) {
    const frame = presentation.getFrame();
    const list = frame?.residents ?? [];
    if (list.length < 2) return;
    const at = list.findIndex((resident) => resident.creatureId === frame.selection?.creatureId);
    const target = list[(at + (direction === "next" ? 1 : -1) + list.length) % list.length];
    placedFor = null;
    presentation.intents.selectCreature(target.creatureId);
    field.focusResident?.(target.creatureId, { reducedMotion: reducedMotion() });
  }
  previous.addEventListener("click", () => step("previous"));
  next.addEventListener("click", () => step("next"));

  let lastRevision = -1;
  // What render() last wrote for values it cannot cheaply read back.
  let lastNameKey = null, lastTransitionBg = null, lastCompanionShown = null, lastCopyLabel;
  let lastEventKey = null;
  let pendingEvolution = null, evolutionCeremony = null, evolutionRun = null, cinematic = null, cinematicDeclined = null;
  // A field load problem (the recovery panel offers retry) belongs to the
  // player: the arcade runner steps aside so the panel is reachable, and this
  // evolution finishes with the original sequence and reveal at 1x.
  function yieldEvolutionCinematic() {
    if (!evolutionRun) return;
    const retry = root.querySelector?.('.int-rh2-resident-assets [data-load-action="retry"]');
    if (!retry || retry.hidden || retry.closest?.('[hidden]')) return;
    cinematicDeclined = cinematic?.instanceId ?? null;
    cinematic = null;
    const run = evolutionRun;
    evolutionRun = null;
    run.dispose();
    presentation.intents.setEvolutionPlayback?.(1);
  }
  // The ranch is showing something that owns the player's eye: neither the glance pill nor the goal line talks over it.
  const ranchBusy = (frame) => {
    const lifecycle = frame?.lifecycle;
    return disposed || !frame || Boolean(
      selectedResident(frame)
      || fieldHost.getAttribute("aria-busy") === "true"
      || field.isPlayable === false
      || (frame.tutorial && !frame.tutorial.finished)
      || root.ownerDocument?.body?.hasAttribute?.("data-tutorial-guide")
      || !departureOverlay.hidden
      || lifecycle?.day || lifecycle?.evolution || lifecycle?.confirmation
      || lifecycle?.mailbox?.activeId
    );
  };
  const paintPointer = (frame, busy = ranchBusy(frame)) => {
    // A chapter playing on the ranch owns it too (storyTheater.css clears the rest of the HUD by itself).
    const chapter = Boolean(root.ownerDocument?.body?.hasAttribute?.("data-story-stage"));
    partnerPointer?.paint({ blocked: busy || chapter, residents: frame?.residents ?? [], rectOf: pointerRect, view: pointerView,
      now: root.ownerDocument?.defaultView?.performance?.now?.() ?? Date.now() });
    // FIRST_EGG_20261222: the taps on an egg are counted on the key's beat too, not up to a second late.
    if (goalLine?.element.dataset.goal === "HATCH_EGG") { goalLine.refresh(); goalLine.paint(busy); }
  };
  // The ranch publishes a frame when its state changes (about once a second at rest), but the player's own swipe
  // moves the view between frames. The key keeps a slow beat of its own, so it leaves as soon as a partner is seen.
  const pointerWindow = partnerPointer ? root.ownerDocument?.defaultView ?? null : null;
  const pointerBeat = typeof pointerWindow?.setInterval === "function" ? pointerWindow.setInterval(() => {
    if (!disposed && !root.ownerDocument.hidden) paintPointer(presentation.getFrame());
  }, 250) : null;
  function paintGlance(frame) {
    const busy = ranchBusy(frame);
    goalLine?.paint(busy);
    paintPointer(frame, busy);
    if (disposed || !frame || typeof getGlanceAction !== "function") { writeHidden(glance, true); return; }
    const blocked = busy || !hint.hidden;
    if (blocked) { writeHidden(glance, true); return; }
    // RANCH_CROWD_20261206: the hint reads every partner (fusion fodder, levels); twice a second is enough for a
    // hint, and the ranch publishes every frame.
    const clock = root.ownerDocument?.defaultView?.performance?.now?.() ?? Date.now();
    if (clock - glanceReadAt >= GLANCE_READ_MS || clock < glanceReadAt) { glanceReadAt = clock; glanceRead = getGlanceAction(); }
    const action = glanceRead;
    const key = glanceActionKey(action);
    if (!action || !key || key === dismissedGlanceKey) {
      activeGlance = null;
      writeHidden(glance, true);
      return;
    }
    activeGlance = action;
    if (key !== lastGlanceKey) {
      lastGlanceKey = key;
      writeData(glance, "kind", action.kind);
      // FIRST_HINTS_20261212 GROWTH (「沿用現有提示列」): the first time a partner can grow (an evolution waiting on
      // its level, a fusion), this row is the hint. It wears the yellow frame until it is pressed or put away.
      writeData(glance, "first", action.kind !== "PATROL_READY" && markGlanceFirst?.(action.kind) === true ? "true" : "false");
      const copy = action.kind === "EVOLVE_LEVEL"
        ? uiText("RANCH_GLANCE_EVOLVE_LEVEL", { name: action.name, need: action.need })
        : action.kind === "STAR_FUSION"
          ? uiText("RANCH_GLANCE_STAR_FUSION", { name: action.name, count: action.count })
          : action.kind === "PATROL_READY"
            ? uiText("RANCH_GLANCE_PATROL_READY", { amount: action.amount })
            : uiText("RANCH_GLANCE_FUSION_READY", { name: action.name, count: action.count });
      writeText(glanceCopy, copy);
    }
    writeHidden(glance, false);
  }
  onHintPhaseDone = () => paintGlance(presentation.getFrame());

  function render(frame) {
    if (disposed || !frame) return;
    discoveryJournal.update(frame);
    storyBadge.update(frame);
    updateEntryHint(frame);
    paintGlance(frame);
    if (frame.revision === lastRevision) return;
    lastRevision = frame.revision;

    writeData(fieldFrame, 'residentCount', frame.residents?.length ?? 0);
    const nativeRanch = isNativeRanchLayout(frame.ranch?.layoutVersion);
    const resident = selectedResident(frame);
    writeData(root, 'selection', resident ? "selected" : "none");
    if (resident) { hintStarted = true; hintTimer.hide(); }
    const ranchImage = originalCageLocationArt(resident?.nativeCageMapDefinition ?? resident?.nativeCageDefinition);
    writeHidden(ranchIcon, !ranchImage);
    if (ranchImage && ranchIcon.getAttribute('src') !== ranchImage) ranchIcon.src = ranchImage;
    // The partner stands in the well as itself: its own idle animation (Owner 2026-11-12: the
    // Database illustration is for the Database only). No motion here, no well.
    const speciesIndex=Number(/species-(\d{3})$/.exec(resident?.speciesId??'')?.[1]??NaN);
    const shown=actionPortraits?.set?.(portraitSlot,resident?.speciesId??null,{lazy:false})??null;
    writeData(portraitSlot, 'source', shown?'action':'none');
    writeHidden(portraitSlot, !shown);
    if (resident && companion.dataset.open !== "true") { openedAt = Date.now(); pressedSinceOpen = false; }
    writeData(companion, 'open', resident ? "true" : "false");
    if (resident) writeData(companion, 'creatureId', resident.creatureId); else if ('creatureId' in companion.dataset) delete companion.dataset.creatureId;
    writeHidden(boost, !resident || (frame.tutorial && !frame.tutorial.finished) || !(speciesIndex >= 8));
    if (lastCompanionShown !== Boolean(resident)) {
      lastCompanionShown = Boolean(resident);
      companion.setAttribute("aria-hidden", resident ? "false" : "true");
      companion.inert = !resident;
    }
    const several = (frame.residents?.length ?? 0) > 1;
    writeHidden(previous, !several); writeHidden(next, !several);
    const copyLabel = resident ? uiText("{name}，查看詳細資料", { name: resident.displayName }) : null;
    if (copyLabel !== lastCopyLabel) {
      lastCopyLabel = copyLabel;
      if (copyLabel === null) companionCopy.removeAttribute("aria-label"); else companionCopy.setAttribute("aria-label", copyLabel);
    }
    const entry = resident ? getRosterEntry?.(resident.creatureId) ?? null : null;
    // The name, with the Cyber Gachapon metal bloodline `[時輪] 名字`, is rebuilt only when it changes.
    const nameText = resident?.displayName ?? uiText("SELECT A RESIDENT");
    const nameKey = `${nameText}\u0000${entry?.bloodline ? `${entry.bloodline.title}\u0000${entry.bloodline.color}` : ''}`;
    if (nameKey !== lastNameKey) {
      lastNameKey = nameKey;
      companionName.textContent = nameText;
      if (entry?.bloodline) {
        const badge = document.createElement("span");
        badge.className = "cm-gacha-badge";
        badge.textContent = `[${entry.bloodline.title}]`;
        badge.style.setProperty("--bloodline", entry.bloodline.color);
        companionName.prepend(badge, " ");
      }
    }
    if (entry?.bloodline) writeData(companion, 'bloodline', entry.bloodline.family); else if ('bloodline' in companion.dataset) delete companion.dataset.bloodline;
    const species = entry?.identity?.speciesName ?? null;
    writeText(companionSpecies, uiText(species && species !== resident?.displayName ? species : ""));
    writeHidden(companionSpecies, !companionSpecies.textContent);
    paintMeters({ hp, tp, ap, capacity }, resident);
    writeData(vitals, 'evidence', resident?.stats?.evidence ?? "NONE");

    // The icon and the chip already say "where". The full wording stays as the
    // chip's title for anyone reading it out.
    const livesIn = resident
      ? nativeRanch ? resident.nativeCageName ?? 'Raising Home' : cageName(frame, resident.cageId)
      : null;
    writeText(companionLocation, uiText(livesIn ?? "Touch a resident in the habitat."));
    const placeTitle = livesIn ? uiText(`Living in ${livesIn}`) : '';
    if (placeChip.title !== placeTitle) placeChip.title = placeTitle;
    paintPartnerMood(resident?.partner ?? null);
    const pinnedGoal = entry?.evolutionCompass?.pinnedGoal ?? null;
    writeHidden(goalChip, !pinnedGoal);
    if (pinnedGoal) {
      writeData(goalChip, 'ready', String(Boolean(pinnedGoal.ready)));
      const target = pinnedGoal.targetName ?? uiText('EVOLUTION_PIN_UNKNOWN');
      const gap = pinnedGoal.nextGap;
      const goalText = pinnedGoal.ready && pinnedGoal.syncGate
        ? uiText('EVOLUTION_PIN_CHIP_SYNC', { target, need: pinnedGoal.syncGate.need })
        : pinnedGoal.ready
          ? uiText('EVOLUTION_PIN_CHIP_READY', { target })
          : gap
            ? (gap.operator === 'LTE'
              ? uiText('EVOLUTION_PIN_CHIP_LTE', { target, label: uiText(gap.labelKey), max: gap.target })
              : uiText('EVOLUTION_PIN_CHIP_GAP', { target, label: uiText(gap.labelKey), gap: gap.gap }))
            : uiText('EVOLUTION_PIN_CHIP_READY', { target });
      if (!goalChip.childElementCount) goalChip.append(partnerCardIcon('goal', 16), goalLabel);
      writeText(goalLabel, goalText);
    }
    placeCard(resident);
    if (!resident) closeDetail(); else paintDetail(resident);

    paintSaveStatus(frame.save);
    const lifecycle=frame.lifecycle,day=lifecycle?.day;
    const mailbox=lifecycle?.mailbox,activeMail=mailbox?.queue.find(q=>q.id===mailbox.activeId);
    writeHidden(mailIcon,!mailbox?.queue.length||!!activeMail||!!day||!!lifecycle?.evolution);
    writeHidden(letter,!activeMail||!!day||!!lifecycle?.evolution);
    if(activeMail){letter.dataset.system=String(activeMail.system);sender.textContent=raisingMessageSender(activeMail.sender);
      letterText.textContent=raisingMessageText(activeMail.textId,activeMail.subjectName)||uiText('新的通知已送達。');
      letterAck.disabled=!activeMail.system&&mailbox.activeFrames<61;
    }
    writeHidden(transition,!day&&!lifecycle?.evolution&&!lifecycle?.confirmation&&!activeMail);
    writeHidden(dayConfirm,!lifecycle?.confirmation);
    const choice=lifecycle?.evolution?.choicePending?lifecycle.evolution:null;
    writeHidden(evolutionChoice,!choice);
    const choiceKey=choice?`${getLocale()}:${choice.instanceId}:${choice.choices.join(',')}`:'';
    if(evolutionChoice.dataset.choiceKey!==choiceKey){
      const focusedSpecies=document.activeElement?.dataset?.speciesIndex;
      evolutionChoice.dataset.choiceKey=choiceKey;
      evolutionChoice.setAttribute('aria-label',evolutionChoiceTitle());
      if(choice)evolutionChoice.replaceChildren(node('p','int-rh2-evolution-choice__title',evolutionChoiceTitle()),
        ...choice.choices.map(target=>{
          const label=speciesName(target);
          const button=node('button','int-rh2-evolution-choice__option',uiText(label));button.type='button';button.dataset.speciesIndex=String(target);
          button.addEventListener('click',()=>presentation.intents.selectEvolutionChoice?.(choice.instanceId,target));return button;
        }));
      if(choice){
        const options=Array.from(evolutionChoice.children).filter(child=>child.dataset?.speciesIndex);
        (options.find(button=>button.dataset.speciesIndex===focusedSpecies)??options[0])?.focus();
      }
    }
    writeData(transition,'phase',day?.phase??(lifecycle?.evolution?'evolution':'idle'));
    {const bg=day?`rgba(0,0,0,${day.phase==='fade-out'?Math.min(1,day.frames/8):day.phase==='fade-in'?Math.max(0,1-day.frames/8):1})`:'transparent';if(bg!==lastTransitionBg){lastTransitionBg=bg;transition.style.backgroundColor=bg;}}
    writeText(transitionText,day?.phase==='saving'?(day.savePhase==='SAVE_FAILED'?uiText('Save did not complete. You can try again.'):uiText('Saving...')):'');
    writeHidden(retry,day?.savePhase!=='SAVE_FAILED');
    writeHidden(calendar,!day?.phase?.startsWith('calendar'));if(calendar.disabled!==(day?.phase!=='calendar'))calendar.disabled=day?.phase!=='calendar';
    if(!calendar.hidden){const c=day.calendar;calendar.dataset.season=String(c.season);
      calendar.style.opacity=String(day.phase==='calendar-in'?Math.min(1,day.frames/16):day.phase==='calendar-out'?Math.max(0,1-day.frames/16):1);
      dateTitle.textContent=uiText('{season}　{day} 日',{season:uiText(SEASON_NAMES[c.season]),day:c.dayOfSeason+1});
      calendarGrid.replaceChildren(...c.days.map(row=>{const cell=node('div','int-rh2-calendar__day');cell.classList.toggle('is-today',row.day===c.dayOfSeason);
        cell.append(node('strong','',String(row.day+1)));
        if(row.registered||row.unwon){const counts=node('div','int-rh2-calendar__counts');counts.append(node('span','',`☑ ×${row.registered}`),node('span','',`□ ×${row.unwon}`));cell.append(counts);}return cell;}));
    }
    const lifecycleActive=Boolean(day||lifecycle?.evolution||lifecycle?.confirmation||activeMail||!departureOverlay.hidden);
    if(fieldHost.inert!==lifecycleActive)fieldHost.inert=lifecycleActive;
    writeData(root,'lifecycle',lifecycleActive?'active':'idle');
    // A day change, an evolution or a letter takes the screen; the sheet yields.
    if(lifecycleActive)closeDetail();
    // The same lifecycle message rides along on later frames, so it is announced
    // once rather than restarting its own countdown on every repaint.
    const event=lifecycle?.message;
    const eventKey=event?`${event.kind}:${event.instanceId??''}:${event.target??''}:${event.cause??''}`:null;
    if(eventKey!==null&&eventKey!==lastEventKey&&!announced(event)){
      // The reveal is marked once it actually plays (below), so a player who
      // leaves before it can still see it on the way back.
      if(event.kind==='EVOLVED')pendingEvolution={instanceId:event.instanceId,target:event.target,message:event};
      if(event.kind==='REBORN'||event.kind==='DISAPPEARED'||event.kind==='RETURNED')pendingDeparture=event;
    }
    lastEventKey=eventKey;
    // Arcade evolution (Owner 2026-10-28): the cinematic runner lays over the
    // native sequence while it runs (the native phase clock still writes the
    // form), takes the real stat change when it lands and replaces the reveal.
    const evolving=lifecycle?.evolution&&!lifecycle.evolution.choicePending?lifecycle.evolution:null;
    // The runner starts once the native sequence is actually moving: while
    // the target's art is still loading the clock waits, and so does the
    // runner, leaving the ranch's own loading and retry panel in view.
    const nativeMoving=(evolving?.totalFrames??1)>0;
    if(evolving&&nativeMoving&&!evolutionRun&&!cinematic&&cinematicDeclined!==evolving.instanceId&&evolutionCinematic?.enabled?.()){
      const member=frame.residents.find(r=>r.creatureId===evolving.instanceId);
      evolutionRun=evolutionCinematic.start({host:root,instanceId:evolving.instanceId,
        fromSpecies:evolving.oldSpecies,toSpecies:evolving.target,fromName:member?.displayName??'',
        onSpeed:rate=>presentation.intents.setEvolutionPlayback?.(rate),
        onDone:()=>{evolutionRun=null;if(!disposed){lastRevision=-1;render(presentation.getFrame());}}});
      // The last lifecycle message rides along until the next one, so only a
      // message newer than this start belongs to this run.
      if(evolutionRun){cinematic={instanceId:evolving.instanceId,startKey:eventKey};presentation.intents.setEvolutionPlayback?.(2);yieldEvolutionCinematic();}
    }
    if(cinematic&&event&&(event.kind==='EVOLVED'||event.kind==='REBORN')&&event.instanceId===cinematic.instanceId&&eventKey!==cinematic.startKey){
      evolutionRun?.setStats(event.stats??null);
      if(event.kind==='EVOLVED'&&event.causalLine)showNotice(event.causalLine);
      // The runner was this form's reveal; the later ceremony would repeat it.
      if(event.kind==='EVOLVED'&&pendingEvolution?.instanceId===event.instanceId){pendingEvolution=null;markAnnounced(event);}
      // Keep REBORN queued in pendingDeparture so the cause/protection explanation card still shows after cinematic ends.
      cinematic=null;
    }
    if(cinematic&&!lifecycle?.evolution&&!evolutionRun)cinematic=null;
    if(!lifecycle?.evolution)cinematicDeclined=null;
    if(pendingDeparture&&departureOverlay.hidden&&!evolutionRun&&!lifecycle?.evolution&&!day&&!lifecycle?.confirmation&&!activeMail){
      const departed=pendingDeparture;
      pendingDeparture=null;
      openDepartureCard(departed,frame);
    }
    paintCollapseAlert(frame);
    // Ceremony (2026-10-15): the new form is revealed once the native
    // evolution sequence has finished and nothing else owns the screen. The
    // native sequence itself (ROM timing, ring/burst cells, writing) is untouched.
    if(pendingEvolution&&!lifecycle?.evolution&&!day&&!lifecycle?.confirmation&&!activeMail){
      const member=frame.residents.find(r=>r.creatureId===pendingEvolution.instanceId);
      const species=speciesName(pendingEvolution.target);
      const causalLine=pendingEvolution.message?.causalLine??null;
      markAnnounced(pendingEvolution.message);
      pendingEvolution=null;
      if(member){
        const baseMeta=uiText('{name} 進化成了{species}。',{name:member.displayName,species});
        evolutionCeremony?.dispose();
        evolutionCeremony=playCeremony({host:root,kind:'evolve',cue:'evolve',
          label:baseMeta,
          build:(stage,env)=>buildEvolve(stage,env,{kicker:uiText('進化'),title:species,
            meta:causalLine?`${baseMeta}\n${causalLine}`:baseMeta,
            species:member.speciesId,hint:uiText('輕觸繼續')}),
          onDone:()=>{evolutionCeremony=null;}});
      }
    }

    field.render(frame);
  }

  // Loading and tutorial suppression can finish without a new game
  // revision. Observe only their presentation flags, never poll or add a ticker.
  const reconsiderHint = () => { const f = presentation.getFrame(); updateEntryHint(f); paintGlance(f); };
  const loadTroubleObserver = typeof MutationObserver === 'function' ? new MutationObserver(yieldEvolutionCinematic) : null;
  loadTroubleObserver?.observe(root, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  const hintObserver = typeof MutationObserver === 'function' ? new MutationObserver(reconsiderHint) : null;
  hintObserver?.observe(fieldHost, { attributes: true, attributeFilter: ['aria-busy', 'data-load-state'] });
  if (root.ownerDocument?.body) hintObserver?.observe(root.ownerDocument.body, { attributes: true, attributeFilter: ['data-tutorial-guide'] });
  root.ownerDocument?.addEventListener?.('visibilitychange', reconsiderHint);
  const unsubscribe = presentation.subscribe(render);
  // Evolution may introduce a portrait after this screen was mounted. Repaint
  // that same frame when its metadata arrives, without advancing simulation.
  let unsubscribeHud = hudArt?.subscribe?.(() => { lastRevision = -1; render(presentation.getFrame()); });
  render(presentation.getFrame());

  return Object.freeze({
    render,
    get isPlayable() { return field.isPlayable !== false; },
    /** What the story theater needs: the field host, the field presenter and the live frame. */
    get storyStage() { return disposed ? null : Object.freeze({ host: fieldHost, field, getFrame: () => presentation.getFrame() }); },
    setHudArt(next) {
      if (disposed) return;
      unsubscribeHud?.(); hudArt = next;
      unsubscribeHud = hudArt?.subscribe?.(() => { lastRevision = -1; render(presentation.getFrame()); });
      lastRevision = -1; render(presentation.getFrame());
    },
    /** Repaint every label in the current language; the habitat stays mounted. */
    relabel() {
      if (disposed) return;
      retranslate(root);
      lastRevision = -1;
      lastGlanceKey = null;
      for (const {text} of trainingNodes.values()) text.remove();
      trainingNodes.clear();
      render(presentation.getFrame());
    },
    inspect() {
      return Object.freeze({
        uiAuthority: "P1R_DOM",
        fieldAuthority: "PIXI_SINGLE_FIELD",
        toolbarSlots: 0,
        // SAVE left this screen on 2026-09-16: the toolbar's System menu and the
        // application's hidden-page write own it now.
        activeInteractiveActions: ["SELECT", "RELOCATE"],
        guessedToolbarSemantics: 0,
        sourceRevision: lastRevision
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      actionPortraits?.clear?.(portraitSlot);
      for(const group of activeNotices)for(const el of group.parts)el.remove();
      noticeObserver?.disconnect();
      activeNotices.clear();
      discoveryJournal.dispose();
      storyBadge.dispose();
      goalLine?.dispose();
      if (pointerBeat !== null) pointerWindow.clearInterval(pointerBeat);
      partnerPointer?.dispose();
      hintTimer.dispose();
      fieldHost.removeEventListener?.('pointerdown', dismissHintOnTouch);
      hintSizeObserver?.disconnect();
      root.ownerDocument?.defaultView?.removeEventListener?.('resize', syncHintOverflow);
      hintObserver?.disconnect();
      root.ownerDocument?.removeEventListener?.('visibilitychange', reconsiderHint);
      root.ownerDocument?.removeEventListener?.('keydown', onDepartureKey);
      pendingDeparture = null;
      activeDepartureEvent = null;
      activeCollapseTarget = null;
      evolutionCeremony?.dispose();
      evolutionCeremony = null;
      loadTroubleObserver?.disconnect();
      evolutionRun?.dispose();
      evolutionRun = null;
      unsubscribe?.();
      unsubscribeHud?.();
      clearTimeout(noticeTimer);
      noticeTimer = null;
      closeDetail();
      field.dispose();
      root.replaceChildren();
      root.className = "";
      delete root.dataset.selection;
      delete root.dataset.detail;
      delete root.dataset.lifecycle;
    }
  });
}


