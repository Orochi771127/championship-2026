import { speciesNameForId, personalityName, specialSkillName } from "../text/zhHant.js";
import { uiText } from "../text/uiText.js";
import { syncText } from "../text/syncLevelText.js";
import { appendOriginalCaptureFrame } from '../presentation/originalCaptureFrameArt.js';
// VS3 -- Hunt Result presentation.
//
// Consumes only the injected Gate/Hunt presentation source. Collection has
// already inserted a record into the card; this screen lets players lock
// high-grade catches, rename them, fuse freely across Memory Card <-> Home
// via the Dual-Source Workbench, and commit to Raising Home atomically.

import { PRODUCT_GIVEN_NAME_MAX_LENGTH } from "./championshipRaisingProduction.js";
import { VS2_UI_AUTHORITY, VS2_PRESENTATION_MODES, developerPresentation } from "./vs2PresentationAuthority.js";
import { playReveal } from "../presentation/ceremony/ceremonyRunner.js";
import { createActionPortrait } from "../presentation/juicy/actionPortrait.js";
import { starPips } from "../presentation/starEmblemArt.js";
import { syncVitalPercent, syncArenaPowerPercent } from "../contracts/productSyncLevel.js";
import { menuEntryGlyph } from "./ui/menuEntryGlyphs.js";
import { createPageMotion } from "./ui/pageMotion.js";
import { requestArcadeFx } from "./ui/arcadeFx.js";

const RESULT_TITLE = "HUNT RESULT";
const RESULT_OUTCOME = "BROUGHT HOME";
const GRADE_ORDER = Object.freeze({ UR: 5, S: 4, A: 3, B: 2, C: 1 });
const ICON_LOCK = "assets/production/ui/ui-icons-r2/lock.webp";
const ICON_PEN = "assets/production/ui/ui-icons-r2/pen.webp";
const ICON_CARD = "assets/production/ui/world-loot-r1/card-plus_128.webp";
const ICON_HOME = "assets/production/ui/ui-icons-r2/home-cozy.webp";
const ICON_ALTAR = "assets/production/ui/ui-icons-r2/altar.webp";
const ICON_BITS = "assets/production/public-media-clean-20261017/currency-hud-r1/bits-24.png";
const ICON_EXP = "assets/production/ui/tamer-emblems-r1/exp-crystal_96.webp";

function element(tag, className, text, localize = true) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = localize ? uiText(text) : text;
  return node;
}

function makeIcon(src, className = "") {
  const img = document.createElement("img");
  if (className) img.className = className;
  img.src = src;
  img.alt = "";
  img.setAttribute("aria-hidden", "true");
  return img;
}

function presentationMode() {
  return developerPresentation() ? VS2_PRESENTATION_MODES.DEVELOPER : VS2_PRESENTATION_MODES.PLAYER;
}

function fmtPct(v) {
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

/**
 * Owner QA, 2026-09-12: "原作結束狩獵會看得到抓到的數碼獸的外觀".
 * Cyber Pop Redesign (2026-12-27): slim Trophy Cards with 1-tap Lock & Rename,
 * unified Dual-Source Fusion Workbench (Memory Card <-> Home), and lively web motion.
 */
export function createHuntResultView({ root, source, hudArt = null, onAfterConfirm = null }) {
  const frame = source.getFrame();
  const block = frame.huntResult;
  if (!block) throw new Error("CHAMPIONSHIP_HUNT_RESULT_NOT_ACTIVE");
  const mode = presentationMode();
  const motion = createPageMotion();

  root.replaceChildren();
  root.className = "cm-vs2-root";
  root.dataset.uiAuthority = VS2_UI_AUTHORITY;
  root.dataset.presentationMode = mode;
  root.dataset.screen = frame.screen;

  const shell = element("section", "cm-vs2-shell cm-vs2-result");
  shell.setAttribute("aria-label", uiText(block.title));
  const header = element("header", "cm-vs2-header");
  const copy = element("div", "cm-vs2-header__copy");
  copy.append(
    element("span", "cm-vs2-kicker", "EXPEDITION"),
    element("h1", "cm-vs2-title", block.title || RESULT_TITLE),
    element("p", "cm-vs2-subtitle", block.outcomeLabel || RESULT_OUTCOME)
  );
  const capacity = element("p", "cm-vs2-result__capacity");
  capacity.setAttribute("aria-live", "polite");
  copy.append(capacity);
  header.append(copy);

  const body = element("div", "cm-vs2-result__body");
  const portrait = document.createElement("img");
  portrait.className = "cm-vs2-result__portrait";
  portrait.alt = "";
  portrait.decoding = "async";
  portrait.setAttribute("aria-hidden", "true");
  const species = element("p", "cm-vs2-result__species", speciesNameForId(block.speciesId, block.speciesLabel || block.displayName), false);

  let catchBody = null, paintedKey = null;
  function showStillPortrait(speciesId, visible = true) {
    const image = hudArt?.getPortrait?.(speciesId) ?? null;
    if (!image?.src) { portrait.hidden = true; return; }
    if (portrait.getAttribute("src") !== image.src) portrait.src = image.src;
    portrait.hidden = !visible;
  }
  function paintPortrait(speciesId) {
    const key = String(speciesId ?? "").match(/species-\d+$/)?.[0] ?? (speciesId ? String(speciesId) : null);
    if (key === paintedKey) return;
    paintedKey = key;
    catchBody?.dispose();
    catchBody = null;
    showStillPortrait(speciesId, false);
    if (!speciesId) return;
    const bodyArt = createActionPortrait({ species: speciesId, width: 120, height: 104, className: "cm-vs2-catch__body", lazy: false });
    catchBody = bodyArt;
    if (bodyArt.element.dataset.state === "none") { catchBody = null; showStillPortrait(speciesId); return; }
    portrait.after(bodyArt.element);
    void bodyArt.ready.then((shown) => {
      if (shown && catchBody === bodyArt) portrait.hidden = true;
      if (!shown && catchBody === bodyArt) { bodyArt.dispose(); catchBody = null; portrait.hidden = true; }
    });
  }

  const nameField = element("label", "cm-vs2-result__name");
  nameField.append(element("span", "cm-vs2-result__name-label", "GIVEN NAME"));
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.className = "cm-vs2-result__name-input";
  nameInput.maxLength = PRODUCT_GIVEN_NAME_MAX_LENGTH;
  nameInput.value = block.displayName ?? "";
  let presentedName = nameInput.value;
  let namingId = block.wildId;
  nameInput.setAttribute("data-cm-name-edit", "");
  nameInput.setAttribute("aria-label", uiText("Given name"));
  nameInput.autocomplete = "off";
  nameInput.spellcheck = false;
  nameField.append(nameInput);
  const portraitCard = element("div", "cm-vs2-result__portrait-card");
  const rays = element("span", "cm-cer-rays");
  const sweep = element("span", "cm-cer-sweep");
  rays.setAttribute("aria-hidden", "true");
  sweep.setAttribute("aria-hidden", "true");
  portraitCard.append(rays, portrait);
  paintPortrait(block.speciesId);
  const captureFrame = appendOriginalCaptureFrame(portraitCard);
  portraitCard.append(sweep);
  const namingHint = element("p", "cm-vs2-result__note cm-vs2-result__naming-hint", "Name them, then return home. They will be waiting in the habitat.");
  const renameClose = element("button", "cm-vs2-action cm-vs2-result__rename-close", "HUNT_RESULT_RENAME_CLOSE");
  renameClose.type = "button";
  renameClose.addEventListener("click", () => {
    commitName();
    nameInput.blur?.();
    renamingOpen = false;
    body.dataset.renaming = "false";
  });

  // Compact Harvest Banner (de-Excel: 1 crisp strip, no duplicate Auto-Fuse banner inside top card).
  const harvest = element("section", "cm-vs2-result__harvest");
  harvest.setAttribute("aria-label", uiText("HUNT_RESULT_HARVEST_TITLE"));
  const harvestHead = element("div", "cm-vs2-result__harvest-head");
  const harvestTitle = element("h2", "cm-vs2-result__harvest-title", "HUNT_RESULT_HARVEST_TITLE");
  const harvestPills = element("div", "cm-vs2-result__harvest-pills");
  const harvestCatchPill = element("span", "cm-vs2-result__harvest-pill");
  const harvestFusedPill = element("span", "cm-vs2-result__harvest-pill cm-vs2-result__harvest-pill--fused");
  harvestFusedPill.hidden = true;
  harvestPills.append(harvestCatchPill, harvestFusedPill);
  harvestHead.append(harvestTitle, harvestPills);

  const harvestStats = element("div", "cm-vs2-result__harvest-stats");
  const makeStatTile = (labelKey, iconSrc) => {
    const tile = element("div", "cm-vs2-result__stat");
    const label = element("span", "cm-vs2-result__stat-label", labelKey);
    const valRow = element("span", "cm-vs2-result__stat-val-row");
    if (iconSrc) valRow.append(makeIcon(iconSrc, "cm-vs2-result__stat-icon"));
    const val = element("strong", "cm-vs2-result__stat-val", "0", false);
    valRow.append(val);
    tile.append(label, valRow);
    return { tile, val };
  };
  const statCatches = makeStatTile("HUNT_RESULT_STAT_CATCHES", null);
  const statBits = makeStatTile("HUNT_RESULT_STAT_BITS", ICON_BITS);
  const statExp = makeStatTile("HUNT_RESULT_STAT_TAMER_EXP", ICON_EXP);
  harvestStats.append(statCatches.tile, statBits.tile, statExp.tile);

  const capMeter = element("div", "cm-vs2-result__cap-meter");
  const capTrack = element("span", "cm-vs2-result__cap-track");
  capTrack.setAttribute("aria-hidden", "true");
  const capFill = element("i", "cm-vs2-result__cap-fill");
  capTrack.append(capFill);
  const capOver = element("p", "cm-vs2-result__cap-over", "HUNT_RESULT_RANCH_OVER");
  capOver.hidden = true;
  capMeter.append(capTrack, capOver);
  harvest.append(harvestHead, harvestStats, capMeter);

  let renamingOpen = false;
  let homeSectionUserToggle = null;
  let countersAnimated = false;
  body.dataset.renaming = "false";
  body.append(harvest, portraitCard, species, nameField, namingHint, renameClose);
  if (mode === VS2_PRESENTATION_MODES.DEVELOPER) {
    body.append(element("p", "cm-vs2-evidence", `${block.successAuthority}.`, false));
  }

  const footer = element("footer", "cm-vs2-footer");
  const roster = element("div", "cm-vs2-result__roster");
  roster.setAttribute("aria-label", uiText("Memory card and Home roster"));
  const releasePrompt = element("div", "cm-vs2-result__release");
  releasePrompt.setAttribute("role", "group");
  const choicesList = element("div", "cm-vs2-result__choices");
  const promptActions = element("div", "cm-vs2-result__prompt-actions");
  releasePrompt.append(choicesList, promptActions);
  body.append(roster);

  const scavenged = element("p", "cm-vs2-result__note cm-vs2-result__scavenged");
  scavenged.hidden = true;
  body.append(scavenged);
  const error = element("p", "cm-vs2-result__note");
  error.setAttribute("role", "alert");
  footer.append(error);

  // Clean 2-Row Sticky Footer (zero duplicate buttons):
  // Top organize row: 融合 (Dual-Source Workbench) | 安全速融 (when eligible) | 放生
  // Bottom finish row: 再獵一場 | 返回牧場
  // DOM order preserves `home` first and `releaseMenu` last for legacy tests & focus order.
  const home = element("button", "cm-vs2-action cm-vs2-action--primary", "RETURN HOME");
  home.type = "button";
  home.setAttribute("aria-label", uiText("Return to Raising Home"));
  const huntAgain = element("button", "cm-vs2-action cm-vs2-action--hunt-again");
  huntAgain.type = "button";
  huntAgain.dataset.loopAction = "hunt";
  const huntGlyph = menuEntryGlyph(document, "hunt");
  const huntAgainLabel = element("span", "cm-vs2-action__label", "HUNT_RESULT_HUNT_AGAIN");
  if (huntGlyph) huntAgain.append(huntGlyph, huntAgainLabel);
  else huntAgain.append(huntAgainLabel);

  const fuseMenu = element("button", "cm-vs2-action cm-vs2-action--secondary cm-vs2-action--fuse", "FUSE");
  fuseMenu.type = "button";
  const autoFuseBtn = element("button", "cm-vs2-action cm-vs2-action--secondary cm-vs2-result__auto-fuse");
  autoFuseBtn.type = "button";
  autoFuseBtn.dataset.autoFuseSafe = "true";
  autoFuseBtn.hidden = true;
  const releaseMenu = element("button", "cm-vs2-action cm-vs2-action--secondary cm-vs2-action--release", "RELEASE");
  releaseMenu.type = "button";

  footer.append(home, huntAgain, fuseMenu, autoFuseBtn, releaseMenu);

  // Dual-Source Fusion Workbench state (Memory Card <-> Home)
  const hasWorkbench = () => typeof source.intents?.getHuntResultWorkbenchCandidates === "function"
    && typeof source.intents?.previewHuntResultWorkbench === "function"
    && typeof source.intents?.confirmHuntResultWorkbench === "function";

  let picker = null; // null | "workbench" | "fusion" | "release"
  let detail = null;
  let selectedBase = null;
  let choiceError = "";
  let wbBaseKey = null;
  let wbFodderKeys = [];
  let wbPoolTab = "CARD"; // "CARD" | "HOME"
  let wbPickSlot = "FODDER"; // "BASE" | "FODDER"
  let wbToast = "";
  let wbBurstBase = false;

  function chooseInitialWorkbenchState(rows) {
    const cards = rows.filter((r) => r.kind === "CARD");
    const homes = rows.filter((r) => r.kind === "HOME");
    // Priority 1: Newly caught S/UR on Memory Card that has any unlocked same-line fodder (Home or Card)!
    const highCards = [...cards]
      .filter((c) => c.grade === "S" || c.grade === "UR")
      .sort((a, b) => (GRADE_ORDER[b.grade] ?? 0) - (GRADE_ORDER[a.grade] ?? 0));
    for (const c of highCards) {
      const table = source.intents.getHuntResultWorkbenchCandidates(c.key);
      const usable = (table?.candidates ?? []).filter((cand) => !cand.refusal && cand.line > 0);
      if (usable.length > 0) {
        wbBaseKey = c.key;
        wbFodderKeys = [];
        wbPickSlot = "FODDER";
        wbPoolTab = usable.some((u) => u.key.startsWith("home:")) ? "HOME" : "CARD";
        return;
      }
    }
    // Priority 2: Best Home base that can consume any unlocked Card catch
    for (const h of homes) {
      const table = source.intents.getHuntResultWorkbenchCandidates(h.key);
      const usable = (table?.candidates ?? []).filter((cand) => !cand.refusal && cand.line > 0);
      if (usable.length > 0) {
        wbBaseKey = h.key;
        wbFodderKeys = [];
        wbPickSlot = "FODDER";
        wbPoolTab = usable.some((u) => u.key.startsWith("card:")) ? "CARD" : "HOME";
        return;
      }
    }
    // Priority 3: Any Card base with same-line Card fodder, else first available row
    for (const c of cards) {
      const table = source.intents.getHuntResultWorkbenchCandidates(c.key);
      const usable = (table?.candidates ?? []).filter((cand) => !cand.refusal && cand.line > 0);
      if (usable.length > 0) {
        wbBaseKey = c.key;
        wbFodderKeys = [];
        wbPickSlot = "FODDER";
        wbPoolTab = "CARD";
        return;
      }
    }
    wbBaseKey = cards[0]?.key ?? homes[0]?.key ?? null;
    wbFodderKeys = [];
    wbPickSlot = "FODDER";
    wbPoolTab = cards.length > 0 ? "CARD" : "HOME";
  }

  fuseMenu.addEventListener("click", () => {
    commitName();
    nameInput.blur?.();
    detail = null;
    selectedBase = null;
    choiceError = "";
    wbToast = "";
    wbBurstBase = false;
    if (hasWorkbench()) {
      picker = "workbench";
      chooseInitialWorkbenchState(frameForRender?.huntResult?.rows ?? []);
    } else {
      picker = "fusion";
    }
    render(frameForRender);
    requestArcadeFx(fuseMenu, "open");
  });

  releaseMenu.addEventListener("click", () => {
    commitName();
    nameInput.blur?.();
    picker = "release";
    detail = null;
    selectedBase = null;
    choiceError = "";
    render(frameForRender);
  });

  shell.append(header, body, releasePrompt, footer);
  root.append(shell);

  function commitName() {
    const nextName = nameInput.value.trim();
    if (nextName && nextName !== presentedName) source.intents.setHuntResultName(nextName);
  }
  function confirmAndJump(target, meta = null) {
    commitName();
    source.intents.confirmHuntResult();
    const after = source.getFrame?.();
    if (after?.screen !== "HUNT_RESULT" && !after?.huntResult?.commitError) onAfterConfirm?.(target, meta);
  }

  nameInput.addEventListener("change", commitName);
  nameInput.addEventListener("input", commitName);
  home.addEventListener("click", () => {
    commitName();
    source.intents.confirmHuntResult();
  });
  huntAgain.addEventListener("click", () => confirmAndJump("hunt", { gateId: frameForRender?.huntResult?.originGateId ?? null }));

  autoFuseBtn.addEventListener("click", () => {
    if (autoFuseBtn.disabled) return;
    commitName();
    nameInput.blur?.();
    choiceError = "";
    if (typeof source.intents.autoFuseSafeHuntCatches === "function") {
      const receipt = source.intents.autoFuseSafeHuntCatches();
      if (receipt?.ok) requestArcadeFx(autoFuseBtn, "levelup");
      // The key goes away and its neighbour slides under the finger: a second tap must not open the release page.
      footer.inert = true;
      setTimeout(() => { footer.inert = false; }, 450);
      return;
    }
    const safeRows = (frameForRender?.huntResult?.rows ?? []).filter((row) => row.kind === "CARD" && row.safeAutoFuse && !row.locked && row.quickFuseBase?.instanceId);
    for (const row of safeRows) {
      source.intents.requestHuntResultFusion?.(row.key);
      source.intents.confirmHuntResultFusion?.(row.quickFuseBase.instanceId, row.key);
    }
  });

  const rowPortraits = [];
  function clearPortraits() { for (const item of rowPortraits.splice(0)) item.dispose(); }
  function mountMiniSprite(host, speciesId, size = 40, alive = false) {
    if (!speciesId) return;
    const still = createActionPortrait({ species: speciesId, width: size, height: size, still: true, snug: true, lazy: false });
    if (alive) still.element.classList?.add("cm-fx-chibi-alive");
    const noMotion = still.element.dataset.state === "none";
    const image = noMotion ? hudArt?.getPortrait?.(speciesId) : null;
    const fallback = image?.src ? element("img", "") : element("span", "cm-vs2-result__missing-portrait", "◈", false);
    if (image?.src) {
      fallback.alt = "";
      fallback.addEventListener("error", () => {
        if (!fallback.hidden) fallback.replaceWith(element("span", "cm-vs2-result__missing-portrait", "◈", false));
      }, { once: true });
      fallback.src = image.src;
    }
    fallback.hidden = !noMotion;
    host.append(fallback, still.element);
    void still.ready.then((shown) => { if (!shown) fallback.hidden = false; });
    rowPortraits.push(still);
  }

  let frameForRender = frame;

  function renderWorkbench(next, allRows) {
    releasePrompt.dataset.kind = "workbench";
    const cardRows = allRows.filter((r) => r.kind === "CARD");
    const homeRows = allRows.filter((r) => r.kind === "HOME");
    if (!allRows.some((r) => r.key === wbBaseKey)) {
      wbBaseKey = cardRows[0]?.key ?? homeRows[0]?.key ?? null;
      wbFodderKeys = [];
    }
    const base = allRows.find((r) => r.key === wbBaseKey) ?? null;
    const table = base ? source.intents.getHuntResultWorkbenchCandidates(base.key) : null;
    const byKey = new Map((table?.candidates ?? []).map((c) => [c.key, c]));
    wbFodderKeys = wbFodderKeys.filter((k) => {
      const c = byKey.get(k);
      return Boolean(c && !c.refusal && c.line > 0 && allRows.some((r) => r.key === k));
    });
    const previewRes = base && wbFodderKeys.length > 0
      ? source.intents.previewHuntResultWorkbench(base.key, wbFodderKeys)
      : null;
    const preview = previewRes?.summary ?? null;

    const wb = element("div", "cm-vs2-wb");
    const wbHead = element("div", "cm-vs2-wb__head");
    wbHead.append(
      element("strong", "cm-vs2-wb__title", "HUNT_WB_TITLE"),
      element("span", "cm-vs2-wb__pill", "HUNT_WB_DUAL_PILL")
    );
    wb.append(wbHead);

    // Top Dark Visual Stage: [Keep Base] <- [Swap] -> [Consume Fodder] + 2-row compact preview strip
    const stage = element("section", "cm-vs2-wb__stage");
    const slots = element("div", "cm-vs2-wb__slots");

    const baseSlot = element("button", "cm-vs2-wb__slot");
    baseSlot.type = "button";
    baseSlot.dataset.wbSlot = "base";
    baseSlot.dataset.active = String(wbPickSlot === "BASE");
    const baseTagRow = element("span", "cm-vs2-wb__slot-tag");
    baseTagRow.append(element("span", "cm-vs2-wb__slot-role cm-vs2-wb__slot-role--base", "HUNT_WB_KEEP_BASE"));
    if (base) {
      const srcPill = element("span", "cm-vs2-wb__src-pill", base.kind === "CARD" ? "MEMORY CARD" : "HUNT_WB_POOL_HOME");
      srcPill.dataset.src = base.kind;
      baseTagRow.append(srcPill);
    }
    baseSlot.append(baseTagRow);
    if (base) {
      const baseContent = element("span", "cm-vs2-wb__slot-body");
      const thumb = element("span", "cm-vs2-wb__thumb");
      if (wbBurstBase) thumb.dataset.burst = "true";
      mountMiniSprite(thumb, base.speciesId, 38, false);
      const info = element("span", "cm-vs2-wb__slot-info");
      info.append(element("strong", "cm-vs2-wb__slot-name", base.displayName, false));
      const sub = element("span", "cm-vs2-wb__slot-sub");
      if (base.grade) {
        const g = element("span", "cm-vs2-result__grade cm-vs2-wb__grade", base.grade, false);
        g.dataset.grade = base.grade;
        sub.append(g);
      }
      sub.append(element("span", "", `Lv.${base.level ?? 1}`, false));
      info.append(sub);
      baseContent.append(thumb, info);
      baseSlot.append(baseContent);
    } else {
      baseSlot.append(element("span", "cm-vs2-wb__slot-empty", "HUNT_WB_PICK_BASE_HINT"));
    }
    baseSlot.addEventListener("click", () => {
      wbPickSlot = "BASE";
      render(frameForRender);
      requestArcadeFx(baseSlot, "toggle");
    });

    const centerCol = element("div", "cm-vs2-wb__mid");
    const arrow = element("span", "cm-vs2-wb__arrow", "◀", false);
    arrow.setAttribute("aria-hidden", "true");
    const swapBtn = element("button", "cm-vs2-action cm-vs2-wb__swap", "⇄", false);
    swapBtn.type = "button";
    swapBtn.dataset.wbSwap = "true";
    swapBtn.setAttribute("aria-label", uiText("HUNT_WB_SWAP"));
    swapBtn.title = uiText("HUNT_WB_SWAP");
    swapBtn.addEventListener("click", () => {
      if (wbFodderKeys.length > 0) {
        const nextBaseKey = wbFodderKeys[0];
        const prevBaseKey = wbBaseKey;
        wbBaseKey = nextBaseKey;
        const prevRow = allRows.find((r) => r.key === prevBaseKey);
        const nextTable = source.intents.getHuntResultWorkbenchCandidates(nextBaseKey);
        const canKeepOldAsFodder = prevRow && !prevRow.locked
          && (nextTable?.candidates ?? []).some((c) => c.key === prevBaseKey && !c.refusal && c.line > 0);
        wbFodderKeys = canKeepOldAsFodder ? [prevBaseKey] : [];
        wbPickSlot = "FODDER";
      } else {
        wbPickSlot = wbPickSlot === "BASE" ? "FODDER" : "BASE";
      }
      wbToast = "";
      render(frameForRender);
      requestArcadeFx(swapBtn, "toggle");
    });
    centerCol.append(arrow, swapBtn);

    const fodderSlot = element("button", "cm-vs2-wb__slot");
    fodderSlot.type = "button";
    fodderSlot.dataset.wbSlot = "fodder";
    fodderSlot.dataset.active = String(wbPickSlot === "FODDER");
    const fodderTagRow = element("span", "cm-vs2-wb__slot-tag");
    fodderTagRow.append(
      element("span", "cm-vs2-wb__slot-role cm-vs2-wb__slot-role--fodder", "HUNT_WB_CONSUME_FODDER"),
      element("span", "cm-vs2-wb__slot-count", `${wbFodderKeys.length}/${table?.max ?? 5}`, false)
    );
    fodderSlot.append(fodderTagRow);
    if (wbFodderKeys.length > 0) {
      const chips = element("span", "cm-vs2-wb__fodder-thumbs");
      for (const k of wbFodderKeys) {
        const f = allRows.find((r) => r.key === k);
        if (!f) continue;
        const mini = element("span", "cm-vs2-wb__mini-thumb");
        mountMiniSprite(mini, f.speciesId, 28, false);
        const corner = element("span", "cm-vs2-wb__mini-src", f.kind === "CARD" ? "HUNT_WB_SHORT_CARD" : "HUNT_WB_SHORT_HOME");
        corner.dataset.src = f.kind;
        mini.append(corner);
        chips.append(mini);
      }
      fodderSlot.append(chips);
    } else {
      fodderSlot.append(element("span", "cm-vs2-wb__slot-empty", "HUNT_WB_PICK_FODDER_HINT"));
    }
    fodderSlot.addEventListener("click", () => {
      wbPickSlot = "FODDER";
      render(frameForRender);
      requestArcadeFx(fodderSlot, "toggle");
    });

    slots.append(baseSlot, centerCol, fodderSlot);
    stage.append(slots);

    // Compact 2-row inline preview strip (no 4-box Excel grid!)
    const effectStrip = element("div", "cm-vs2-wb__effect");
    if (preview) {
      const row1 = element("div", "cm-vs2-wb__effect-row");
      const starBefore = preview.stars?.before?.star ?? base?.star ?? 1;
      const starGained = preview.stars?.gained ?? 0;
      row1.append(
        starPips({ star: starBefore, ghost: starGained, size: 15 }),
        element("span", "cm-vs2-wb__pill-num", `Lv.${preview.before.level}→${preview.after.level}`, false)
      );
      if ((preview.after.cap ?? 0) > (preview.before.cap ?? 0)) {
        row1.append(element("span", "cm-vs2-wb__pill-cap", uiText("HUNT_WB_CAP_UP", { cap: preview.after.cap }), false));
      }
      const pBefore = preview.arenaPowerPercent?.before ?? syncArenaPowerPercent(preview.before.level, preview.before.star, preview.before.starPoints);
      const pAfter = preview.arenaPowerPercent?.after ?? syncArenaPowerPercent(preview.after.level, preview.after.star, preview.after.starPoints);
      const pDelta = Math.round((pAfter - pBefore) * 10) / 10;
      const vBefore = preview.vitalPercent?.before ?? syncVitalPercent(preview.before.level, preview.before.star, preview.before.starPoints);
      const vAfter = preview.vitalPercent?.after ?? syncVitalPercent(preview.after.level, preview.after.star, preview.after.starPoints);
      const vDelta = Math.round((vAfter - vBefore) * 10) / 10;
      const row2 = element("div", "cm-vs2-wb__effect-row cm-vs2-wb__effect-row--nums");
      if (pDelta > 0) row2.append(element("span", "cm-vs2-wb__num-power", uiText("HUNT_WB_POWER_GAIN", { delta: fmtPct(pDelta) }), false));
      if (vDelta > 0) row2.append(element("span", "cm-vs2-wb__num-hp", uiText("HUNT_WB_VITAL_GAIN", { delta: fmtPct(vDelta) }), false));
      row2.append(element("span", "cm-vs2-wb__num-exp", `+${preview.amount.toLocaleString("en-US")} EXP`, false));
      effectStrip.append(row1, row2);
    } else {
      const idleRow = element("div", "cm-vs2-wb__effect-row");
      if (base) idleRow.append(starPips({ star: base.star ?? 1, size: 15 }));
      idleRow.append(element("span", "cm-vs2-wb__effect-idle", base
        ? uiText("HUNT_WB_IDLE_PREVIEW", { level: base.level ?? 1, cap: base.cap ?? 10 })
        : uiText("HUNT_WB_PICK_BASE_HINT"), false));
      effectStrip.append(idleRow);
    }
    stage.append(effectStrip);

    if (previewRes?.warnings?.length) {
      const warnRow = element("p", "cm-vs2-wb__warn", "", false);
      warnRow.textContent = previewRes.warnings.map((w) => w.kind === "LEVEL"
        ? uiText("FUSION_LOSE_LEVEL", { level: w.level })
        : w.kind === "STAR" ? uiText("FUSION_LOSE_STAR", { star: w.star })
        : uiText(w.kind === "BURST" ? "FUSION_LOSE_BURST" : "FUSION_LOSE_BLOODLINE")).join(" · ");
      stage.append(warnRow);
    }
    wb.append(stage);

    if (wbToast) {
      const toastEl = element("p", "cm-vs2-wb__toast", wbToast, false);
      toastEl.setAttribute("role", "status");
      wb.append(toastEl);
    }

    // Dual-Source Pool Tabs: Memory Card vs Home Cage
    const poolTabs = element("div", "cm-vs2-wb__tabs");
    poolTabs.setAttribute("role", "tablist");
    for (const [poolKind, iconSrc, labelKey, count] of [
      ["CARD", ICON_CARD, "HUNT_WB_TAB_CARD", cardRows.length],
      ["HOME", ICON_HOME, "HUNT_WB_TAB_HOME", homeRows.length]
    ]) {
      const tab = element("button", "cm-vs2-action cm-vs2-wb__tab");
      tab.type = "button";
      tab.setAttribute("role", "tab");
      tab.dataset.wbPool = poolKind;
      tab.setAttribute("aria-selected", String(wbPoolTab === poolKind));
      tab.append(makeIcon(iconSrc, "cm-vs2-wb__tab-icon"), element("span", "", uiText(labelKey, { count }), false));
      tab.addEventListener("click", () => {
        wbPoolTab = poolKind;
        render(frameForRender);
        requestArcadeFx(tab, "toggle");
      });
      poolTabs.append(tab);
    }
    wb.append(poolTabs);

    wb.append(element("p", "cm-vs2-wb__prompt", wbPickSlot === "BASE" ? "HUNT_WB_GUIDE_BASE" : "HUNT_WB_GUIDE_FODDER"));

    // Pool List (same-line first, then unlocked cross-line, then locked/unavailable)
    const poolList = element("div", "cm-vs2-wb__list");
    const rawPool = wbPoolTab === "CARD" ? cardRows : homeRows;
    const activePool = wbPickSlot === "FODDER" ? [...rawPool].sort((a, b) => {
      const aBase = a.key === wbBaseKey ? -1 : 0, bBase = b.key === wbBaseKey ? -1 : 0;
      if (aBase !== bBase) return aBase - bBase;
      const ea = byKey.get(a.key), eb = byKey.get(b.key);
      const aOk = Boolean(ea && !ea.refusal && ea.line > 0), bOk = Boolean(eb && !eb.refusal && eb.line > 0);
      if (aOk !== bOk) return aOk ? -1 : 1;
      return (eb?.line ?? 0) - (ea?.line ?? 0);
    }) : rawPool;
    if (!activePool.length) {
      poolList.append(element("p", "cm-vs2-wb__empty", wbPoolTab === "CARD" ? "HUNT_RESULT_ALL_HANDLED" : "Empty roster."));
    }
    for (const row of activePool) {
      const isBase = row.key === wbBaseKey;
      const isFodder = wbFodderKeys.includes(row.key);
      const elig = byKey.get(row.key);
      const canUseAsFodder = Boolean(elig && !elig.refusal && elig.line > 0);
      const disabledRow = wbPickSlot === "FODDER" && !canUseAsFodder && !isBase;

      const wrap = element("div", "cm-vs2-wb__row-wrap");
      const pick = element("button", "cm-vs2-action cm-vs2-wb__row");
      pick.type = "button";
      pick.dataset.wbUnit = row.key;
      pick.dataset.src = row.kind;
      pick.dataset.selected = String(isBase || isFodder);
      if (isBase) pick.dataset.role = "base";
      else if (isFodder) pick.dataset.role = "fodder";
      if (row.locked && wbPickSlot === "FODDER" && !isBase) pick.dataset.lockedFodder = "true";
      pick.disabled = disabledRow;

      const thumb = element("span", "cm-vs2-wb__row-thumb");
      mountMiniSprite(thumb, row.speciesId, 38, false);
      const main = element("span", "cm-vs2-wb__row-main");
      const line1 = element("span", "cm-vs2-wb__row-top");
      line1.append(element("strong", "cm-vs2-wb__row-name", row.displayName, false));
      if (row.grade) {
        const g = element("span", "cm-vs2-result__grade cm-vs2-wb__grade", row.grade, false);
        g.dataset.grade = row.grade;
        line1.append(g);
      }
      const srcTag = element("span", "cm-vs2-wb__src-pill", row.kind === "CARD" ? "MEMORY CARD" : "HUNT_WB_POOL_HOME");
      srcTag.dataset.src = row.kind;
      line1.append(srcTag);

      const line2 = element("span", "cm-vs2-wb__row-sub");
      line2.append(element("span", "cm-vs2-wb__row-lv", `★${row.star ?? 1} · Lv.${row.level ?? 1}/${row.cap ?? 10}`, false));
      if (isBase) {
        line2.append(element("span", "cm-vs2-wb__badge cm-vs2-wb__badge--base", "HUNT_WB_IS_BASE"));
      } else if (isFodder) {
        line2.append(element("span", "cm-vs2-wb__badge cm-vs2-wb__badge--fodder", "HUNT_WB_PICKED_FODDER"));
      } else if (wbPickSlot === "BASE") {
        line2.append(element("span", "cm-vs2-wb__badge", "HUNT_WB_TAP_SET_BASE"));
      } else if (!canUseAsFodder) {
        line2.append(element("span", "cm-vs2-wb__badge cm-vs2-wb__badge--muted", elig?.refusal ?? "FUSION_LINE_MISMATCH"));
      } else if (elig.line >= 1) {
        line2.append(element("span", "cm-vs2-wb__badge cm-vs2-wb__badge--ok", "HUNT_WB_SAME_SPECIES"));
      } else if (elig.relation === "CROSS_LINE" || elig.line < 0.6) {
        line2.append(element("span", "cm-vs2-wb__badge cm-vs2-wb__badge--cross", syncText("fusion.rel.cross", { rate: String(elig.line) }), false));
      } else {
        line2.append(element("span", "cm-vs2-wb__badge cm-vs2-wb__badge--ok", "HUNT_WB_LOWER_LINE"));
      }
      main.append(line1, line2);
      pick.append(thumb, main);

      pick.addEventListener("click", () => {
        wbToast = "";
        if (wbPickSlot === "BASE") {
          wbBaseKey = row.key;
          wbFodderKeys = wbFodderKeys.filter((k) => k !== row.key);
          wbPickSlot = "FODDER";
        } else {
          if (row.key === wbBaseKey) {
            wbPickSlot = "BASE";
          } else if (wbFodderKeys.includes(row.key)) {
            wbFodderKeys = wbFodderKeys.filter((k) => k !== row.key);
          } else if (wbFodderKeys.length < (table?.max ?? 5)) {
            wbFodderKeys = [...wbFodderKeys, row.key];
          }
        }
        render(frameForRender);
        requestArcadeFx(pick, "toggle");
      });

      const lockBtn = element("button", "cm-vs2-action cm-vs2-wb__lock");
      lockBtn.type = "button";
      lockBtn.dataset.wbLock = row.key;
      lockBtn.dataset.locked = String(Boolean(row.locked));
      lockBtn.setAttribute("aria-pressed", String(Boolean(row.locked)));
      lockBtn.setAttribute("aria-label", uiText(row.locked ? "PARTNER_LOCK_ON" : "PARTNER_LOCK_OFF"));
      lockBtn.append(makeIcon(ICON_LOCK, "cm-vs2-result__lock-icon"));
      lockBtn.addEventListener("click", () => {
        const res = source.intents.toggleHuntResultLock?.(row.key);
        if (!res?.ok) return;
        if (res.locked) wbFodderKeys = wbFodderKeys.filter((k) => k !== row.key);
        lockBtn.dataset.snap = "true";
        setTimeout(() => { delete lockBtn.dataset.snap; }, 280);
        requestArcadeFx(lockBtn, res.locked ? "snap" : "unsnap");
      });

      wrap.append(pick, lockBtn);
      poolList.append(wrap);
    }
    wb.append(poolList);
    choicesList.append(wb);

    wbBurstBase = false;

    const backBtn = element("button", "cm-vs2-action cm-vs2-wb__back", "HUNT_WB_BACK");
    backBtn.type = "button";
    backBtn.addEventListener("click", () => {
      picker = null;
      wbToast = "";
      render(frameForRender);
      requestArcadeFx(backBtn, "close");
    });

    const confirmBtn = element("button", "cm-vs2-action cm-vs2-action--primary cm-vs2-wb__confirm");
    confirmBtn.type = "button";
    confirmBtn.dataset.wbConfirm = "true";
    confirmBtn.disabled = !preview;
    if (preview) {
      const beacon = element("i", "cm-fx-beacon", "", false);
      beacon.setAttribute("aria-hidden", "true");
      confirmBtn.append(beacon);
    }
    confirmBtn.append(element("span", "", base
      ? uiText("HUNT_WB_CONFIRM", { base: base.displayName })
      : uiText("CONFIRM FUSE"), false));
    confirmBtn.addEventListener("click", () => {
      if (confirmBtn.disabled || !base || !wbFodderKeys.length) return;
      confirmBtn.disabled = true;
      const res = source.intents.confirmHuntResultWorkbench(base.key, [...wbFodderKeys]);
      if (!res?.ok) {
        wbToast = uiText(res?.reason ?? "無合法受體");
        render(frameForRender);
        return;
      }
      wbFodderKeys = [];
      wbBurstBase = true;
      const s = res.summary;
      wbToast = uiText("HUNT_WB_SUCCESS", {
        base: base.displayName,
        star: s?.after?.star ?? base.star ?? 1,
        level: s?.after?.level ?? base.level ?? 1,
        exp: (s?.amount ?? 0).toLocaleString("en-US")
      });
      render(source.getFrame());
      requestArcadeFx(stage, s?.stars?.gained > 0 ? "levelup" : "sparkle");
    });

    promptActions.append(backBtn, confirmBtn);
  }

  function render(nextFrame) {
    frameForRender = nextFrame;
    const next = nextFrame?.huntResult;
    if (!next) return;
    copy.querySelector(".cm-vs2-title").textContent = uiText(next.title);
    copy.querySelector(".cm-vs2-subtitle").textContent = uiText(next.outcomeLabel);
    scavenged.hidden = !next.scavenged;
    if (next.scavenged) { scavenged.textContent = uiText("拾荒：{item} ×1", { item: uiText(next.scavenged) }); scavenged.dataset.scavenged = next.scavenged; }
    species.textContent = speciesNameForId(next.speciesId, next.speciesLabel || next.displayName);
    paintPortrait(next.speciesId);
    portraitCard.hidden = species.hidden = nameField.hidden = namingHint.hidden = renameClose.hidden = !next.speciesId;
    if (!next.speciesId) renamingOpen = false;
    body.dataset.renaming = renamingOpen && Boolean(next.speciesId) ? "true" : "false";
    if (namingId !== next.wildId || document.activeElement !== nameInput) nameInput.value = next.displayName ?? "";
    namingId = next.wildId;
    presentedName = next.displayName ?? "";
    error.textContent = uiText(next.commitError === "SAVE_FAILED"
      ? "HUNT_RESULT_SAVE_RETRY"
      : next.commitError === "HOME_ROSTER_FULL" ? "Your home roster is full. Your partner remains on the memory card."
      : next.commitError === "RANCH_CAPACITY_FULL" ? "牧場容量不足：放生一隻、提升馴獸師階級或擴充土地後再帶回家。" : choiceError);
    error.hidden = !error.textContent;
    capacity.hidden = !next.ranchCapacity;
    capacity.textContent = next.ranchCapacity ? uiText("牧場收納：已用 {used} / 最大 {max} G", next.ranchCapacity) : "";

    const allRows = next.rows ?? [];
    const cardRows = allRows.filter((row) => row.kind === "CARD");
    const homeRows = allRows.filter((row) => row.kind === "HOME");
    const catches = cardRows.length;
    const stagedCount = Number.isSafeInteger(next.stagedFusionCount) ? next.stagedFusionCount : 0;
    harvestTitle.textContent = next.gateName ? uiText(next.gateName) : uiText("HUNT_RESULT_HARVEST_TITLE");
    harvestCatchPill.textContent = uiText("HUNT_RESULT_CAUGHT_COUNT", { count: catches });
    harvestFusedPill.hidden = stagedCount < 1;
    if (stagedCount > 0) harvestFusedPill.textContent = uiText("HUNT_RESULT_FUSED_COUNT", { count: stagedCount });
    statCatches.val.textContent = `${catches}`;
    const comboBitsVal = Number.isSafeInteger(next.comboBits) ? next.comboBits : 0;
    statBits.val.textContent = comboBitsVal > 0 ? `+${comboBitsVal.toLocaleString("en-US")}` : "—";
    const tamerExpVal = Number.isSafeInteger(next.projectedTamerExp) ? next.projectedTamerExp : 0;
    statExp.val.textContent = tamerExpVal > 0 ? `+${tamerExpVal.toLocaleString("en-US")}` : "—";
    if (!countersAnimated) {
      countersAnimated = true;
      if (comboBitsVal > 0) motion.count(statBits.val, { delay: 120, duration: 640 });
      if (tamerExpVal > 0) motion.count(statExp.val, { delay: 180, duration: 640 });
    }

    const cap = next.ranchCapacity;
    const cardWeightG = cardRows.reduce((sum, row) => sum + (Number.isFinite(row.weightG) ? row.weightG : 0), 0);
    capMeter.hidden = !(cap && cap.max > 0);
    if (cap && cap.max > 0) {
      const projectedUsed = cap.used + cardWeightG;
      const pct = Math.min(100, Math.round((projectedUsed / cap.max) * 100));
      const over = projectedUsed > cap.max;
      capMeter.dataset.over = String(over);
      capFill.style.width = `${pct}%`;
      capOver.hidden = !over;
    }

    const safeRows = cardRows.filter((row) => row.safeAutoFuse && !row.locked && row.quickFuseBase?.instanceId);
    autoFuseBtn.hidden = safeRows.length === 0;
    if (safeRows.length > 0) {
      autoFuseBtn.textContent = uiText("HUNT_RESULT_SAFE_QUICK_FUSE", { count: safeRows.length });
    }
    const fusableCards = cardRows.filter((row) => row.canFuse).length;
    fuseMenu.dataset.fusableCount = String(fusableCards);

    clearPortraits();
    roster.replaceChildren();
    const hasHomeGain = homeRows.some((row) => Boolean(row.fusionGain));
    const homeOpen = homeSectionUserToggle ?? hasHomeGain;
    roster.dataset.homeOpen = homeOpen ? "true" : "false";
    captureFrame.setState(next.pendingRelease ? "release-confirm"
      : catches > 1 && allRows.some((row) => row.kind === "CARD" && row.selected) ? "selected" : "default");
    if (catches === 0) {
      roster.append(element("p", "cm-vs2-result__handled", "HUNT_RESULT_ALL_HANDLED"));
    }

    let homeHeaderInserted = false;
    for (const [rowIndex, row] of allRows.entries()) {
      if (row.kind === "HOME" && !homeHeaderInserted) {
        homeHeaderInserted = true;
        const toggle = element("button", "cm-vs2-result__home-toggle");
        toggle.type = "button";
        toggle.setAttribute("aria-expanded", String(homeOpen));
        const toggleLabel = element("span", "cm-vs2-result__home-toggle-label", uiText("HUNT_RESULT_HOME_TOGGLE", { count: homeRows.length }), false);
        const toggleChevron = element("span", "cm-vs2-result__home-toggle-chevron", homeOpen ? "▲" : "▼", false);
        toggleChevron.setAttribute("aria-hidden", "true");
        toggle.append(toggleLabel, toggleChevron);
        toggle.addEventListener("click", () => {
          homeSectionUserToggle = !homeOpen;
          render(frameForRender);
        });
        roster.append(toggle);
      }

      const line = element("div", "cm-vs2-result__row");
      line.dataset.rowKind = row.kind;
      line.dataset.grade = row.grade ?? "NONE";
      line.dataset.locked = String(Boolean(row.locked));
      if (row.fusionGain) line.dataset.hasGain = "true";
      line.style.setProperty("--row", String(Math.min(rowIndex, 6)));
      if (row.selected) line.dataset.selected = "true";
      line.dataset.rowKey = row.key;

      // Holographic sheen on S / UR Trophy Cards (pure visual overlay, never moves hitboxes)
      if (row.kind === "CARD" && (row.grade === "S" || row.grade === "UR")) {
        const sheen = element("span", "cm-fx-sheen-clip", "", false);
        sheen.setAttribute("aria-hidden", "true");
        sheen.append(element("i", "cm-fx-sheen-beam", "", false));
        line.append(sheen);
      }

      const label = row.kind === "CARD"
        ? row.displayName
        : `${uiText("HOME")} — ${row.displayName}`;
      const thumbnail = element("span", "cm-vs2-result__thumbnail");
      mountMiniSprite(thumbnail, row.speciesId, row.kind === "CARD" ? 52 : 40, row.kind === "CARD" && (row.grade === "S" || row.grade === "UR"));
      line.append(thumbnail);

      const inspect = element("button", "cm-vs2-action cm-vs2-result__inspect", label, false);
      inspect.type = "button";
      inspect.setAttribute("aria-expanded", String(detail === row.key));
      inspect.addEventListener("click", () => {
        detail = detail === row.key ? null : row.key;
        render(frameForRender);
        const currentRow = [...roster.children].find((node) => node.dataset?.rowKey === row.key);
        currentRow?.querySelector(".cm-vs2-result__inspect")?.focus?.({ preventScroll: true });
        if (detail === row.key) currentRow?.querySelector(".cm-vs2-result__detail")?.scrollIntoView?.({ block: "nearest" });
      });
      line.append(inspect);

      if (detail === row.key) {
        line.append(element("p", "cm-vs2-result__note cm-vs2-result__detail", [
          row.grade ? uiText("資質 {grade}", row) : uiText("資質未揭露"),
          row.stats ? [personalityName(row.stats.personalityIndex), uiText("HP {hp} · 攻 {atk} · 防 {def} · 智 {wis} · 速 {spd}", { hp: row.stats.maxHp, atk: row.stats.attack, def: row.stats.defense, wis: row.stats.wisdom, spd: row.stats.speed }), specialSkillName(row.stats.source12C), specialSkillName(row.stats.source130)].filter(Boolean).join(" · ") : uiText("性格與能力未揭露"),
          row.weightG == null ? null : `${row.weightG} G`,
          row.level == null ? null : `Lv.${row.level}`
        ].filter(Boolean).join(" · "), false));
      }

      const grade = element("span", "cm-vs2-result__grade", "", false);
      grade.textContent = row.grade ?? "—";
      grade.dataset.grade = row.grade ?? "NONE";
      grade.title = uiText("PARTNER_GRADE");
      line.append(grade);

      const meta = element("div", "cm-vs2-result__meta");
      if (row.locked) {
        meta.append(element("span", "cm-vs2-result__lock-tag", "PARTNER_LOCK_BADGE"));
      }
      if (row.kind === "CARD" && row.isNewSpecies) {
        meta.append(element("span", "cm-vs2-result__new-tag", "HUNT_RESULT_NEW_SPECIES"));
      }
      if (row.kind === "CARD" && (row.instinct === "ELITE" || row.instinct === "ANCESTOR")) {
        const badge = element("span", "cm-vs2-result__instinct", `WILD_INSTINCT_${row.instinct}`);
        badge.dataset.instinct = row.instinct;
        badge.title = uiText(`WILD_INSTINCT_${row.instinct}_NOTE`);
        meta.append(badge);
      }
      if (row.kind === "CARD") {
        if (!row.locked || row.canFuse) {
          const valueTag = element("span", "cm-vs2-result__value-tag", row.canFuse ? "HUNT_TAG_FUSABLE" : "HUNT_TAG_NEW_ROLE");
          valueTag.dataset.role = row.canFuse ? "fusable" : "new";
          meta.append(valueTag);
        }
        if (Number.isFinite(row.weightG)) {
          meta.append(element("span", "cm-vs2-result__weight-tag", `${row.weightG} G`, false));
        }
      }
      if (row.fusionGain) {
        const gain = element("span", "cm-vs2-result__fusion-gain", "", false);
        gain.textContent = `+${row.fusionGain.amount.toLocaleString("en-US")} EXP`;
        gain.title = `Lv.${row.fusionGain.before.level} → Lv.${row.fusionGain.after.level}`;
        meta.append(gain);
      }
      if (meta.children.length) line.append(meta);

      // Clean compact icon tools on CARD rows: 1-tap Lock (lock.webp) + Rename (pen.webp) — zero duplicate fuse/release!
      if (row.kind === "CARD") {
        const tools = element("div", "cm-vs2-result__card-tools");
        if (typeof source.intents?.toggleHuntResultLock === "function") {
          const lockBtn = element("button", "cm-vs2-action cm-vs2-result__icon-btn cm-vs2-result__lock-btn");
          lockBtn.type = "button";
          lockBtn.dataset.cardLock = row.key;
          lockBtn.dataset.locked = String(Boolean(row.locked));
          lockBtn.setAttribute("aria-pressed", String(Boolean(row.locked)));
          lockBtn.setAttribute("aria-label", `${uiText(row.locked ? "PARTNER_LOCK_ON" : "PARTNER_LOCK_OFF")} ${row.displayName}`);
          lockBtn.title = uiText(row.locked ? "PARTNER_LOCK_ON" : "PARTNER_LOCK_OFF");
          lockBtn.disabled = Boolean(next.pendingRelease || next.pendingFusion);
          lockBtn.append(makeIcon(ICON_LOCK, "cm-vs2-result__lock-icon"));
          lockBtn.addEventListener("click", () => {
            commitName();
            const res = source.intents.toggleHuntResultLock(row.key);
            if (!res?.ok) return;
            const fresh = roster.querySelector(`[data-card-lock="${row.key}"]`);
            if (fresh) {
              fresh.dataset.snap = "true";
              setTimeout(() => { delete fresh.dataset.snap; }, 280);
              requestArcadeFx(fresh, res.locked ? "snap" : "unsnap");
            }
          });
          tools.append(lockBtn);
        }

        const renameBtn = element("button", "cm-vs2-action cm-vs2-result__icon-btn cm-vs2-result__rename-btn");
        renameBtn.type = "button";
        if (catches > 1) {
          renameBtn.dataset.nameKey = row.key;
          renameBtn.setAttribute("aria-pressed", row.selected ? "true" : "false");
        }
        renameBtn.dataset.cardAction = "rename";
        renameBtn.setAttribute("aria-label", `${uiText("NAME THIS ONE")} ${row.displayName}`);
        renameBtn.title = uiText("NAME THIS ONE");
        renameBtn.disabled = Boolean(next.pendingRelease);
        renameBtn.textContent = uiText(catches > 1 ? (row.selected ? "NAMING" : "NAME THIS ONE") : "HUNT_RESULT_RENAME_OPEN");
        renameBtn.append(makeIcon(ICON_PEN, "cm-vs2-result__pen-icon"));
        renameBtn.addEventListener("click", () => {
          commitName();
          if (catches > 1) {
            renamingOpen = true;
            body.dataset.renaming = "true";
            source.intents.selectHuntResultEntry(row.id);
          } else {
            renamingOpen = !renamingOpen;
            body.dataset.renaming = renamingOpen ? "true" : "false";
          }
          if (renamingOpen) nameInput.focus?.({ preventScroll: false });
        });
        tools.append(renameBtn);
        line.append(tools);
      }

      roster.append(line);
    }

    choicesList.replaceChildren();
    promptActions.replaceChildren();
    const locked = Boolean(next.pendingRelease || next.pendingFusion);
    if (locked) picker = null;
    releasePrompt.hidden = !locked && !picker;
    body.hidden = footer.hidden = !releasePrompt.hidden;
    releasePrompt.setAttribute("aria-label", uiText(next.pendingFusion || picker === "fusion" || picker === "workbench" ? "FUSE" : "RELEASE"));
    home.disabled = huntAgain.disabled = fuseMenu.disabled = releaseMenu.disabled = autoFuseBtn.disabled = locked || Boolean(picker);

    if (picker === "workbench") {
      renderWorkbench(next, allRows);
    } else if (picker === "fusion" || picker === "release") {
      delete releasePrompt.dataset.kind;
      const fusion = picker === "fusion";
      const choices = (next.rows ?? []).filter((row) => !fusion || row.kind === "CARD");
      choicesList.append(element("p", "", fusion ? "選擇本次捕獲的融合素材" : "選擇要放生的夥伴"));
      if (fusion && !choices.some((row) => row.canFuse)) choicesList.append(element("p", "", "目前沒有可接受素材的牧場夥伴"));
      for (const row of choices) {
        const allowed = fusion ? row.canFuse : (row.canRelease && !row.locked);
        const identity = [uiText(row.kind === "CARD" ? "MEMORY CARD" : "HOME"), row.displayName, row.grade, row.selected ? uiText("NAMING") : null].filter(Boolean).join(" · ");
        const blockedLabel = row.locked ? uiText("FUSION_LOCKED")
          : !fusion && (row.releaseRefusal === "LAST_PARTNER_STAYS" || row.isLastPartner) ? syncText("fusion.releaseLast")
          : !fusion && row.isFirstPartner ? uiText("FIRST_PARTNER_STAYS")
          : uiText(fusion ? "無合法受體" : "已保留為融合受體");
        const select = element("button", "cm-vs2-action", identity + (allowed ? "" : " · " + blockedLabel), false);
        select.type = "button";
        select.disabled = !allowed;
        select.dataset[fusion ? "fuseKey" : "releaseKey"] = row.key;
        select.addEventListener("click", () => {
          select.disabled = true; picker = null; selectedBase = null;
          if (fusion) source.intents.requestHuntResultFusion(row.key);
          else source.intents.requestHuntResultRelease(row.key);
          const latest = source.getFrame();
          if (!latest.huntResult?.pendingFusion && !latest.huntResult?.pendingRelease) {
            choiceError = fusion ? "無合法受體" : "已保留為融合受體";
            render(latest);
          }
        });
        choicesList.append(select);
      }
      const close = element("button", "cm-vs2-action", "CANCEL");
      close.type = "button";
      close.addEventListener("click", () => { picker = null; render(frameForRender); });
      promptActions.append(close);
    }

    if (next.pendingFusion) {
      const fusion = next.pendingFusion;
      releasePrompt.dataset.kind = "fusion";
      choicesList.append(element("p", "cm-vs2-result__fusion-title", [uiText("FUSE"), fusion.row.displayName, fusion.row.grade].filter(Boolean).join(" · "), false));
      if (!fusion.bases.some((base) => base.preview)) choicesList.append(element("p", "", "目前沒有可接受素材的牧場夥伴"));
      for (const warning of fusion.warnings) {
        const note = element("p", "cm-vs2-result__fusion-warning", "", false);
        note.textContent = warning.kind === "LEVEL" ? uiText("FUSION_LOSE_LEVEL", { level: warning.level })
          : uiText(warning.kind === "BURST" ? "FUSION_LOSE_BURST" : "FUSION_LOSE_BLOODLINE");
        choicesList.append(note);
      }
      for (const base of fusion.bases) {
        const pick = element("button", "cm-vs2-action cm-vs2-result__fusion-base", "", false);
        pick.type = "button";
        pick.dataset.fusionBase = base.instanceId;
        pick.setAttribute("aria-pressed", String(selectedBase === base.instanceId));
        const name = element("span", "cm-vs2-result__fusion-name", base.displayName, false);
        const gain = element("span", "cm-vs2-result__fusion-preview", "", false);
        const preview = base.preview;
        const powerBefore = preview ? (preview.arenaPowerPercent?.before ?? syncArenaPowerPercent(preview.before.level, preview.before.star, preview.before.starPoints)) : 0;
        const powerAfter = preview ? (preview.arenaPowerPercent?.after ?? syncArenaPowerPercent(preview.after.level, preview.after.star, preview.after.starPoints)) : 0;
        const power = preview && powerAfter > powerBefore
          ? " · " + uiText("FUSION_POWER_DELTA", { before: fmtPct(powerBefore), after: fmtPct(powerAfter) }) : "";
        const vitalBefore = preview ? (preview.vitalPercent?.before ?? syncVitalPercent(preview.before.level, preview.before.star, preview.before.starPoints)) : 0;
        const vitalAfter = preview ? (preview.vitalPercent?.after ?? syncVitalPercent(preview.after.level, preview.after.star, preview.after.starPoints)) : 0;
        const vital = preview && vitalAfter > vitalBefore
          ? " · " + uiText("FUSION_COMBAT_VITAL", { before: fmtPct(vitalBefore), after: fmtPct(vitalAfter) }) : "";
        gain.textContent = preview
          ? `Lv.${preview.before.level} → Lv.${preview.after.level} · +${preview.amount.toLocaleString("en-US")} EXP${power}${vital}${base.line < 1 ? ` · ×${base.line}` : ""}${preview.stars?.gained > 0 ? " · " + uiText("FUSION_STAR_UP", { before: preview.stars.before.star, after: preview.stars.after.star }) : preview.stars?.points > 0 && preview.stars.after.need > 0 ? " · " + uiText("STAR_METER", { points: preview.stars.after.points, need: preview.stars.after.need }) : ""}${preview.inherit?.length ? " · " + uiText("FUSION_INHERIT", { n: preview.inherit.length }) : ""}`
          : "";
        pick.append(name, gain);
        pick.disabled = !preview;
        pick.addEventListener("click", () => { selectedBase = base.instanceId; render(frameForRender); });
        choicesList.append(pick);
      }
      const recipient = fusion.bases.find((base) => base.instanceId === selectedBase && base.preview);
      if (recipient) {
        const fodder = [fusion.row.displayName, fusion.row.grade].filter(Boolean).join(" · ");
        const confirm = element("button", "cm-vs2-action cm-vs2-action--primary", uiText("確認融合：保留 {base}，消耗 {fodder}", { base: recipient.displayName, fodder }), false);
        confirm.type = "button";
        confirm.addEventListener("click", () => {
          if (confirm.disabled || frameForRender.huntResult?.pendingFusion?.row.key !== fusion.row.key) return;
          confirm.disabled = true;
          selectedBase = null;
          source.intents.confirmHuntResultFusion(recipient.instanceId, fusion.row.key);
          if (source.getFrame().huntResult?.pendingFusion?.row.key === fusion.row.key) {
            choiceError = "無合法受體";
            source.intents.cancelHuntResultFusion();
          }
        });
        promptActions.append(confirm);
      }
      const cancel = element("button", "cm-vs2-action", "CANCEL");
      cancel.type = "button";
      cancel.addEventListener("click", () => source.intents.cancelHuntResultFusion());
      promptActions.append(cancel);
    } else if (picker !== "workbench") {
      delete releasePrompt.dataset.kind;
    }

    if (next.pendingRelease) {
      const releaseRow = next.pendingRelease;
      const identity = [uiText(releaseRow.kind === "CARD" ? "MEMORY CARD" : "HOME"), releaseRow.displayName, releaseRow.grade].filter(Boolean).join(" · ");
      choicesList.append(element("p", "", "Release " + identity + "?"));
      const cancel = element("button", "cm-vs2-action", "CANCEL");
      const confirm = element("button", "cm-vs2-action", "CONFIRM RELEASE");
      cancel.type = confirm.type = "button";
      cancel.addEventListener("click", () => source.intents.cancelHuntResultRelease());
      confirm.addEventListener("click", () => {
        if (confirm.disabled || frameForRender.huntResult?.pendingRelease?.key !== releaseRow.key) return;
        confirm.disabled = true;
        source.intents.confirmHuntResultRelease();
      });
      promptActions.append(cancel, confirm);
    }
  }

  render(frame);
  motion.deal(roster.children, { delay: 80, step: 45 });
  const reveal = playReveal({ root: shell, kind: "hunt-reward", cue: block.speciesId ? "reward" : null });
  return Object.freeze({
    render,
    dispose() {
      motion.dispose();
      clearPortraits();
      catchBody?.dispose();
      reveal.dispose();
      root.replaceChildren();
      root.className = "";
      delete root.dataset.uiAuthority;
      delete root.dataset.presentationMode;
      delete root.dataset.screen;
    }
  });
}
