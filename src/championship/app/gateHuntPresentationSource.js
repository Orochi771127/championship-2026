import { createHuntViewportBinding, getHuntPresentationRequest, panHuntPresentationCamera } from "../hunt/huntPresentationBinding.js";
// VS2 Gate/Hunt presentation boundary.
//
// The only runtime seam VS2 presentation consumes, published ahead of the
// implementation as
// docs/contracts/championship/VS2_GATE_HUNT_RUNTIME_PRESENTATION_CONTRACT.json.
//
// It projects the standalone application's expedition state into small immutable
// frames and routes the named intents back. It owns no gameplay state, save
// state, router, renderer or clock.
//
// TWO CADENCES, ONE AUTHORITY
// ---------------------------
// `getFrame()` publishes on DISCRETE change: a screen change, a selection, a
// save. Field motion is continuous, and republishing a frame sixty times a
// second would drag every DOM observer along with it, so the field renderer
// instead reads `field.getView()` each tick. Both read the same runtime; neither
// holds a second copy of it.

import { huntViewportTransform, huntViewportToWorld } from "../hunt/huntFieldCoordinates.js";
import presentation from "../../../docs/contracts/championship/raising-home-presentation.v1.json" with { type: "json" };
import toolbarContract from "../../../docs/contracts/championship/CHAMPIONSHIP_TOOLBAR_CONTRACT.v1.json" with { type: "json" };
import { CHAMPIONSHIP_SCREENS } from "./championshipScreenStack.js";
import { huntGateThumbnail, huntTargetReadout, huntPluginReadout } from "../presentation/huntMobileReadouts.js";
import { localizeSpeciesCodes, raisingDisplayName, shopItemName, speciesNameForId } from "../text/zhHant.js";
import { getHuntCatalogItem } from "../hunt/loadout/huntEquipmentCatalog.js";
import { gachaChipEffectLines, getGachaChip } from "../gacha/cyberGacha.js";

export const GATE_HUNT_PRESENTATION_CONTRACT_VERSION = "VS2_GATE_HUNT_RUNTIME_PRESENTATION_CONTRACT/v1";

const SAVE_PHASES = new Set(["DIRTY", "SAVED", "RESTORED", "RECOVERED", "CLEAN", "SAVE_FAILED"]);

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value)) deepFreeze(item);
  }
  return value;
}

function speciesKey(resident) {
  if (typeof resident?.speciesId === "string" && resident.speciesId.length > 0) return resident.speciesId;
  return String(resident?.residentId ?? "").replace(/^resident:/, "");
}

function spriteProjection(key) {
  const idle = presentation.idle.species[key];
  const portrait = presentation.portrait.species[key];
  if (!idle || !portrait) throw new Error(`CHAMPIONSHIP_PRESENTATION_ASSET_CONTRACT_MISSING: ${key}`);
  return { idle: { ...idle }, portrait };
}

/**
 * The Hunt toolbar shell.
 *
 * Mode 2 and the ui/hunt_set asset family are ROM_VERIFIED (OVL0 @0x0211A138,
 * MOV R1,#2). Everything inside a slot is not, so every slot ships exactly as it
 * does in Raising: neutral, disabled, carrying its raw id and nothing else.
 */
function huntToolbarProjection() {
  const geometry = toolbarContract.slotFrameGeometry;
  if (toolbarContract.toolbar.slotCount.value !== 8 || geometry.slots.length !== 8) {
    throw new Error("CHAMPIONSHIP_TOOLBAR_CONTRACT_DRIFT");
  }
  return {
    slotCount: { value: 8, evidence: "ROM_VERIFIED" },
    mode: { value: 2, context: "HUNT", evidence: "ROM_VERIFIED" },
    assetFamily: { value: "ui/hunt_set", evidence: "ROM_VERIFIED" },
    slots: geometry.slots.map((entry) => ({
      slot: entry.slot,
      buttonNode: `button${entry.slot}`,
      frame: {
        x: entry.x,
        y: entry.y,
        cell: entry.cell,
        labelAnchorX: entry.labelAnchorX,
        labelAnchorY: entry.labelAnchorY
      },
      submenuCapacity: { value: 8, evidence: "ROM_VERIFIED" },
      submenuEntries: { value: [], evidence: "UNKNOWN_REQUIRES_TRACE" },
      commandId: { value: null, evidence: "UNKNOWN_REQUIRES_TRACE" },
      iconCell: { value: null, evidence: "UNKNOWN_REQUIRES_TRACE" },
      label: { value: null, evidence: "UNKNOWN_REQUIRES_TRACE" },
      state: "UNBOUND_PLACEHOLDER"
    })),
    presentationRule: "Render RAW_SLOT_0 through RAW_SLOT_7 in ROM order as neutral disabled placeholders."
  };
}

const HUNT_TOOLBAR_FRAME = deepFreeze(huntToolbarProjection());

function assertApplication(app) {
  const methods = [
    "getScreen", "getGates", "getSelectedGateId", "getConfirmedGate",
    "getHuntRuntime", "getHuntLoadout", "getHuntResult", "getShopFrame", "getDatabaseFrame", "getGateAdmission",
    "getCageEditFrame",
    "openGate", "openShop", "openDatabase", "openCageEdit", "selectGate", "confirmGate",
    "selectHuntEquipment", "fitHuntPlugin", "selectHuntMemoryCard",
    "beginHunt", "exitHunt", "leaveScreen", "buyShopItem", "subscribeShop",
    "selectDatabaseSpecies", "renameDatabaseInstance",
    "selectCageModule", "placeCageAt", "removeCagePlacement", "moveCagePlacement", "confirmCageEdit",
    "setTamerRank",
    "beginEnclosureStroke", "extendEnclosureStroke", "endEnclosureStroke", "confirmHuntResult",
    "setHuntResultName", "abortEnclosureStroke",
    "getSnapshot", "getRaisingState", "save"
  ];
  if (!app || methods.some((method) => typeof app[method] !== "function")) {
    throw new TypeError("VS2 requires an open Championship standalone application");
  }
  if (typeof app.savePort?.getStatus !== "function" || typeof app.savePort?.subscribe !== "function") {
    throw new TypeError("VS2 requires the standalone save authority");
  }
}

/**
 * @param {object} app
 * @param {object} [options]
 * @param {(reason: string) => void} [options.onCommitted] told after an
 *   operation the player would expect to be kept -- a purchase, a confirmed
 *   cage layout, a Database rename -- so the app can autosave. Presentation
 *   wiring only: the source still writes nothing itself.
 */
export function createGateHuntPresentationSource(app, { onCommitted = null, getHuntViewportLayout = null, buyFounderPack = null, buyLandPack = null } = {}) {
  assertApplication(app);
  const huntViewportBinding = createHuntViewportBinding(getHuntViewportLayout);
  const committed = (reason) => { try { onCommitted?.(reason); } catch { /* an observer must not break the intent */ } };
  const listeners = new Set();
  let frameRevision = 0;
  let currentFrame = null;
  let screenUnsubscribe = null;
  let saveUnsubscribe = null;
  let shopUnsubscribe = null;

  function saveBlock() {
    const status = app.savePort.getStatus();
    return {
      phase: SAVE_PHASES.has(status.phase) ? status.phase : "CLEAN",
      savedAt: typeof status.savedAt === "string" ? status.savedAt : null,
      canRetry: Boolean(status.canRetry)
    };
  }

  const tutorial=()=>{const t=app.getInteractiveTutorial?.();return t&&!t.finished?t:null;};
  let tutorialGesture=null;
  function gateSelectBlock() {
    const selectedGateId = app.getSelectedGateId();
    const admission = app.getGateAdmission(selectedGateId);
    return {
      tutorial:Boolean(tutorial()),
      gates: app.getGates().map((gate) => ({
        gateId: gate.gateId,
        ordinal: gate.ordinal,
        romRecordIndex: gate.romRecordIndex,
        // The recovered node identity is canonical; the display string is a
        // presentation default a localization layer may replace.
        biomeId: gate.biomeId,
        identityEvidence: gate.identityEvidence,
        displayName: gate.tutorial ? "教學關卡" : gate.displayName,
        displayNameEvidence: gate.displayNameEvidence,
        codeString: gate.tutorial ? null : gate.codeString,
        entranceFeeBits: gate.entranceFeeBits,
        biomeOrdinal: gate.biomeOrdinal,
        state: gate.state,
        stateEvidence: gate.stateEvidence,
        unlockKind: gate.unlockKind,
        unlockParameter: gate.unlockParameter,
        selected: gate.gateId === selectedGateId,
        // HUNT_WEATHER_20261223: the sky over this map now; its own partner by name, never by number.
        weather: (() => {
          const sky = gate.tutorial ? null : app.getGateWeather?.(gate.biomeId) ?? null;
          return sky ? { id: sky.id, endsAtMs: sky.endsAtMs, elements: sky.elements,
            onlyName: sky.onlySpeciesIndex === null ? null : speciesNameForId(`species-${String(sky.onlySpeciesIndex).padStart(3, "0")}`) || null } : null;
        })(),
        habitat: (() => {
          if (gate.tutorial) return null;
          const raw = app.getGateHabitatSummary?.(gate.biomeId) ?? null;
          if (!raw) return null;
          // UX_POLISH_20261208: partners are named from their data (nickname, else species in the display
          // language); an older summary without the items still has its "SPECIES 097" codes replaced.
          const partnerNames = (items, codes) => Array.isArray(items)
            ? [...new Set(items.map((item) => raisingDisplayName(item)))]
            : [...new Set((codes ?? []).map((code) => localizeSpeciesCodes(code)))];
          const localize = (sp) => ({ ...sp, displayName: speciesNameForId(sp.speciesId) || sp.displayName,
            forPartners: partnerNames(sp.forPartnerItems, sp.forPartners) });
          return {
            ...raw,
            fusionMatches: raw.fusionMatches.map(localize),
            partnerTargets: partnerNames(raw.partnerTargetItems, raw.partnerTargets),
            sampleSpecies: raw.sampleSpecies.map(localize)
          };
        })(),
        // PLAY_FINDINGS_20261222: the lesson's own published field, so its first gate is a place and not a blank plate.
        art: { thumbnail: huntGateThumbnail(gate.tutorial?{originalFields:{dayFieldId:'field_hm00_01'}}:gate) }
      })),
      gateCount: { value: app.getGates().length, evidence: "ROM_VERIFIED" },
      selection: { gateId: selectedGateId },
      walletBits: app.getShopFrame()?.bits ?? null,
      admission,
      canConfirm: admission.canConfigure,
      affordances: {
        tapSelects: true,
        confirmRequiresSelection: true,
        note: "Pointer Events only; mouse and touch share one path."
      },
      presentationRule: "Gate availability follows the original initial/rank/battle unlock rule. Selection previews any Gate; a locked Gate cannot be confirmed. Fee is committed once when the configured expedition enters the field."
    };
  }

  /**
   * The Hunt Loadout surface.
   *
   * Read-only, and shaped by the recovered original: five equipment classes, four
   * plugin positions, quantities and durability carried from a Shop-owned
   * inventory, and the HUD capabilities the fitted plugins unlock.
   *
   * Companion selection is NOT here. It was the VS2 prototype, it is
   * DEVELOPER_PROTOTYPE_ONLY, and the Player Mode seam does not surface it.
   */
  function huntLoadoutBlock() {
    const gate = app.getConfirmedGate();
    const loadout = app.getHuntLoadout();
    if (!loadout) return null;
    const validation = loadout.validate();
    const admission = app.getGateAdmission(gate?.gateId);
    return {
      gate: gate === null ? null : { gateId: gate.gateId, ordinal: gate.ordinal, biomeId: gate.biomeId, displayName: gate.displayName },
      structure: {
        equipmentClasses: { value: 5, evidence: "ROM_VERIFIED" },
        pluginPositions: { value: 4, evidence: "ROM_VERIFIED" },
        positionModel: { value: loadout.positionModel, evidence: "PARTIAL_HL6_OPEN" }
      },
      availableEquipment: loadout.listAvailableEquipment(),
      selectedEquipment: loadout.getSelectedEquipment(),
      availablePlugins: loadout.listAvailablePlugins(),
      selectedPlugins: loadout.getSelectedPlugins(),
      memoryCard: loadout.getMemoryCard(),
      hudCapabilities: loadout.getHudCapabilities(),
      validation,
      confirmationState: loadout.getConfirmationState(),
      admission,
      canBegin: loadout.getConfirmationState().canConfirm && admission.canEnter,
      entryError: app.getHuntEntryError?.() ?? null,
      // Cyber Gachapon cartridges the player holds or has loaded for this hunt,
      // with their effect lines (uiText templates) for the view (2026-11-02).
      gachaCartridges: (app.getGachaTacticalSlots?.("HUNT") ?? []).map(slot => ({ ...slot, effectLines: gachaChipEffectLines(slot) })),
      presentationRule: "Render the five recovered equipment classes and four plugin positions. No original rule requires anything to be equipped. Show the recovered Gate fee and wallet from admission; disable start when admission fails. Do not invent an item effect, a carry limit, an item price, or a companion."
    };
  }

  function huntFieldBlock() {
    const runtime = app.getHuntRuntime();
    const gate = app.getConfirmedGate();
    if (!runtime) return null;
    const world = runtime.world;
    return {
      world: {
        widthTiles: { value: world.widthTiles, evidence: "VERIFIED_BINARY" },
        heightTiles: { value: world.heightTiles, evidence: "VERIFIED_BINARY" },
        tileSizePx: { value: world.tileSizePx, evidence: "PRODUCT_AUTHORED" },
        chunkSizeTiles: { value: world.chunkSizeTiles, evidence: "PRODUCT_AUTHORED" },
        worldWidthPx: world.worldWidthPx,
        worldHeightPx: world.worldHeightPx,
        preservationRule: "9:16 is the viewport, never the world. The logical grid stays hidden: no tile lines, no coordinate readout, no grid overlay."
      },
      hud: {
        target: huntTargetReadout(runtime, app.getHuntLoadout()?.getHudCapabilities()),
        plugins:huntPluginReadout(runtime,app.getHuntLoadout()?.getHudCapabilities()),
        time:app.getHuntTimeState?.() ?? null,
        // The cartridges this hunt started with, and the partner the rare lure called.
        gacha:{ boosts:(app.getHuntGachaBoosts?.() ?? []).map(getGachaChip).filter(Boolean)
          .map(chip => ({ id:chip.id, name:chip.name, shopRecordIndex:chip.shopRecordIndex })),
          rareLure:(lure => lure ? { speciesId:lure.speciesId, name:speciesNameForId(lure.speciesId) } : null)(app.getHuntRareLure?.()),
          // Owner 2026-11-10: a chrono cartridge from the bag can join the running hunt.
          chrono:app.getHuntChronoState?.() ?? null },
        gateName: gate?.tutorial ? "教學關卡" : gate?.displayName ?? null,
        // Presentation mood only (ambience colour, particles); never a rule.
        biomeId: gate?.tutorial ? null : gate?.biomeId ?? null,
        weather: app.getHuntSky?.()?.weather ?? null,
        actorName: runtime.getPlayer().displayName,
        // What the HUD may display is decided at loadout by the fitted plugins.
        // A readout with no plugin behind it stays dark - the recovered rule.
        capabilities: app.getHuntLoadout()?.getHudCapabilities() ?? null,
        exitAvailable: !tutorial(),
        // Read-only projection of the memory card, so the field can confirm a
        // catch the moment it lands there (ceremony layer, 2026-10-15).
        onCard: (runtime.getOnCardEntries?.() ?? []).map((entry) => ({
          wildId: entry.wildId, speciesId: entry.speciesId,
          name: raisingDisplayName(entry),
          combo: entry.combo ?? null
        })),
        note: "Deliberately minimal. hunt_sub_scene carries map_marker0..23 and remain_icon0..3 as structural evidence only; their semantics are unknown, so none are rendered."
      },
      affordances: {
        dragPans: true,
        tapSelectsWild: true,
        touchNearWildStartsStroke: false,
        canCollect: runtime.getCaptureAvailability()?.canCollect ?? false,
        note: "HAND pans empty ground and collects eligible targets. The selected native tool owns other gestures."
      },
      wildBehaviourDeclaration: {
        state: runtime.getToolState?.() ? "PARTIAL_NATIVE_AI_INTEGRATION" : "UNKNOWN_REQUIRES_TRACE",
        movementAuthority: runtime.movementAuthority,
        note: "Native tool/actor ports share the normal encounter RNG. Full AI and every-tool live ROM parity remain separate acceptance requirements."
      },
      toolbar: HUNT_TOOLBAR_FRAME,
      toolState:(()=>{const raw=runtime.getToolState?.()??null,t=tutorial();
        // The rope key names the equipped rope in the display language (shop name).
        const state=raw&&{...raw,tools:raw.tools.map(tool=>tool.id==='ROPE'&&Number.isInteger(tool.shopRecordIndex)?{...tool,ropeLabel:shopItemName(tool.shopRecordIndex,tool.ropeName)}:tool)};
        return state&&t?{...state,tools:state.tools.map(tool=>({...tool,enabled:tool.enabled&&!t.pendingSave&&!t.dialogue&&t.action==='select'&&tool.id===t.tool}))}:state;})()
    };
  }

  function huntResultBlock() {
    const result = app.getHuntResult();
    if (!result) return null;
    const cardEntries = app.getHuntRuntime()?.getOnCardEntries?.() ?? [];
    const homeEntries = app.getRaisingInstances?.() ?? [];
    const selected = cardEntries.find(entry => entry.wildId === result.wildId);
    const rows = (result.rows ?? []).map(row => {
      const original = row.kind === "CARD"
        ? cardEntries.find(entry => entry.wildId === row.id)
        : homeEntries.find(entry => entry.instanceId === row.id);
      return { ...row, displayName: original ? raisingDisplayName(original) : row.displayName };
    });
    return {
      title: result.title,
      outcomeLabel: result.outcomeLabel,
      wildId: result.wildId,
      speciesId: result.speciesId,
      speciesLabel: result.speciesLabel,
      displayName: selected ? raisingDisplayName(selected) : result.displayName,
      instanceId: result.instanceId,
      tetherBand: result.tetherBand,
      successAuthority: result.successAuthority,
      collectionCount: result.collectionCount,
      commitError: result.commitError ?? null,
      originGateId: result.originGateId ?? null,
      gateName: result.gateName ?? null,
      scavenged: result.scavenged ?? null,
      comboBits: Number.isSafeInteger(result.comboBits) ? result.comboBits : 0,
      projectedTamerExp: Number.isSafeInteger(result.projectedTamerExp) ? result.projectedTamerExp : 0,
      stagedFusionCount: Number.isSafeInteger(result.stagedFusionCount) ? result.stagedFusionCount : 0,
      rows,
      ranchCapacity: result.ranchCapacity,
      pendingFusion: result.pendingFusion ? {
        ...result.pendingFusion,
        row: rows.find(row => row.key === result.pendingFusion.row.key) ?? result.pendingFusion.row,
        bases: result.pendingFusion.bases.map(base => ({
          ...base, displayName: rows.find(row => row.kind === "HOME" && row.id === base.instanceId)?.displayName ?? base.displayName
        }))
      } : null,
      pendingRelease: rows.find(row => row.key === result.pendingRelease?.key) ?? result.pendingRelease ?? null,
      note: "On-card entries commit through the existing app save authority when returning Home."
    };
  }

  function buildFrame() {
    const screen = app.getScreen();
    return deepFreeze({
      contractVersion: GATE_HUNT_PRESENTATION_CONTRACT_VERSION,
      revision: frameRevision,
      screen,
      tutorial:tutorial(),
      gateSelect: screen === CHAMPIONSHIP_SCREENS.GATE_SELECT ? gateSelectBlock() : null,
      huntLoadout: screen === CHAMPIONSHIP_SCREENS.HUNT_LOADOUT ? huntLoadoutBlock() : null,
      huntField: screen === CHAMPIONSHIP_SCREENS.HUNT_FIELD ? huntFieldBlock() : null,
      huntResult: screen === CHAMPIONSHIP_SCREENS.HUNT_RESULT ? huntResultBlock() : null,
      shop: screen === CHAMPIONSHIP_SCREENS.SHOP ? (() => {
        const shop = app.getShopFrame();
        return { ...shop, supplements:(app.getSuppliesFrame?.()?.items??[]).filter(item=>item.shop!==false), listings: shop.listings.map(row => ({
          ...row, displayName: getHuntCatalogItem(row.productItemId)?.displayName ?? row.displayName
        })), ...(typeof app.getCyberGachaFrame === "function" ? { gacha: app.getCyberGachaFrame() } : {}),
          // GOAL_CHAIN_20261211: the gachapon tab stays in the Shop under a padlock until its goal is claimed.
          gachaLock: app.getFirstStepLock?.("GACHA") ?? null,
          // The cage shelf goes with the cage layout: a cage bought before it opens could not be placed.
          cagesLock: app.getFirstStepLock?.("CAGE_LAYOUT") ?? null };
      })() : null,
      database: screen === CHAMPIONSHIP_SCREENS.DATABASE ? app.getDatabaseFrame() : null,
      cageEdit: screen === CHAMPIONSHIP_SCREENS.CAGE_EDIT ? app.getCageEditFrame() : null,
      save: saveBlock(),
      navigation: {
        canLeave: screen !== CHAMPIONSHIP_SCREENS.RAISING_HOME,
        trail: app.getScreenTrail()
      },
      note: "RAISING_HOME content is published by the VS1 seam (createRaisingPresentationSource). SHOP, DATABASE, CAGE_EDIT and the expedition screens are published here."
    });
  }

  function publish() {
    frameRevision += 1;
    currentFrame = buildFrame();
    for (const listener of [...listeners]) {
      try { listener(currentFrame); } catch { /* presentation observers never break runtime truth */ }
    }
    return currentFrame;
  }

  function wire() {
    if (screenUnsubscribe || saveUnsubscribe) return;
    screenUnsubscribe = app.subscribeScreen(() => publish());
    saveUnsubscribe = app.savePort.subscribe(() => publish());
    shopUnsubscribe = app.subscribeShop(() => publish());
  }

  function unwire() {
    screenUnsubscribe?.();
    saveUnsubscribe?.();
    shopUnsubscribe?.();
    screenUnsubscribe = null;
    saveUnsubscribe = null;
    shopUnsubscribe = null;
  }

  currentFrame = buildFrame();

  /**
   * Settle a frame after a runtime call.
   *
   * While wired, the application has already pushed a screen change through the
   * subscription and currentFrame is fresh; publishing again would double every
   * revision for no new information. While unwired, nobody else will publish.
   */
  function commit() {
    return screenUnsubscribe ? currentFrame : publish();
  }

  const intents = Object.freeze({
    openGate() {
      app.openGate();
      return commit();
    },
    openShop() {
      app.openShop();
      return commit();
    },
    openDatabase() {
      app.openDatabase();
      return commit();
    },
    openCageEdit() {
      app.openCageEdit();
      return commit();
    },
    selectCageModule(moduleId) {
      app.selectCageModule(moduleId);
      return commit();
    },
    placeCageAt(slotIndex) {
      app.placeCageAt(slotIndex);
      return commit();
    },
    removeCagePlacement(moduleId) {
      app.removeCagePlacement(moduleId);
      return commit();
    },
    moveCagePlacement(instanceId, slotIndex) {
      app.moveCagePlacement(instanceId, slotIndex);
      return commit();
    },
    buyRanchTestRow(row) {
      const result = app.buyRanchTestRow(row);
      publish();
      return result;
    },
    // DIAMOND_ECONOMY_20261102: the next +10 cells for 1,000 diamonds (saved at once).
    expandRanchLand() {
      const result = app.expandRanchLand?.() ?? { ok: false, reason: "LAND_EXPANSION_UNAVAILABLE" };
      if (result.ok) committed("purchase");
      publish();
      return result;
    },
    selectRoyalCage(itemId) {
      app.selectRoyalCage?.(itemId);
      return commit();
    },
    confirmCageEdit() {
      app.confirmCageEdit();
      committed("cage-layout");
      return commit();
    },
    // Owner 2026-10-27: the editor's 還原 key drops the unconfirmed draft (optional on the application).
    revertCageEdit() {
      app.revertCageEdit?.();
      return commit();
    },
    // Ranch expansion prototype (non-paid): optional on the application.
    grantRanchExpansion() {
      app.grantRanchExpansionPrototype?.();
      committed("cage-layout");
      return commit();
    },
    revokeRanchExpansion() {
      app.revokeRanchExpansionPrototype?.();
      committed("cage-layout");
      return commit();
    },
    setTamerRank(nextRank) {
      app.setTamerRank(nextRank);
      return commit();
    },
    selectDatabaseSpecies(speciesIndex) {
      app.selectDatabaseSpecies(speciesIndex);
      return commit();
    },
    renameDatabaseInstance(instanceId, displayName) {
      app.renameDatabaseInstance(instanceId, displayName);
      committed("rename");
      return commit();
    },
    buySupply(id) {
      const receipt=app.buySupply(id,1);
      if(receipt.ok)committed("purchase");
      commit();return receipt;
    },
    buyShopItem(shopRecordIndex, quantity = 1) {
      const receipt = app.buyShopItem(shopRecordIndex, quantity);
      if (receipt?.ok) committed("purchase");
      return commit();
    },
    // Hunt tool families (HUNT_TOOL_TIERS_20261103): one card per tool, upgraded in place.
    upgradeHuntTool(familyId, currency = "BITS") {
      if (app.upgradeHuntTool?.(familyId, currency)?.ok) committed("purchase");
      return commit();
    },
    refillHuntTool(familyId, quantity = 1) {
      if (app.refillHuntTool?.(familyId, quantity)?.ok) committed("purchase");
      return commit();
    },
    // Cyber Gachapon (OWNER_APPROVED_ADAPTATION 2026-10-29): each returns the
    // next frame; its shop.gacha.lastResult is the saved receipt.
    // Loading a cartridge from the hunt loadout, taking it back, and the
    // personality pick of the reshape chip (2026-11-02).
    gachaArmItem(itemId) {
      if (app.gachaUseItem?.(itemId)?.ok) committed("purchase");
      return commit();
    },
    gachaDisarmItem(itemId) {
      if (app.gachaDisarmItem?.(itemId)?.ok) committed("purchase");
      return commit();
    },
    gachaReshapePersonality(instanceId, personalityIndex) {
      if (app.gachaReshapePersonality?.(instanceId, personalityIndex)?.ok) committed("purchase");
      return commit();
    },
    // Skill imprint scrolls (SKILL_IMPRINT_SCROLL 2026-11-17).
    gachaImprintScroll(instanceId, grade, slot) {
      if (app.gachaImprintScroll?.(instanceId, grade, slot)?.ok) committed("purchase");
      return commit();
    },
    gachaEngraveScroll(scrollId, instanceId, slot) {
      if (app.gachaEngraveScroll?.(scrollId, instanceId, slot)?.ok) committed("purchase");
      return commit();
    },
    gachaPull(machine, count = 1) {
      if (app.gachaPull?.(machine, count)?.ok) committed("purchase");
      return commit();
    },
    gachaClaimPity(metalId) {
      if (app.gachaClaimPity?.(metalId)?.ok) committed("purchase");
      return commit();
    },
    gachaSynthesize(chipIds = null) {
      if (app.gachaSynthesize?.(chipIds)?.ok) committed("purchase");
      return commit();
    },
    gachaUseItem(itemId, instanceId = null, options = {}) {
      if (app.gachaUseItem?.(itemId, instanceId, options)?.ok) committed("purchase");
      return commit();
    },
    gachaFuseShards(shardId) {
      if (app.gachaFuseShards?.(shardId)?.ok) committed("purchase");
      return commit();
    },
    gachaSmeltShardTier(rarity) {
      if (app.gachaSmeltShardTier?.(rarity)?.ok) committed("purchase");
      return commit();
    },
    // The bag's shortcuts (Owner 2026-11-09): out of the shop, then into the hunt gates or the match lobby.
    // (Intent names never say battle/capture: the VS2 surface pins that.)
    gachaGoHunt() {
      app.leaveScreen();
      app.openGate();
      return commit();
    },
    gachaGoLobby() {
      app.leaveScreen();
      app.openBattle();
      return commit();
    },
    gachaForgeAutomation(itemId) {
      if (app.gachaForgeAutomation?.(itemId)?.ok) committed("purchase");
      return commit();
    },
    gachaDeployCore(coreId, instanceId) {
      if (app.gachaDeployCore?.(coreId, instanceId)?.ok) committed("purchase");
      return commit();
    },
    claimDiamondRewards() {
      const result = app.claimDiamondRewards?.() ?? { ok: false };
      if (result.ok && result.granted) committed("purchase");
      commit();
      return result;
    },
    claimFounderPack() {
      if (app.claimFounderPack?.()?.ok) committed("purchase");
      return commit();
    },
    /** The founder box on sale: the page asks, saves and leaves for the card form (main.js). */
    buyFounderPack() { return buyFounderPack?.() ?? null; },
    buyLandPack() { return buyLandPack?.() ?? null; },
    selectGate(gateId) {
      if (app.getSelectedGateId() === gateId) return currentFrame;
      app.selectGate(gateId,tutorial()?.checkpoint);
      return commit();
    },
    confirmGate() {
      const result=app.confirmGate(tutorial()?.checkpoint);
      return result?.then ? result.then(()=>commit()) : commit();
    },
    selectEquipment(equipmentClass, itemId) {
      app.selectHuntEquipment(equipmentClass, itemId);
      return commit();
    },
    fitPlugin(position, itemId) {
      app.fitHuntPlugin(position, itemId);
      return commit();
    },
    selectMemoryCard(itemId) {
      app.selectHuntMemoryCard(itemId);
      return commit();
    },
    async beginHunt() {
      await app.beginHunt();
      return commit();
    },
    /** Continuous input goes to the existing field runtime only. */
    panCamera(deltaX, deltaY, viewportWidth, viewportHeight, panRequest = null) {
      const runtime = app.getHuntRuntime();
      if (getHuntPresentationRequest(panRequest, runtime)) {
        if (tutorial()) return app.interactiveHuntInput('camera',
          [deltaX, deltaY, viewportWidth, viewportHeight, panRequest], tutorialGesture ?? tutorial().checkpoint);
        return panHuntPresentationCamera(runtime, deltaX, deltaY, panRequest)?.accepted ?? false;
      }
      if(tutorial())return app.interactiveHuntInput('camera',[deltaX,deltaY,viewportWidth,viewportHeight],tutorialGesture??tutorial().checkpoint);
      return app.getHuntRuntime()?.panCamera(deltaX, deltaY, viewportWidth, viewportHeight) ?? false;
    },
    selectWildAt(worldX, worldY) {
      const runtime = app.getHuntRuntime();
      const previous = runtime?.getSelectedWildId();
      const selected = runtime?.selectWildAt(worldX, worldY) ?? false;
      // Field selection does not emit a screen event. Publish just its discrete
      // change here; continuous movement stays on the shared Pixi cadence.
      if (runtime?.getSelectedWildId() !== previous) publish();
      return selected;
    },
    abortEnclosureStroke() { return app.abortEnclosureStroke(); },
    cycleHuntRope() { const accepted=tutorial()?false:app.getHuntRuntime()?.cycleRope?.()??false; publish(); return accepted; },
    buyEmergencyHuntRopes() { const receipt=tutorial()?null:app.buyEmergencyHuntRopes?.()??null; publish(); return receipt; },
    selectHuntTool(kind,checkpoint=tutorial()?.checkpoint) { const accepted=tutorial()?app.interactiveHuntInput('select',[kind],checkpoint):app.getHuntRuntime()?.selectTool(kind)??false; publish(); return accepted; },
    toolPointerDown(x,y) { tutorialGesture=tutorial()?.checkpoint??null;const accepted=tutorial()?app.interactiveHuntInput('down',[x,y],tutorialGesture):app.getHuntRuntime()?.toolPointerDown(x,y)??false;
      // TUTORIAL_TOUCH_20261211: a press that also picked the lesson's tool moved the lesson on; the rest of
      // this gesture belongs to the step it moved to.
      if(accepted&&tutorialGesture)tutorialGesture=tutorial()?.checkpoint??tutorialGesture;
      publish(); return accepted; },
    toolPointerMove(x,y) { return tutorial()?app.interactiveHuntInput('move',[x,y],tutorialGesture):app.getHuntRuntime()?.toolPointerMove(x,y)??false; },
    toolPointerUp(x,y) { return tutorial()?app.interactiveHuntInput('up',[x,y],tutorialGesture):app.getHuntRuntime()?.toolPointerUp(x,y)??false; },
    beginEnclosureStroke(worldX, worldY) {
      return app.beginEnclosureStroke(worldX, worldY);
    },
    extendEnclosureStroke(worldX, worldY) {
      return app.extendEnclosureStroke(worldX, worldY);
    },
    endEnclosureStroke() {
      const verdict = app.endEnclosureStroke();
      if (verdict == null) return currentFrame;
      return commit();
    },
    confirmHuntResult() {
      app.confirmHuntResult();
      return commit();
    },
    setHuntResultName(displayName) {
      app.setHuntResultName(displayName);
      return commit();
    },
    selectHuntResultEntry(wildId) { app.selectHuntResultEntry(wildId); return commit(); },
    requestHuntResultRelease(key) { app.requestHuntResultRelease(key); return commit(); },
    cancelHuntResultRelease() { app.cancelHuntResultRelease(); return commit(); },
    confirmHuntResultRelease() { app.confirmHuntResultRelease(); return commit(); },
    // LINE_FUSION_20261117 P2: fuse a catch or a saved partner into a saved partner of its own line.
    requestHuntResultFusion(key) { app.requestHuntResultFusion(key); return commit(); },
    cancelHuntResultFusion() { app.cancelHuntResultFusion(); return commit(); },
    confirmHuntResultFusion(baseId, sourceKey) { app.confirmHuntResultFusion(baseId, sourceKey); return commit(); },
    toggleHuntResultLock(key) { const res = app.toggleHuntResultLock?.(key) ?? { ok: false }; commit(); return res; },
    getHuntResultWorkbenchCandidates(baseKey) { return app.getHuntResultWorkbenchCandidates?.(baseKey) ?? null; },
    previewHuntResultWorkbench(baseKey, fodderKeys) { return app.previewHuntResultWorkbench?.(baseKey, fodderKeys) ?? null; },
    confirmHuntResultWorkbench(baseKey, fodderKeys) { const res = app.confirmHuntResultWorkbench?.(baseKey, fodderKeys) ?? { ok: false }; commit(); return res; },
    autoFuseSafeHuntCatches() { const receipt = app.autoFuseSafeHuntCatches?.() ?? { ok: false, fusedCount: 0, totalExp: 0 }; commit(); return receipt; },
    useHuntChrono() {
      app.useHuntChrono?.();
      return commit();
    },
    exitHunt() {
      app.exitHunt();
      return commit();
    },
    leaveScreen() {
      app.leaveScreen();
      return commit();
    },
    requestSave() {
      const wired = Boolean(saveUnsubscribe);
      app.save();
      if (!wired) publish();
      return currentFrame.save;
    }
  });

  const field = Object.freeze({
    /** Relay from the one Application-owned ticker. Not a gameplay intent. */
    tick(deltaMs) {
      const runtime=app.getHuntRuntime();
      if(app.advanceHunt)app.advanceHunt(deltaMs);else runtime?.tick(deltaMs);
      app.checkHuntDeadline?.();
      if (app.getScreen() !== CHAMPIONSHIP_SCREENS.HUNT_FIELD) return;
      if(!runtime?.getToolState?.())return;
      const next=huntFieldBlock();
      // Do not notify DOM observers for particle positions, native frame count
      // or rope movement. The Pixi view reads those on the same shared ticker.
      const previous=currentFrame.huntField;
      const summary=b=>JSON.stringify([b?.hud,b?.toolState?.activeTool,b?.toolState?.notice,
        b?.toolState?.tools,b?.toolState?.usedG,b?.toolState?.maxG,b?.affordances?.canCollect]);
      if(summary(next)!==summary(previous))publish();
    },

    /** Continuous positional read for the field renderer. Never mutates. */
    getView({ viewportWidth, viewportHeight }) {
      const runtime = app.getHuntRuntime();
      if (!runtime) return null;
      const world = runtime.world;
      const projected = huntViewportBinding.read(runtime, viewportWidth, viewportHeight);
      const camera = projected?.camera ?? runtime.getCamera(viewportWidth, viewportHeight);
      const transform = projected?.transform ?? huntViewportTransform(viewportWidth, viewportHeight);
      return {
        tutorial:runtime.getTutorialHuntProgress?.()??null,
        gateId: world.gateId,
        tileSizePx: world.tileSizePx,
        worldWidthPx: world.worldWidthPx,
        worldHeightPx: world.worldHeightPx,
        camera, transform,
        ...(projected ? { viewRect: projected.viewRect, visibleMapRect: projected.visibleMapRect, viewportOffset: projected.offset,
          toViewportPoint: projected.toViewportPoint, containsViewportPoint: projected.containsViewportPoint,
          panRequest: projected.panRequest } : {}),
        toWorldPoint: projected?.toWorldPoint ?? ((point) => huntViewportToWorld(point, camera, transform)),
        selectedWildId: runtime.getSelectedWildId(),
        captureAvailability: runtime.getCaptureAvailability(),
        visibleChunks: projected?.visibleChunks ?? runtime.getVisibleChunks(viewportWidth, viewportHeight),
        player: runtime.getPlayer(),
        // 慧眼 (Batch B): the graded partners carry `keenGrade`, which the renderers show as a gold or silver glow.
        wildCreatures: ((wilds, keen) => keen?.size ? wilds.map((wild) => keen.has(wild.wildId) ? { ...wild, keenGrade: keen.get(wild.wildId) } : wild)
          : wilds)(runtime.getWildCreatures(), app.getHuntKeenGrades?.()),
        enclosure: runtime.getEnclosureStroke(),
        tools:runtime.getToolState?.() ?? null,
        objects: world.objects,
        isBlockedTile: (x, y) => world.isBlockedTile(x, y),
        terrainAt: (x, y) => runtime.getTerrainAt?.(x, y) ?? null
      };
    }
  });

  return Object.freeze({
    getFrame() {
      return currentFrame;
    },

    subscribe(listener) {
      if (typeof listener !== "function") throw new TypeError("A VS2 presentation listener must be a function");
      listeners.add(listener);
      if (listeners.size === 1) wire();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) unwire();
      };
    },

    intents,
    field
  });
}
