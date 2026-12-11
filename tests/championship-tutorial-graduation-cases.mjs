// TUTORIAL_GRADUATION_20261211: what a guided session's last stage says the player did (app/tutorialGraduation.js).
// What the graduated save holds is asserted where the session runs (championship-interactive-tutorial-*-cases).
import test from 'node:test';
import assert from 'node:assert/strict';
import {tutorialReached,graduateTutorialRequest,TUTORIAL_TRAINING_CAGE} from '../src/championship/app/tutorialGraduation.js';
import {TUTORIAL_RAISING_STEPS} from '../src/championship/app/interactiveTutorialRaisingSteps.js';
import {TUTORIAL_HUNT_STEPS} from '../src/championship/app/interactiveTutorialHuntSteps.js';
import {TUTORIAL_BATTLE_STEPS} from '../src/championship/app/interactiveTutorialBattleSteps.js';

const flags=stage=>{const r=tutorialReached(stage);return [r.hatched,r.fed,r.trained,r.caught].map(Number).join('');};

test('each step of the guided path is credited only once its action has really happened',()=>{
  // hatched, fed, trained, caught
  for(const [stage,expected] of [
    ['invitation','0000'],['declined','0000'],['raising-intro','0000'],['raising-hatch','0000'],
    ['raising-hatched','1000'],['raising-feed-select','1000'],['raising-feed-place','1000'],['raising-feed-eat','1000'],
    ['raising-carry-intro','1100'],['raising-training-drop','1100'],['raising-training-wait','1100'],
    ['raising-training-done','1110'],['raising-gate-intro','1110'],['raising-gate-ready','1110'],
    ['gate-intro','1110'],['hunt-first-pull','1110'],['hunt-first-collect','1110'],
    ['hunt-return-wait','1111'],['completed','1111']
  ])assert.equal(flags(stage),expected,stage);
});

test('a game saved inside a retired lesson is credited for what came before it',()=>{
  // The retired ranch lessons sit between feeding and the carry in the table: fed, not yet trained.
  for(const stage of ['raising-clean','raising-illness-treat','raising-camera'])assert.equal(flags(stage),'1100',stage);
  // The ones after the training cage: trained.
  for(const stage of ['raising-recovery-drop','raising-injury-treat','raising-sleep'])assert.equal(flags(stage),'1110',stage);
  // The second hunt target comes after the first catch; the ranch and battle steps after the hunt too.
  for(const stage of ['hunt-second-intro','hunt-shot-hit','hunt-final-collect','raising-after-hunt','raising-battle-ready',...Object.keys(TUTORIAL_BATTLE_STEPS)])
    assert.equal(flags(stage),'1111',stage);
  // Every stage answers, and progress never goes backwards along either table.
  for(const table of [TUTORIAL_RAISING_STEPS,TUTORIAL_HUNT_STEPS]){
    let last='0000';
    for(const stage of Object.keys(table)){const now=flags(stage);assert.ok(now>=last,`${stage}: ${last} -> ${now}`);last=now;}
  }
});

test('a session that did nothing hands the new game back untouched',()=>{
  const baseline=Object.freeze({marker:1});
  assert.equal(graduateTutorialRequest(baseline,{reached:tutorialReached('invitation')}),baseline);
  assert.equal(graduateTutorialRequest(baseline,{reached:tutorialReached('raising-hatch')}),baseline);
  assert.equal(graduateTutorialRequest(baseline,{}),baseline);
  assert.equal(TUTORIAL_TRAINING_CAGE,TUTORIAL_RAISING_STEPS['raising-training-drop'].cage);
});
