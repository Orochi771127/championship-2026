// TUTORIAL_TOUCH_20261211 (Owner 「修 1–3 項並補觸控測試」): the rules behind the touch-lesson fixes.
// The real-finger run is tests/championship-tutorial-touch-browser.cjs; these pin the pieces it relies on.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ropeStrokeMissReason,ROPE_STROKE_WINDOW_TICKS} from '../src/championship/hunt/capture/ropeStrokeFeedback.js';
import {createNativeRope,stepNativeRope} from '../src/championship/hunt/capture/wildCaptureFlow.js';
import {HUNT_ROPE_VFX} from '../src/championship/presentation/vs2/huntRopeVfx.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {TUTORIAL_HUNT_STEPS} from '../src/championship/app/interactiveTutorialHuntSteps.js';

const loop=({cx=100,cy=100,rx=40,ry=rx,turns=1.1,points=24,ticksPer=0.5}={})=>{
  const trail=[],ticks=[];
  for(let i=0;i<=points;i++){const a=i/points*Math.PI*2*turns;trail.push({x:Math.round(cx+rx*Math.cos(a)),y:Math.round(cy+ry*Math.sin(a))});ticks.push(Math.round(i*ticksPer));}
  return {trail,ticks};
};

test('a refused rope loop names its reason; taps and twitches say nothing',()=>{
  assert.equal(ropeStrokeMissReason([{x:0,y:0},{x:2,y:1},{x:3,y:3},{x:4,y:4}]),null,'a twitch is not an attempt');
  const half=loop({turns:0.5});
  assert.equal(ropeStrokeMissReason(half.trail,half.ticks),'ROPE_STROKE_OPEN');
  const small=loop({rx:12});
  assert.equal(ropeStrokeMissReason(small.trail,small.ticks),'ROPE_STROKE_SMALL');
  const slow=loop({ticksPer:3});
  assert.ok(slow.ticks.at(-1)>ROPE_STROKE_WINDOW_TICKS);
  assert.equal(ropeStrokeMissReason(slow.trail,slow.ticks),'ROPE_STROKE_SLOW');
  const lopsided=loop({rx:60,ry:20});
  assert.equal(ropeStrokeMissReason(lopsided.trail,lopsided.ticks),'ROPE_STROKE_SHAPE');
  // Without tick data the reason never claims "too slow".
  assert.equal(ropeStrokeMissReason(slow.trail,null),'ROPE_STROKE_SHAPE');
});

test('the pull rings sit exactly where the original pull changes band (2 world units per native pixel)',()=>{
  const rope=createNativeRope({maxHp:100,generation:1,coefficient:1,durabilityByte:4,temperament71:0});
  const band=native=>stepNativeRope(rope,100,{dxQ12:native*4096,dyQ12:0}).rope.band;
  assert.equal(band(39),'SLACK');assert.equal(band(41),'PULL');
  assert.equal(band(79),'PULL');assert.equal(band(81),'STRONG');
  assert.notEqual(band(160),'BROKEN');assert.equal(band(161),'BROKEN');
  assert.deepEqual({...HUNT_ROPE_VFX.zones},{pull:40*2,strong:80*2,snap:160*2});
  assert.equal(HUNT_ROPE_VFX.bands.SLACK.glow!==undefined&&HUNT_ROPE_VFX.bands.STRONG.glow!==undefined,true);
});

const KEY='championshipModernSave:v1',FRAME=1000*560190/33513982;
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
async function at(t,stage){
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const make=()=>createChampionshipStandaloneApp({storage,locks:null,catalog:read('src/data/championship/catalogs/creature-species.r1.json'),
    cages:read('docs/contracts/championship/raising-home-presentation.v1.json').cages,rngClock:()=>({hour:1,minute:2,second:3})});
  let app=make();await app.newGame({trainerName:'Test',eggName:'Egg'});app.save();
  const save=JSON.parse(storage.getItem(KEY));save.progression.nativeOpening={version:2,trainerName:'Test',tutorialStep:null,checkpoint:{version:1,stage,message:0}};
  await app.dispose();storage.setItem(KEY,JSON.stringify(save));app=make();await app.continueGame();t.after(()=>app.dispose());
  return app;
}
const cp=a=>a.getInteractiveTutorial().checkpoint;

test('pressing the field in a pick-the-tool step picks the lit tool and keeps the press',async t=>{
  const a=await at(t,'hunt-first-rope');
  assert.equal(cp(a).stage,'hunt-first-rope');
  const wild=a.getHuntRuntime().getWildCreatures().find(x=>x.speciesIndex===(TUTORIAL_HUNT_STEPS['hunt-first-rope'].target===1?21:44)); // 44: the partner the player keeps
  const x=wild.worldX,y=wild.worldY-10,first=cp(a);
  assert.equal(a.interactiveHuntInput('down',[x+70,y],first),true,'the press is taken');
  assert.equal(cp(a).stage,'hunt-first-enclose','the select step moved on');
  assert.equal(a.getHuntRuntime().getToolState()?.activeTool,'ROPE');
  const loopStep=cp(a);
  for(let i=1;i<16;i++){const g=i/16*Math.PI*2;assert.equal(a.interactiveHuntInput('move',[x+70*Math.cos(g),y+70*Math.sin(g)],loopStep),true);a.advanceHunt(FRAME);}
  a.interactiveHuntInput('up',[x+70,y],loopStep);
  for(let i=0;i<35;i++)a.advanceHunt(FRAME);
  assert.equal(cp(a).stage,'hunt-first-pull-intro','the same press went on to tie the wild up');
  // A stale gesture from the select step cannot drive the next step.
  assert.equal(a.interactiveHuntInput('down',[x,y],first),false);
});

test('the ranch camera lesson starts with the hand picked, so a drag pans at once',async t=>{
  const a=await at(t,'raising-camera');
  const lesson=a.getInteractiveTutorial();
  assert.equal(lesson.action,'camera');
  assert.equal(lesson.selectTool,true,'the toolbar shows the hand as picked');
  assert.equal(a.panInteractiveTutorial({x:100,checkpoint:lesson.checkpoint,tool:'hand'}),true,'no tap needed before the drag');
  assert.notEqual(cp(a).stage,'raising-camera');
});
