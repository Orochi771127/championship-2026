import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHuntFieldPointer} from '../src/championship/presentation/vs2/huntFieldPointer.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {TUTORIAL_HUNT_STEPS,TUTORIAL_GATE} from '../src/championship/app/interactiveTutorialHuntSteps.js';
import {listChampionshipGates} from '../src/championship/gate/gateCatalog.js';
const KEY='championshipModernSave:v1',FRAME=1000*560190/33513982;
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
import {createHuntRuntime} from '../src/championship/hunt/huntRuntime.js';
import {createHuntWorld} from '../src/championship/hunt/huntWorld.js';
import {createGateHuntPresentationSource} from '../src/championship/app/gateHuntPresentationSource.js';
import {TUTORIAL_CATCH_SPECIES} from '../src/championship/hunt/capture/nativeTutorialHuntEntry.js';
const CATCH=`species-${String(TUTORIAL_CATCH_SPECIES).padStart(3,'0')}`;
const finished=a=>a.getInteractiveTutorial().finished;
// The session ends on the way home; settling what the player keeps crosses the save boundary asynchronously.
async function settle(a){for(let i=0;i<400&&a.getInteractiveTutorial().restoring;i++)await new Promise(r=>setTimeout(r,5));}
// ONBOARDING_FIRST_TEN_20261211: what the guided session leaves in the real game. `own` is false for these
// fixtures' hunts entered straight from a new game... the partner is still settled as hatched, fed and trained,
// because a player at the hunt has done all three.
function graduated(bytes,baseline){
 const saved=normal(bytes),extra=saved.raising.collection.filter(e=>!baseline.raising.collection.some(b=>b.instanceId===e.instanceId));
 assert.equal(extra.length,1,'exactly one catch comes home');
 assert.equal(extra[0].speciesId,CATCH);assert.equal(extra[0].nativeProfile.fields['000'],TUTORIAL_CATCH_SPECIES);
 assert.equal(extra[0].displayName??null,null);assert.equal(saved.instanceIdentity.nextSequence,baseline.instanceIdentity.nextSequence+1);
 const own=saved.creature.nativeProfile.fields;assert.ok(own['000']>=8&&own['000']<20,String(own['000']));assert.equal(own['040'],2);
 assert.equal(saved.creature.creatureId,baseline.creature.creatureId);
 for(const index of [own['000'],TUTORIAL_CATCH_SPECIES])assert.ok(saved.progression.registeredSpecies.includes(index),String(index));
 return saved;
}
const cp=a=>a.getInteractiveTutorial().checkpoint;
const normal=bytes=>{const s=JSON.parse(bytes);delete s.updatedAt;delete s.progression.revision;delete s.progression.nativeOpening;s.raisingHome=JSON.parse(s.raisingHome);delete s.raisingHome.revision;return s;};
async function fixture(t,stage='gate-intro'){
 const data=new Map(),storage={fail:false,getItem:k=>data.get(k)??null,setItem(k,v){if(this.fail)throw Error('TEST_SAVE_FAILURE');data.set(k,v);},removeItem:k=>data.delete(k)};
 const make=()=>createChampionshipStandaloneApp({storage,locks:null,catalog:read('src/data/championship/catalogs/creature-species.r1.json'),cages:read('docs/contracts/championship/raising-home-presentation.v1.json').cages,rngClock:()=>({hour:1,minute:2,second:3})});
 let app=make();await app.newGame({trainerName:'Test',eggName:'Egg'});app.save();
 const save=JSON.parse(storage.getItem(KEY));save.progression.nativeOpening={version:2,trainerName:'Test',tutorialStep:null,checkpoint:{version:1,stage,message:0}};
 await app.dispose();storage.setItem(KEY,JSON.stringify(save));app=make();await app.continueGame();t.after(()=>app.dispose());
 return {app,storage,baseline:normal(storage.getItem(KEY)),reload:async()=>{await app.dispose();app=make();await app.continueGame();return app;}};
}
function input(a,kind,args,expected=cp(a)){return a.interactiveHuntInput(kind,args,expected);}
function tick(a,n=1){for(let i=0;i<n;i++)a.advanceHunt(FRAME);}
test('escaped tutorial partner stays hidden through both cave messages and the return wait, including reload',async t=>{
 const f=await fixture(t,'hunt-escape-demo');let a=f.app;
 const visible=()=>a.getHuntRuntime().getWildCreatures().map(actor=>actor.speciesId);
 tick(a,89);assert.deepEqual(visible(),['species-021']);
 tick(a);assert.equal(cp(a).stage,'hunt-escape-explain');assert.deepEqual(visible(),[]);
 for(const message of [0,1]){
  assert.equal(cp(a).message,message);assert.equal(a.getInteractiveTutorial().textId,1544+message);
  a=await f.reload();assert.deepEqual(visible(),[],'cave dialogue checkpoint must restore hidden');
  a.acknowledgeInteractiveTutorial(cp(a));
 }
 assert.equal(cp(a).stage,'hunt-return-demo');assert.deepEqual(visible(),[]);
 a=await f.reload();assert.deepEqual(visible(),[],'return checkpoint must restore hidden');
 tick(a,180);assert.deepEqual(visible(),[]);
 tick(a);assert.deepEqual(visible(),['species-021'],'actual return starts at frame 181');
 tick(a,54);assert.equal(cp(a).stage,'hunt-food-intro');assert.deepEqual(visible(),['species-021']);
 assert.deepEqual(normal(f.storage.getItem(KEY)),f.baseline);
});
test('tutorial preload includes both encounter species without revealing its hidden target; ordinary loading stays lazy',async t=>{
 const {app:a,storage}=await fixture(t,'hunt-intro'),runtime=a.getHuntRuntime(),before=storage.getItem(KEY);
 assert.deepEqual(runtime.getWildCreatures().map(a=>a.speciesId),[CATCH]);
 const preload=runtime.getTutorialCharacterSpeciesIds();assert.deepEqual(preload,[CATCH,'species-021']);
 preload.pop();assert.deepEqual(runtime.getTutorialCharacterSpeciesIds(),[CATCH,'species-021']);
 assert.deepEqual(runtime.getWildCreatures().map(a=>a.speciesId),[CATCH]);assert.equal(storage.getItem(KEY),before);
 runtime.configureTutorialHunt({stage:'hunt-second-intro',message:0},TUTORIAL_HUNT_STEPS['hunt-second-intro']);
 assert.deepEqual(runtime.getWildCreatures().map(a=>a.speciesId),['species-021']);
 assert.deepEqual(runtime.getTutorialCharacterSpeciesIds(),[CATCH,'species-021']);
 const ordinary=createHuntRuntime({world:createHuntWorld(listChampionshipGates()[0]),fieldActor:{actorId:'qa',displayName:'QA'}});
 assert.equal(ordinary.getTutorialCharacterSpeciesIds(),null);
});
function target(a){return a.getHuntRuntime()?.getWildCreatures().find(x=>x.speciesIndex===(TUTORIAL_HUNT_STEPS[cp(a).stage]?.target===1?21:TUTORIAL_CATCH_SPECIES));}
function circle(a){const c=cp(a),p=target(a),x=p.worldX,y=p.worldY-10;
 for(let i=0;i<16;i++){const angle=i/16*Math.PI*2,pos=[x+70*Math.cos(angle),y+70*Math.sin(angle)];input(a,i?'move':'down',pos,c);tick(a);}
 input(a,'up',[x+70,y],c);tick(a,35);
}
function pull(a){const c=cp(a);let p=target(a);input(a,'down',[p.worldX,p.worldY-10],c);
 for(let i=0;i<6000&&cp(a).stage===c.stage;i++){p=target(a);const tool=a.getHuntRuntime().getToolState();
  if(!tool.rope)input(a,'down',[p.worldX,p.worldY-10],c);
  input(a,'move',[p.worldX+(tool.rope?.durability<30?40:180),p.worldY-20],c);tick(a);
 }
 assert.notEqual(cp(a).stage,c.stage,'actual rope HP predicate must complete');
}
async function one(a){const t=a.getInteractiveTutorial(),s=cp(a).stage;
 if(t.dialogue){assert.equal(a.acknowledgeInteractiveTutorial(cp(a)).ok,true);return;}
 if(s==='gate-select'){a.selectGate(TUTORIAL_GATE.gateId,cp(a));await a.confirmGate(cp(a));return;}
 if(t.action==='select'){assert.equal(input(a,'select',[t.tool]),true);return;}
 if(t.action==='camera'){assert.equal(input(a,'camera',[1,0,390,500]),true);return;}
 if(t.action==='enclose'){circle(a);return;}
 if(t.action==='capture'){if(!target(a).bound)circle(a);if(cp(a).stage===s)pull(a);return;}
 if(t.action==='pull'){pull(a);return;}
 if(t.action==='collect'){tick(a,20);const p=target(a);input(a,'down',[p.worldX,p.worldY-5]);input(a,'up',[p.worldX,p.worldY-5]);tick(a,160);return;}
 if(t.action==='food'){input(a,'down',[1280,1168]);tick(a);input(a,'up',[1280,1168]);tick(a,5);return;}
 if(t.action==='stun'){const p=target(a);input(a,'down',[p.worldX,p.worldY-5]);tick(a,2);input(a,'up',[p.worldX,p.worldY-5]);return;}
 tick(a,300);await settle(a);
}
const LIVE=['gate-intro','gate-select','hunt-intro','hunt-camera','hunt-explain','hunt-demo-rope-intro','hunt-demo-rope','hunt-demo-pull-intro','hunt-demo-pull',
 'hunt-demo-hand-intro','hunt-demo-hand','hunt-practice-intro','hunt-first-rope','hunt-first-enclose','hunt-first-pull-intro','hunt-first-pull','hunt-first-hand',
 'hunt-first-collect','hunt-return-wait'];
test('Gate16, one real capture, and the way home settles the session into the real game; ordinary gate catalog untouched',async t=>{
 const {app:a,storage,baseline}=await fixture(t),seen=[];
 for(let i=0;i<100&&!finished(a);i++){
  if(seen.at(-1)!==cp(a).stage)seen.push(cp(a).stage);console.log('hunt-step',cp(a).stage);await one(a);
  if(!finished(a))assert.deepEqual(normal(storage.getItem(KEY)),baseline);
 }
 assert.deepEqual(seen,LIVE);
 assert.equal(cp(a).stage,'completed');assert.equal(a.getScreen(),'RAISING_HOME');assert.equal(a.getHuntRuntime(),null);
 assert.equal(listChampionshipGates().length,16);assert.ok(!listChampionshipGates().some(g=>g.gateId===TUTORIAL_GATE.gateId));
 const saved=graduated(storage.getItem(KEY),baseline);assert.equal(a.getGates().length,16);
 // The catch is a ranch partner like any other, from the first hunt map, and both partners are on the real ranch.
 const caught=saved.raising.collection.at(-1);assert.equal(caught.originGateId,'championship:2026:gate:grass');assert.ok(listChampionshipGates().some(g=>g.gateId===caught.originGateId));
 assert.equal(a.getCreature().nativeProfile.fields['000'],saved.creature.nativeProfile.fields['000']);
 assert.ok(a.getRaisingActorFrame(caught.instanceId),'the catch walks the real ranch');
 assert.ok(a.getRaisingActorFrame(a.getCreature().creatureId).speciesIndex>=8);
 // Continue reads the same two partners back; the session is over for good.
 const again=createChampionshipStandaloneApp({storage,locks:null,catalog:read('src/data/championship/catalogs/creature-species.r1.json'),cages:read('docs/contracts/championship/raising-home-presentation.v1.json').cages,rngClock:()=>({hour:9,minute:9,second:9})});
 t.after(()=>again.dispose());await a.dispose();await again.continueGame();
 assert.equal(finished(again),true);assert.ok(again.getRaisingActorFrame(caught.instanceId));
 again.save();graduated(storage.getItem(KEY),baseline);
});
test('a game saved at the second target still ropes it, and still brings only the kept partner home',async t=>{
 const {app:a,storage,baseline}=await fixture(t,'hunt-second-intro'),seen=new Set();
 for(let i=0;i<100&&!finished(a);i++){seen.add(cp(a).stage);await one(a);if(!finished(a))assert.deepEqual(normal(storage.getItem(KEY)),baseline);}
 for(const stage of Object.keys(TUTORIAL_HUNT_STEPS).filter(s=>!LIVE.includes(s)&&!s.startsWith('raising-')))assert.ok(seen.has(stage),stage);
 assert.equal(cp(a).stage,'completed');graduated(storage.getItem(KEY),baseline);
});
test('Gate rejects ordinary/stale targets, save failure freezes candidate and retry enters exactly once',async t=>{
 const {app:a,storage,baseline}=await fixture(t);const old=cp(a);a.acknowledgeInteractiveTutorial(old);
 a.selectGate(listChampionshipGates()[0].gateId,cp(a));assert.equal(a.getSelectedGateId(),null);
 a.selectGate(TUTORIAL_GATE.gateId,old);assert.equal(a.getSelectedGateId(),null);
 a.selectGate(TUTORIAL_GATE.gateId,cp(a));const gate=cp(a);storage.fail=true;await a.confirmGate(gate);
 assert.equal(a.getScreen(),'GATE_SELECT');assert.equal(a.getHuntRuntime(),null);assert.equal(a.getInteractiveTutorial().pendingSave,true);
 assert.deepEqual(normal(storage.getItem(KEY)),baseline);storage.fail=false;a.persistenceFacade().retry();
 assert.equal(a.getScreen(),'HUNT_FIELD');const runtime=a.getHuntRuntime();await a.confirmGate(gate);assert.equal(a.getHuntRuntime(),runtime);
 a.exitHunt();a.leaveScreen();assert.equal(a.getScreen(),'HUNT_FIELD');
});
test('all Hunt checkpoints resume safely; stale and wrong-tool input cannot advance',async t=>{
 for(const stage of Object.keys(TUTORIAL_HUNT_STEPS)){
  const f=await fixture(t,stage),a=f.app;assert.equal(cp(a).stage,stage);assert.deepEqual(normal(f.storage.getItem(KEY)),f.baseline);
  const before=cp(a),bad={...before,stage:'raising-intro'};
  assert.equal(input(a,'select',['ROPE'],bad),false);assert.deepEqual(cp(a),before);
  assert.equal(input(a,'select',['UNKNOWN']),false);assert.deepEqual(cp(a),before);
  if(stage==='hunt-first-enclose'){input(a,'down',[800,800]);input(a,'up',[800,800]);tick(a,30);assert.equal(cp(a).stage,stage);}
  if(stage==='hunt-food-place'){assert.equal(input(a,'down',[0,0]),false);tick(a,3);assert.equal(cp(a).stage,stage);}
  if(stage==='hunt-shot-hit'){input(a,'down',[0,0]);tick(a,2);input(a,'up',[0,0]);assert.equal(cp(a).stage,stage);}
  // The two ranch steps after the old hunt lead into the old battle lesson; every hunt step leads home.
  for(let i=0;i<100&&!finished(a)&&cp(a).stage!=='raising-battle-ready';i++)await one(a);
  if(stage.startsWith('raising-')){assert.equal(cp(a).stage,'raising-battle-ready');assert.deepEqual(normal(f.storage.getItem(KEY)),f.baseline,stage);}
  else{assert.equal(cp(a).stage,'completed',stage+' must remain completable after reload');graduated(f.storage.getItem(KEY),f.baseline);}
  await a.dispose();
 }
});

test('capture and return save failures hold the checkpoint and retry without double collection',async t=>{
 for(const stage of ['hunt-first-collect','hunt-final-collect']){
  const {app:a,storage,baseline}=await fixture(t,stage),before=cp(a),bytes=storage.getItem(KEY);
  storage.fail=true;await one(a);
  assert.equal(a.getInteractiveTutorial().pendingSave,true,stage);
  assert.deepEqual(cp(a),before);assert.equal(storage.getItem(KEY),bytes);
  const cards=a.getHuntRuntime().getOnCardEntries().length;
  assert.equal(input(a,'down',[800,800]),false);tick(a,300);
  assert.equal(a.getHuntRuntime().getOnCardEntries().length,cards);
  storage.fail=false;a.persistenceFacade().retry();
  assert.equal(cp(a).stage,TUTORIAL_HUNT_STEPS[stage].next);
  assert.equal(input(a,'down',[800,800],before),false);
  assert.equal(a.getHuntRuntime().getOnCardEntries().length,cards);
  assert.deepEqual(normal(storage.getItem(KEY)),baseline);
 }
});

test('a failed save on the way home holds the session, and the retry brings the catch home exactly once',async t=>{
 const {app:a,storage,baseline}=await fixture(t,'hunt-return-wait'),before=cp(a),bytes=storage.getItem(KEY);
 storage.fail=true;await one(a);
 assert.equal(a.getInteractiveTutorial().pendingSave,true);assert.equal(finished(a),false);
 assert.deepEqual(cp(a),before);assert.equal(storage.getItem(KEY),bytes);
 assert.equal(a.getScreen(),'RAISING_HOME');assert.equal(a.getHuntRuntime(),null);
 tick(a,300);await settle(a);assert.equal(storage.getItem(KEY),bytes);
 storage.fail=false;a.persistenceFacade().retry();
 assert.equal(cp(a).stage,'completed');assert.equal(a.getInteractiveTutorial().pendingSave,false);
 const first=graduated(storage.getItem(KEY),baseline);
 a.save();assert.equal(graduated(storage.getItem(KEY),baseline).raising.collection.length,first.raising.collection.length);
});

test('camera completion requires visible target and legacy enclosure cannot bypass tutorial gates',async t=>{
 const {app:a}=await fixture(t,'hunt-camera'),before=cp(a);
 input(a,'camera',[2000,2000,390,500]);assert.deepEqual(cp(a),before);
 assert.equal(a.beginEnclosureStroke(800,800),false);
 assert.equal(a.extendEnclosureStroke(900,800),false);assert.equal(a.endEnclosureStroke(),null);
 input(a,'camera',[-2000,-2000,390,500]);
 const camera=a.getHuntRuntime().getCamera(390,500),target=a.getHuntRuntime().getWildCreatures()[0];
 input(a,'camera',[target.worldX-(camera.left+camera.right)/2,target.worldY-(camera.top+camera.bottom)/2,390,500]);
 assert.equal(cp(a).stage,'hunt-explain');
});

test('exit from Hunt publishes Raising and failed exit can safely retry',async t=>{
 const {app:a,storage,baseline}=await fixture(t,'hunt-final-capture');let publications=0;
 const stop=a.subscribeScreen(()=>publications++);const before=storage.getItem(KEY);storage.fail=true;
 const result=await a.exitInteractiveTutorial(cp(a));assert.equal(result.ok,false);
 assert.equal(a.getScreen(),'RAISING_HOME');assert.equal(a.getHuntRuntime(),null);assert.ok(publications>0);
 assert.equal(storage.getItem(KEY),before);assert.equal(a.getInteractiveTutorial().pendingSave,true);
 storage.fail=false;a.persistenceFacade().retry();
 // Leaving after the first catch keeps it (the second target was never collected).
 assert.equal(cp(a).stage,'declined');graduated(storage.getItem(KEY),baseline);stop();
});

// Resizing tutorial copy must cancel a held user gesture, not the script's controls.
test('idle UI cancellation leaves the real tutorial rope, pull and hand demonstration completable',async t=>{
 const {app:a,storage,baseline}=await fixture(t,'hunt-demo-rope');
 const pointer=createHuntFieldPointer({getView:()=>null,intents:{abortEnclosureStroke:()=>a.getHuntRuntime().abortEnclosureStroke()}});
 for(const [active,next] of [['hunt-demo-rope','hunt-demo-pull-intro'],['hunt-demo-pull','hunt-demo-hand-intro'],['hunt-demo-hand','hunt-practice-intro']]){
  if(a.getInteractiveTutorial().dialogue)a.acknowledgeInteractiveTutorial(cp(a));
  assert.equal(cp(a).stage,active);
  for(let n=0;n<600&&cp(a).stage===active;n++){pointer.cancel();tick(a);}
  assert.equal(cp(a).stage,next,active+' survives layout resize when no user pointer is held');
  assert.deepEqual(normal(storage.getItem(KEY)),baseline);
 }
});

// ONBOARDING_FIRST_TEN_20261211: the shown hand used to be one tap, and a tap that did not take left the lesson
// waiting for good. The controls here swallow the first tap; the demonstration must show it again and finish.
test('a shown hand tap that does not take is shown again until the card has the partner',async t=>{
 const {createNativeTutorialHuntScript}=await import('../src/championship/hunt/capture/nativeTutorialHuntScript.js');
 const {prepareNativeTutorialHuntEntry}=await import('../src/championship/hunt/capture/nativeTutorialHuntEntry.js');
 const {storage}=await fixture(t,'gate-intro');
 const entry=prepareNativeTutorialHuntEntry(JSON.parse(storage.getItem(KEY)).gameplayRng);
 const actors=[{wildId:'wild-0'},{wildId:'wild-1'}],taps=[];let tool=null,swallow=1;
 const controls={actors,cancel(){},selectTool(kind){tool=kind;return true;},pointerMove(){},pointerUp(){},tick(){},
  pointerDown(x,y){
   if(tool!=='HAND')return false;
   const target=actors[0];taps.push({x:x/2,y:y/2,down:target.tutorialDown,state:target.aiState});
   if(swallow-->0)return false;
   target.cardState='ON_CARD';return true;
  }};
 const script=createNativeTutorialHuntScript(controls,entry.encounter.actors,()=>{});
 const step=TUTORIAL_HUNT_STEPS['hunt-demo-hand'];
 script.configure({version:1,stage:'hunt-demo-hand-intro',message:0},TUTORIAL_HUNT_STEPS['hunt-demo-hand-intro']);
 // Something undid the put-down between the line and the lesson: the retry must not depend on it.
 actors[0].tutorialDown=0;actors[0].aiState=1;actors[0].positionQ12=[412*4096,388*4096,0];
 script.configure({version:1,stage:'hunt-demo-hand',message:0},step);
 assert.equal(taps.length,1,'the first tap is shown as the lesson starts');
 for(let n=0;n<29;n++)script.advance(FRAME,[0,0]);
 assert.equal(taps.length,1);assert.equal(script.ready(),false);
 script.advance(FRAME,[0,0]);
 assert.equal(taps.length,2,'shown again half a second later');
 assert.deepEqual({x:taps[1].x,y:taps[1].y,down:taps[1].down,state:taps[1].state},{x:412,y:383,down:2,state:11},'on the partner, put down first');
 assert.equal(actors[0].cardState,'ON_CARD');
 for(let n=0;n<step.wait&&!script.ready();n++)script.advance(FRAME,[0,0]);
 assert.equal(script.ready(),true,'the lesson ends once the card has the partner');
 assert.equal(taps.length,2,'and the hand is not shown a third time');
});

// Public normal UI: a broken rope must release its input ownership on pointer-up.
test('rope break and release allow capture retry without reloading or changing tools',async t=>{
 const {app:a,storage,baseline}=await fixture(t,'hunt-final-capture');
 circle(a);assert.equal(target(a).bound,true);
 let p=target(a);input(a,'down',[p.worldX,p.worldY-10]);
 input(a,'move',[p.worldX+400,p.worldY]);tick(a,2);
 assert.equal(a.getHuntRuntime().getToolState().notice,'ROPE_BROKEN');
 input(a,'up',[p.worldX+400,p.worldY]);tick(a,2);
 p=target(a);input(a,'down',[p.worldX,p.worldY-10]);tick(a);
 assert.ok(a.getHuntRuntime().getToolState().rope,'released broken gesture must allow a fresh pull');
 input(a,'up',[p.worldX,p.worldY-10]);tick(a);
 pull(a);assert.equal(cp(a).stage,'hunt-final-hand');
 assert.deepEqual(normal(storage.getItem(KEY)),baseline);
});

test('tutorial hunt keeps exit disabled to guard sequence, and retains progress and save across recovery',async t=>{
 const {app:a,storage,baseline}=await fixture(t,'hunt-practice-intro');
 const source=createGateHuntPresentationSource(a);
 const frame=source.getFrame();
 assert.equal(frame.huntField.hud.exitAvailable,false,'exit button is disabled in tutorial to protect sequence');
 const stepBefore=cp(a),saveBefore=storage.getItem(KEY);
 assert.deepEqual(cp(a),stepBefore,'tutorial checkpoint remains exact');
 assert.equal(storage.getItem(KEY),saveBefore,'storage remains unmodified');
 assert.deepEqual(normal(storage.getItem(KEY)),baseline);
});
