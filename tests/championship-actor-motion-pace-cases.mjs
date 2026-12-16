// Grounding batch 4 (2026-11-30): a partner turns round through edge-on instead of snapping,
// a hunt walk or run keeps pace with the body, and hunt run dust is drawn in the 3D map.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FACING_TURN_MS,stepFacingTurn,ranchTravelFlip} from '../src/championship/presentation/grounding/facingTurn.js';
import {HUNT_RUN_RATE,HUNT_STRIDE_SPEED,huntClipRate} from '../src/championship/presentation/reviewedCharacterAnimation.js';

const source=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('a turn eases from the old side through edge-on to the new one in 90 ms',()=>{
  const s={};
  assert.equal(stepFacingTurn(s,1,0),1,'the first facing is taken as is');
  assert.equal(stepFacingTurn(s,1,500),1);
  assert.equal(stepFacingTurn(s,-1,1000),1,'the turn starts from the side shown');
  assert.ok(Math.abs(stepFacingTurn(s,-1,1000+FACING_TURN_MS/2))<1e-9,'edge-on half way');
  const late=stepFacingTurn(s,-1,1000+FACING_TURN_MS*.75);
  assert.ok(late<0&&late>-1);
  assert.equal(stepFacingTurn(s,-1,1000+FACING_TURN_MS),-1);
  // Every step of a turn is between the two sides and never jumps.
  const t={};stepFacingTurn(t,1,0);let last=1;
  for(let ms=0;ms<=FACING_TURN_MS;ms+=5){const v=stepFacingTurn(t,-1,100+ms);assert.ok(v<=last+1e-12&&v>=-1);last=v;}
});

test('turning back mid-turn starts from what is shown; reduced motion flips at once',()=>{
  const s={};stepFacingTurn(s,1,0);stepFacingTurn(s,-1,100);
  const shown=stepFacingTurn(s,-1,100+FACING_TURN_MS*.25);
  assert.ok(shown>0&&shown<1);
  assert.ok(Math.abs(stepFacingTurn(s,1,100+FACING_TURN_MS*.25)-shown)<1e-9,'no jump when the facing flips back');
  assert.equal(stepFacingTurn(s,1,100+FACING_TURN_MS*1.3),1);
  const r={};stepFacingTurn(r,1,0);
  assert.equal(stepFacingTurn(r,-1,10,{instant:true}),-1);
});

test('a hunt walk or run keeps pace with the body, within limits',()=>{
  assert.equal(huntClipRate(3),HUNT_RUN_RATE,'no speed: the authored rate');
  assert.equal(huntClipRate(3,HUNT_STRIDE_SPEED[3]),HUNT_RUN_RATE,'the measured median runs as before');
  assert.equal(huntClipRate(3,HUNT_STRIDE_SPEED[3]*2),HUNT_RUN_RATE*1.35,'a sprint is capped');
  assert.equal(huntClipRate(3,1),HUNT_RUN_RATE*.75,'a crawl never freezes the drawing');
  assert.equal(huntClipRate(2,HUNT_STRIDE_SPEED[2]*1.1),1.1);
  assert.equal(huntClipRate(19,500),HUNT_RUN_RATE,'unmeasured sequences keep their rate');
  assert.equal(huntClipRate(0,80),1);
  const loader=source('src/championship/presentation/reviewedCharacterLoader.js');
  assert.match(loader,/huntClock\.ticks\+=Math\.max\(0,step\)\*\(hunt\?huntClipRate\(id,travelSpeed\):1\);/);
  assert.match(loader,/setTravelSpeed\(speed\)\{travelSpeed=Number\.isFinite\(speed\)\?speed:null;\}/);
  assert.match(source('src/championship/presentation/vs2/createHuntFieldPixiPresentation.js'),/node\.nativeFramePresenter\?\.setTravelSpeed\?\.\(node\.motion\.speed\);/);
});

test('every scene turns its partners through the shared helper',()=>{
  const hunt=source('src/championship/presentation/vs2/createHuntFieldPixiPresentation.js');
  assert.match(hunt,/node\.scale\.x = stepFacingTurn\(node\.turn \?\?= \{\}, facing, now, \{ instant: reducedFx\(\) \|\| nativeFrame\?\.facingLocked === true \}\) \* size;/);
  const ranch=source('src/championship/presentation/intRh2/createRaisingFieldPixiPresentation.js');
  assert.match(ranch,/entry\.sprite\.scale\.x=Math\.abs\(entry\.sprite\.scale\.x\)\*raisingTurn\(entry,flip,visualFrame\?\.facingLocked===true\);/);
  assert.match(ranch,/entry\.sprite\.scale\.set\(entry\.sprite\.scale\.x\*\(1\+\.16\*wave\)/,'a hop keeps a turn under way');
  const battle=source('src/championship/presentation/vs5/createBattleFieldPixiPresentation.js');
  assert.match(battle,/const turn = fxLayer \? stepFacingTurn\(entry\.turn \?\?= \{\}, mirror,/);
  assert.match(battle,/sprite\.scale\.set\(scale \* turn \* squashX, scale \* squashY\);/);
});

test('hunt run dust lies in the 3D map, so props in front cover it',()=>{
  const pixi=source('src/championship/presentation/vs2/createHuntFieldPixiPresentation.js');
  assert.match(pixi,/dust:\{puffs:dustPuffs, graphic:dustGraphic\}/);
  const three=source('src/championship/presentation/vs2/huntThree/createHuntThreeMap.mjs');
  assert.match(three,/if\(dust\?\.graphic&&Array\.isArray\(dust\.puffs\)\)\{hide\(dust\.graphic\);syncDust\(dust\.puffs,records\);\}/);
  assert.match(three,/depthTest:true,depthWrite:false/);
  assert.match(three,/cleanup\('dust',/);
});

test('ranch locomotion follows resolved footpoints after another resident pushes the walker back',()=>{
  const track={};
  const walk=(x,flipBits=1,state=2,sequenceId=2)=>Object.freeze({
    actorAuthority:'NORMAL_RAISING',positionQ12:[x*4096,0,0],flipBits,state,sequenceId
  });
  assert.equal(ranchTravelFlip(track,walk(100)),true);
  const back=walk(99.75);
  assert.equal(ranchTravelFlip(track,back),false);
  assert.equal(ranchTravelFlip(track,back),false);
  assert.equal(back.flipBits,1);
  assert.equal(ranchTravelFlip(track,walk(99.80)),false);
  assert.equal(ranchTravelFlip(track,walk(99.90,0,3,3)),true);
  assert.equal(ranchTravelFlip(track,walk(99.50,1,2,12)),false);
  assert.equal(ranchTravelFlip(track,walk(1770,0)),false,'horizontal wrap uses native direction');
  assert.equal(ranchTravelFlip(track,walk(1769,1,6,11)),true,'carry uses its own facing');
  assert.equal(ranchTravelFlip(track,walk(1768,1)),true,'restart after carry');
  assert.equal(ranchTravelFlip(track,walk(1767,1,11,30)),true,'training keeps its pose');
  assert.equal(ranchTravelFlip(track,{...walk(1766,1),actorAuthority:'TUTORIAL_SPECIAL_19_STATE'}),true);
});
