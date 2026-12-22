// INT-RH2 Raising Home presentation boundary.
//
// This module is the only runtime seam the presentation layer consumes. It
// projects the standalone application's existing truth into a small immutable
// frame and routes the four approved intents back through the application. It
// owns no gameplay state, save state, router, renderer, or clock.

import presentation from "../../../docs/contracts/championship/raising-home-presentation.v1.json" with { type: "json" };
import toolbarContract from "../../../docs/contracts/championship/CHAMPIONSHIP_TOOLBAR_CONTRACT.v1.json" with { type: "json" };
import { projectWorldClockDisplay } from "../time/championshipWorldClock.js";
import { getCageDefinition } from "../cage/productCageCatalog.js";
import { raisingDisplayName, cageName } from "../text/zhHant.js";
import {isKnownSpeciesIndex,productPartnerG} from '../contracts/productSpeciesData.js';

export const RAISING_PRESENTATION_CONTRACT_VERSION = "INT_RH2_RUNTIME_PRESENTATION_CONTRACT/v1";

const SAVE_PHASES = new Set(["DIRTY", "SAVED", "RESTORED", "RECOVERED", "CLEAN", "SAVE_FAILED"]);

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value)) deepFreeze(item);
  }
  return value;
}

function formatClock(minutes) {
  const normalized = ((Math.trunc(minutes) % 1440) + 1440) % 1440;
  const hours = String(Math.floor(normalized / 60)).padStart(2, "0");
  const remainder = String(normalized % 60).padStart(2, "0");
  return `${hours}:${remainder}`;
}

function speciesKey(resident) {
  const raw = typeof resident?.speciesId === "string" && resident.speciesId.length > 0
    ? resident.speciesId
    : String(resident?.residentId ?? "").replace(/^resident:/, "");
  return raw.replace(/^championship:creature:/, "");
}

function productSpeciesId(key) {
  return `championship:creature:${key}`;
}

function fallbackSprite() {
  return {
    idle: { sheet: null, columns: 1, rows: 1, frames: 1, fps: 1 },
    reaction: { sheet: null, columns: 1, rows: 1, frames: 1, fps: 1 },
    portrait: null
  };
}

function spriteProjection(resident) {
  const key = speciesKey(resident);
  const idle = presentation.idle.species[key];
  const reaction = presentation.reaction.species[key];
  const portrait = presentation.portrait.species[key];
  if (!idle || !reaction || !portrait) return fallbackSprite();
  return {
    idle: { ...idle },
    reaction: { ...reaction },
    portrait
  };
}

function toolbarProjection() {
  const geometry = toolbarContract.slotFrameGeometry;
  if (toolbarContract.toolbar.slotCount.value !== 8 || geometry.slots.length !== 8) {
    throw new Error("CHAMPIONSHIP_TOOLBAR_CONTRACT_DRIFT");
  }
  return {
    slotCount: { value: 8, evidence: "ROM_VERIFIED" },
    mode: { value: 1, context: "TRAINING_RAISING", evidence: "ROM_VERIFIED" },
    assetFamily: { value: "ui/training_set", evidence: "ROM_VERIFIED" },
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

const TOOLBAR_FRAME = deepFreeze(toolbarProjection());

function assertApplication(app) {
  const methods = [
    "getSnapshot", "getRaisingState", "getSelectedCreatureId", "getCages",
    "getSession", "getRaisingInstances", "select", "moveToCage", "care", "save"
  ];
  if (!app || methods.some((method) => typeof app[method] !== "function")) {
    throw new TypeError("INT-RH2 requires an open Championship standalone application");
  }
  if (typeof app.savePort?.getStatus !== "function" || typeof app.savePort?.subscribe !== "function") {
    throw new TypeError("INT-RH2 requires the standalone save authority");
  }
  if (!app.getSession() || !app.getSnapshot() || !app.getRaisingState()) {
    throw new Error("CHAMPIONSHIP_RAISING_SESSION_NOT_OPEN");
  }
}

function cageLanes(cages, members, assignments) {
  const lanes = new Map();
  for (const cage of cages) {
    const occupants = members
      .filter((member) => assignments[member.creatureId] === cage.cageId)
      .map((member) => member.creatureId)
      .sort();
    occupants.forEach((creatureId, index) => {
      const count = Math.max(1, occupants.length);
      lanes.set(creatureId, {
        x: 0.18 + ((index + 0.5) / count) * 0.64,
        y: count === 1 ? 0.72 : (index % 2 === 0 ? 0.62 : 0.84)
      });
    });
  }
  return lanes;
}

function speciesLabel(speciesId) {
  return speciesKey({ speciesId }).replace(/-/g, " ");
}

/**
 * Home actors are the frozen R2 starters plus enclosed collection instances.
 * Collection IDs never enter the R2 snapshot; they only appear here.
 */
function homeMembers(snapshot, instances, displayOf = () => null) {
  const residents = new Map(snapshot.residents.map((resident) => [resident.residentId, resident]));
  return instances.map((instance) => {
    const resident = residents.get(instance.source.residentId);
    // Awakening raising (OWNER_APPROVED_ADAPTATION 2026-11-02): a 成熟期 may show a learned form on the ranch
    // (its ceremony's ten minutes, or the look the player chose). The partner itself stays the 成熟期.
    const shown = displayOf(instance.instanceId);
    const speciesId = Number.isInteger(shown) ? `species-${String(shown).padStart(3, "0")}` : instance.speciesId;
    return {
      creatureId: instance.instanceId,
      displayName: raisingDisplayName(instance),
      speciesId: productSpeciesId(speciesId),
      ...(Number.isInteger(shown)?{appearanceBaseSpeciesId:productSpeciesId(instance.speciesId)}:{}),
      // The species table's base HP/TP are not this individual's persistent
      // current or grown values. Unknown player profiles remain unknown.
      stats: instance.profile,
      facing: resident?.facing ?? "right",
      intent: resident?.intent ?? "idle",
      spriteResident: { ...resident, speciesId, residentId: instance.instanceId }
    };
  });
}

/**
 * Create the sole INT-RH2 presentation source over an already-open standalone
 * application. `getFrame()` is a pure read. The named intents are the only
 * mutation routes exposed to presentation consumers.
 */
export function createRaisingPresentationSource(app) {
  assertApplication(app);
  const listeners = new Set();
  let frameRevision = 0;
  let currentFrame = null;
  let runtimeUnsubscribe = null;
  let boundSession = null;
  let saveUnsubscribe = null;
  let nativeUnsubscribe = null;
  let reactionCreatureId = null;
  let publishing = false;
  let pendingPublication = null;
  let projectedSnapshot = null;
  let projectedRaising = null;

  function buildFrame() {
    const snapshot = app.getSnapshot();
    const raising = app.getRaisingState();
    const cages = app.getCages();
    if (!snapshot || !raising) throw new Error("CHAMPIONSHIP_RAISING_SESSION_NOT_OPEN");
    const assignments = raising.assignments;
    const selectedCreatureId = app.getSelectedCreatureId();
    const members = homeMembers(snapshot, app.getRaisingInstances(), (id) => app.getRaisingDisplaySpecies?.(id) ?? null);
    const awakeningSigns = app.getAwakeningSigns?.() ?? {};
    const lanes = cageLanes(cages, members, assignments);
    const saveStatus = app.savePort.getStatus();
    const phase = SAVE_PHASES.has(saveStatus.phase) ? saveStatus.phase : "CLEAN";
    projectedSnapshot = snapshot;
    projectedRaising = raising;

    return deepFreeze({
      contractVersion: RAISING_PRESENTATION_CONTRACT_VERSION,
      revision: frameRevision,
      ranch: { layoutVersion: app.getCageEditFrame()?.layoutVersion ?? null },
      exploration:app.getRanchExplorationFrame?.()??null,
      tutorial: app.getInteractiveTutorial?.()??null,
      foods: app.getRaisingFoodFrame?.()??[],
      lifecycle:app.getRaisingLifecycleFrame?.()??null,
      clock: {
        minutes: snapshot.clockMinutes,
        display: formatClock(snapshot.clockMinutes),
        // The original draws four fields, not one: ui/info_bar.nxr carries
        // season_icon, day + day_number, mode_name and time0..time3 + colon.
        ...projectWorldClockDisplay(snapshot)
      },
      cages: cages.map((cage) => {
        const occupantIds = members
          .filter((member) => assignments[member.creatureId] === cage.cageId)
          .map((member) => member.creatureId)
          .sort();
        return {
          cageId: cage.cageId,
          name: cage.name,
          region: { ...cage.region },
          occupantIds,
          occupantCount: occupantIds.length,
          authority: "CHAMPIONSHIP_2026_PRODUCT",
          note: "Product-authored habitat prototype; not an Original Championship CageDefinition."
        };
      }),
      residents: members.map((member) => ({
        creatureId: member.creatureId,
        displayName: member.displayName,
        speciesId: member.speciesId,
        ...(member.appearanceBaseSpeciesId?{appearanceBaseSpeciesId:member.appearanceBaseSpeciesId}:{}),
        cageId: assignments[member.creatureId],
        lane: lanes.get(member.creatureId) ?? { x: 0.5, y: 0.72 },
        facing: member.facing,
        intent: member.creatureId === reactionCreatureId ? "care-reaction" : member.intent,
        selected: member.creatureId === selectedCreatureId,
        stats: member.stats ?? null,
        // Owner 2026-10-28: mood, habitat fit and affection read from the partner's own fields.
        partner: app.getPartnerReading?.(member.creatureId) ?? null,
        // Awakening raising: {form, tier, percent, glow, ready} while a form is still to learn.
        awakening: awakeningSigns[member.creatureId] ?? null,
        displayCapacityG: /^championship:creature:species-\d{3}$/.test(member.speciesId)
          && isKnownSpeciesIndex(Number(member.speciesId.slice(-3)))
          ? productPartnerG(Number(member.speciesId.slice(-3))) : null,
        nativeCageDefinition: app.getRaisingActorFrame?.(member.creatureId)?.cageDefinitionIndex ?? null,
        nativeCageMapDefinition: app.getRaisingActorFrame?.(member.creatureId)?.cageMapDefinitionIndex ?? null,
        nativeCageName: (()=>{const frame=app.getRaisingActorFrame?.(member.creatureId),definition=frame?.cageMapDefinitionIndex??frame?.cageDefinitionIndex;
          return Number.isInteger(definition)?cageName(definition, getCageDefinition(definition)?.displayName??null):null;})(),
        sprite: spriteProjection(member.spriteResident)
      })),
      selection: { creatureId: selectedCreatureId },
      save: {
        phase,
        conflict:saveStatus.lastCode==='CHAMPIONSHIP_MODERN_SAVE_CONFLICT',
        savedAt: typeof saveStatus.savedAt === "string" ? saveStatus.savedAt : null,
        canRetry: Boolean(saveStatus.canRetry)
      },
      affordances: {
        tapSelects: true,
        dragRelocates: true,
        dropTargetCageIds: cages.map((cage) => cage.cageId),
        note: "Pointer Events only; mouse and touch share one path."
      },
      toolbar: TOOLBAR_FRAME,
      implementedActions: {
        note: "Implemented actions are intentionally not mapped to toolbar slots.",
        actions: [
          { id: "SELECT", trigger: "tap a creature", effect: "selection changes", evidence: "product behaviour" },
          { id: "RELOCATE", trigger: "drag a creature onto another cage", effect: "cage assignment changes; no other effect", evidence: "ROM_VERIFIED interaction grammar; consequences UNKNOWN" },
          { id: "CARE", trigger: "invoke care on a selected creature", effect: "one-shot reaction and product interaction flag; no stat mutation", evidence: "ROM_VERIFIED tool existence; exact values UNKNOWN" }
        ]
      }
    });
  }

  function publish({ clearReaction = true } = {}) {
    if (clearReaction) reactionCreatureId = null;
    frameRevision += 1;
    currentFrame = buildFrame();
    pendingPublication = currentFrame;
    if (publishing) return currentFrame;
    publishing = true;
    try {
      while (pendingPublication) {
        const publication = pendingPublication;
        pendingPublication = null;
        for (const listener of [...listeners]) {
          try { listener(publication); } catch { /* Presentation observers never break runtime truth. */ }
        }
      }
    } finally {
      publishing = false;
    }
    return currentFrame;
  }

  function bindSession() {
    const session=app.getSession();
    if(session===boundSession)return;
    runtimeUnsubscribe?.();runtimeUnsubscribe=null;boundSession=session;
    if(!session)return;
    let displayedClock = `${app.getSnapshot().year}:${app.getSnapshot().clockMinutes}:${app.getSnapshot().season}:${app.getSnapshot().dayOfSeason}`;
    runtimeUnsubscribe = session.subscribeRaisingHome((publication) => {
      const snapshot = app.getSnapshot();
      const clockKey = `${snapshot.year}:${snapshot.clockMinutes}:${snapshot.season}:${snapshot.dayOfSeason}`;
      if (publication?.kind === "clock" && clockKey === displayedClock) return;
      displayedClock = clockKey;
      publish({ clearReaction: publication?.kind !== "clock" });
    });
  }

  function wireRuntime() {
    if(saveUnsubscribe)return;
    bindSession();
    saveUnsubscribe = app.savePort.subscribe(() => {if(app.getSession())publish();});
    nativeUnsubscribe = app.subscribeRaising?.(() => {
      bindSession();
      if(app.getSession())publish({clearReaction:false});
    });
    // Asset mounting is asynchronous; the shared clock can reach its stop
    // boundary before the first observer attaches. Catch up once on attach,
    // including when no future minute publication will arrive.
    if (projectedSnapshot !== app.getSnapshot() || projectedRaising !== app.getRaisingState()
        || currentFrame.save.phase !== app.savePort.getStatus().phase) {
      publish({ clearReaction: false });
    }
  }

  function unwireRuntime() {
    runtimeUnsubscribe?.();
    saveUnsubscribe?.();
    nativeUnsubscribe?.();nativeUnsubscribe=null;
    runtimeUnsubscribe = null;boundSession=null;
    saveUnsubscribe = null;
  }

  currentFrame = buildFrame();

    const intents = Object.freeze({
      refreshDiscoveries(){const result=app.refreshRanchDiscoveries?.()??false;publish();return result;},
      collectDiscoveries(){const result=app.collectRanchDiscoveries?.()??{ok:false,reason:'UNAVAILABLE'};publish();return result;},
      openMail(){return app.openRaisingMail?.()??false;},
      acknowledgeMail(){return app.acknowledgeRaisingMail?.()??false;},
      acknowledgeCalendar(){return app.acknowledgeRaisingCalendar?.()??false;},
    selectEvolutionChoice(instanceId,target){return app.selectRaisingEvolutionChoice?.(instanceId,target)??false;},
    setEvolutionPlayback(rate){return app.setRaisingEvolutionPlayback?.(rate)??false;},
    confirmDayEnd(accepted){return app.confirmRaisingDayEnd?.(accepted)??false;},
    relocateToGround(creatureId,input) {const result=app.moveRaisingResidentToGround?.(creatureId,input)??false;publish();return result;},
    beginHand(creatureId,input){return app.beginRaisingHand?.(creatureId,input)??false;},
    updateHand(creatureId,input){return app.updateRaisingHand?.(creatureId,input)??false;},
    endHand(creatureId,input){return app.endRaisingHand?.(creatureId,input)??false;},
    beginCarry(creatureId,input){return app.beginRaisingCarry?.(creatureId,input)??false;},
    updateCarry(creatureId,input){return app.updateRaisingCarry?.(creatureId,input)??false;},
    releaseCarry(creatureId,input){return app.releaseRaisingCarry?.(creatureId,input)??false;},
    panTutorial(input){return app.panInteractiveTutorial?.(input)??false;},
    cleanFood(input) {const result=app.cleanRaisingFood?.(input)??false;publish();return result;},
    placeFood(input) {const result=app.placeRaisingFood?.(input)??{ok:false,reason:"UNAVAILABLE"};publish();return result;},
    /** The player tapped a cage's furniture: a free partner of that cage goes to use it (CAGE_PROPS_20261222). */
    callToCageProp(instanceId,prop){return app.callRaisingPartnerToProp?.(instanceId,prop)??false;},
    touchPartner(creatureId){return app.touchRaisingPartner?.(creatureId)??null;},
    /** A battery for a running ranch machine (+1 hour, one core from the bag; AUTO_CARE_3D_20261103). */
    deployCore(coreId,instanceId){const result=app.gachaDeployCore?.(coreId,instanceId)??{ok:false,reason:"UNAVAILABLE"};publish();return result;},
    /** The first awakening of a ready partner (the ranch plays its ceremony). */
    awaken(creatureId){const result=app.awakenPartner?.(creatureId)??{ok:false,reason:"UNAVAILABLE"};if(result.ok)publish();return result;},
    touchEgg(creatureId,checkpoint=null) { return app.touchRaisingEgg?.(creatureId,checkpoint) ?? false; },
    treatResident(creatureId,kind,checkpoint=null){const result=app.treatRaisingResident?.(creatureId,kind,checkpoint)??{ok:false};publish();return result;},
    selectCreature(creatureId) {
      if (app.getSelectedCreatureId() === creatureId) return currentFrame;
      reactionCreatureId = null;
      app.select(creatureId);
      return publish();
    },

    relocateCreature(creatureId, cageId) {
      reactionCreatureId = null;
      const before = app.getRaisingState();
      const after = app.moveToCage(creatureId, cageId);
      return after === before ? currentFrame : publish();
    },

    careForCreature(creatureId) {
      app.care(creatureId);
      reactionCreatureId = creatureId;
      return publish({ clearReaction: false });
    },

    requestSave() {
      const wired = Boolean(saveUnsubscribe);
      app.save();
      if (!wired) publish();
      return currentFrame.save;
    },
    exportRecovery(){return app.persistenceFacade().exportRecovery();}
  });

  return Object.freeze({
    getGroundSupport(x,y){return app.getRaisingGroundSupport?.(x,y)??null;},
    getActorFrame(creatureId) { return app.getRaisingActorFrame?.(creatureId) ?? null; },
    getFoodFrame() { return app.getRaisingFoodFrame?.() ?? []; },
    getWasteFrame(){return app.getRaisingWasteFrame?.()??[];},
    getLifecycleFrame(){return app.getRaisingLifecycleFrame?.()??null;},
    getPartnerLife(){return app.getPartnerLifeFrame?.()??null;},
    // DIAMOND_ECONOMY_20261102 / AUTO_CARE_3D_20261103: running machines' tags and their recent events.
    getCageAutomation(){return app.getCageAutomationFrame?.()??[];},
    getAutomationEvents(){return app.getAutomationEvents?.()??[];},
    // AUTO_CARE_3D_20261103: the deployed 3D cleaning robots and feeding towers (native px).
    getAutoCareFrame(){return app.getAutoCareFrame?.()??null;},
    getFrame() {
      return currentFrame;
    },

    subscribe(listener) {
      if (typeof listener !== "function") throw new TypeError("A Raising presentation listener must be a function");
      listeners.add(listener);
      if (listeners.size === 1) wireRuntime();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) unwireRuntime();
      };
    },

    intents
  });
}

