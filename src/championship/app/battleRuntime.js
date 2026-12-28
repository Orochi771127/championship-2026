// Battle runtime — what the three VS5 screens share.
//
// The menu chooses a match, the match runs it, the result reports it. Something
// has to hold the chosen match and the live session across those three mounts
// without any of them owning the others, and this is it.
//
// It owns no DOM, no renderer and no screen stack. It advances the session on a
// clock the caller supplies, because the Pixi scene already advances the same
// session from the stage ticker and a second clock would run the battle twice.
//
// WHERE THE SIX COME FROM
// -----------------------
// battleMatchSelection resolves which matches are open and which opponent team
// a match names; battleRosterSource turns that team's preset indices into
// creatures through the ROM's own builder, and the player's three through the
// same builder over declared levels. Nothing here computes a stat.

import {createBattleOpeningPhase} from '../battle/battleOpeningPhase.js';
import {BATTLE_AI_ORIGINAL,BATTLE_AI_POLICIES} from '../battle/battleAiAdaptation.js';
import {BATTLE_CAST_ORIGINAL,BATTLE_CAST_POLICIES} from '../battle/battleCastAdaptation.js';
import {BATTLE_TAXONOMY_ORIGINAL,createBattleTaxonomyAdaptation} from '../battle/battleTaxonomyAdaptation.js';
import { deepFreeze } from "../contracts/championshipContracts.js";
import {
  BATTLE_MATCH_LIST_CAP,
  expandOpponentTeam,
  getMatchRecord,
  resolveMatchList,
  titleMatchTerms
} from "../battle/battleMatchSelection.js";
import {
  createBattleSession,
  createSessionCombatant,
  stepBattleSession
} from "../battle/battleSession.js";
import { BATTLE_STATE_COOLDOWN_GATE } from "../battle/battleStateMachine.js";
import { BATTLE_RNG_TRACED_MASTER_SEED, createChannelRng } from "../battle/battleRngChannel.js";
import { getBattleCatalogRecord, listMoveRecordsForSpecies } from "../battle/battleCatalogs.js";
import { damageInputsFor } from "../battle/battleDamageInputs.js";
import { resolveBattleDamage } from "../battle/battleDamageResolver.js";
import {
  isSingleTargetSelector,
  planBattleContactTargets,
  BATTLE_CONTACT_ACCEPTED
} from "../battle/battleContactTargeting.js";
import { battleTeamOfSlot, recordRoundOutcome, BATTLE_OUTCOME_TEAM_ONE_AHEAD, BATTLE_OUTCOME_TEAM_ZERO_AHEAD } from "../battle/battleOutcome.js";
import {
  BATTLE_ACTION_APPLY_BODY,
  battleNativeMeleeContact,
  selectActionTargets
} from "../battle/battleActionApplication.js";
import { BATTLE_CREATURE_STAT_MAP } from "../battle/battleCreatureBuild.js";
import {buildOwnedBattleCreature,settleOwnedBattleIndividual,drawNativeTitleBattleArena} from '../battle/battleParty.js';
import {freeBattlePayout,FREE_BATTLE_ARENAS} from '../battle/nativeFreeBattle.js';
import {
  BATTLE_LAUNCH_POOL_SIZE,
  allocateLaunchObject,
  releaseLaunchObject
} from "../battle/battleLaunchPool.js";
import { createBattleNativeActors } from '../battle/battleNativeActors.js';
import {createBattleEffectActors,battleEffectBankDemand} from '../battle/battleEffectActors.js';
import {battleNativeProjectileContact} from '../battle/battleProjectileContact.js';
import { createBattleNativeLaunch, nextBattleImpactOffset } from '../battle/battleNativeLaunch.js';
import { createBattleImpactEffects } from '../battle/battleImpactEffects.js';
import {createBattleSoundEvents} from '../battle/battleSoundEvents.js';
import {beginBattlePresentationEngagement,endBattlePresentationEngagement,writeBattleHitTiming,advanceBattlePresentationTiming} from '../battle/battlePresentationHost.js';
import { createBattleHitRuntime } from '../battle/battleHitRuntime.js';
import {createBattleBurst,BATTLE_BURST_OFF} from '../battle/battleBurst.js';
import {createBattleSkillCards} from '../battle/battleSkillCards.js';
import {burstBasesFor,burstFormTier,burstHpRatio,burstMultiplier} from '../contracts/productBurstEvolution.js';
import {createBattleNormalRuntime} from '../battle/battleNormalRuntime.js';
import {normalBattleStands,normalBattleLaunchGuard} from '../battle/battleNormalFlow.js';
import { battleHitEligible } from '../battle/battleHitState.js';
import { projectBattleCharacterRequest } from '../presentation/battleCharacterAction.js';
import { battleSpecialPreludeInputs, sampleBattleSpecialPrelude } from "../battle/battleSpecialPrelude.js";
import { BATTLE_SPECIES_MOVEMENT } from "../../data/championship/battleCharacterProfiles.js";
import { createBattlePresentationSource, BATTLE_PRESENTATION_ARENAS } from "./battlePresentationSource.js";
import { createBattleRecordTap, summariseBattleRecord } from "./battleTacticRecord.js";
import {
  BATTLE_ROSTER_PROFILES,
  buildBattleRoster,
  combatantFieldsFor,
  originalPersonalityFields,
  rosterEvidence
} from "./battleRosterSource.js";

export const BATTLE_RUNTIME_MATCH_CAP = BATTLE_MATCH_LIST_CAP;

/** No caller calendar means no eligible matches, never an invented date. */
export const BATTLE_RUNTIME_DEFAULT_SCHEDULE_EVIDENCE = "UNKNOWN_REQUIRES_TRACE";
export const BATTLE_RUNTIME_DEFAULT_ECONOMY_CONTEXT_EVIDENCE = "PRODUCT_AUTHORED";

function runtimeError(message) {
  return new Error(`BATTLE_RUNTIME_${message}`);
}

/**
 * `resolve` supplies whatever battleMatchSelection needs to filter the schedule;
 * the default asks for the ordinary list rather than the entry-mode override.
 */
export function createBattleRuntime(options = {}) {
  // The normal title entry supplies the selected owned individuals. Legacy
  // research fixtures can still request their explicitly declared preset team.
  // Ownership and current individual fields are resolved by the application;
  // this runtime cannot create, heal or reroll a player's party at entry.
  const residentIds = options.residentIds ?? [];
  const playerIndividuals = options.playerIndividuals ?? null;
  const opponentIndividuals = options.opponentIndividuals ?? null;
  if(playerIndividuals!==null&&(!Array.isArray(playerIndividuals)||playerIndividuals.length<1||playerIndividuals.length>3))
    throw runtimeError('OWNED_PARTY_REQUIRED');
  // Which team stands in for the player is a stand-in, not a reading: a title
  // record names ONE opponent team and the player's own party is what fills the
  // other side in the original.
  const playerTeamIndex = options.playerTeamIndex ?? 1;
  const seed = options.seed ?? BATTLE_RNG_TRACED_MASTER_SEED;
  const rng = options.rng ?? createChannelRng(seed);
  // These are separate from the context's menu entryMode.
  const mode = options.mode ?? 0;
  const battleType = options.battleType ?? 0;
  const localTeamIndex=options.localTeamIndex??0;
  // BASELINE runs every battle as it ran before 2026-10-05. ORIGINAL wires each
  // combatant's personality and battle policy the way the original does; the
  // application chooses which modes use it.
  const personalityPolicy=options.personalityPolicy??'BASELINE';
  // Owner-approved improved AI (2026-10-13) is opt-in; the runtime default is
  // the original rule so parity fixtures and replays keep their behaviour.
  const aiPolicy=options.aiPolicy??BATTLE_AI_ORIGINAL;
  // Committed basic attacks (OWNER_APPROVED_ADAPTATION 2026-12-16) are opt-in the same way: the runtime
  // default releases a hit target's ordinary launches as the original does.
  const castPolicy=options.castPolicy??BATTLE_CAST_ORIGINAL;
  const taxonomyPolicy=options.taxonomyPolicy??BATTLE_TAXONOMY_ORIGINAL;
  let taxonomy=createBattleTaxonomyAdaptation({policy:taxonomyPolicy});
  // Burst evolution (OWNER_APPROVED_ADAPTATION 2026-11-02) is opt-in like the taxonomy: OFF keeps parity
  // fixtures and replays on the original rules. burstPlans[slot] is an owned partner's {form, tier}.
  const burstPolicy=options.burstPolicy??BATTLE_BURST_OFF;
  const burstPlans=Array.isArray(options.burstPlans)?options.burstPlans:[];
  // Awakening raising (Owner 2026-11-02): in an interactive battle the local team's partners wait READY for the
  // player's call (requestBurst); headless runs and replays burst at once as before.
  const burstManual=options.burstManual===true;
  let burst=createBattleBurst({policy:BATTLE_BURST_OFF});
  // Tamer skill cards (ROADMAP_R4_20261118): opt-in per battle; no hand, no effect.
  let skillCards=createBattleSkillCards();
  // Sponsor stake contract (AWAKENING_OVERDRIVE_20261109): the rift gambit fights a foe 20 % stronger -- its damage
  // dealt is multiplied and its damage taken divided by the same factor, after every other rule.
  let foeBoostPercent=0;
  const foeScaled=(slot,targetSlot,damage)=>{
    if(!(foeBoostPercent>0)||!(damage>0))return damage;
    const factor=1+foeBoostPercent/100,foe=team=>team!==localTeamIndex;
    let scaled=damage;
    if(foe(battleTeamOfSlot(slot)))scaled*=factor;
    if(foe(battleTeamOfSlot(targetSlot)))scaled/=factor;
    return Math.max(1,Math.trunc(scaled));
  };
  // Owner-approved arena hazards (2026-10-18) are opt-in per battle. Off keeps
  // every parity fixture and replay byte-for-byte on the original rules.
  // Arena hazards are injected (createBattleArenaHazards), never imported here,
  // so the public module closure stays free of the local-review hazard layer.
  const createArenaHazards=typeof options.arenaHazards==='function'?options.arenaHazards:null;
  let arenaHazards=null;
  // A fall ends ashore: move the native world point the VM reads (the actor
  // copies it next advance). x/y in native px only; height and facing stay.
  function writeNativePoint(s,[x,y]){
    const m=nativeActors.memory,p=m.readU32(nativeActors.address(s),0x2c);
    if(!p)return;m.writeU32(p,0,Math.round(x*4096));m.writeU32(p,4,Math.round(y*4096));
    const actor=nativeActors.actorOf(s);if(actor){m.writeU32(actor,0x24,Math.round(x*4096));m.writeU32(actor,0x28,Math.round(y*4096));}
  }
  if(!BATTLE_AI_POLICIES.includes(aiPolicy))throw runtimeError('AI_POLICY_UNKNOWN');
  if(!BATTLE_CAST_POLICIES.includes(castPolicy))throw runtimeError('CAST_POLICY_UNKNOWN');
  if(!['BASELINE','ORIGINAL'].includes(personalityPolicy))throw runtimeError('PERSONALITY_POLICY_UNKNOWN');
  if(![0,1].includes(localTeamIndex)||localTeamIndex!==0&&mode!==3)throw runtimeError('LOCAL_TEAM_CONTEXT_REQUIRED');
  if(opponentIndividuals!==null&&(![3,4,5].includes(mode)||!playerIndividuals||!Array.isArray(opponentIndividuals)
    ||opponentIndividuals.length<1||opponentIndividuals.length>3
    ||new Set([...playerIndividuals,...opponentIndividuals].map(p=>p.instanceId)).size!==playerIndividuals.length+opponentIndividuals.length))
    throw runtimeError('DISTINCT_LOCAL_TEAMS_REQUIRED');
  if (!Number.isSafeInteger(mode) || mode < 0 || mode > 5) throw runtimeError("MODE_MUST_BE_0_TO_5");
  if (!Number.isSafeInteger(battleType) || battleType < 0) throw runtimeError("INVALID_BATTLE_TYPE");
  const economyContextEvidence = options.mode === undefined || options.battleType === undefined
    ? BATTLE_RUNTIME_DEFAULT_ECONOMY_CONTEXT_EVIDENCE : "CALLER_SUPPLIED";
  // The app supplies the same calendar/rank read by the status and Schedule
  // views. A missing legacy date does not silently select Autumn Day 4.
  const schedule = options.schedule ? { ...options.schedule } : null;
  const scheduleEvidence = options.schedule ? "CALLER_SUPPLIED" : BATTLE_RUNTIME_DEFAULT_SCHEDULE_EVIDENCE;

  const localVerdict=verdict=>localTeamIndex===0?verdict
    :verdict===BATTLE_OUTCOME_TEAM_ZERO_AHEAD?BATTLE_OUTCOME_TEAM_ONE_AHEAD
    :verdict===BATTLE_OUTCOME_TEAM_ONE_AHEAD?BATTLE_OUTCOME_TEAM_ZERO_AHEAD:verdict;
  const localPresentationOutcome=outcome=>{
    if(localTeamIndex===0)return outcome;
    const verdict=outcome.verdict==='TEAM_ZERO_AHEAD'?'TEAM_ONE_AHEAD':outcome.verdict==='TEAM_ONE_AHEAD'?'TEAM_ZERO_AHEAD':outcome.verdict;
    const winningTeam=outcome.winningTeam===null?null:1-outcome.winningTeam;
    return deepFreeze({...outcome,verdict,winningTeam});
  };

  /**
   * A creature's level fields keyed by the creature offsets the resolver reads,
   * which is the shape battleDamageInputs asks for. The mapping between preset
   * field and creature offset is battleCreatureBuild's, so this only re-keys it.
   */
  function defenceLevelsOf(creature) {
    const levels = {};
    for (const entry of BATTLE_CREATURE_STAT_MAP) {
      if (entry.level === null) continue;
      levels[entry.level] = creature.levels[entry.preset] ?? 0;
    }
    return levels;
  }

  // The 596-record move table keyed by the id AI selection returned. A decision
  // that named no action has no record, and the walk then does nothing.
  function moveRecordFor(decision) {
    const actionId = decision?.action?.actionId??decision?.actionId;
    if (!Number.isSafeInteger(actionId)) return null;
    // The catalog key is "moves". It was "battle-moves" here for a while and the
    // try/catch swallowed the miss, so every committed action carried a null
    // move and neither the script path nor the contact walk ever ran. A lookup
    // that fails is now a thrown error rather than a silent null.
    return getBattleCatalogRecord("moves", actionId);
  }

  /**
   * OVL19 0x0211C714 into 0x0211C92C, with the roster the walk sees.
   *
   * The contact walk visits the OTHER team's three slots, because a combatant's
   * three target slots are its opponents. Which three the ROM puts there is the
   * move script's business and is not traced, so the opposing team in slot order
   * is a PRODUCT_AUTHORED stand-in and this is the one place that says so.
   */
  /**
   * The committed action's move script, run on the traced VM.
   *
   * This is the ordinary attack path: kinds 0 and 1 reach the damage term, and
   * they get there through a script that calls 0x0211D71C. The contact walk
   * below is the smaller sibling for kinds 2 and 3.
   */
  // The VM and its memory hang off the action HERE rather than on the action
  // itself: battleSession puts committed actions into its event stream and deep
  // freezes it, and a live VM's slots are typed arrays that cannot be frozen. It
  // also keeps the battle lane's data plain, which is where that line belongs.
  const scriptStates = new WeakMap();
  let nextActionId = 0, nextContactId = 0;
  const confirmedContacts = [];
  // Who dealt what, counted where the hit lands. Two devices that run the same battle count the same numbers;
  // a count rebuilt from redraws does not, because several frames can fall into one redraw.
  const damageRecord = { damage: new Map(), knockouts: new Map(), lastHitter: new Map(), down: new Set() };
  const neutralReleases = [];
  let nativeActors=null,effectActors=null;
  const nativeLaunches=new Set(), nativeHistory=[], launchNumbers=new WeakMap(); // object numbers are used again; `cast` never is
  let launchCount=0;
  const impactEffects=createBattleImpactEffects();
  const soundEvents=createBattleSoundEvents();
  let impactFlashFrame=-1;
  const timingIssues=new Set();
  const contacts={projectileCalls:0,projectileHits:0,meleeCalls:0,history:[]};
  const poseWaitAdaptations=[];
  let specialPrelude = null;
  const opening = createBattleOpeningPhase(options.openingTiming);

  function prepareActionLaunch(slot,action){
    const state=scriptStateFor(action);if(state.prepared)return !state.refused;
    state.prepared=true;
    const actor=session.slots[slot],m=nativeActors.memory,wrapper=nativeActors.address(slot);
    const targetAddress=m.readU32(wrapper,0x5c),targetIndex=session.slots.findIndex((c,i)=>c&&nativeActors.address(i)===targetAddress);
    if(!actor){state.refused=true;return false;}
    actor.field154=m.readU32(wrapper,0x154);
    const guard=normalBattleLaunchGuard({owner:actor,move:action.move,globalLock:session.slots.some(c=>c?.field94),
      objectFlags:m.readU32(0x11000000+action.index*0x2000,0),target:session.slots[targetIndex]});
    state.guard=guard;
    if(!guard.accepted){state.refused=true;return false;}
    actor.metricLimit=guard.resourceAfter;nativeActors.syncCombatants();
    beginBattlePresentationEngagement({slots:session.slots,actors:nativeActors,slot,targetSlot:targetIndex,action,
      notify:(i,n)=>hitRuntime.notify(i,n)});
    // Notification 1 is the completed recovery's idle entry. The existing
    // launch adapter now requests its committed move's family as on first launch.
    if(!session.normalFlow){const request=projectBattleCharacterRequest(actor.field17C===1?{...actor,field17C:0}:actor);
      if(request.sequenceId!==null)nativeActors.requestSequence(slot,request.sequenceId,request.timingEvidence);}
    return true;
  }

  // Reuse the exclusive prelude frame branch after the normal launch guards.
  // Its screen framing remains a separately bounded mobile adaptation.
  function prepareSpecialPrelude(slot, action) {
    const state = scriptStateFor(action);
    if (state.preludeDone) return false;
    const input = battleSpecialPreludeInputs(session.slots[slot]?.speciesId, action.move);
    if (!input) return false;
    if (!specialPrelude) {
      specialPrelude = {slot,action,input,startFrame:session.frame+1,sample:sampleBattleSpecialPrelude(input,0)};
      runCommittedScript({slot,action,slots:session.slots,rng:session.rng,session,preludeOnly:true});
    }
    return true;
  }

  function getSpecialPrelude() {
    if (!specialPrelude) return null;
    const {slot,action,startFrame,sample} = specialPrelude;
    return {slot,moveId:action.move.recordIndex,startFrame,...sample,
      timingEvidence:'ROM_PRELUDE_VM_FROM_NORMAL_SELECTION',
      framingEvidence:'MOBILE_VIEWPORT_ADAPTATION_WORLD_POSITIONS_PARTIAL'};
  }

  function scriptStateFor(action) {
    let state = scriptStates.get(action);
    if (!state) {
      state = { memory: new Map(), script: {}, actionId: ++nextActionId };
      scriptStates.set(action, state);
    }
    return state;
  }

  function runCommittedScript({ slot, action, slots, rng, session,preludeOnly=false }) {
    const move = action?.move;
    if (!move) return null;
    const state = scriptStateFor(action);
    // runMoveScript can initialize an inactive VM for a NEW invocation. A
    // committed action has only one invocation: completion must not restart it
    // and apply its damage again on the following frame.
    if (state.finished) return state.lastRun;
    const ownerObject=nativeActors.address(slot);
    if(!state.launch){
      const targetSlot=action.targetSlot,point=nativeActors.targetPoint(targetSlot);
      if(!point)return null;
      state.launch=createBattleNativeLaunch({memory:nativeActors.memory,index:action.index,
        owner:ownerObject,ownerSlot:slot,target:nativeActors.address(targetSlot),point,record:move,
        skipPrelude:state.preludeDone===true,onSupport:()=>applySupportFromLaunch(slot,action,state),
        advanceOwned:object=>effectActors.advanceOwned(object),callNative(routine,args) {
        // OWNER_APPROVED_ADAPTATION 2026-10-13. While a special holds the owner's
        // +94 lock, its scripts wait for the owner's pose through 0211D3A8 ->
        // 02047C48 (actor+0x7C == 0); 02120900 has no other exit (CPU oracle).
        // An unengaged projectile may hit the owner on its launch frame
        // (0210D690 / 0211D7C0), and the owner's hit reaction, which keeps
        // running in the exclusive branch (0210D534), replaces that pose and
        // ends on a looping idle that never finishes: the battle waits forever.
        // A script pose replaced by the owner's own notification lane counts as
        // finished. Hits, damage, costs and the reaction itself are unchanged.
        const ownerActor=nativeActors.actorOf(slot);
        const engaged=args[0]===ownerActor&&slots[slot]?.field94===0x11000000+action.index*0x2000;
        // A support launch (state 16, prelude 02120D03) waits on the pose its own notification 12 asked for, not on a
        // script pose; once a hit on the launch frame has put the owner back on its looping idle (notification 1), that wait has no exit.
        const launchPoseLost=state.scriptPose===undefined&&move.pointer1C===0x02120d03&&slots[slot]?.field17C===1;
        if(routine===0x02047c48&&engaged&&(state.scriptPose!==undefined||launchPoseLost)){
          const current=nativeActors.animationRequestOf(slot);
          if(current&&(launchPoseLost||current.sequenceRequestId!==state.scriptPose)&&current.timingEvidence==='ROM_NOTIFICATION_UPDATE'){
            const phase=state.launch?.snapshot().phase??'PRELUDE';
            if(!state.poseAdapted?.has(phase)){(state.poseAdapted??=new Set()).add(phase);
              poseWaitAdaptations.push({frame:session.frame,slot,moveId:move.recordIndex,actionIndex:action.index,phase,
                preludeFrame:specialPrelude?.action===action?specialPrelude.sample.frame:null,
                reason:'OWNER_POSE_REPLACED_BY_NOTIFICATION',replacedBy:current.timingEvidence,adaptation:'OWNER_APPROVED_ADAPTATION_2026-10-13'});
              if(poseWaitAdaptations.length>32)poseWaitAdaptations.shift();}
            return 1;
          }
        }
        const actorResult=nativeActors.call(routine,args);
        if(engaged&&(routine===0x02047904||routine===0x020479a4))state.scriptPose=nativeActors.animationRequestOf(slot)?.sequenceRequestId;
        if(actorResult!==undefined)return actorResult;
        const origin = routine === 0x0211b264 ? {
          actionId:state.actionId, moveId:move.recordIndex, slot,
          ...(state.impactContactId ? {contactId:state.impactContactId} : {}),
          ...(state.supportTarget !== undefined ? {supportTarget:state.supportTarget} : {})
        } : null;
        const effectResult=effectActors.call(routine,args,origin);if(effectResult!==undefined)return effectResult;
        const soundResult=soundEvents.call(routine,args,session.frame,move.recordIndex);if(soundResult!==undefined)return soundResult;
        const impactResult=impactEffects.call(nativeActors.memory,routine,args,{slot,moveId:move.recordIndex});if(impactResult!==undefined)return impactResult;
        if ((routine===0x02114320 || routine===0x0211436c) && args[0]===ownerObject) {
          const movement=BATTLE_SPECIES_MOVEMENT[slots[slot]?.speciesId];
          return movement?.[routine===0x02114320?'walkQ12':'runQ12'];
        }
        // The attack native delegates its body here, where the roster is.
        if (routine === BATTLE_ACTION_APPLY_BODY) {
          const applied = applyActionFromScript(session, slot, move, rng,args[2]??0,state,args[0]);
          return applied ? applied.hits.length : 0;
        }
        if(routine===0x020431d4)return rng.next(args[0]);
        return undefined;
      }});
      nativeLaunches.add(state.launch);launchNumbers.set(state.launch,++launchCount);
    }
    const run=state.launch.step({preludeOnly});
    state.lastRun = run;
    state.finished = state.launch.snapshot().phase==='DONE';
    return {...run,active:!state.finished};
  }

  function applySupportFromLaunch(slot,action,state) {
    const move=action.move,slots=session.slots,ownTeam=battleTeamOfSlot(slot);
    if (move.recordIndex >= 28 && move.recordIndex <= 30) {
      neutralReleases.push({actionId:state.actionId, moveId:move.recordIndex, slot, frame:session.frame});
      if (neutralReleases.length > 32) neutralReleases.shift();
    }
    const targetSlots=slots.flatMap((c,i)=>c&&battleTeamOfSlot(i)===ownTeam?[{slot:i,currentHp:c.currentHp}]:[]);
    const singleTarget=slots[action.targetSlot]?{slot:action.targetSlot,currentHp:slots[action.targetSlot].currentHp}:null;
    const plan=planBattleContactTargets({actionField50:move.kind,actionField54:move.targetMode,singleTarget,targetSlots});
    for(const visit of plan.visits){
      if(visit.outcome!==BATTLE_CONTACT_ACCEPTED)continue;
      const targetSlot=isSingleTargetSelector(move.targetMode)?action.targetSlot:targetSlots[visit.slot].slot;
      state.supportTarget = targetSlot;
      try { state.launch.startImpact({targetObject:nativeActors.address(targetSlot),xyz:nativeActors.position(targetSlot)}); }
      finally { delete state.supportTarget; }
      hitRuntime.support(targetSlot, move, {actionId:state.actionId, moveId:move.recordIndex, casterSlot:slot});
    }
  }

  /**
   * OVL19 0x0211D740, the body both attack natives enter. The script reaches it
   * through 0x0211D71C with a kind read out of Q12, or through 0x0211D70C with
   * the kind forced to 13.
   *
   * battleScriptNatives deliberately knows nothing about battle state, so it
   * delegates here. This is where the roster walk, the resolver and the HP write
   * meet -- all three of them modules this lane already traced.
   */
  function applyActionFromScript(session, slot, move, rng,parameters=0,state=null,nativeKind=13) {
    const roster = session.slots;
    const attacker = roster[slot];
    if (!attacker || !move) return null;
    contacts[parameters?'projectileCalls':'meleeCalls']++;
    // Only this native collision path certifies which allocated actor supplies the contact box.
    if (parameters) effectActors.noteContactProbe(parameters, state?.actionId, move.recordIndex, slot);

    const walk = selectActionTargets({ roster, attacker });
    const hits = [];
    for (const targetSlot of walk.targets) {
      if (targetSlot === slot) continue;
      const defender = roster[targetSlot];
      const attackerCreature = builtRoster?.[slot];
      const defenderCreature = builtRoster?.[targetSlot];
      if (!defender || !attackerCreature || !defenderCreature) continue;
      if(!battleHitEligible(defender,move.kind))continue;
      if(nativeActors){
        const b=nativeActors.box(targetSlot),m=nativeActors.memory;if(!b)continue;
        if(parameters!==0){
          if(!effectActors.has(parameters)||!battleNativeProjectileContact(effectActors.box(parameters),effectActors.position(parameters),
            m.readU32(parameters,0xc)|0,m.readU32(parameters,0x10)|0,b,nativeActors.position(targetSlot)))continue;
        }else if(!nativeActors.box(slot)||!battleNativeMeleeContact(nativeActors.box(slot),nativeActors.position(slot),
          m.readU32(nativeActors.actorOf(slot),0x6dc),b,nativeActors.position(targetSlot)))continue;
      }
      const impactOffset=state?.launch ? nextBattleImpactOffset(nativeActors.memory,state.launch.object,0x20000000) : [0,0,0];
      const inputs = damageInputsFor({
        attacker: {
          attackerLevel: attackerCreature.levels.field18 ?? 0,
          buffCode: attacker.field160 ?? 0,
          statusCode: attacker.statusCode ?? 0
        },
        defender: {
          currentHp: defender.currentHp,
          levels: defenceLevelsOf(defenderCreature),
          buffCode: defender.field160 ?? 0
        },
        action: { power: move.power ?? 0, elementSelector: move.elementSelect ?? 0 }
      });
      if (!inputs) continue;
      const resolvedNative = resolveBattleDamage({ ...inputs, rng, critBonus: taxonomy.critBonus(slot) + skillCards.critBonus(slot) });
      // The Guts card looks at the hit as it lands, so a strengthened foe's bonus counts before it.
      const resolved = {...resolvedNative, damage: skillCards.scaleDamage({attackerSlot: slot, defenderSlot: targetSlot,
        signature: signatureMoves[slot] === move.recordIndex, defenderHp: defender.currentHp, damage: foeScaled(slot, targetSlot, burst.scaleDamage({attackerSlot: slot, defenderSlot: targetSlot,
        damage: taxonomy.scaleDamage({attackerSlot: slot, defenderSlot: targetSlot,
          elementSelector: move.elementSelect ?? 0, damage: resolvedNative.damage, signature: signatureMoves[slot] === move.recordIndex,
          defenderHpPercent: defender?.maxHp > 0 ? defender.currentHp * 100 / defender.maxHp : 100})}))})};
      const hpBefore = defender.currentHp;
      const origin = parameters ? effectActors.originOf(parameters) : state;
      const contactOwner = origin && origin.actionId === state?.actionId
        && (!parameters || (origin.moveId === move.recordIndex && origin.slot === slot))
        ? {actionId:origin.actionId, actorId:parameters ? effectActors.instanceOf(parameters) : null, attackerSlot:slot} : null;
      const result=hitRuntime.apply(targetSlot,{move,damage:resolved.damage,critical:resolved.critical,nativeKind,contactOwner,
        sourcePoint:parameters?effectActors.position(parameters):nativeActors.position(slot),statusInputs:{attackerIndex:inputs.statusAttackerIndex,
          selectedDefenseIndex:inputs.statusDefenderIndex,
          defenseIndex0x9C:defenceLevelsOf(defenderCreature)[0x9c],
          defenseIndex0xA0:defenceLevelsOf(defenderCreature)[0xa0],
          defenseIndex0xA4:defenceLevelsOf(defenderCreature)[0xa4]}});
      if(parameters){contacts.projectileHits++;contacts.history.push({frame:session.frame,moveId:move.recordIndex,slot,targetSlot,
        actor:parameters,sourcePoint:effectActors.position(parameters),hpAfter:defender.currentHp,result:result.code});
        if(contacts.history.length>128)contacts.history.shift();}
      let contactId=null;
      if (hpBefore > defender.currentHp) {
        damageRecord.damage.set(slot, (damageRecord.damage.get(slot) ?? 0) + hpBefore - defender.currentHp);
        damageRecord.lastHitter.set(targetSlot, slot);
      }
      if (hpBefore > defender.currentHp && contactOwner) {
        contactId=++nextContactId;
        confirmedContacts.push({ id: contactId, frame: session.frame, actionId: origin.actionId,
          actorId: contactOwner.actorId, slot, targetSlot, moveId: move.recordIndex,
          critical: resolved.critical === true, resolvedDamage: resolved.damage, resultCode: result.code,
          sourcePoint: parameters ? effectActors.position(parameters) : nativeActors.position(slot),
          casterPoint: nativeActors.position(slot), targetPoint: nativeActors.position(targetSlot), hpBefore, hpAfter: defender.currentHp });
        if (confirmedContacts.length > 128) confirmedContacts.shift();
      }
      hits.push({ slot: targetSlot, damage: resolved.damage, critical: resolved.critical });
      burst.onHit({attackerSlot:slot,defenderSlot:targetSlot,damage:resolved.damage,defenderMaxHp:defender.maxHp??0,defenderHp:defender.currentHp});
      arenaHazards?.onHit({move,attackerSlot:slot,targetPosition:nativeActors?.position(targetSlot)});
      if (state) state.impactContactId=contactId;
      try { state?.launch?.startImpact({targetObject:nativeActors.address(targetSlot),xyz:nativeActors.position(targetSlot),
        targetBox:nativeActors.box(targetSlot),resultCode:result.code,nativeKind,offset:impactOffset,
        onSpark:kind=>{
          return impactEffects.spawnNative(nativeActors.memory,{owner:state.launch.object,target:nativeActors.address(targetSlot),
            contactId, type:kind==='SECONDARY_3D'?(attacker.speciesId>=72?3:2):(defender.speciesId>=72?1:0),offset:impactOffset});
        }}); } finally { if (state) delete state.impactContactId; }
    }
    return { hits, rejected: walk.rejected };
  }

  let builtRoster = null;
  // Per slot: the record index of its costliest move, the taxonomy adaptation's signature move.
  let signatureMoves = [];
  const signatureMoveOf=speciesId=>listMoveRecordsForSpecies(speciesId).filter(m=>m.actionCost>0)
    .sort((x,y)=>y.actionCost-x.actionCost)[0]?.recordIndex??null;
  // Burst true form (OWNER_APPROVED_ADAPTATION 2026-11-08, BURST_TRUE_FORM_20261108). A burst combatant IS its
  // form: the move ladder, the prelude, movement and element read session speciesId, the native actor carries
  // the form's animation graph and cell boxes, and its maximum follows the form's HP curve (burstHpRatio, the
  // current share kept). builtForm[slot] is the species and maximum it was built with; level-based stats stay
  // the individual's own. Only BURST_V1 plans ever change species, so parity runs are untouched.
  let builtForm=[];
  function maxHpAs(slot,speciesId){
    const built=builtForm[slot],ref=burst.planned(slot)?.base??built.speciesId;
    return Math.max(1,Math.round(built.maxHp*burstHpRatio(ref,speciesId)/burstHpRatio(ref,built.speciesId)));
  }
  function becomeSpecies(slot,speciesId){
    const c=session.slots[slot];
    if(!c||c.speciesId===speciesId)return;
    const maxHp=maxHpAs(slot,speciesId);
    c.currentHp=c.currentHp>0?Math.min(maxHp,Math.max(1,Math.round(c.currentHp*maxHp/c.maxHp))):0;
    c.maxHp=maxHp;c.speciesId=speciesId;
    taxonomy.setSpecies?.(slot,speciesId);
    if(signatureMoves.length)signatureMoves[slot]=signatureMoveOf(speciesId);
    if(nativeActors){nativeActors.swapSpecies(slot,speciesId);nativeActors.syncCombatants();}
  }
  // Between actions only: waiting at the cooldown gate, nothing in flight, standing (not hit, down or recovering).
  const BURST_SWAP_STANDING=new Set([0,1,8,9,10,11,12]);
  // An attacker in range goes 14 > 1 > 4 > 14 and hardly ever waits at the gate, so walking up or aiming counts as well while nothing it threw is still in the air.
  const between=c=>c.currentHp>0&&[1,4,5].includes(c.state)&&!c.field94&&(c.field17C??99)<=12&&!(c.launchSlots??[]).some(Boolean);
  const swappable=c=>between(c)||c.currentHp>0&&c.state===BATTLE_STATE_COOLDOWN_GATE&&!c.field94&&BURST_SWAP_STANDING.has(c.field17C);
  function settleBurstSpecies(liveSession){
    liveSession.slots.forEach((c,slot)=>{
      if(!c||!burst.planned(slot))return;
      const target=burst.species(slot)??builtForm[slot].speciesId;
      if(c.speciesId===target||!swappable(c))return;
      becomeSpecies(slot,target);
      // Caught aiming: the new body starts in its idle, which never ends, so the end of that pose would be waited for until the time limit.
      if(c.field17C>=8)hitRuntime.notify(slot,1);
      // It had chosen a move of its old body: it chooses again as what it is now.
      if(c.state!==BATTLE_STATE_COOLDOWN_GATE){c.state=1;c.stateCounter=-255;c.pendingDecision=null;}
    });
  }
  // HP in the scale the slot was built with (the saved individual never carries a burst form's maximum).
  const builtScaleHp=slot=>{const c=session.slots[slot],built=builtForm[slot];
    return !c||!built||c.maxHp===built.maxHp||c.currentHp<=0?c?.currentHp??0:Math.min(built.maxHp,Math.max(1,Math.round(c.currentHp*built.maxHp/c.maxHp)));};
  let chosen = null;
  let source = null;
  let roster = null;
  const observers = new Set();
  let unsubscribe = null;
  let tacticTap = null;

  let session = null;
  let hitRuntime = null;
  let completedRound = null;
  // Per slot: the original wiring the roster received or why it stayed on the
  // baseline reading, and how many launches the normal flow accepted.
  let personalityWiring = null;
  let launchTally = null;

  function stepMatch(liveSession) {
    if(liveSession.ended)return deepFreeze({frame:liveSession.frame,events:[],ended:true});
    // The opening never touches native flags, animation, AI, cooldown, clock or RNG.
    // Once released, the established timing/exclusive/session order is unchanged.
    if(!opening.advance())return deepFreeze({frame:liveSession.frame,events:[],ended:false});
    // A burst wrap holds the whole battle: no native frame, AI, clock or RNG advances while it plays.
    if(burst.holding()){
      // A bloodline that heals at the burst (時鋼) restores HP the moment the shell opens.
      for(const event of burst.hold(liveSession.frame))if(event.healPercent>0){const c=liveSession.slots[event.slot];
        if(c&&c.currentHp>0){c.currentHp=Math.min(c.maxHp,c.currentHp+Math.round(c.maxHp*event.healPercent/100));nativeActors?.syncCombatants();}}
      return deepFreeze({frame:liveSession.frame,events:[],ended:false});
    }
    nativeActors?.setFrame(liveSession.frame);
    nativeActors.updateWorldFlags();
    if(!advanceBattlePresentationTiming(nativeActors.memory,nativeActors.worldAddress)){
      liveSession.frame++;
      return deepFreeze({frame:liveSession.frame,events:[],ended:false});
    }
    const exclusiveOwner=liveSession.slots.find(c=>c?.field94)?.field94??0;
    if (exclusiveOwner) {
      nativeActors.updateWorldFlags(); // 0210D3A4 also precedes the exclusive branch.
      // D490 and D694 are mutually exclusive paths (D5F8 jumps to DA00).
      // CC7C additionally requires the owner's lock to name this exact action.
      for(const {slot,action} of liveSession.normalFlow.inFlight()){
        if(liveSession.slots[slot].field94!==0x11000000+action.index*0x2000)continue;
        const focus=specialPrelude?.action===action&&specialPrelude.sample.active?specialPrelude:null;
        const run=runCommittedScript({slot,action,slots:liveSession.slots,rng:liveSession.rng,session:liveSession,preludeOnly:!!focus});
        if(focus){
          focus.sample=sampleBattleSpecialPrelude(focus.input,focus.sample.frame+1);
          if(!focus.sample.active){
            if(scriptStateFor(action).launch.snapshot().phase==='PRELUDE')throw runtimeError('PRELUDE_NATIVE_TIMELINE_MISMATCH');
            scriptStateFor(action).preludeDone=true;
          }
        }
        if(run?.started&&!run.active&&!run.error)action.release();
      }
      const engaged=liveSession.slots.flatMap((c,i)=>c?.field94?[i]:[]);
      for(const slot of engaged)hitRuntime.step(slot); // D534: reaction/notification, not AI dispatch.
      nativeActors.advance(engaged);
      effectActors.advance({exclusive:true});
      impactEffects.advance({exclusiveOwner:liveSession.slots.find(c=>c?.field94)?.field94??0,
        isOwnerActive:owner=>Boolean(nativeActors.memory.readU32(owner,0xe4))});
      // Script contact, target reactions and their RNG continue; ordinary AI,
      // status timers, cooldown and the D93C battle clock remain paused.
      liveSession.frame += 1;
      if(!engaged.length)specialPrelude=null;
      return deepFreeze({frame:liveSession.frame,events:[],ended:false});
    }
    specialPrelude = null;
    impactEffects.advance({isOwnerActive:owner=>Boolean(nativeActors.memory.readU32(owner,0xe4))});
    const result = stepBattleSession(liveSession);
    nativeActors?.advance();
    effectActors?.advance();
    if(!liveSession.ended&&taxonomy.regen(liveSession.frame,liveSession.slots).length)nativeActors?.syncCombatants();
    if(!liveSession.ended&&skillCards.on){
      // A thrown card lands here, after the native step, where regeneration and the burst already write HP and TP.
      const cardStep=skillCards.step(liveSession.frame,liveSession.slots);
      if(cardStep.burstGaugePercent)burst.boostTeam(localTeamIndex,cardStep.burstGaugePercent);
      if(cardStep.changed)nativeActors?.syncCombatants();
    }
    if(!liveSession.ended){burst.step(liveSession.frame,liveSession.slots);settleBurstSpecies(liveSession);}
    if(arenaHazards&&!liveSession.ended){
      // After the native step, outside AI dispatch: read positions, write HP only.
      const changed=arenaHazards.step({slots:liveSession.slots,positionOf:s=>nativeActors.position(s),
        thunderStatOf:s=>builtRoster?.[s]?.stats?.field80??0,
        heatStatOf:s=>builtRoster?.[s]?.stats?.field70??0,
        setPositionOf:writeNativePoint});
      if(changed.length)nativeActors.syncCombatants();
    }
    if (liveSession.ended && completedRound === null) {
      // A stopped session receives no more VM frames. Release at the owning
      // runtime boundary so result navigation cannot strand scripts or VFX.
      for(const combatant of liveSession.slots){for(const action of [...(combatant?.launchSlots??[])])action?.release?.();
        combatant?.committedAction?.release?.();if(combatant)combatant.committedAction=null;}
      impactEffects.clear();
      effectActors.clear();
      completedRound = recordRoundOutcome({
        verdict: liveSession.verdict, battleType, flags: [], cursor: 0
      });
    }
    // A knock-out goes to whoever hit that partner last, whatever finished it (a hit, a burn, the field).
    for (const [index, combatant] of liveSession.slots.entries()) {
      if (!combatant || !damageRecord.lastHitter.has(index)) continue;
      if (combatant.currentHp > 0) { damageRecord.down.delete(index); continue; }
      if (damageRecord.down.has(index)) continue;
      damageRecord.down.add(index);
      const by = damageRecord.lastHitter.get(index);
      damageRecord.knockouts.set(by, (damageRecord.knockouts.get(by) ?? 0) + 1);
    }
    return result;
  }

  function listMatches() {
    if (!schedule) return deepFreeze([]);
    // WEEKLY_SEASON_20261110 (real-time clock): the caller's weekly schedule already chose the open titles.
    const resolved = Array.isArray(schedule.weeklyRecords) ? { source: "WEEKLY_SCHEDULE", records: schedule.weeklyRecords } : resolveMatchList(schedule);
    return deepFreeze(resolved.records.slice(0, BATTLE_RUNTIME_MATCH_CAP).map((recordIndex) => {
      const record = getMatchRecord(recordIndex);
      return deepFreeze({
        recordIndex,
        // The title is the record's own field; no name is invented for it.
        title: `MATCH ${String(recordIndex).padStart(2, "0")}`,
        // The prize and the fee this player meets: a title already won pays no second prize.
        ...titleMatchTerms(recordIndex, schedule.wonTitles),
        source: resolved.source,
        record
      });
    }));
  }

  return Object.freeze({
    listMatches,

    /** A sponsor contract's foe boost for the match about to start (percent; 0 clears it). */
    setFoeBoostPercent(percent){foeBoostPercent=Number.isSafeInteger(percent)&&percent>0&&percent<=100?percent:0;return foeBoostPercent;},
    /** The player calls a local partner's READY burst (awakening raising, Owner 2026-11-02); overLimit: the long press. */
    /** The player throws a tamer skill card from the hand (ROADMAP_R4_20261118). */
    requestSkillCard(id) {
      if(!session||session.ended)return Object.freeze({ok:false,reason:'NO_MATCH'});
      return skillCards.request(id,session.frame);
    },
    /** The hand on screen: each card's state and the frame the next one becomes playable. */
    getSkillCards() { return session&&!session.ended?skillCards.snapshot(session.frame):null; },
    /** Cross-wave carry-over state: exact drawn hand and played ids (never redrawn between waves). */
    getSkillCardCarryState() { return skillCards.on?skillCards.exportState():null; },
    requestBurst(slot,{overLimit=false}={}) {
      if(!session||battleTeamOfSlot(slot)!==localTeamIndex)return false;
      return burst.request(slot,{overLimit});
    },

    prepareOpening() {
      if(!session)throw runtimeError('NO_MATCH_STARTED');
      if(session.frame > 0 && !opening.snapshot().armed)throw runtimeError('OPENING_ALREADY_ACTIVE');
      return opening.prepare();
    },
    markOpeningReady() { return opening.ready(); },
    getOpening() { return opening.snapshot(); },

    /** Whether the schedule that produced this list was given or defaulted. */
    scheduleEvidence() {
      return scheduleEvidence;
    },

    /**
     * A tournament round names its opponent from the run's own pool rather than
     * from a title record, so it hands the team index straight in. startMatch
     * reads the same field either way, and a round carries no fee or payout of
     * its own: the prize belongs to the run.
     */
    chooseChampionshipRound({ category, teamIndex, cursor=0, totalRounds=category===0?3:5 } = {}) {
      if (source) throw runtimeError("MATCH_ALREADY_STARTED");
      if (![0,1].includes(category)) throw runtimeError("CHAMPIONSHIP_CATEGORY_REQUIRED");
      if (!Number.isSafeInteger(teamIndex) || teamIndex < 0) throw runtimeError("CHAMPIONSHIP_TEAM_REQUIRED");
      if(!Number.isInteger(cursor)||cursor<0||cursor>=totalRounds||totalRounds!==(category===0?3:5))throw runtimeError("CHAMPIONSHIP_ROUND_REQUIRED");
      chosen = deepFreeze({ recordIndex: category, payout: 0, entryFee: 0,
        championship: true, cursor, totalRounds, record: { field08: teamIndex } });
      return chosen;
    },

    chooseMatch(recordIndex) {
      if (source) throw runtimeError("MATCH_ALREADY_STARTED");
      const match = listMatches().find((entry) => entry.recordIndex === recordIndex);
      if (!match) throw runtimeError("MATCH_IS_NOT_OPEN");
      chosen = deepFreeze({...match,arenaIndex:options.arenaIndex??drawNativeTitleBattleArena(recordIndex,rng)});
      return chosen;
    },

    chooseFreeBattle({presetIndices,arenaIndex:fieldIndex}={}) {
      if(source)throw runtimeError('MATCH_ALREADY_STARTED');
      if(mode!==2||!Array.isArray(presetIndices)||![1,3].includes(presetIndices.length)||!FREE_BATTLE_ARENAS.includes(fieldIndex))
        throw runtimeError('FREE_BATTLE_CONTEXT_REQUIRED');
      chosen=deepFreeze({recordIndex:-1,freeBattle:true,presetIndices:[...presetIndices],arenaIndex:fieldIndex,
        payout:freeBattlePayout(presetIndices),entryFee:0,record:{}});
      return chosen;
    },

    choosePracticeBattle({arenaIndex:fieldIndex}={}){
      if(source)throw runtimeError('MATCH_ALREADY_STARTED');
      if(mode!==5||battleType!==0||!opponentIndividuals||!FREE_BATTLE_ARENAS.includes(fieldIndex))throw runtimeError('PRACTICE_CONTEXT_REQUIRED');
      chosen=deepFreeze({recordIndex:-1,practice:true,arenaIndex:fieldIndex,entryFee:0,payout:0,record:{}});return chosen;
    },

    choosePasswordBattle({arenaIndex:fieldIndex}={}){
      if(source)throw runtimeError('MATCH_ALREADY_STARTED');
      if(mode!==4||battleType!==0||!playerIndividuals||!opponentIndividuals||!FREE_BATTLE_ARENAS.includes(fieldIndex))
        throw runtimeError('PASSWORD_BATTLE_CONTEXT_REQUIRED');
      chosen=deepFreeze({recordIndex:-1,password:true,arenaIndex:fieldIndex,entryFee:0,payout:0,record:{}});return chosen;
    },

    chooseLinkBattle({arenaIndex:fieldIndex}={}){
      if(source)throw runtimeError('MATCH_ALREADY_STARTED');
      if(mode!==3||battleType!==0||!playerIndividuals||!opponentIndividuals||!FREE_BATTLE_ARENAS.includes(fieldIndex))
        throw runtimeError('LINK_BATTLE_CONTEXT_REQUIRED');
      chosen=deepFreeze({recordIndex:-1,link:true,arenaIndex:fieldIndex,entryFee:0,payout:0,record:{}});return chosen;
    },

    listSelectableArenas(){return FREE_BATTLE_ARENAS.map(index=>({index,identifier:BATTLE_PRESENTATION_ARENAS[index].identifier}));},
    // Local review QA only (the app exposes it on loopback with arenaHazards):
    // the same heat rule a landed 400-power fire special applies, at a slot's
    // feet, so melt -> warning -> fall -> recovery can be exercised on demand.
    qaArenaHeat(slot){
      if(!arenaHazards||!nativeActors||!session?.slots?.[slot])return 0;
      const [x,y]=nativeActors.position(slot).map(v=>v/4096);
      const r=arenaHazards.rules.heat;
      return arenaHazards.grid.heatIceAt(x,y,{radius:r.radiusCells,amount:r.base+400*r.perPower,source:'QA_REVIEW'},[]);
    },
    // Same water rule a landed water-palette hit applies, at a slot's feet.
    qaArenaWater(slot){
      if(!arenaHazards||!nativeActors||!session?.slots?.[slot])return 0;
      const [x,y]=nativeActors.position(slot).map(v=>v/4096);
      return arenaHazards.grid.coolLavaAt(x,y,{radius:arenaHazards.rules.lava.coolRadiusCells,seconds:arenaHazards.rules.lava.coolSeconds,source:'QA_REVIEW'},[]);
    },
    // Place a slot at native (x, y) with the same write a fall recovery uses.
    qaArenaPlace(slot,x,y){if(arenaHazards&&nativeActors&&session?.slots?.[slot])writeNativePoint(slot,[x,y]);},

    getChosenMatch() {
      return chosen;
    },

    economyContextEvidence() {
      return economyContextEvidence;
    },

    getEconomyContext() {
      if (!chosen) throw runtimeError("NO_MATCH_CHOSEN");
      return deepFreeze({
        recordIndex: chosen.recordIndex, mode, battleType,
        payout: chosen.payout, entryFee: chosen.entryFee, expectedRounds: 1
      });
    },

    // Domain result, independent of the view's translated verdict labels.
    // This runtime runs one match; it does not initialize or claim unused rounds.
    getSettlementResult() {
      if (!session) throw runtimeError("NO_MATCH_STARTED");
      return deepFreeze({
        ended: session.ended,
        verdict: localVerdict(session.verdict),
        reason: session.endReason,
        battleType, mode, matchIndex: chosen.recordIndex,
        roundCursor: completedRound?.cursor ?? 0,
        ...(skillCards.on?{skillCards:skillCards.rewards()}:{}),
        outcomeEntries: completedRound ? [...(mode===3?recordRoundOutcome({verdict:localVerdict(session.verdict),battleType,flags:[],cursor:0}).flags:completedRound.flags)] : [],
        ...(playerIndividuals&&session.ended&&![3,4].includes(mode)?{individualResults:roster.slice(0,chosen.practice?6:3).flatMap((creature,i)=>creature?[{
          instanceId:creature.instanceId,nativeProfile:settleOwnedBattleIndividual(creature.nativeProfile,{
            // Black Iron's opening TP may exceed the maximum during the match; the saved TP never does.
            currentHp:builtScaleHp(i),metricLimit:Math.min(session.slots[i].metricLimit,session.slots[i].metricBase),
            verdict:session.verdict,mode,teamIndex:Math.floor(i/3),rewardPercent:taxonomy.rewardPercent(Math.floor(i/3)),...(chosen.championship?{event:chosen.recordIndex,cursor:chosen.cursor+1,totalRounds:chosen.totalRounds}:{})})}]:[])}:{}),
        ...(taxonomy.rewardPercent(localTeamIndex)!==100?{rewardPercent:taxonomy.rewardPercent(localTeamIndex)}:{}),
        // What a sponsor contract judges: local partners down, the match length and the foe boost it fought.
        ...(session.ended?{contractStats:{partnerDowns:session.slots.filter((c,slot)=>c&&battleTeamOfSlot(slot)===localTeamIndex&&c.currentHp<=0).length,
          seconds:Math.round(session.frame/60*10)/10,foeBoostPercent}}:{}),
        // Burst forms the local team took this match (encyclopedia registration).
        ...(burst.bursts().some(b=>battleTeamOfSlot(b.slot)===localTeamIndex)
          ?{bursts:burst.bursts().filter(b=>battleTeamOfSlot(b.slot)===localTeamIndex).map(b=>b.form)}:{})
      });
    },

    /** Build the six and open a presentation source over the live session. */
    startMatch() {
      if (!chosen) throw runtimeError("NO_MATCH_CHOSEN");
      if (source) return source;

      // A title record names an opponent team; the team names preset indices.
      // +0x08 is the permutation this lane already found is NOT the identity.
      const teamIndex = chosen.record.field08 ?? -1;
      const presetIndices = chosen.practice||chosen.password||chosen.link?[]:chosen.freeBattle?chosen.presetIndices:expandOpponentTeam(teamIndex);
      const playerPresets = residentIds.length > 0 || playerIndividuals ? [] : expandOpponentTeam(playerTeamIndex);
      roster = buildBattleRoster({ residentIds, presetIndices, playerPresetIndices: playerPresets });
      if(playerIndividuals){
        const owned=playerIndividuals.map(buildOwnedBattleCreature);
        while(owned.length<3)owned.push(null);
        roster=deepFreeze([...owned,...roster.slice(3)]);
      }
      if(chosen.practice||chosen.password||chosen.link){
        const owned=opponentIndividuals.map(buildOwnedBattleCreature);while(owned.length<3)owned.push(null);
        roster=deepFreeze([...roster.slice(0,3),...owned]);
      }
      builtRoster = roster;

      // The twelve shared in-flight objects, as battleLaunchPool models them:
      // bit 0 of each first word is the in-use flag, and the allocator returns
      // the lowest free index or -1. A committed action claims one; a battle
      // that has exhausted the pool simply cannot launch, which is the ROM's
      // behaviour and not an error.
      const pool = new Array(BATTLE_LAUNCH_POOL_SIZE).fill(0);
      personalityWiring = roster.map((creature) => !creature ? null
        : personalityPolicy === 'ORIGINAL' ? originalPersonalityFields(creature) : { fields: null, reason: 'BASELINE_POLICY' });
      launchTally = roster.map((creature) => creature ? { launched: 0, refused: 0, refusedBy: {} } : null);
      session = createBattleSession({
        personalityPolicy,
        baselineSlots: personalityWiring.flatMap((wiring, slot) => wiring && !wiring.fields ? [slot] : []),
        waitForNativeAction:true,
        stepNotification:slot=>hitRuntime.step(slot),
        onFrameEvents:(slot,events,before)=>hitRuntime.frameEvents(slot,events,before),
        notify:(slot,code)=>hitRuntime.notify(slot,code),
        roster: roster.map((creature, slot) => {
          const fields = combatantFieldsFor(creature, slot, personalityPolicy);
          // State 3 is the cooldown gate, which is where a combatant waits
          // between actions. Starting them in state 1 let every one of them
          // commit on every frame and a match was over in three.
          return fields
            ? createSessionCombatant({ state: BATTLE_STATE_COOLDOWN_GATE, field28: 0, statePeriod: 1, ...fields })
            : null;
        }),
        rng,
        allocateAction(slot, decision, launchContext=null) {
          const move=moveRecordFor(decision);if(!move)return null;
          // Normal states supply the original packed-team target. Preserve the
          // scalar fixture fallback for callers without the normal adapter.
          const targetSlot=launchContext?.targetSlot??(decision.target?.kind==='SELF'?slot
            : Number.isInteger(decision.target?.index)?decision.target.index
            : session.slots.findIndex((c,i)=>c&&c.currentHp>0&&battleTeamOfSlot(i)!==battleTeamOfSlot(slot)));
          // Normal launches allocate from the object pool alone (0x0210F8C4
          // never reads the target). A cleared +0x5C reaches the initialiser,
          // which refuses it (0x0211C0A0) so state 14/15 releases and re-gates.
          // Only the scalar fixture adapter still needs a target to allocate.
          if(targetSlot<0&&!launchContext)return null;
          const index = allocateLaunchObject(pool);
          if (index < 0) return null;
          pool[index] = 1;
          if(!session.normalFlow)nativeActors.memory.writeU32(nativeActors.address(slot),0x5c,nativeActors.address(targetSlot));
          const action = {
            index,
            slot,
            // The move record the action names, which is what the contact walk
            // and the resolver both read their fields off.
            move,targetSlot,targetEvidence:launchContext?'ROM_NORMAL_TARGET_02111F20':decision.target?'ORIGINAL_TARGETED_DECISION':'EXISTING_SINGLE_TARGET_ADAPTER_PARTIAL',
            release() { const launch=scriptStates.get(action)?.launch;
              endBattlePresentationEngagement({slots:session.slots,actors:nativeActors,slot,object:0x11000000+index*0x2000});
              impactEffects.retireOwner(0x11000000+index*0x2000);
              if(launch){nativeHistory.push(launch.snapshot());if(nativeHistory.length>32)nativeHistory.shift();launch.dispose();nativeLaunches.delete(launch);}
              if(launchContext)session.normalFlow.releaseSlot(slot,launchContext.launchIndex,action);
              else if(session.slots[slot]?.currentHp>0 && ![15,18,19,20,21].includes(session.slots[slot].field17C))nativeActors.requestSequence(slot,0,'EXISTING_DISPATCH_RELEASE_TIMING_PARTIAL');
              pool[index] = releaseLaunchObject(pool[index]); }
          };
          return action;
        },
        resolveContact(input) {
          const lock=session.slots[input.slot]?.field94;
          if(lock&&lock!==0x11000000+input.action.index*0x2000)return null;
          if(!prepareActionLaunch(input.slot,input.action))return {hits:[],terminal:true};
          if (prepareSpecialPrelude(input.slot,input.action)) return null;
          // The launch owns prelude/primary/auxiliary ordering; kind2/3 support
          // is called once at C714 after the prelude, not on every frame.
          const run = runCommittedScript({ ...input, session });

          // Existing 0211CD80 completion seam now receives real VM completion.
          // It still does not claim missing child/native object-graph lifetime.
          return run?.started && !run.active && !run.error ? {hits:[],terminal:true} : null;
        }
      });
      // Owned partners bring their plan; a preset that was a former 覺醒體/究極體 starts as the 成熟期 that
      // bursts into it, at the form's strength.
      burst=createBattleBurst({policy:burstPolicy,plans:session.slots.map((c,slot)=>{
        if(!c)return null;
        if(burstPlans[slot])return burstManual&&battleTeamOfSlot(slot)===localTeamIndex?{...burstPlans[slot],manual:true}:burstPlans[slot];
        if(roster[slot]?.instanceId)return null;
        const tier=burstFormTier(c.speciesId),bases=burstBasesFor(c.speciesId);
        return tier&&bases.length?{form:c.speciesId,tier,baseline:burstMultiplier(tier),base:bases[0]}:null;
      })});
      // Burst true form (Owner 2026-11-08): each slot remembers the species and maximum it was built with; a
      // preset's 成熟期 becomes that species (moves, element, HP) before anything copies the opening stats.
      // 蓄能 (the commander talent, JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B): the tamer's side starts with that
      // many gauge points. getBattleCommander gives it only where commander talents act (never link or password).
      burst.boostTeam(localTeamIndex,options.commander?.openingAwakening);
      builtForm=session.slots.map(c=>c?{speciesId:c.speciesId,maxHp:c.maxHp}:null);
      session.slots.forEach((c,slot)=>{const target=burst.species(slot);if(c&&target!==null)becomeSpecies(slot,target);});
      // Taxonomy adaptation (Owner 2026-10-29): both teams, before the actors copy the opening stats.
      // The commander talent line (TAMER_TALENTS_T3_20261118) rides it for the local team; the application passes none for password and link battles.
      taxonomy=createBattleTaxonomyAdaptation({policy:taxonomyPolicy,speciesBySlot:session.slots.map(c=>c?.speciesId??null),teamOf:battleTeamOfSlot,
        commander:options.commander?{...options.commander,team:localTeamIndex}:null});
      signatureMoves=session.slots.map(c=>c?signatureMoveOf(c.speciesId):null);
      taxonomy.applyStart(session.slots);
      skillCards=createBattleSkillCards({hand:Array.isArray(options.skillCards)?options.skillCards:[],team:localTeamIndex,teamOf:battleTeamOfSlot,
        clearStatus:slot=>hitRuntime.clearStatus(slot)});
      if(Array.isArray(options.skillCardsPlayed)&&options.skillCardsPlayed.length)skillCards.restorePlayed(options.skillCardsPlayed);
      session.holdsAction=skillCards.on?slot=>skillCards.holdsAction(slot):null;
      nativeActors=createBattleNativeActors({slots:session.slots,creatures:roster,stands:normalBattleStands(session.slots)});
      soundEvents.attach(nativeActors.memory);
      // Use the same species move list as current normal selection. Appended
      // resident moves remain outside this roster adapter until connected. A slot that may burst (or revert) also
      // brings the moves of every species it can become, so their effect banks are loaded from the start.
      const demand=battleEffectBankDemand(session.slots.map((c,slot)=>{
        if(!c)return [];
        const plan=burst.planned(slot),forms=[builtForm[slot].speciesId,c.speciesId,...(plan?[plan.form,plan.base]:[])];
        return [...new Set(forms.filter(Number.isInteger))].flatMap(id=>listMoveRecordsForSpecies(id));
      }));
      effectActors=createBattleEffectActors({memory:nativeActors.memory,worldAddress:nativeActors.worldAddress,
        loadedBankIds:demand.flatMap((n,id)=>id&&n?[id]:[])});
      demand.forEach((n,id)=>nativeActors.memory.writeU16(effectActors.base,4+id*2,n));
      nativeActors.memory.writeU32(0x02131c40,0,nativeActors.worldAddress);
      const arenaIndex=chosen.championship?10:chosen.arenaIndex;
      arenaHazards=createArenaHazards?createArenaHazards({fieldId:BATTLE_PRESENTATION_ARENAS[arenaIndex]?.field,teamOfSlot:battleTeamOfSlot}):null;
      hitRuntime=createBattleHitRuntime({session,actors:nativeActors,
        onSound:id=>soundEvents.call(0x0203ea30,[id,127,0],session.frame),
        onHitTiming:detail=>{const issue=writeBattleHitTiming(nativeActors.memory,nativeActors.worldAddress,detail);if(issue)timingIssues.add(issue);},
        onImpactFeedback:({move,blocked,critical})=>{
          soundEvents.call(0x0203ea30,[soundEvents.impactId(move,blocked),127,0],session.frame,move.recordIndex);
          // FC68 -> 02043B9C(1,1); 02043A6C displays one white frame, then restores.
          if(!blocked&&(move.field46||critical))impactFlashFrame=session.frame;
        }});
      session.aiPolicy=aiPolicy;
      session.castPolicy=castPolicy;
      session.normalFlow=createBattleNormalRuntime({session,actors:nativeActors,creatures:roster,applyStatus:hitRuntime.status,
        initialize:(slot,action)=>{const ok=prepareActionLaunch(slot,action),tally=launchTally[slot];
          if(tally&&ok)tally.launched+=1;
          else if(tally){const reason=scriptStateFor(action).guard?.reason??'NO_ACTOR';tally.refused+=1;tally.refusedBy[reason]=(tally.refusedBy[reason]??0)+1;}
          return ok;}});
      // The player's own side only (a link opponent's ids mean nothing here); a practice match is the player's on both sides.
      const givenNames=roster.map((entry,slot)=>{const id=entry?.instanceId;
        if(!id||mode!==5&&battleTeamOfSlot(slot)!==localTeamIndex)return null;
        try{return options.getPartnerName?.(id)??null;}catch{return null;}});
      source = createBattlePresentationSource({ session, step: stepMatch, getOpening:opening.snapshot, arenaIndex, getSpecialPrelude,
        ...(typeof options.getBloodline === 'function' ? {getBloodline:options.getBloodline} : {}),
        getStar: options.getStar,
        ...(typeof options.getGrade === 'function' ? {getGrade:options.getGrade} : {}),
        getBurst:slot=>burst.snapshot(slot,session.frame),
        getInstanceId:slot=>roster[slot]?.instanceId??null,
        // A burst form is called by its own name for as long as the partner is that form.
        getGivenName:slot=>session.slots[slot]?.speciesId===builtForm[slot]?.speciesId?givenNames[slot]??null:null,
        getArenaHazards:()=>arenaHazards?.snapshot()??null,
        getNativeActor:slot=>nativeActors.project(slot),getImpactEffects:()=>impactEffects.snapshot({
          exclusiveOwner:session.slots.find(c=>c?.field94)?.field94??0}),getNativeLifecycle:()=>({
          // Whom it aims at, for the picture: a special can be staged round its target before it strikes.
          active:[...nativeLaunches].map(v=>{const s=v.snapshot();return {...s,cast:launchNumbers.get(v),targetSlot:session.slots.findIndex((c,i)=>c&&nativeActors.address(i)===s.target)};}),recent:[...nativeHistory],impacts:impactEffects.diagnostics(),sound:soundEvents.snapshot(),
          timing:{pause:nativeActors.memory.readU32(nativeActors.worldAddress,0x1f134),slowdown:nativeActors.memory.readU32(nativeActors.worldAddress,0x1f138),issues:[...timingIssues]},
          // No impact has flashed before the first frame (-1 === 0-1 is not a flash).
          flash:{active:!session.ended&&impactFlashFrame>=0&&impactFlashFrame===session.frame-1,frame:impactFlashFrame,source:'0210FC68'},
          effectPool:effectActors.diagnostics(),effectActors:effectActors.snapshot(),contacts:{...contacts,history:[...contacts.history],confirmed:[...confirmedContacts]},neutralReleases:[...neutralReleases],poseWaitAdaptations:poseWaitAdaptations.map(a=>({...a})),reactions:hitRuntime.snapshot(),normalFlow:session.normalFlow.snapshot()}) });
      // Battle-plan record (TACTIC_PRACTICE_LOOP_20261116): a read-only tap on every published view.
      tacticTap = createBattleRecordTap({ localTeamIndex });
      tacticTap.observe(source.getView());
      unsubscribe = source.subscribe(() => {
        const view = source.getView();
        try { tacticTap?.observe(view); } catch { /* the record never stops a battle */ }
        for (const observer of [...observers]) {
          try { observer(view); } catch (error) { /* a failing observer must not stop a battle */ console.warn('BATTLE_OBSERVER_FAULT', String(error?.stack ?? error).slice(0, 900)); }
        }
      });
      return source;
    },

    /** Called with a fresh view whenever the source publishes a discrete change. */
    observe(observer) {
      if (typeof observer !== "function") throw runtimeError("OBSERVER_MUST_BE_A_FUNCTION");
      observers.add(observer);
      if (source) observer(source.getView());
      return () => observers.delete(observer);
    },

    rosterEvidence() {
      return roster ? playerIndividuals?'ROM_VERIFIED_INDIVIDUAL_FIELDS':rosterEvidence(roster) : null;
    },

    personalityPolicy(){return personalityPolicy;},
    aiPolicy(){return aiPolicy;},
    castPolicy(){return castPolicy;},
    taxonomy(){return {policy:taxonomyPolicy,resonance:[taxonomy.resonance(0),taxonomy.resonance(1)],rewardPercent:[taxonomy.rewardPercent(0),taxonomy.rewardPercent(1)]};},

    /**
     * Diagnostic read of the personality wiring: what each slot received, what
     * it decided and how often its temper threshold was crossed. Copies only;
     * nothing here is read back by the battle.
     */
    getPersonalityDiagnostics(){
      if(!session)throw runtimeError('NO_MATCH_STARTED');
      return deepFreeze(structuredClone({policy:personalityPolicy,frame:session.frame,ended:session.ended,
        slots:roster.map((creature,slot)=>creature?{slot,team:battleTeamOfSlot(slot),instanceId:creature.instanceId??null,speciesId:creature.speciesId,
          personality:creature.personality??null,tactic:creature.tactic??null,policy:session.aiPolicyBySlot[slot],
          fallback:personalityWiring[slot]?.reason??null,field18:session.slots[slot].field18,profile:session.slots[slot].profileIndex,
          flags9A:session.slots[slot].flags9A,hp:session.slots[slot].currentHp,maxHp:session.slots[slot].maxHp,temperCounter:session.slots[slot].field22,
          ...session.decisionTally[slot],...launchTally[slot]}:null),
        decisions:session.decisionTrace,temper:session.temperTrace}));
    },

    outcome() {
      if (!source) throw runtimeError("NO_MATCH_STARTED");
      return localPresentationOutcome(source.getView().outcome);
    },
    localTeamIndex(){return localTeamIndex;},
    /** Damage dealt and knock-outs per slot, counted by the battle rules (the same on every device that runs this battle). */
    getDamageRecord(){return {damage:new Map(damageRecord.damage),knockouts:new Map(damageRecord.knockouts)};},
    /** What each local partner actually did this match, from its launched moves and SP (presentation record only). */
    getTacticRecord(){
      if(!session||!source||!tacticTap)return null;
      return summariseBattleRecord({tap:tacticTap,view:source.getView(),localTeamIndex,
        diagnostics:{slots:roster.map((creature,slot)=>creature?{instanceId:creature.instanceId??null,tactic:creature.tactic??null,profile:session.slots[slot].profileIndex,
          policy:personalityPolicy,...session.decisionTally[slot]}:null)}});
    },
    getResultParticipants(){
      if(!session?.ended)throw runtimeError('MATCH_NOT_ENDED');
      return deepFreeze(roster.slice(localTeamIndex*3,localTeamIndex*3+3).map(creature=>creature?{speciesId:`species-${String(creature.speciesId).padStart(3,'0')}`,instanceId:creature.instanceId??null}:null));
    },

    dispose() {
      opening.dispose();
      unsubscribe?.();
      unsubscribe = null;
      observers.clear();
      source?.dispose?.();
      source = null;
      roster = null;
      builtRoster = null;
      chosen = null;
      session = null;
      personalityWiring = null;
      launchTally = null;
      hitRuntime = null;
      for(const launch of nativeLaunches)launch.dispose();nativeLaunches.clear();nativeHistory.length=0;nativeActors=null;
      impactEffects.clear();
      soundEvents.clear();
      effectActors?.clear();effectActors=null;
      contacts.projectileCalls=0;contacts.projectileHits=0;contacts.meleeCalls=0;contacts.history.length=0;confirmedContacts.length=0;neutralReleases.length=0;
      damageRecord.damage.clear();damageRecord.knockouts.clear();damageRecord.lastHitter.clear();damageRecord.down.clear();
      specialPrelude = null;
      completedRound = null;
    }
  });
}
