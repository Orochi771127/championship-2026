// TUTORIAL_GRADUATION_20261211 (Owner 12-11 「照你的建議」): the guided first session keeps what the player did.
//
// The guided ranch and hunt still run on a copy of the new game, so a reload can replay an unfinished step and
// nothing done on that copy is ever read back. What the player keeps is settled here instead, once, from the new
// game itself -- the same egg, the same saved RNG. A reload, a retried save and an early exit therefore all give
// the same partners, and nothing is paid twice.
//
// Pure: a save request in, a save request out. The app applies the result through the same save boundary that used
// to put the untouched new game back.
import {restoreChannelRng} from '../battle/battleRngChannel.js';
import {selectProductHatchSpecies} from '../raising/productGrowthPolicy.js';
import {constructNativeIndividualForm} from '../raising/nativeIndividualEvolution.js';
import {normalizeNativeIndividualProfile,nativeIndividualProfile} from '../raising/nativeIndividualProfile.js';
import {enterNativeRaisingTraining} from '../raising/nativeRaisingTraining.js';
import {nativeHuntSpeciesByIndex} from '../hunt/capture/nativeHuntSources.js';
import {settleNativeHuntReturnRecord} from '../hunt/capture/nativeHuntHistory.js';
import {allocateRaisingInstanceIdentity} from '../raising/raisingInstanceIdentity.js';
import {registerNativeBookSpecies} from '../database/nativeBookRegistration.js';
import {recordCapturedCardCreature} from './championshipRaisingProduction.js';
import {TUTORIAL_RAISING_STEPS} from './interactiveTutorialRaisingSteps.js';
import {TUTORIAL_HUNT_STEPS} from './interactiveTutorialHuntSteps.js';
import {TUTORIAL_BATTLE_STEPS} from './interactiveTutorialBattleSteps.js';

const RAISING=Object.keys(TUTORIAL_RAISING_STEPS),HUNT=Object.keys(TUTORIAL_HUNT_STEPS);
const speciesIdOf=index=>`species-${String(index).padStart(3,'0')}`;
/** The training cage the guided ranch carries the partner into (cage definition 1). */
export const TUTORIAL_TRAINING_CAGE=1;

/**
 * What a player who is at `stage` has already done: hatched the egg, fed the partner, trained it, caught the wild
 * partner. `completed` has done all four; the invitation and a refusal have done none.
 */
export function tutorialReached(stage){
  const raising=RAISING.indexOf(stage),hunt=HUNT.indexOf(stage);
  const later=hunt>=0||Object.hasOwn(TUTORIAL_BATTLE_STEPS,stage)||stage==='completed';
  const past=name=>later||raising>RAISING.indexOf(name);
  return Object.freeze({hatched:past('raising-hatch'),fed:past('raising-feed-eat'),trained:past('raising-training-wait'),
    caught:stage==='completed'||Object.hasOwn(TUTORIAL_BATTLE_STEPS,stage)||hunt>HUNT.indexOf('hunt-first-collect')});
}

/**
 * The partner the new game's own egg hatches into, with the RNG as that hatch left it. The species is the real
 * hatch draw (the same channel and pool as an egg tapped on the ranch). Null when the new game's partner is not an
 * egg: there is nothing to hatch.
 */
export function tutorialOwnPartner(baseline){
  const egg=normalizeNativeIndividualProfile(baseline.creature.nativeProfile);
  if(egg.fields['000']>=8)return null;
  const rng=restoreChannelRng(baseline.gameplayRng);
  const slot=baseline.raising?.nativeHome?.poolSlots?.[baseline.creature.creatureId]??0;
  const hatched=constructNativeIndividualForm(egg,selectProductHatchSpecies(egg,rng,slot),rng);
  return {hatched,rng};
}

/**
 * The new game with the guided session's results written in.
 *
 * `reached` is tutorialReached() of the last stage played. `capture` is the guided hunt's catch and where it goes:
 * {individual, displayName, cageId, originGateId, enclosedAt}; it is only read when the catch was made.
 * A request that reached nothing comes back unchanged.
 */
export function graduateTutorialRequest(baseline,{reached,season=0,capture=null}={}){
  if(!reached||!(reached.hatched||reached.caught))return baseline;
  const own=reached.hatched?tutorialOwnPartner(baseline):null;
  const rng=own?.rng??restoreChannelRng(baseline.gameplayRng);
  const next={...baseline};
  let book=baseline.registeredSpecies??[];
  if(own){
    let profile=own.hatched;
    if(reached.fed){
      const fed=structuredClone(profile);fed.fields['008']=nativeHuntSpeciesByIndex(fed.fields['000']).field1c;
      profile=normalizeNativeIndividualProfile(fed);
    }
    if(reached.trained)profile=enterNativeRaisingTraining(profile,{definition:TUTORIAL_TRAINING_CAGE,season,level:0},rng).profile;
    next.creature={...baseline.creature,speciesId:speciesIdOf(profile.fields['000']),nativeProfile:profile};
    book=registerNativeBookSpecies(book,profile.fields['000']);
  }
  if(reached.caught&&capture?.individual){
    const record=structuredClone(capture.individual),index=record.fields['000'],speciesId=speciesIdOf(index);
    settleNativeHuntReturnRecord(record,nativeHuntSpeciesByIndex(index),rng);
    const allocation=allocateRaisingInstanceIdentity(baseline.instanceIdentity,{creature:baseline.creature,
      residents:baseline.snapshot?.residents??[],collection:baseline.raising.collection,assignments:baseline.raising.assignments});
    next.raising=recordCapturedCardCreature(baseline.raising,{instanceId:allocation.instanceId,speciesId,
      displayName:capture.displayName??null,enclosedAt:capture.enclosedAt,originGateId:capture.originGateId??null,
      cageId:capture.cageId??null,
      capturedVitals:{currentHp:record.fields['050'],maxHp:record.fields['058'],traceId:'TUTORIAL_GUIDED_CAPTURE'},
      nativeProfile:nativeIndividualProfile(record,speciesId)});
    next.instanceIdentity=allocation.state;
    book=registerNativeBookSpecies(book,index);
  }
  next.registeredSpecies=book;
  next.gameplayRng={version:1,...rng.snapshot()};
  return next;
}
