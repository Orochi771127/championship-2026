import {ranchActorChannel,validRanchActorSlot} from './ranchActorSlots.js';
import {getProductExtension,requirePlayableProductExtension} from '../contracts/productSpeciesExtensions.js';
import {advanceRanchExplorationWalk} from './ranchExplorationWalk.js';
import {productEvolutionOptions} from '../contracts/productSpeciesData.js';
// Child of the application-owned Raising lifecycle. Numeric sequences reuse
// the existing character metadata and native animator; no renderer or ticker.
import {BATTLE_CHARACTER_PROFILES,BATTLE_SPECIES_ENTITIES} from "../../data/championship/battleCharacterProfiles.js";
import {createNativeCharacterAnimationTimeline} from "../presentation/characterAnimationTimeline.js";
import {NATIVE_HUNT_CHARACTER_FRAME_CONTRACT} from "../presentation/nativeHuntCharacterAction.js";
import {projectNativeRaisingFeedback,stepNativeRaisingStatusFeedback,projectNativeRaisingStatusFeedback,requestNativeRaisingFeedback} from './nativeRaisingFeedback.js';
import {stepNativeRaisingRecoveryStars,projectNativeRaisingRecoveryStars} from './nativeRaisingRecoveryStars.js';
import {normalizeNativeIndividualProfile} from "./nativeIndividualProfile.js";
import {constructNativeIndividualForm} from "./nativeIndividualEvolution.js";
import {nativeHuntSpeciesByIndex} from "../hunt/capture/nativeHuntSources.js";
import {stepNativeRaisingMovement,nativeRaisingMovementArrived} from "./nativeRaisingMovement.js";
import {findNativeRaisingFood,nativeFoodStation} from "./nativeRaisingFood.js";
import {applyNativeFoodFrame,applyNativeMedicine} from "./nativeRaisingCare.js";
import {createNativeTreatmentPresentation,advanceNativeTreatmentPresentation} from './nativeRaisingTreatment.js';
import {selectNativeIdleActivity,stepNativeActivityReaction,finishNativeActivityMovement,beginNativeActivityReaction} from './nativeRaisingActivity.js';
import {beginRanchCagePropUse,arriveAtRanchCageProp,stepRanchCagePropUse,passRanchCagePropGap,passRanchCagePropCall,ranchCagePropUseOf,ranchCageHasProps,projectRanchCagePropUse} from './ranchCagePropUse.js';
import {applyNativeRaisingGrowth} from './nativeRaisingGrowth.js';
import {nativeCageConditionEffects} from './nativeRaisingOvernight.js';
import {NATIVE_RAISING_LIFECYCLE_RULES as lifecycleRules,evaluateNativeRebirth} from './nativeRaisingLifecycle.js';
// OWNER_APPROVED_ADAPTATION 2026-11-02: hatch, life and evolution follow the product growth policy (natural growth ends at 成熟期).
import {selectProductHatchSpecies,productLifeThreshold,evaluateProductEvolution,evaluateProductRebirth,collapseDepartureCause} from './productGrowthPolicy.js';
import {enterNativeRaisingSleep,exitNativeRaisingSleep,enterNativeRaisingMorning} from './nativeRaisingSleep.js';
import {habitatMatch,TAXONOMY_HABITAT_BONUS} from '../contracts/speciesTaxonomy.js';
import {enterNativeRaisingTraining,applyNativeCageEntryConditions,createNativeTrainingTimeline,stepNativeTrainingTimeline} from './nativeRaisingTraining.js';
import {realtimeTrainingDue,beginRealtimeTraining,cageEntryTrains,cageTrainsByUse,cageUseTrains} from './productTrainingPolicy.js';
import {nativeCarryPosition,nativeCarryVelocity,nativeReleaseVelocity,stepNativeRaisingFlight,nativeLandingReaction} from './nativeRaisingCarry.js';
import {findRanchRaisingOpenTile as findNativeRaisingOpenTile} from './nativeRaisingRanchRing.js';
import {nativeRaisingHandAdmission,enterNativeRaisingStroke,stepNativeRaisingStroke,nativeRaisingTapWakes,enterNativeRaisingTap,selectNativeRaisingTapReaction} from './nativeRaisingHand.js';

export function requestNativeRaisingSequence(actor, sequenceId, force=false, frame=null) {
  if(actor.sequenceId===sequenceId&&!force)return;
  const entityId=BATTLE_SPECIES_ENTITIES[actor.speciesIndex];
  const sequence=BATTLE_CHARACTER_PROFILES[entityId]?.sequences.find(s=>s.id===sequenceId);
  if(!sequence)throw new Error(`RAISING_NATIVE_SEQUENCE_REQUIRED:${entityId}:${sequenceId}`);
  actor.animator=createNativeCharacterAnimationTimeline({...sequence,frames:sequence.frames.map(f=>({...f,texture:`cell:${f.cell}`}))},
    frame===null?{}:{initialSnapshot:{frameIndex:frame,elapsedQ12:0,active:false}});
  actor.sequenceId=sequenceId;
}

const request=requestNativeRaisingSequence;

export function createNativeRaisingActor(profile, poolSlot) {
  const p=normalizeNativeIndividualProfile(profile);
  if(!validRanchActorSlot(poolSlot))throw new TypeError("INVALID_RAISING_POOL_SLOT");
  const actor={speciesIndex:p.fields["000"],poolSlot,nativeFrame:0,sequenceId:null,animator:null,eggPhase:0,eggTouches:0,pendingTouch:false};
  request(actor,0);return actor;
}

export function projectNativeRaisingActor(actor) {
  return Object.freeze({...actor.animator.getSnapshot(),contract:NATIVE_HUNT_CHARACTER_FRAME_CONTRACT,
    flipBits:actor.flipBits??0,speciesIndex:actor.speciesIndex,nativeFrame:actor.nativeFrame,eggPhase:actor.eggPhase,eggTouches:actor.eggTouches??0,
    positionQ12:actor.positionQ12?Object.freeze([...actor.positionQ12]):null,cageDefinitionIndex:actor.cageDefinitionIndex??null,cageInstanceId:actor.cageInstanceId??null,
    actorAuthority:actor.tutorialSpecial?'TUTORIAL_SPECIAL_19_STATE':'NORMAL_RAISING',
    state:actor.state??(actor.speciesIndex<8?26:1),foodSlot:actor.foodSlot??null,
    feedback:projectNativeRaisingFeedback(actor),
    statusFeedback:projectNativeRaisingStatusFeedback(actor),
    recoveryStars:projectNativeRaisingRecoveryStars(actor),
    ...(actor.propUse?{propUse:projectRanchCagePropUse(actor)}:null),
    treatment:actor.treatment?Object.freeze({kind:actor.treatment.kind,success:actor.treatment.success,elapsed:actor.treatment.elapsed,frame:actor.treatment.icon.getSnapshot().frameIndex}):null,
    training:actor.training?Object.freeze({phase:actor.training.phase,lanes:Object.freeze(actor.training.lanes.map(l=>Object.freeze({...l,command:l.command?Object.freeze({...l.command}):null})))}):null,
    evolution:actor.evolution?Object.freeze({...actor.evolution,targetActor:undefined,
      targetFrame:actor.evolution.targetActor?projectNativeRaisingActor(actor.evolution.targetActor):null}):null});
}

/**
 * Greeting (OWNER_APPROVED_ADAPTATION 2026-10-28): an idle or wandering partner
 * stops where it stands and faces its peer for `frames` native frames. A
 * partner bound for food, a passage visit or any reaction is left alone. No
 * RNG is drawn, so the original idle counter resumes unchanged afterwards.
 */
export function holdNativeRaisingActorForGreeting(actor,peerPositionQ12,frames) {
  if(!actor||actor.speciesIndex<8||actor.detached||!actor.positionQ12||!peerPositionQ12||!Number.isInteger(frames)||frames<1)return false;
  if(!(actor.state===1||(actor.state===2&&actor.foodSlot===null&&actor.mode===0))||actor.explorationVisit||ranchCagePropUseOf(actor)||actor.greetingHold>0)return false;
  actor.state=1;actor.mode=0;actor.peer=null;actor.idleElapsed=0;actor.destinationQ12=[...actor.positionQ12];
  // The original rival face-off uses the same mirror rule (Main faces left).
  actor.flipBits=actor.positionQ12[0]<peerPositionQ12[0]?1:0;
  request(actor,actor.slow?1:0);actor.greetingHold=frames;
  return true;
}

export function touchNativeRaisingEgg(actor) {
  if(actor.speciesIndex>=8 || actor.eggPhase!==0)return false;
  actor.pendingTouch=true;return true;
}

// OVL18 0211C7C4 and exit 0211C8B4 -> 02116DB8 -> 021173C0.
// All eight species +28 thresholds are 60. The count advances from the single
// world-clock minute delta through 0211E194, once per two native minutes.
export function stepNativeRaisingActor(actor,profile,{ageDelta,rng,feeding=null,lifecycle=null}) {
  if(!Number.isInteger(ageDelta)||ageDelta<0||ageDelta>2)throw new TypeError("INVALID_RAISING_AGE_DELTA");
  actor.animator.advanceNative(4096);
  if(actor.state===9)actor.feedback?.animator.advanceNative(4096);
  actor.nativeFrame++;
  if(actor.tap)actor.tap.elapsed=Math.min(60,actor.tap.elapsed+1);
  passRanchCagePropCall(actor);
  stepNativeRaisingStatusFeedback(actor,profile);
  stepNativeRaisingRecoveryStars(actor); // OVL18 02110FB0 follows the status selector
  // Greeting hold (OWNER_APPROVED_ADAPTATION 2026-10-28): the idle pose plays on,
  // movement and needs wait. A frame that ages the partner is never skipped.
  if(actor.greetingHold>0&&actor.speciesIndex>=8){actor.greetingHold--;if(!ageDelta)return {profile,changed:false,hatched:false};}
  if(actor.speciesIndex>=8)return lifecycle&&feeding?stepLifecycle(actor,profile,ageDelta,rng,feeding,lifecycle)
    :feeding ? stepFeeding(actor,profile,ageDelta,rng,feeding) : {profile,changed:false,hatched:false};
  if(actor.eggPhase===1) {
    if(actor.animator.getSnapshot().active)return {profile,changed:false,hatched:false};
    const target=selectProductHatchSpecies(profile,rng,actor.poolSlot);
    const next=constructNativeIndividualForm(profile,target,rng);
    actor.speciesIndex=target;actor.eggPhase=0;actor.eggTouches=0;actor.pendingTouch=false;
    actor.sequenceId=null;request(actor,0);
    if(feeding)enterIdle(actor,rng);
    initializeLifecycle(actor,next);
    return {profile:next,changed:true,hatched:true};
  }
  let next=profile;
  if(ageDelta) {
    next=structuredClone(profile);next.fields["18c"]=(next.fields["18c"]+ageDelta)>>>0;
    next=normalizeNativeIndividualProfile(next);
  }
  if(next.fields["18c"]>60 || actor.eggTouches>=3) {actor.eggPhase=1;request(actor,1);}
  if(actor.pendingTouch)actor.eggTouches++;
  actor.pendingTouch=false;
  return {profile:next,changed:ageDelta!==0,hatched:false};
}

const nativeRandom=(actor,rng,max)=>Math.trunc((max-1)*rng.next(ranchActorChannel(0x26,actor.poolSlot))/102);
function enterIdle(actor,rng) {
  actor.stroke=null;actor.statusMusic=0;if(actor.propUse)actor.propUse=null;
  actor.state=1;actor.foodSlot=null;actor.station=-1;actor.biteLatched=false;
  actor.idleElapsed=0;actor.activity=null;actor.feedback=null;actor.activityReaction=-1;actor.peer=null;actor.destinationState=1;
  // OVL18 02117C4C -> 02112378 -> ARM9 02047984 preserves an already
  // selected sequence. Re-entering idle must not rewind its cell/tick phase.
  actor.idleCounter=nativeRandom(actor,rng,60);actor.canDefecate=true;request(actor,actor.slow?1:0);
}
function initializeLifecycle(actor,profile){
  const f=profile.fields,s=nativeHuntSpeciesByIndex(f['000']);actor.evolutionChecked=false;actor.evolution=null;actor.training=null;actor.trainingPending=false;actor.treatment=null;
  actor.growthFields={'404':0,'408':0,'40c':0,'410':0,'414':0,'418':0,'41c':0,
    '428':productLifeThreshold(profile,f['04c']?lifecycleRules.extendedLife[s.generation]:lifecycleRules.species[f['000']].life),
    '430':0,'45c':0xffffffff,'460':0,'470':ranchActorChannel(0x36,actor.poolSlot)};
}
export function initializeNativeRaisingActor(actor,profile,positionQ12,cageDefinitionIndex,rng,spawnPosition=null,{deferActivity=false,onJoin=null}={}) {
  actor.positionQ12=[...positionQ12];actor.destinationQ12=[...positionQ12];actor.cageDefinitionIndex=cageDefinitionIndex;
  actor.flipBits=nativeRandom(actor,rng,32767)%2;
  actor.angleQ12=nativeRandom(actor,rng,360)*4096;actor.desiredAngleQ12=actor.angleQ12;
  onJoin?.(); // 0211147C -> 0204FC8C, before the position sampler.
  if(spawnPosition){actor.positionQ12=spawnPosition();actor.destinationQ12=[...actor.positionQ12];}
  actor.mode=0;actor.ticks=0;actor.threshold=0;actor.slow=0;actor.foodSlot=null;actor.station=-1;
  actor.state=actor.speciesIndex<8?26:1;
  initializeLifecycle(actor,profile);
  // 021174D4 selects morning state 25 before idle entry. Rebuilding Home
  // must not spend the idle-counter draw before the two overnight passes.
  if(actor.speciesIndex>=8&&!deferActivity)enterIdle(actor,rng);
}
// 0204FE20 notifies the existing residents in insertion order. 02116B70
// refreshes their occupancy fields and consumes their own channel draw.
export function notifyNativeRaisingResidentAdded(actor,existing,rng){
  const members=[...existing].filter(a=>a!==actor&&a.positionQ12&&(a.cageInstanceId??a.cageDefinitionIndex)===(actor.cageInstanceId??actor.cageDefinitionIndex)).sort((a,b)=>a.poolSlot-b.poolSlot);
  const count=members.length+1,capacity=lifecycleRules.cages[actor.cageDefinitionIndex].capacity;
  for(const member of members){member.growthFields['40c']=count;member.growthFields['410']=(count-capacity)>>>0;
    member.growthFields['438']=nativeRandom(member,rng,60);}
}
function detachFood(actor,foods) {
  for(const food of foods)food.occupants?.forEach((slot,i)=>{if(slot===actor.poolSlot)food.occupants[i]=null;});
  actor.foodSlot=null;actor.station=-1;actor.foodRoute=null;
}
// The original state table at 02128630 handles the medicine commands only
// in these states. The toolbar's debit gate is separate (02116C14); it must
// not be replaced with this list. In particular training can consume an item
// while its state handler ignores the command.
export function treatNativeRaisingActor(actor,profile,kind,{foods,ground,rng,mode=1}) {
  // A partner busy at its cage's furniture (CAGE_PROPS_20261222) takes its medicine like an idle one, and the use ends.
  const atProp=ranchCagePropUseOf(actor)!==null;
  if(!atProp&&![1,2,3,4,5,16,17,18,19].includes(actor.state))return {profile,applied:false,success:null};
  if(atProp){actor.propUse=null;actor.activity=null;request(actor,actor.slow?1:0);}
  const previous=atProp?1:actor.state,species=nativeHuntSpeciesByIndex(actor.speciesIndex);
  const result=applyNativeMedicine(profile,{kind,generation:species.generation,poolSlot:actor.poolSlot,mode,rng});
  // The medicine writer runs before the previous state's exit callback.
  // Sleep still applies early-waking effects; a full eater still receives
  // its affection/fatigue exit writes, even when the medicine was unnecessary.
  let next=result.profile;
  if(previous===4)next=exitNativeRaisingSleep(next,actor.poolSlot,rng);
  if(previous===5&&(next.fields['008']|0)>=species.field1c){
    next=structuredClone(next);next.fields['020']=Math.min(100,(next.fields['020']+2)|0);
    next.fields['00c']=(Math.trunc((next.fields['178']|0)/10)*8)>>>0;next=normalizeNativeIndividualProfile(next);
  }
  detachFood(actor,foods);
  if(!result.hasCondition){const delta=beginNativeActivityReaction(actor,22,ground,request);
    if(delta){next=structuredClone(next);next.fields['01c']=Math.max(0,Math.min(100,(next.fields['01c']+delta)|0));next=normalizeNativeIndividualProfile(next);}
    return {...result,profile:next,applied:true};}
  actor.state=20;actor.treatment=createNativeTreatmentPresentation({...result,kind,previous});
  return {...result,profile:next,applied:true};
}
export function interruptNativeRaisingFeeding(actor,foods,rng) {detachFood(actor,foods);enterIdle(actor,rng);}
function currentHeight(actor){const box=BATTLE_CHARACTER_PROFILES[BATTLE_SPECIES_ENTITIES[actor.speciesIndex]].cells[actor.animator.getSnapshot().cell];return box[3]-box[1];}
export function beginNativeRaisingCarry(actor,profile,pointer,{foods,rng,ground=null}){
  // Original command 80 handlers for the currently implemented adult states.
  if(!nativeRaisingHandAdmission(actor,0x80))return null;
  // Transient input rollback, never serialized. Record actor ground position,
  // not the pointer (which may start on the head or cross a periodic seam).
  actor.carryOrigin={speciesIndex:actor.speciesIndex,positionQ12:[...actor.positionQ12],cageDefinitionIndex:actor.cageDefinitionIndex,cageInstanceId:actor.cageInstanceId,
    idleCounter:actor.idleCounter??0,occupancy:actor.growthFields['40c'],
    // Re-catching an airborne resident is admitted by the original hand table.
    // Cancellation resumes that pre-gesture trajectory, never a floating idle.
    flight:actor.state===7?{destinationQ12:[...actor.destinationQ12],velocityQ12:[...actor.velocityQ12],
      phase:actor.flightPhase,badThrow:actor.badThrow,flipBits:actor.flipBits,sequenceId:actor.sequenceId,
      previousCageDefinition:actor.previousCageDefinition,carryCameraX:actor.carryCameraX}:null};
  let p=profile;
  if(actor.state===4)p=exitNativeRaisingSleep(p,actor.poolSlot,rng);
  if(actor.state===5&&(p.fields['008']|0)>=nativeHuntSpeciesByIndex(actor.speciesIndex).field1c){
    p=structuredClone(p);p.fields['020']=Math.min(100,(p.fields['020']+2)|0);p.fields['00c']=(Math.trunc((p.fields['178']|0)/10)*8)>>>0;}
  detachFood(actor,foods);actor.previousCageDefinition=actor.cageDefinitionIndex;
  actor.detached=true;actor.state=6;actor.activity=null;actor.feedback=null;actor.training=null;actor.trainingPending=false;
  actor.carryPointer={...pointer};actor.velocityQ12=[0,0,0];request(actor,11);
  actor.positionQ12=nativeCarryPosition(pointer,currentHeight(actor),ground);actor.growthFields['40c']=0;
  p=structuredClone(p);p.fields['19c']=0;return normalizeNativeIndividualProfile(p);
}
export function beginNativeRaisingStroke(actor,profile,{foods,rng}){
  if(!nativeRaisingHandAdmission(actor,0x7f))return null;
  actor.growthFields['430']=1;
  if(actor.state===4)return profile;
  let p=profile;
  if(actor.state===5&&(p.fields['008']|0)>=nativeHuntSpeciesByIndex(actor.speciesIndex).field1c){
    p=structuredClone(p);p.fields['020']=Math.min(100,(p.fields['020']+2)|0);p.fields['00c']=(Math.trunc((p.fields['178']|0)/10)*8)>>>0;}
  detachFood(actor,foods);
  const stroke=enterNativeRaisingStroke(p,id=>request(actor,id));
  actor.state=8;actor.activity=null;actor.feedback=null;actor.stroke={phase:stroke.phase,counter:stroke.counter,music:0};
  actor.growthFields['430']=1;actor.statusMusic=0;
  return normalizeNativeIndividualProfile(stroke.profile);
}
export function releaseNativeRaisingStroke(actor){
  if(actor.growthFields?.['430']!==1)return false;
  actor.growthFields['430']=0;return true;
}
export function touchNativeRaisingActor(actor,profile,{foods,rng}){
  if(!nativeRaisingHandAdmission(actor,0x7e))return null;
  if(actor.speciesIndex<8){touchNativeRaisingEgg(actor);return profile;}
  if(actor.state===4&&!nativeRaisingTapWakes(profile.fields['018'],actor.poolSlot,rng))return profile;
  let p=profile;
  if(actor.state===4)p=exitNativeRaisingSleep(p,actor.poolSlot,rng);
  if(actor.state===5&&(p.fields['008']|0)>=nativeHuntSpeciesByIndex(actor.speciesIndex).field1c){
    p=structuredClone(p);p.fields['020']=Math.min(100,(p.fields['020']+2)|0);p.fields['00c']=(Math.trunc((p.fields['178']|0)/10)*8)>>>0;}
  detachFood(actor,foods);
  actor.tap=enterNativeRaisingTap(actor.tap);actor.tap.previousState=actor.state;
  actor.state=10;actor.activity=null;actor.feedback=null;
  return normalizeNativeIndividualProfile(p);
}
// Owner 2026-10-14: interrupted viewport gestures must not become throws.
// Only the explicit resize cancellation calls this adaptation. Time, profile,
// RNG and ordinary release/landing rules stay owned by their existing paths.
export function cancelNativeRaisingCarry(actor) {
  const origin=actor.carryOrigin;
  if(actor.state!==6||!origin||origin.speciesIndex!==actor.speciesIndex)return false;
  actor.positionQ12=[...origin.positionQ12];
  actor.destinationQ12=[...origin.positionQ12];
  actor.cageDefinitionIndex=origin.cageDefinitionIndex;actor.cageInstanceId=origin.cageInstanceId;
  actor.carryPointer=null;actor.carryOrigin=null;
  if(origin.flight){
    const f=origin.flight;actor.state=7;actor.detached=true;
    actor.destinationQ12=[...f.destinationQ12];actor.velocityQ12=[...f.velocityQ12];
    actor.flightPhase=f.phase;actor.badThrow=f.badThrow;actor.flipBits=f.flipBits;
    actor.previousCageDefinition=f.previousCageDefinition;actor.carryCameraX=f.carryCameraX;request(actor,f.sequenceId);
    return true;
  }
  // State13 hop is hand-admissible. Its z is transient body elevation,
  // not ground geometry; idle must settle onto the same valid ground XY.
  actor.positionQ12[2]=0;actor.destinationQ12[2]=0;
  actor.detached=false;
  actor.velocityQ12=[0,0,0];actor.flightPhase=0;actor.badThrow=false;
  actor.state=1;actor.foodSlot=null;actor.station=-1;actor.biteLatched=false;
  actor.idleElapsed=0;actor.idleCounter=origin.idleCounter;
  actor.activity=null;actor.feedback=null;actor.activityReaction=-1;actor.peer=null;
  actor.stroke=null;actor.statusMusic=0;actor.destinationState=1;actor.canDefecate=true;
  actor.growthFields['40c']=origin.occupancy;
  request(actor,actor.slow?1:0);
  return true;
}

export function releaseNativeRaisingCarry(actor,profile){
  if(actor.state!==6)return null;
  actor.carryOrigin=null;
  actor.velocityQ12=nativeReleaseVelocity(actor.velocityQ12);actor.carryPointer=null;actor.flightPhase=0;actor.state=7;
  actor.badThrow=actor.velocityQ12[1]>=0;actor.flipBits=actor.velocityQ12[0]>=0?1:0;
  request(actor,actor.badThrow?15:5);
  if(!actor.badThrow)return profile;
  const p=structuredClone(profile);p.fields['01c']=Math.min(100,(p.fields['01c']|0)+1);return normalizeNativeIndividualProfile(p);
}
function stepCarry(actor,profile,ground,rng,season,onJoin,realtime=false){
  if(actor.state===6){const p=nativeCarryPosition(actor.carryPointer,currentHeight(actor),ground);
    // The touch camera can cross the existing periodic ground seam. Express
    // the previous sample in the same copy before the native velocity writer.
    const previous=[...actor.positionQ12],period=ground.pixelWidth*4096;
    previous[0]+=Math.round((p[0]-previous[0])/period)*period;
    actor.velocityQ12=nativeCarryVelocity(actor.velocityQ12,previous,p);actor.positionQ12=p;
    return {profile,changed:false};}
  const flight=stepNativeRaisingFlight({positionQ12:actor.positionQ12,velocityQ12:actor.velocityQ12,
    destinationQ12:actor.destinationQ12,phase:actor.flightPhase},ground,{rng,poolSlot:actor.poolSlot,cameraX:actor.carryCameraX??0});
  actor.positionQ12=flight.positionQ12;actor.velocityQ12=flight.velocityQ12;actor.destinationQ12=flight.destinationQ12;actor.flightPhase=flight.phase;
  if(!flight.settled)return {profile,changed:false};
  let x=Math.trunc((actor.positionQ12[0]>>12)/8),y=Math.trunc((actor.positionQ12[1]>>12)/8),cage=ground.cageAt(x*8,y*8);
  for(let guard=0;!cage&&guard<100000;guard++){const open=findNativeRaisingOpenTile(ground,x,y,{rng,poolSlot:actor.poolSlot});x=open.x;y=open.y;cage=ground.cageAt(x*8,y*8);}
  if(!cage)throw new Error('NATIVE_LANDING_CAGE_REQUIRED');
  actor.cageDefinitionIndex=cage.definitionIndex;actor.cageInstanceId=cage.instanceId;actor.detached=false;
  onJoin?.();
  let p=structuredClone(profile);p.fields['014']=cage.definitionIndex;
  p=enterNativeRaisingCage(actor,p,{previousDefinition:actor.previousCageDefinition,ground,season,trainingCooldown:realtime},rng);
  const f=p.fields,healthy=!['134','138','13c'].some(k=>f[k]===1)&&(f['050']|0)>Math.trunc((f['058']|0)/10);
  if(healthy&&lifecycleRules.cages[cage.definitionIndex].entryReaction===-1){
    const id=nativeLandingReaction(f['018'],actor.badThrow,actor.badThrow?0:rng.next(ranchActorChannel(0x56,actor.poolSlot)));
    if(id===null)enterIdle(actor,rng);
    else {const delta=beginNativeActivityReaction(actor,id,ground,request);if(delta){p=structuredClone(p);p.fields['01c']=Math.max(0,Math.min(100,p.fields['01c']+delta));}}
  }
  return {profile:normalizeNativeIndividualProfile(p),changed:true,landed:true};
}
export function removeNativeRaisingFoodTarget(actor,foods,rng) {
  const eating=actor.state===5;detachFood(actor,foods);
  // 02118844: sequence 1, feedback 0, 30 updates (not reaction 18,
  // which would also change stress).
  if(eating)react(actor,1,30,0);else enterIdle(actor,rng);
}
function react(actor,sequence,ticks,icon=-1) {
  actor.state=9;actor.activity=null;actor.activityReaction=-1;actor.reactionTicks=ticks;actor.feedback=null;
  if(sequence>=0)request(actor,actor.slow&&sequence===0?1:sequence);
  requestNativeRaisingFeedback(actor,icon);
}
// RANCH_FOOD_ROUTE (product ranch only): walk to a food station round fences and props along the ranch navigation.
// A straight line stopped at the first obstacle, and the partner chose the same food again and again without eating.
function aimAtFood(actor,ground,target){
  actor.destinationQ12=target;actor.mode=0;actor.foodRoute=null;
  const route=ground?.navigation?.route?.(actor.positionQ12.slice(0,2).map(v=>v/4096),target.slice(0,2).map(v=>v/4096));
  if(route?.length>1){actor.foodRoute=route.slice(0,-1).map(([x,y])=>[Math.round(x*4096),Math.round(y*4096),0]);actor.destinationQ12=[...actor.foodRoute[0]];}
}
function stepFeeding(actor,profile,ageDelta,rng,{ground,foods,signals,actors,ranchAvoidance=false,fullGrowth=false}) {
  let next=profile,changed=false,foodChanged=false,strollProgress=false;
  const modify=()=>{if(next===profile||Object.isFrozen(next.fields))next=structuredClone(next);changed=true;return next.fields;};
  let f=profile.fields;
  if(ranchAvoidance)passRanchCagePropGap(actor);
  const species=nativeHuntSpeciesByIndex(actor.speciesIndex);
  if(actor.foodSlot!=null){
    const target=foods.find(food=>food.slot===actor.foodSlot);
    if(!target?.present||(target.cageInstanceId??target.cageDefinitionIndex)!==(actor.cageInstanceId??actor.cageDefinitionIndex)||target.occupants[actor.station]!==actor.poolSlot){detachFood(actor,foods);enterIdle(actor,rng);}
  }
  actor.slow=f["134"]===1||f["138"]===1||(f["00c"]|0)>=Math.trunc((f["178"]|0)/10)*9
    ||(f["050"]|0)<=Math.trunc((f["058"]|0)/10)*2?1:0;
  // The hunger prefix of 02114A10 is independent of its unbound training,
  // evolution and social writers. Feeding does not claim those are complete.
  if(!fullGrowth&&ageDelta&&actor.state!==5&&(f["008"]|0)>0) {
    f=modify();
    if(f["174"]<240)f["174"]=Math.min(240,f["174"]+ageDelta);
    else {f["170"]+=ageDelta;if(f["170"]>=120){f["170"]=0;f["008"]--;}}
  }
  if(actor.state===9) {
    const use=ranchCagePropUseOf(actor);
    if(use?(stepRanchCagePropUse(actor,request,ground)&&(actor.propUsed=use.called?2:1)):actor.activity?stepNativeActivityReaction(actor,ground,request):--actor.reactionTicks<=0)enterIdle(actor,rng);
    return {profile:changed?normalizeNativeIndividualProfile(next):profile,changed,hatched:false,foodChanged};
  }
  if(actor.state===13||actor.state===15){
    if(stepNativeActivityReaction(actor,ground,request))enterIdle(actor,rng);
    return {profile:changed?normalizeNativeIndividualProfile(next):profile,changed,hatched:false,foodChanged};
  }
  const notice=signals.get(actor.cageInstanceId??actor.cageDefinitionIndex);
  if(notice?.landed&&(actor.state===1||actor.state===2)) {
    const roll=nativeRandom(actor,rng,32767)%100;
    if(roll<50&&[0,4,5,6,7].includes(f["018"])) {
      detachFood(actor,foods);
      // 02116800 dispatches reactions 9 / 14 / 6. Reaction 14 retains
      // the current character pose and displays fixed feedback frame 2.
      const reaction=f['018']===0||f['018']===4?9:f['018']===7?6:14;
      const delta=beginNativeActivityReaction(actor,reaction,ground,request);
      if(delta){f=modify();f['01c']=Math.max(0,Math.min(100,f['01c']+delta));}
      return {profile:changed?normalizeNativeIndividualProfile(next):profile,changed,hatched:false,foodChanged};
    }
  }
  // RANCH_REACHABLE_20261221 (Owner 2026-12-21, RM-1): on the product ranch, only stations the partner can walk to.
  const canReach=ranchAvoidance&&ground?.navigation?.reachable
    ?target=>ground.navigation.reachable(actor.positionQ12.slice(0,2).map(v=>v/4096),target.slice(0,2).map(v=>v/4096)):null;
  if(notice?.search&&(actor.state===1||actor.state===2)&&actor.foodSlot===null) {
    const found=findNativeRaisingFood(next,actor.positionQ12,foods,actor.cageDefinitionIndex,species.field1c,actor.cageInstanceId,{requireStation:ranchAvoidance,canReach});
    if(found&&found.station>=0) {
      found.food.occupants[found.station]=actor.poolSlot;
      actor.foodSlot=found.food.slot;actor.station=found.station;aimAtFood(actor,ground,found.target);
      actor.state=2;request(actor,actor.slow?12:2);
    }
  }
  if([2,3,16].includes(actor.state)) {
    if(actor.state===3&&(f['00c']|0)>=Math.trunc((f['178']|0)/10)*9){actor.state=2;request(actor,actor.slow?12:2);}
    const start=actor.positionQ12,route=actor.explorationRoute,remaining=route?.length??0;
    const movement=stepNativeRaisingMovement({...actor,fast:f["01c"]>=90?1:0,hasFood:actor.foodSlot!==null},ground,{ranchPeers:ranchAvoidance&&!actor.detached?actors:null});Object.assign(actor,movement);
    // Only a real step along a valid outing counts, including the last step. Ignore
    // cancelled routes, food trips, and later displacement by conveyors or crowd spacing.
    const visiting=actor.explorationVisit,walking=advanceRanchExplorationWalk(actor,ground);
    const moved=start[0]!==actor.positionQ12[0]||start[1]!==actor.positionQ12[1];
    strollProgress=remaining>0&&!visiting&&moved&&(walking||route.length<remaining);
    if(!walking&&nativeRaisingMovementArrived(actor)){
      const routedFood=actor.foodSlot!==null&&actor.foodRoute?.length&&actor.mode===0?foods.find(f=>f.slot===actor.foodSlot):null;
      if(routedFood?.present){actor.foodRoute.shift();
        actor.destinationQ12=actor.foodRoute.length?[...actor.foodRoute[0]]:nativeFoodStation(routedFood,actor.station);}
      else if(actor.foodSlot!==null){actor.foodRoute=null;actor.state=5;}
      else if(actor.propUse&&arriveAtRanchCageProp(actor));
      else if(finishNativeActivityMovement(actor,request))enterIdle(actor,rng);
    }
  } else if(actor.state===5) {
    const food=foods.find(entry=>entry.slot===actor.foodSlot);
    if(actor.sequenceId!==14) {
      if(!food?.present){detachFood(actor,foods);enterIdle(actor,rng);}
      else {
        const target=nativeFoodStation(food,actor.station),dx=actor.positionQ12[0]-target[0],dy=actor.positionQ12[1]-target[1];
        const square=Number(((BigInt(dx)*BigInt(dx)+2048n)>>12n)+((BigInt(dy)*BigInt(dy)+2048n)>>12n));
        if(square<0x100000) {
          actor.flipBits=actor.positionQ12[0]<food.positionQ12[0]?1:0;
          food.occupants[actor.station]=actor.poolSlot;
          // 02115660 / 02116BE0: another actor targeting this exact station
          // returns to idle; it must select an available station on a later pulse.
          for(const other of actors)if(other!==actor&&other.foodSlot===actor.foodSlot&&other.station===actor.station)
            interruptNativeRaisingFeeding(other,foods,rng);
          actor.biteLatched=false;request(actor,14);
        } else {
          detachFood(actor,foods);
          const found=findNativeRaisingFood(next,actor.positionQ12,foods,actor.cageDefinitionIndex,species.field1c,actor.cageInstanceId,{requireStation:ranchAvoidance,canReach});
          if(found&&found.station>=0){found.food.occupants[found.station]=actor.poolSlot;actor.foodSlot=found.food.slot;actor.station=found.station;aimAtFood(actor,ground,found.target);
            actor.state=2;request(actor,actor.slow?12:2);}
          else enterIdle(actor,rng);
        }
      }
    } else if(food) {
      const result=applyNativeFoodFrame(next,{generation:species.generation,satietyMaximum:species.field1c,food,
        animationFrame:actor.animator.getSnapshot().frameIndex,biteLatched:actor.biteLatched});
      actor.biteLatched=result.biteLatched;
      if(result.consumed){next=result.profile;changed=true;Object.assign(food,result.food);foodChanged=true;}
      if(result.leave) {
        detachFood(actor,foods);
        if((next.fields["008"]|0)>=species.field1c) {
          f=modify();f["020"]=Math.max(0,Math.min(100,(f["020"]+2)|0));
          f["00c"]=(Math.trunc((f["178"]|0)/10)*8)>>>0;
          // 02118810 dispatches reaction 27, including common sequence 6
          // fixed frame 5. applyNativeFoodFrame already applies stress -10.
          beginNativeActivityReaction(actor,27,ground,request);
        } else enterIdle(actor,rng);
      }
    }
  } else if(actor.state===1&&ranchAvoidance&&beginRanchCagePropUse(actor,{ground,actors,request})) {
    // CAGE_PROPS_20261222: off to the punching bag, a rest spot or the water; no draw, no stat change.
  } else if(actor.state===1) {
    const delta=selectNativeIdleActivity(actor,next,{ground,actors,rng,request});
    if(delta){f=modify();f['01c']=Math.max(0,Math.min(100,f['01c']+delta));}
  }
  return {profile:changed?normalizeNativeIndividualProfile(next):profile,changed,hatched:false,foodChanged,strollProgress};
}

export function wakeNativeRaisingActor(actor,profile,foods,rng) {
  if(actor.state!==4)return null;
  const next=exitNativeRaisingSleep(profile,actor.poolSlot,rng);detachFood(actor,foods);enterIdle(actor,rng);return next;
}
// RANCH_AWAY_TIME_20261218 (realtimeAwayTime.js; not original behaviour): the states time away may lay down or get up
// -- idle, walking, running, asleep. Anything else (carried, eating, training, treated, collapsed, evolving) goes on.
export function nativeRaisingActorCanRest(actor) {
  return Boolean(actor)&&actor.speciesIndex>=8&&!actor.detached&&!actor.evolution&&[1,2,3,4].includes(actor.state);
}
/** Put a free partner where the time away left it: asleep in the sleep its profile holds, or up. */
export function settleNativeRaisingActorRest(actor,asleep,foods,rng) {
  if(!nativeRaisingActorCanRest(actor)||asleep===(actor.state===4))return false;
  delete actor.explorationRoute;delete actor.explorationGround;delete actor.explorationVisit;
  detachFood(actor,foods);enterIdle(actor,rng);
  if(asleep){actor.state=4;request(actor,13);}
  return true;
}
export function startNativeRaisingMorning(actor,profile,rng) {
  if(actor.speciesIndex<8)return profile;
  actor.state=25;request(actor,13); // 0211C9AC preserves an already playing sleep sequence.
  const morning=enterNativeRaisingMorning(profile,actor.poolSlot,rng);actor.morningWait=morning.waitFrames;actor.morningFrames=0;return morning.profile;
}
export function enterNativeRaisingCage(actor,profile,{previousDefinition,ground,season,level=0,foods=[],trainingCooldown=false},rng){
  detachFood(actor,foods);
  if(actor.speciesIndex<8)return profile;
  let p=profile;const definition=actor.cageDefinitionIndex,reaction=lifecycleRules.cages[definition].entryReaction;
  const delta=beginNativeActivityReaction(actor,reaction,ground,request);
  if(delta){p=structuredClone(p);p.fields['01c']=Math.max(0,Math.min(100,p.fields['01c']+delta));}
  if(reaction===-1)p=applyNativeCageEntryConditions(p,{definition,season,level},rng);
  const f=p.fields,healthy=!['134','138','13c'].some(k=>f[k]===1)&&(f['050']|0)>Math.trunc((f['058']|0)/10);
  // Real-time ranch (OWNER_APPROVED_ADAPTATION 2026-11-02, CAGE_USE_TRAINS_20261223): moving in trains nothing by
  // itself; it makes the first use of the new cage's furniture count.
  actor.training=null;actor.trainingPending=!(trainingCooldown&&cageTrainsByUse(definition))&&healthy&&reaction!==-1&&previousDefinition!==definition&&(!trainingCooldown||cageEntryTrains(actor));
  if(trainingCooldown&&previousDefinition!==definition){actor.trainingDwell=0;actor.trainingWait=0;actor.trainingEntered=true;}
  if(!healthy){actor.state=f['13c']===1?18:1;actor.activity=null;request(actor,actor.state===18?15:1,true);}
  else if(previousDefinition===definition&&reaction!==-1)enterIdle(actor,rng);
  return normalizeNativeIndividualProfile(p);
}
export function beginNativeRaisingEvolution(actor,selection,rng,foods=[]) {
  if(getProductExtension(selection.target))requirePlayableProductExtension(selection.target);
  detachFood(actor,foods);
  const choices=selection.productChoiceConfirmed||selection.actor?.['464']?[]:productEvolutionOptions(selection.target);
  if(choices.length>1){actor.state=12;actor.evolution={oldSpecies:actor.speciesIndex,target:selection.target,
    choices:[...choices],choicePending:true,pendingSelection:structuredClone(selection),targetActor:null,phase:'choice',elapsed:0,reveal:false};return;}
  actor.state=selection.target<0?21:12;actor.evolution={oldSpecies:actor.speciesIndex,target:selection.target,index:selection.actor?.['1f4']??0,
    productRouteId:selection.productRouteId??null,openEvolution:selection.openEvolution??null,
    departureCause:selection.departureCause??null,protectedRebirth:Boolean(selection.protectedRebirth),
    last:selection.actor?.['1f0']??1,inherited:selection.actor?.['464']??0,phase:0,elapsed:0,period:20,reveal:false,totalFrames:0,targetActor:null};
  if(selection.target>=0){const targetActor={speciesIndex:selection.target,sequenceId:null,animator:null,nativeFrame:0};
    request(targetActor,selection.target<8?0:39,true);actor.evolution.targetActor=targetActor;}
  request(actor,39,true);
}
export function selectNativeRaisingEvolutionChoice(actor,target,rng) {
  const e=actor.evolution;
  if(!e?.choicePending||!e.choices.includes(target)||!productEvolutionOptions(e.target).includes(target))return false;
  const selection={...e.pendingSelection,target,productChoiceConfirmed:true,
    productRouteId:target===e.target?null:`${e.oldSpecies}:${e.target}:${target}`};
  beginNativeRaisingEvolution(actor,selection,rng);return true;
}
// 0211A338 phase counters. Scene transforms remain a projection; this does not
// create another animation clock or write the form before the original exit.
export function stepNativeRaisingEvolution(actor,profile,rng) {
  const e=actor.evolution;if(!e||e.choicePending)return {profile,changed:false};
  e.elapsed++;e.totalFrames++;actor.animator.advanceNative(4096);
  if(e.targetActor)e.targetActor.animator.advanceNative(4096);
  if(e.target<0){ // 0211C038 / 0211C778: effect sequence 15 advances only in phase 3.
    if(e.phase===0&&e.elapsed>=15){e.phase=1;e.elapsed=0;}
    else if(e.phase===1&&e.elapsed>=10){e.phase=2;e.elapsed=0;}
    else if(e.phase===2){if(e.elapsed%e.period===0){e.period-=2;e.elapsed=0;if(e.period===0)e.phase=3;}
      e.reveal=e.phase===3||e.elapsed<Math.floor(e.period/2);}
    else if(e.phase===3&&e.elapsed>=30){const departureCause=e.departureCause??null;actor.evolution=null;return {profile,changed:false,disappeared:true,departureCause};}
    return {profile,changed:false};
  }
  if(e.phase===0&&e.elapsed>=15){e.phase=1;e.elapsed=0;}
  else if(e.phase===1&&e.elapsed>=20){e.phase=2;e.elapsed=0;}
  else if(e.phase===2){
    if(e.elapsed%e.period===0){e.period-=2;e.elapsed=0;
      if(e.period===0){e.phase=3;e.reveal=true;}}
    if(e.phase===2){if(e.elapsed===0)e.reveal=true;else if(e.elapsed===Math.floor(e.period/2))e.reveal=false;}
  } else if(e.phase===3&&e.elapsed>=25){e.phase=4;e.elapsed=0;request(e.targetActor,0,true);}
  else if(e.phase===4&&e.elapsed>3){e.phase=5;e.elapsed=0;}
  else if(e.phase===5&&e.elapsed>7){e.phase=6;e.elapsed=0;}
  else if(e.phase===6&&e.elapsed>=60){e.phase=7;e.elapsed=0;}
  else if(e.phase===7&&e.elapsed>=30){
    const event={oldSpecies:e.oldSpecies,target:e.target,index:e.index,inherited:e.inherited,productRouteId:e.productRouteId??null,openEvolution:e.openEvolution??null,
      departureCause:e.departureCause??null,protectedRebirth:Boolean(e.protectedRebirth)};
    let next=structuredClone(constructNativeIndividualForm(profile,e.target,rng));
    if(e.target<8){next.fields['024']=0;next.fields['028']=0;next.fields['01c']=0;next.narrowFields['03d']=0;}
    else if(!e.last)next.fields['020']=Math.min(100,(next.fields['020']+10)|0);
    actor.speciesIndex=e.target;actor.sequenceId=null;request(actor,0,true);initializeLifecycle(actor,next);
    if(e.target<8){actor.state=26;actor.eggPhase=0;actor.eggTouches=0;}else{react(actor,33,60);}
    return {profile:normalizeNativeIndividualProfile(next),changed:true,evolved:true,event};
  }
  return {profile,changed:false};
}

function stepLifecycle(actor,profile,ageDelta,rng,feeding,context) {
  let next=profile,result={profile,changed:false};const s=nativeHuntSpeciesByIndex(actor.speciesIndex),a=actor.growthFields;
  let residents=context.residents,capacity=lifecycleRules.cages[actor.cageDefinitionIndex].capacity;
  a['40c']=actor.detached?0:residents.length;a['410']=(residents.length-capacity)>>>0;
  const update=()=>{next=structuredClone(next);result.changed=true;return next.fields;};
  if(actor.state===8){const stroke=stepNativeRaisingStroke(actor.stroke,a['430']===1);actor.statusMusic=stroke.music;
    actor.strokeSound=stroke.sound;if(stroke.complete)enterIdle(actor,rng);}
  else if(actor.state===10){
    const id=selectNativeRaisingTapReaction(actor.tap,{healthy:!['134','138','13c'].some(k=>next.fields[k]!==0),
      previousState:actor.tap.previousState,personality:next.fields['018'],poolSlot:actor.poolSlot},rng);
    if(id===null)enterIdle(actor,rng);
    else {const delta=beginNativeActivityReaction(actor,id,feeding.ground,request);
      if(delta){const f=update();f['01c']=Math.max(0,Math.min(100,(f['01c']+delta)|0));}}
  }
  else if(actor.state===6||actor.state===7){result=stepCarry(actor,next,feeding.ground,rng,context.season,context.onJoin,Boolean(context.training));next=result.profile;
    if(result.landed){residents=context.getResidents?.()??residents;capacity=lifecycleRules.cages[actor.cageDefinitionIndex].capacity;
      a['40c']=residents.length;a['410']=(residents.length-capacity)>>>0;}}
  else if(actor.state===20){
    const treatment=actor.treatment,wait=advanceNativeTreatmentPresentation(treatment);
    if(wait.complete){
      actor.treatment=null;
      if(wait.nextState===4){actor.state=4;request(actor,13);}
      else if(wait.nextState===18){actor.state=18;request(actor,15);}
      else {const delta=beginNativeActivityReaction(actor,treatment.reaction,feeding.ground,request);
        if(delta){const f=update();f['01c']=Math.max(0,Math.min(100,(f['01c']+delta)|0));}}
    }
  }
  else if(actor.state===25){if(++actor.morningFrames>actor.morningWait)enterIdle(actor,rng);}
  else if(actor.state===11){
    if(stepNativeTrainingTimeline(actor.training)){
      if(actor.training.phase===2){actor.training=null;react(actor,0,30);}
      else{
        update()['020']=Math.min(100,next.fields['020']+1);
        const selection=evaluateProductEvolution(next,{rank:context.rank,roster:context.roster,lifetime:false,lifeThreshold:a['428'],capacityBonusG:context.capacityBonusG,openEvolution:context.openEvolution??null,syncLevel:context.syncLevel?context.syncLevel():null},rng);
        next=selection.profile;a['428']=selection.actor['428'];actor.training=null;
        // Owner 2026-11-04: a ranch too full for the next form is shown on the partner card, never silent.
        actor.capacityBlocked=Boolean(selection.capacityBlocked);actor.capacityStep=selection.capacityStep??0;actor.levelBlocked=selection.levelBlocked??null; // R2: ready, but its level is short
        if(selection.code===1&&context.minute<1290){beginNativeRaisingEvolution(actor,selection,rng);return {profile:next,changed:true,evolutionStarted:true};}
        if((next.fields['040']|0)>30&&rng.next(ranchActorChannel(0x86,actor.poolSlot))%100<Math.min(100,next.fields['040'])){
          const f=update();f['134']=1;f['020']=Math.max(0,f['020']-5);next.narrowFields['03d']=Math.min(7,next.narrowFields['03d']+1);
        }
        enterIdle(actor,rng);
      }
    }
  }
  else if(actor.state===18||actor.state===19){
    const f=next.fields,collapsePolicy=context.productCollapsePolicy??null;
    const recoveryCages=collapsePolicy?[15,18,28]:[15,18];
    if(f['13c']===0)enterIdle(actor,rng);
    else if(collapsePolicy&&f['184']>=1200&&Array.isArray(feeding.foods)){
      // Batch 1 (2026-12-27): hunger collapse (184>=1200) must not be an unrecoverable trap.
      // Placing fresh food in the collapsed partner's cage feeds it a rescue bite and clears 184.
      const home=actor.cageInstanceId??actor.cageDefinitionIndex;
      const food=feeding.foods.find(item=>item?.present&&(item.freshness|0)>0&&(item.remaining|0)>0&&(item.cageInstanceId??item.cageDefinitionIndex)===home);
      if(food){
        food.remaining=Math.max(0,(food.remaining|0)-1);
        if(food.remaining===0)food.present=false;
        result.foodChanged=true;
        const m=update();
        m['008']=Math.min(s.field1c,Math.max(m['008']|0,3))>>>0;
        m['174']=0;m['170']=0;m['184']=0;
        a['418']=0;
        if((m['180']>>>0)<1200&&(m['050']|0)>Math.trunc((m['058']|0)/10)){
          m['13c']=0;m['188']=0;
          beginNativeActivityReaction(actor,9,feeding.ground,request);
        }
      } else if(actor.state===18&&(f['050']|0)<=Math.trunc((f['058']|0)/10)&&recoveryCages.includes(actor.cageDefinitionIndex))actor.state=19;
      else if(actor.state===18&&f['188']>1440){
        const departureCause=collapseDepartureCause(next);
        const rebirth=evaluateProductRebirth(next,{force:false,newPlayerProtected:Boolean(collapsePolicy.newPlayerProtected)});
        detachFood(actor,feeding.foods);
        beginNativeRaisingEvolution(actor,{target:rebirth.target,departureCause,protectedRebirth:rebirth.protectedRebirth},rng);
        return {profile:rebirth.profile,changed:true,evolutionStarted:true};
      }
    }
    else if(actor.state===18&&(f['050']|0)<=Math.trunc((f['058']|0)/10)&&recoveryCages.includes(actor.cageDefinitionIndex))actor.state=19;
    else if(actor.state===18&&f['188']>1440){
      const departureCause=collapseDepartureCause(next);
      const rebirth=collapsePolicy
        ? evaluateProductRebirth(next,{force:false,newPlayerProtected:Boolean(collapsePolicy.newPlayerProtected)})
        : {...evaluateNativeRebirth(next,false),protectedRebirth:false};
      detachFood(actor,feeding.foods);
      beginNativeRaisingEvolution(actor,{target:rebirth.target,departureCause,protectedRebirth:rebirth.protectedRebirth},rng);
      return {profile:rebirth.profile,changed:true,evolutionStarted:true};
    }
  }
  else if(actor.state===4){if((next.fields['17c']|0)>(next.fields['178']|0)){next=exitNativeRaisingSleep(next,actor.poolSlot,rng);result.changed=true;enterIdle(actor,rng);}}
  else if(actor.state===14){
    actor.wasteFrames++;
    if(actor.wasteFrames===30){const f=update();if(context.spawnWaste(actor.speciesIndex,actor.positionQ12))f['190']=0;
      else {if((f['01c']|0)<100)f['01c']++;f['190']=((f['190']|0)>>1)>>>0;}}
    if(actor.wasteFrames>=60)enterIdle(actor,rng);
  } else if(actor.state===1){
    const f=next.fields;
    if(actor.canDefecate&&f['190']>lifecycleRules.wasteThresholds[s.generation]){
      if(feeding.ground.readClearance(Math.trunc((actor.positionQ12[0]>>12)/8),Math.trunc((actor.positionQ12[1]>>12)/8))>1){actor.state=14;actor.wasteFrames=0;request(actor,actor.slow?1:0);}
      else actor.canDefecate=false;
    }
    if(actor.state===1&&(f['00c']|0)>=(f['178']|0)){next=enterNativeRaisingSleep(next,actor.poolSlot,rng);result.changed=true;actor.state=4;request(actor,13);}
    if(actor.state===1){
      // 021177AC dirty environment periodic branch. Command pulses from actual
      // waste/rotten food are carried on the same Cage context.
      if(context.dirtyRemoved&&!context.wasteCount&&!context.rottenFoodCount){const delta=beginNativeActivityReaction(actor,9,feeding.ground,request);if(delta){const m=update();m['01c']=Math.max(0,Math.min(100,m['01c']+delta));}}
      else if(a['408']&&(f['1a0']|0)>60){const m=update();m['1a0']=0;m['01c']=Math.min(100,(m['01c']+context.wasteCount+context.rottenFoodCount-1)|0)>>>0;beginNativeActivityReaction(actor,18,feeding.ground,request);}
      else if((a['410']|0)>0&&(f['1a4']|0)>180){const m=update();m['1a4']=0;m['01c']=Math.min(100,(m['01c']+(a['410']|0)-1)|0)>>>0;beginNativeActivityReaction(actor,18,feeding.ground,request);}
      else if([5,6].includes(s.generation)&&capacity<=2&&f['1b4']>180){update()['1b4']=0;beginNativeActivityReaction(actor,18,feeding.ground,request);}
      else if(residents.length<=1&&f['018']===7&&f['1a8']>180){update()['1a8']=0;beginNativeActivityReaction(actor,18,feeding.ground,request);}
    }
    if(actor.state===1&&context.minute<1290){
      const lifetime=next.fields['18c']>a['428'];
      if(lifetime||!actor.evolutionChecked){if(!lifetime)actor.evolutionChecked=true;
        const collapsePolicy=context.productCollapsePolicy??null;
        let selection=evaluateProductEvolution(next,{rank:context.rank,roster:context.roster,lifetime,lifeThreshold:a['428'],capacityBonusG:context.capacityBonusG,openEvolution:context.openEvolution??null,safeLifetimeWait:Boolean(collapsePolicy?.safeLifetimeWait),syncLevel:context.syncLevel?context.syncLevel():null},rng);
        next=selection.profile;a['428']=selection.actor['428'];result.changed=true;actor.capacityBlocked=Boolean(selection.capacityBlocked);actor.capacityStep=selection.capacityStep??0;actor.rankBlocked=Boolean(selection.rankBlocked);actor.levelBlocked=selection.levelBlocked??null;
        if(lifetime&&selection.code!==1&&selection.code!==2){
          const rebirth=collapsePolicy
            ? evaluateProductRebirth(next,{force:selection.code!==0,newPlayerProtected:Boolean(collapsePolicy.newPlayerProtected)})
            : {...evaluateNativeRebirth(next,selection.code!==0),protectedRebirth:false};
          next=rebirth.profile;
          selection={target:rebirth.target,code:1,departureCause:'LIFETIME_END',protectedRebirth:rebirth.protectedRebirth};
        }
        if(selection.code===1){detachFood(actor,feeding.foods);beginNativeRaisingEvolution(actor,selection,rng);return {profile:next,changed:true,evolutionStarted:true};}
      }
    }
    if(actor.state===1&&(next.fields['180']>=1200||next.fields['184']>=1200||(next.fields['050']|0)<=Math.trunc((next.fields['058']|0)/10))){
      const f=update();f['13c']=1;f['020']=Math.max(0,f['020']-1);actor.state=18;request(actor,15);
    }
    if(actor.state===1){const fed=stepFeeding(actor,next,ageDelta,rng,{...feeding,fullGrowth:true});result={...fed,changed:result.changed||fed.changed};next=fed.profile;}
  } else {result=stepFeeding(actor,next,ageDelta,rng,{...feeding,fullGrowth:true});next=result.profile;}
  // Real-time ranch (OWNER_APPROVED_ADAPTATION 2026-11-02, productTrainingPolicy.js; CAGE_USE_TRAINS_20261223): a
  // finished use of the cage's furniture trains when the partner's clock allows it; any training starts the cooldown.
  const policy=context.training??null;
  // Only a partner standing in a real training cage (not carried, not the waiting room) trains on the clock.
  const trainingCage=Number.isInteger(actor.cageDefinitionIndex)&&actor.cageDefinitionIndex!==35&&!actor.detached
    &&Boolean(lifecycleRules.cages[actor.cageDefinitionIndex]);
  const byUse=Boolean(policy)&&trainingCage&&cageTrainsByUse(actor.cageDefinitionIndex),used=actor.propUsed|0;actor.propUsed=0;
  if(policy){
    const healthy=!['134','138','13c'].some(k=>next.fields[k]===1);
    if(realtimeTrainingDue(actor,policy,{healthy,trainingCage,byUse,usable:ranchCageHasProps(actor,feeding.ground),free:[1,2,3].includes(actor.state)})
      ||(used&&byUse&&cageUseTrains(actor,policy,{called:used===2,healthy})))actor.trainingPending=true;
  }
  if(actor.state===1&&actor.trainingPending&&(!policy||trainingCage)){
    actor.trainingPending=false;actor.state=11;
    if(policy)beginRealtimeTraining(actor,policy,{byUse});
    // The breeder talent 精心照料 (context.growthBonusPercent) raises stat gains on top of the habitat bonus.
    const growthPercent=Math.round((habitatMatch(next.fields['000'],actor.cageDefinitionIndex)?TAXONOMY_HABITAT_BONUS.growthPercent:100)*(100+(context.growthBonusPercent??0))/100);
    const untrained=next;
    const trained=enterNativeRaisingTraining(next,{definition:actor.cageDefinitionIndex,season:context.season,level:context.cageLevel??0,stressed:a['404']===1,growthPercent,
      pointScale:policy?.pointScale??null,programs:policy?.cagePrograms?.[actor.cageDefinitionIndex]??null,
      hpFree:Boolean(policy?.hpFreeCages?.includes(actor.cageDefinitionIndex))},rng);
    next=trained.profile;
    // Overdrive training (AWAKENING_OVERDRIVE_20261109): the app may multiply the points, add an epiphany or, on a
    // core backlash, keep the profile from before the training. It returns {profile, commands} or null.
    const boosted=policy&&trained.commands?.length&&typeof context.overdrive==='function'?context.overdrive({before:untrained,after:next,commands:trained.commands}):null;
    if(boosted){next=boosted.profile;trained.commands=boosted.commands;}
    // A royal cage (DIAMOND_ECONOMY_20261102) adds its points on top, shown as one more rising label.
    const bonus=policy?context.trainingBonus:null;
    if(bonus?.points>0&&trained.commands?.length){
      const field=(0x100+bonus.kind*4).toString(16).padStart(3,'0');
      next=structuredClone(next);next.fields[field]=(next.fields[field]+bonus.points)>>>0;next=normalizeNativeIndividualProfile(next);
      trained.commands.push({kind:bonus.kind,delta:bonus.points,outcome:'APPLIED'});
    }
    result.changed=true;actor.training=createNativeTrainingTimeline(trained.commands);if(trained.commands?.length)request(actor,30);
  }
  const grown=applyNativeRaisingGrowth(next,a,{state:actor.state,phase:actor.stroke?.phase??0,ageDelta,baseUnit:60,generation:s.generation,mode:context.season,minute:context.minute,
    hungerScale:typeof context.hungerScale==='function'?context.hungerScale(s.generation):null,
    ranchSize:capacity,effects:context.cageEffects??nativeCageConditionEffects(actor.cageDefinitionIndex,context.season,context.cageLevel??1),satietyMaximum:s.field1c,
    peerCount:residents.length,residents,wasteCount:context.wasteCount,rottenFoodCount:context.rottenFoodCount,
    dirtyAdded:context.dirtyAdded,dirtyRemoved:context.dirtyRemoved},rng);
  actor.growthFields=grown.actorFields;
  if(actor.state===8)actor.stroke.phase=grown.phase;
  return {...result,profile:grown.profile,changed:result.changed||ageDelta>0||grown.events.length>0||next!==profile};
}

// Night nap (OWNER_APPROVED_ADAPTATION 2026-11-02, real-time clock; not original behaviour). An idle partner
// lies down for the night; one already asleep keeps sleeping until morning instead of waking when its native
// sleep runs out. Returns the new profile, or null when nothing changed.
export function beginNativeRaisingNap(actor,profile,rng) {
  if(!actor||actor.speciesIndex<8||actor.detached||actor.evolution)return null;
  if(actor.state===1){const next=enterNativeRaisingSleep(profile,actor.poolSlot,rng);actor.state=4;request(actor,13);return next;}
  if(actor.state===4&&(profile.fields['17c']|0)>=(profile.fields['178']|0)){
    const next=structuredClone(profile);next.fields['17c']=0;return normalizeNativeIndividualProfile(next);
  }
  return null;
}
export function stepNativeRaisingAgeClock(remainder,minuteDelta) {
  if(!Number.isInteger(remainder)||remainder<0||remainder>4||!Number.isInteger(minuteDelta)||minuteDelta<0)throw new TypeError("INVALID_RAISING_AGE_CLOCK");
  let total=remainder+minuteDelta;
  if(total>4)total=2;
  return total<2 ? {remainder:total,ageDelta:0} : {remainder:total-2,ageDelta:total>>>1};
}

