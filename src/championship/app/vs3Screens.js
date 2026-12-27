import { speciesNameForId, personalityName, specialSkillName } from "../text/zhHant.js";
import { uiText } from "../text/uiText.js";
import { appendOriginalCaptureFrame } from '../presentation/originalCaptureFrameArt.js';
// VS3 -- Hunt Result presentation.
//
// Consumes only the injected Gate/Hunt presentation source. Collection has
// already inserted a record into the card; this screen edits its name and
// requests the existing app's result-to-Home save transaction.

import { PRODUCT_GIVEN_NAME_MAX_LENGTH } from "./championshipRaisingProduction.js";
import { VS2_UI_AUTHORITY, VS2_PRESENTATION_MODES, developerPresentation } from "./vs2PresentationAuthority.js";
import { playReveal } from "../presentation/ceremony/ceremonyRunner.js";
import { createActionPortrait } from "../presentation/juicy/actionPortrait.js";
import { syncVitalPercent, syncArenaPowerPercent } from "../contracts/productSyncLevel.js";
import { menuEntryGlyph } from "./ui/menuEntryGlyphs.js";

const RESULT_TITLE = "HUNT RESULT";
const RESULT_OUTCOME = "BROUGHT HOME";

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = uiText(text);
  return node;
}

function presentationMode() {
  return developerPresentation() ? VS2_PRESENTATION_MODES.DEVELOPER : VS2_PRESENTATION_MODES.PLAYER;
}

/**
 * Owner QA, 2026-09-12: "原作結束狩獵會看得到抓到的數碼獸的外觀". This screen
 * showed the species name and nothing else, so you could not see what you had
 * caught. `hudArt` is the same registered portrait bank the Raising home and
 * the battle result already draw from, which keeps one art language rather
 * than introducing a second source for the same creature.
 */
export function createHuntResultView({ root, source, hudArt = null, onAfterConfirm = null }) {
  const frame = source.getFrame();
  const block = frame.huntResult;
  if (!block) throw new Error("CHAMPIONSHIP_HUNT_RESULT_NOT_ACTIVE");
  const mode = presentationMode();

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
  // The name carries the identity for a reader; the portrait is decoration
  // beside it, so it stays out of the accessibility tree rather than repeating
  // the species that is already announced below it.
  portrait.setAttribute("aria-hidden", "true");
  const species = element("p", "cm-vs2-result__species", speciesNameForId(block.speciesId, block.speciesLabel || block.displayName));

  // The Raising home draws this bank at its native scale beside a stat block,
  // where it is an identifier. Here it is the answer to "what did I catch",
  // and at native scale on a phone it reads as an icon rather than a reveal.
  // Doubling keeps the same art and the same pixel grid.
  const PORTRAIT_DISPLAY_SCALE = 2;

  // A missing or unregistered portrait hides the image rather than leaving a
  // broken one: the screen still has to name and rename the catch.
  // Owner 2026-11-12: the catch stands as itself, in its idle animation, not as a Database illustration.
  // 2026-11-17: the body used to be created before the portrait sat in its
  // card, so it was never inserted and the card stayed empty (the "blank"
  // result). It now always lands beside the portrait, and a partner without a
  // motion set falls back to its registered portrait instead of nothing.
  // OLD_ART_LEAKS_20261211: the registered portrait is the retired October HUD cell. It used to show
  // while the chibi body loaded (a flash of old art on every result) and stayed when the load failed.
  // Now it is only prepared hidden, and shown only for a species that has no chibi set at all.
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
    const body = createActionPortrait({ species: speciesId, width: 120, height: 104, className: "cm-vs2-catch__body", lazy: false });
    catchBody = body;
    // No motion set: nothing was started or attached, so there is nothing to release.
    if (body.element.dataset.state === "none") { catchBody = null; showStillPortrait(speciesId); return; }
    portrait.after(body.element);
    void body.ready.then((shown) => { if(shown && catchBody===body) portrait.hidden=true;
      if (!shown && catchBody === body) { body.dispose(); catchBody = null; portrait.hidden = true; } });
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
  const portraitCard = element('div', 'cm-vs2-result__portrait-card');
  // Ceremony (2026-10-15): rays behind the catch and one light sweep across
  // the card; decoration only, so both stay out of the accessibility tree.
  const rays = element('span', 'cm-cer-rays');
  const sweep = element('span', 'cm-cer-sweep');
  rays.setAttribute('aria-hidden', 'true');
  sweep.setAttribute('aria-hidden', 'true');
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

  // HUNT_RESULT_UX_20261227: Top Harvest Summary Plate (Cyber Pop paper card + borderless pastel stats + safe 1-click auto-fuse).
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
    if (iconSrc) {
      const icon = document.createElement("img");
      icon.className = "cm-vs2-result__stat-icon";
      icon.src = iconSrc;
      icon.alt = "";
      icon.setAttribute("aria-hidden", "true");
      valRow.append(icon);
    }
    const val = element("strong", "cm-vs2-result__stat-val", "0");
    valRow.append(val);
    tile.append(label, valRow);
    return { tile, val };
  };
  const statCatches = makeStatTile("HUNT_RESULT_STAT_CATCHES", null);
  const statBits = makeStatTile("HUNT_RESULT_STAT_BITS", "assets/production/public-media-clean-20261017/currency-hud-r1/bits-24.png");
  const statExp = makeStatTile("HUNT_RESULT_STAT_TAMER_EXP", "assets/production/ui/tamer-emblems-r1/exp-crystal_96.webp");
  harvestStats.append(statCatches.tile, statBits.tile, statExp.tile);

  const capMeter = element("div", "cm-vs2-result__cap-meter");
  const capTrack = element("span", "cm-vs2-result__cap-track");
  capTrack.setAttribute("aria-hidden", "true");
  const capFill = element("i", "cm-vs2-result__cap-fill");
  capTrack.append(capFill);
  const capOver = element("p", "cm-vs2-result__cap-over", "HUNT_RESULT_RANCH_OVER");
  capOver.hidden = true;
  capMeter.append(capTrack, capOver);

  const autoFuseWrap = element("div", "cm-vs2-result__auto-fuse-wrap");
  autoFuseWrap.hidden = true;
  const autoFuseBtn = element("button", "cm-vs2-action cm-vs2-action--primary cm-vs2-result__auto-fuse");
  autoFuseBtn.type = "button";
  autoFuseBtn.dataset.autoFuseSafe = "true";
  const autoFuseNote = element("p", "cm-vs2-result__auto-fuse-note", "HUNT_RESULT_AUTO_FUSE_NOTE");
  autoFuseWrap.append(autoFuseBtn, autoFuseNote);
  harvest.append(harvestHead, harvestStats, capMeter, autoFuseWrap);

  let renamingOpen = false;
  let homeSectionUserToggle = null;
  body.dataset.renaming = "false";
  body.append(harvest, portraitCard, species, nameField, namingHint, renameClose);
  if (mode === VS2_PRESENTATION_MODES.DEVELOPER) {
    body.append(element(
      "p",
      "cm-vs2-evidence",
      `${block.successAuthority}.`
    ));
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
  // 拾荒 (TAMER_TALENTS_T4_20261118): the basic supplement this hunt turned up, already in the bag.
  const scavenged = element("p", "cm-vs2-result__note cm-vs2-result__scavenged");
  scavenged.hidden = true;
  body.append(scavenged);
  const error = element("p", "cm-vs2-result__note");
  error.setAttribute("role", "alert");
  footer.append(error);
  const home = element("button", "cm-vs2-action cm-vs2-action--primary", "RETURN HOME");
  home.type = "button";
  home.setAttribute("aria-label", uiText("Return to Raising Home"));
  // Keep `home` first and `releaseMenu` last in DOM order for legacy tests & keyboard focus;
  // arcade.css lays out `huntAgain` + `home` on the primary top row and the 3 secondary keys below.
  const huntAgain = element("button", "cm-vs2-action cm-vs2-action--hunt-again");
  huntAgain.type = "button";
  huntAgain.dataset.loopAction = "hunt";
  const huntGlyph = menuEntryGlyph(document, "hunt");
  const huntAgainLabel = element("span", "cm-vs2-action__label", "HUNT_RESULT_HUNT_AGAIN");
  if (huntGlyph) huntAgain.append(huntGlyph, huntAgainLabel);
  else huntAgain.append(huntAgainLabel);
  footer.append(home, huntAgain);
  const goBattle = element("button", "cm-vs2-action cm-vs2-action--jump", "LOOP_GO_BATTLE");
  goBattle.type = "button";
  goBattle.dataset.loopAction = "battle";
  const fuseMenu = element("button", "cm-vs2-action cm-vs2-action--secondary", "FUSE");
  const releaseMenu = element("button", "cm-vs2-action cm-vs2-action--secondary", "RELEASE");
  footer.append(goBattle, fuseMenu, releaseMenu);
  let picker=null, detail=null, selectedBase=null;
  let choiceError = "";
  for(const [button,kind] of [[fuseMenu,"fusion"],[releaseMenu,"release"]]){
    button.type="button";
    button.addEventListener("click",()=>{
      commitName();
      nameInput.blur?.();
      picker=kind; detail=null; selectedBase=null; choiceError="";
      render(frameForRender);
    });
  }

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
  goBattle?.addEventListener("click", () => confirmAndJump("battle"));
  autoFuseBtn.addEventListener("click", () => {
    if (autoFuseBtn.disabled) return;
    commitName();
    nameInput.blur?.();
    choiceError = "";
    if (typeof source.intents.autoFuseSafeHuntCatches === "function") {
      source.intents.autoFuseSafeHuntCatches();
      return;
    }
    const safeRows = (frameForRender?.huntResult?.rows ?? []).filter((row) => row.kind === "CARD" && row.safeAutoFuse && row.quickFuseBase?.instanceId);
    for (const row of safeRows) {
      source.intents.requestHuntResultFusion?.(row.key);
      source.intents.confirmHuntResultFusion?.(row.quickFuseBase.instanceId, row.key);
    }
  });

  const rowPortraits=[];
  function clearPortraits(){for(const item of rowPortraits.splice(0))item.dispose();}
  let frameForRender=frame;
  function render(nextFrame) {
    frameForRender=nextFrame;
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
    capacity.textContent=next.ranchCapacity ? uiText("牧場收納：已用 {used} / 最大 {max} G",next.ranchCapacity) : "";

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

    const safeRows = cardRows.filter((row) => row.safeAutoFuse && row.quickFuseBase?.instanceId);
    const safeExp = safeRows.reduce((sum, row) => sum + (row.quickFuseBase?.expGain ?? 0), 0);
    autoFuseWrap.hidden = safeRows.length === 0;
    if (safeRows.length > 0) {
      autoFuseBtn.textContent = uiText("HUNT_RESULT_AUTO_FUSE", { count: safeRows.length, exp: safeExp.toLocaleString("en-US") });
    }

    clearPortraits();
    roster.replaceChildren();
    const hasHomeGain = homeRows.some((row) => Boolean(row.fusionGain));
    const homeOpen = homeSectionUserToggle ?? hasHomeGain;
    roster.dataset.homeOpen = homeOpen ? "true" : "false";
    // With more than one catch, each one on the card can take the name plate
    // (Owner report 2026-10-05: only the first catch could be named).
    captureFrame.setState(next.pendingRelease ? 'release-confirm'
      : catches > 1 && allRows.some(row => row.kind === 'CARD' && row.selected) ? 'selected' : 'default');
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
        const toggleLabel = element("span", "cm-vs2-result__home-toggle-label", uiText("HUNT_RESULT_HOME_TOGGLE", { count: homeRows.length }));
        const toggleChevron = element("span", "cm-vs2-result__home-toggle-chevron", homeOpen ? "▲" : "▼");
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
      if (row.fusionGain) line.dataset.hasGain = "true";
      line.style.setProperty("--row", String(Math.min(rowIndex, 6)));
      if (row.selected) line.dataset.selected = "true";
      const label = row.kind === "CARD"
        ? row.displayName
        : `${uiText("HOME")} — ${row.displayName}`;
      const thumbnail = element('span', 'cm-vs2-result__thumbnail');
      // The partner itself, held on its first idle cell (Owner 2026-11-12).
      if (row.speciesId) {
        const thumbSize = row.kind === "CARD" ? 52 : 40;
        const still=createActionPortrait({species:row.speciesId,width:thumbSize,height:thumbSize,still:true,snug:true,lazy:false});
        // OLD_ART_LEAKS_20261211: the October HUD cell stands in only for a species without a chibi set;
        // otherwise nothing old shows while the cell loads, and a failed load leaves the ◈ mark.
        const noMotion=still.element.dataset.state==="none";
        const image=noMotion?hudArt?.getPortrait?.(row.speciesId):null;
        const fallback=image?.src?element("img",""):element("span","cm-vs2-result__missing-portrait","◈");
        if(image?.src){
          fallback.alt="";
          fallback.addEventListener("error", () => {
            if (!fallback.hidden) fallback.replaceWith(element("span", "cm-vs2-result__missing-portrait", "◈"));
          }, {once: true});
          fallback.src=image.src;
        }
        fallback.hidden=!noMotion;
        thumbnail.append(fallback,still.element);
        void still.ready.then(shown=>{
          if(!shown) fallback.hidden=false;
        });
        rowPortraits.push(still);
      }
      line.append(thumbnail);
      const inspect=element("button","cm-vs2-action cm-vs2-result__inspect",label);
      inspect.type="button";
      inspect.setAttribute("aria-expanded", String(detail===row.key));
      inspect.addEventListener("click",()=>{
        detail=detail===row.key?null:row.key;
        render(frameForRender);
        const currentRow = [...roster.children].find((node) => node.dataset?.rowKey === row.key);
        currentRow?.querySelector(".cm-vs2-result__inspect")?.focus?.({preventScroll:true});
        if (detail === row.key) currentRow?.querySelector(".cm-vs2-result__detail")?.scrollIntoView?.({block:"nearest"});
      });
      line.dataset.rowKey = row.key;
      line.append(inspect);
      if(detail===row.key){
        line.append(element("p","cm-vs2-result__note cm-vs2-result__detail",[
          row.grade ? uiText("資質 {grade}",row) : uiText("資質未揭露"), row.stats ? [personalityName(row.stats.personalityIndex), uiText("HP {hp} · 攻 {atk} · 防 {def} · 智 {wis} · 速 {spd}",{hp:row.stats.maxHp,atk:row.stats.attack,def:row.stats.defense,wis:row.stats.wisdom,spd:row.stats.speed}),specialSkillName(row.stats.source12C),specialSkillName(row.stats.source130)].filter(Boolean).join(" · ") : uiText("性格與能力未揭露"), row.weightG==null?null:`${row.weightG} G`,row.level==null?null:`Lv.${row.level}`
        ].filter(Boolean).join(" · ")));
      }
      // Partner grade (LINE_FUSION_20261117): revealed here once caught; a partner with no grade shows "—".
      const grade = element("span", "cm-vs2-result__grade", "");
      grade.textContent = row.grade ?? "—";
      grade.dataset.grade = row.grade ?? "NONE";
      grade.title = uiText("PARTNER_GRADE");
      line.append(grade);
      const meta = element("div", "cm-vs2-result__meta");
      if (row.kind === "CARD" && row.isNewSpecies) {
        meta.append(element("span", "cm-vs2-result__new-tag", "HUNT_RESULT_NEW_SPECIES"));
      }
      // Wild instinct (AWAKENING_OVERDRIVE_20261109): a veteran elite or ancestral catch says so on its row.
      if (row.kind === "CARD" && (row.instinct === "ELITE" || row.instinct === "ANCESTOR")) {
        const badge = element("span", "cm-vs2-result__instinct", `WILD_INSTINCT_${row.instinct}`);
        badge.dataset.instinct = row.instinct;
        badge.title = uiText(`WILD_INSTINCT_${row.instinct}_NOTE`);
        meta.append(badge);
      }
      if (row.kind === "CARD") {
        const valueTag = element("span", "cm-vs2-result__value-tag", row.canFuse ? "HUNT_TAG_FUSABLE" : "HUNT_TAG_NEW_ROLE");
        valueTag.dataset.role = row.canFuse ? "fusable" : "new";
        meta.append(valueTag);
        if (Number.isFinite(row.weightG)) {
          meta.append(element("span", "cm-vs2-result__weight-tag", `${row.weightG} G`));
        }
        if (row.quickFuseBase) {
          const hint = element("span", "cm-vs2-result__quick-hint", uiText("HUNT_RESULT_QUICK_FUSE_HINT", {
            base: row.quickFuseBase.displayName,
            exp: (row.quickFuseBase.expGain ?? 0).toLocaleString("en-US")
          }));
          meta.append(hint);
        }
      }
      if (row.kind === "CARD") {
        const actions = element("div", "cm-vs2-result__card-actions");
        if (catches > 1) {
          const pick = element("button", "cm-vs2-action cm-vs2-result__pick", row.selected ? "NAMING" : "NAME THIS ONE");
          pick.type = "button";
          pick.dataset.nameKey = row.key;
          pick.setAttribute("aria-pressed", row.selected ? "true" : "false");
          pick.setAttribute("aria-label", `${uiText("NAME THIS ONE")} ${row.displayName}`);
          pick.disabled = Boolean(next.pendingRelease);
          pick.addEventListener("click", () => {
            // Keep what was typed for the current catch before switching.
            commitName();
            renamingOpen = true;
            body.dataset.renaming = "true";
            source.intents.selectHuntResultEntry(row.id);
            nameInput.focus?.({ preventScroll: false });
          });
          actions.append(pick);
        } else {
          const renameBtn = element("button", "cm-vs2-action cm-vs2-result__rename-btn", "HUNT_RESULT_RENAME_OPEN");
          renameBtn.type = "button";
          renameBtn.dataset.cardAction = "rename";
          renameBtn.disabled = Boolean(next.pendingRelease);
          renameBtn.addEventListener("click", () => {
            renamingOpen = !renamingOpen;
            body.dataset.renaming = renamingOpen ? "true" : "false";
            if (renamingOpen) nameInput.focus?.({ preventScroll: false });
          });
          actions.append(renameBtn);
        }
        if (row.canFuse) {
          const directFuse = element("button", "cm-vs2-action cm-vs2-action--primary cm-vs2-result__card-fuse", "HUNT_RESULT_DIRECT_FUSE");
          directFuse.type = "button";
          directFuse.dataset.cardAction = "fuse";
          directFuse.disabled = Boolean(next.pendingRelease || next.pendingFusion);
          directFuse.addEventListener("click", () => {
            commitName();
            nameInput.blur?.();
            picker = null; detail = null; selectedBase = null; choiceError = "";
            source.intents.requestHuntResultFusion?.(row.key);
          });
          actions.append(directFuse);
        }
        if (row.canRelease) {
          const directRelease = element("button", "cm-vs2-action cm-vs2-result__card-release", "HUNT_RESULT_DIRECT_RELEASE");
          directRelease.type = "button";
          directRelease.dataset.cardAction = "release";
          directRelease.disabled = Boolean(next.pendingRelease || next.pendingFusion);
          directRelease.addEventListener("click", () => {
            commitName();
            nameInput.blur?.();
            picker = null; detail = null; selectedBase = null; choiceError = "";
            source.intents.requestHuntResultRelease?.(row.key);
          });
          actions.append(directRelease);
        }
        meta.append(actions);
      }
      if (row.fusionGain) {
        const gain = element("span", "cm-vs2-result__fusion-gain", "");
        gain.textContent = `+${row.fusionGain.amount.toLocaleString("en-US")} EXP`;
        gain.title = `Lv.${row.fusionGain.before.level} → Lv.${row.fusionGain.after.level}`;
        meta.append(gain);
      }
      if (meta.children.length) line.append(meta);
      roster.append(line);
    }
    choicesList.replaceChildren();
    promptActions.replaceChildren();
    const locked = Boolean(next.pendingRelease || next.pendingFusion);
    if(locked)picker=null;
    releasePrompt.hidden = !locked && !picker;
    body.hidden = footer.hidden = !releasePrompt.hidden;
    releasePrompt.setAttribute("aria-label", uiText(next.pendingFusion || picker === "fusion" ? "FUSE" : "RELEASE"));
    home.disabled = huntAgain.disabled = goBattle.disabled = fuseMenu.disabled = releaseMenu.disabled = autoFuseBtn.disabled = locked || Boolean(picker);
    if(picker){
      const fusion=picker==="fusion";
      const choices=(next.rows??[]).filter(row=>!fusion||row.kind==="CARD");
      choicesList.append(element("p","",fusion?"選擇本次捕獲的融合素材":"選擇要放生的夥伴"));
      if(fusion&&!choices.some(row=>row.canFuse)) choicesList.append(element("p","","目前沒有可接受素材的牧場夥伴"));
      for(const row of choices){
        const allowed=fusion?row.canFuse:row.canRelease;
        const identity = [uiText(row.kind==="CARD"?"MEMORY CARD":"HOME"), row.displayName, row.grade, row.selected ? uiText("NAMING") : null].filter(Boolean).join(" · ");
        const select=element("button","cm-vs2-action",identity + (allowed?"":" · " + uiText(fusion?"無合法受體":"已保留為融合受體")));
        select.type="button";
        select.disabled=!allowed;
        select.dataset[fusion?"fuseKey":"releaseKey"]=row.key;
        select.addEventListener("click",()=>{
          select.disabled=true; picker=null; selectedBase=null;
          if(fusion)source.intents.requestHuntResultFusion(row.key);
          else source.intents.requestHuntResultRelease(row.key);
          const latest=source.getFrame();
          if(!latest.huntResult?.pendingFusion && !latest.huntResult?.pendingRelease) {
            choiceError = fusion ? "無合法受體" : "已保留為融合受體";
            render(latest);
          }
        });
        choicesList.append(select);
      }
      const close=element("button","cm-vs2-action","CANCEL");
      close.type="button";
      close.addEventListener("click",()=>{picker=null;render(frameForRender);});
      promptActions.append(close);
    }
    if (next.pendingFusion) {
      // Pick the partner that takes the EXP; each choice shows what it gains. Numbers first, no sentences.
      const fusion = next.pendingFusion;
      releasePrompt.dataset.kind = "fusion";
      choicesList.append(element("p", "cm-vs2-result__fusion-title", [uiText("FUSE"),fusion.row.displayName,fusion.row.grade].filter(Boolean).join(" · ")));
      if (!fusion.bases.some(base=>base.preview)) choicesList.append(element("p","","目前沒有可接受素材的牧場夥伴"));
      for (const warning of fusion.warnings) {
        const note = element("p", "cm-vs2-result__fusion-warning", "");
        note.textContent = warning.kind === "LEVEL" ? uiText("FUSION_LOSE_LEVEL", { level: warning.level })
          : uiText(warning.kind === "BURST" ? "FUSION_LOSE_BURST" : "FUSION_LOSE_BLOODLINE");
        choicesList.append(note);
      }
      for (const base of fusion.bases) {
        const pick = element("button", "cm-vs2-action cm-vs2-result__fusion-base", "");
        pick.type = "button";
        pick.dataset.fusionBase = base.instanceId;
        pick.setAttribute("aria-pressed", String(selectedBase === base.instanceId));
        const name = element("span", "cm-vs2-result__fusion-name", ""), gain = element("span", "cm-vs2-result__fusion-preview", "");
        name.textContent = base.displayName;
        const preview = base.preview;
        const fmtPct = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
        const powerBefore = preview ? (preview.arenaPowerPercent?.before ?? syncArenaPowerPercent(preview.before.level, preview.before.star, preview.before.starPoints)) : 0;
        const powerAfter = preview ? (preview.arenaPowerPercent?.after ?? syncArenaPowerPercent(preview.after.level, preview.after.star, preview.after.starPoints)) : 0;
        const power = preview && powerAfter > powerBefore
          ? " · " + uiText("FUSION_POWER_DELTA", { before: fmtPct(powerBefore), after: fmtPct(powerAfter) })
          : "";
        const vitalBefore = preview ? (preview.vitalPercent?.before ?? syncVitalPercent(preview.before.level, preview.before.star, preview.before.starPoints)) : 0;
        const vitalAfter = preview ? (preview.vitalPercent?.after ?? syncVitalPercent(preview.after.level, preview.after.star, preview.after.starPoints)) : 0;
        const vital = preview && vitalAfter > vitalBefore
          ? " · " + uiText("FUSION_COMBAT_VITAL", { before: fmtPct(vitalBefore), after: fmtPct(vitalAfter) })
          : "";
        gain.textContent = preview
          ? `Lv.${preview.before.level} → Lv.${preview.after.level} · +${preview.amount.toLocaleString("en-US")} EXP${power}${vital}${base.line < 1 ? " · ×0.6" : ""}${preview.stars?.gained > 0 ? " · " + uiText("FUSION_STAR_UP", { before: preview.stars.before.star, after: preview.stars.after.star }) : preview.stars?.points > 0 && preview.stars.after.need > 0 ? " · " + uiText("STAR_METER", { points: preview.stars.after.points, need: preview.stars.after.need }) : ""}${preview.inherit?.length ? " · " + uiText("FUSION_INHERIT", { n: preview.inherit.length }) : ""}`
          : "";
        pick.append(name, gain);
        pick.disabled = !preview;
        pick.addEventListener("click", () => {selectedBase=base.instanceId;render(frameForRender);});
        choicesList.append(pick);
      }
      const recipient=fusion.bases.find(base=>base.instanceId===selectedBase && base.preview);
      if(recipient){
        const fodder=[fusion.row.displayName, fusion.row.grade].filter(Boolean).join(" · ");
        const confirm=element("button","cm-vs2-action cm-vs2-action--primary",uiText("確認融合：保留 {base}，消耗 {fodder}",{base:recipient.displayName,fodder}));
        confirm.type="button";
        confirm.addEventListener("click",()=>{
          if(confirm.disabled || frameForRender.huntResult?.pendingFusion?.row.key !== fusion.row.key) return;
          confirm.disabled=true;
          selectedBase=null;
          source.intents.confirmHuntResultFusion(recipient.instanceId, fusion.row.key);
          if(source.getFrame().huntResult?.pendingFusion?.row.key === fusion.row.key) {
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
    } else delete releasePrompt.dataset.kind;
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
  // The reward reveal: the card drops in, the name and the roster follow.
  // The catch is already on the card and the save is untouched; a tap lands
  // the final layout at once.
  const reveal = playReveal({ root: shell, kind: "hunt-reward", cue: block.speciesId ? "reward" : null });
  return Object.freeze({
    render,
    dispose() {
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
