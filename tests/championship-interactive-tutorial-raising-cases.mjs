import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {TUTORIAL_RAISING_STEPS} from '../src/championship/app/interactiveTutorialRaisingSteps.js';
import {normalizeInteractiveTutorialCheckpoint} from '../src/championship/app/interactiveTutorialCheckpoint.js';
import {FRIENDS_PLAYTEST_POLICY} from '../src/championship/app/friendsPlaytestPolicy.js';
import {PRODUCT_RANCH_GRID,PRODUCT_WAITING_ROOM_SLOT,productGridCell} from '../src/championship/cage/productRanchGrid.js';
const KEY='championshipModernSave:v1';
const catalog=JSON.parse(fs.readFileSync('src/data/championship/catalogs/creature-species.r1.json'));
const cages=JSON.parse(fs.readFileSync('docs/contracts/championship/raising-home-presentation.v1.json')).cages;
function fixture(t,bytes=null,{playtestPolicy=null}={}){
 const data=new Map(bytes?[[KEY,bytes]]:[]),storage={fail:false,getItem:k=>data.get(k)??null,setItem(k,v){if(this.fail)throw Error('TEST_SAVE_FAILURE');data.set(k,v);},removeItem:k=>data.delete(k)};
 const app=createChampionshipStandaloneApp({storage,locks:null,catalog,cages,playtestPolicy,now:()=> '2026-10-09T12:00:00Z',rngClock:()=>({hour:1,minute:2,second:3})});
 t.after(()=>app.dispose());return {app,storage};
}
const cp=a=>a.getInteractiveTutorial().checkpoint;
const frame=a=>a.getRaisingActorFrame(a.getCreature().creatureId);
const id=a=>a.getCreature().creatureId;
// The hex world lays the original board at a fixed world offset; the
// tutorial's scripted points move with it.
const at=(a,x,y)=>{if(a.getCageEditFrame()?.layoutVersion!==PRODUCT_RANCH_GRID)return [x,y];const o=productGridCell(PRODUCT_WAITING_ROOM_SLOT);return [x+o.x,y+o.y];};
const tick=(a,n)=>{while(n>0){const size=Math.min(120,n);a.advanceRaisingPresentation({frames:size});n-=size;}};
function normal(bytes){const s=JSON.parse(bytes);delete s.updatedAt;delete s.progression.revision;delete s.progression.nativeOpening;s.raisingHome=JSON.parse(s.raisingHome);delete s.raisingHome.revision;return s;}
async function start(t,options={}){const f=fixture(t,null,options);await f.app.newGame({trainerName:'玩家甲',eggName:'小蛋乙'});f.app.save();f.baseline=normal(f.storage.getItem(KEY));f.app.offerInteractiveTutorial();await f.app.chooseInteractiveTutorial(true);return f;}
function drag(a,x,y,{cancelled=false}={}){
 const checkpoint=cp(a),p=frame(a).positionQ12;
 assert.equal(a.beginRaisingHand(id(a),{x:p[0]/4096,y:p[1]/4096,checkpoint}),true);
 tick(a,12);assert.equal(frame(a).state,6);
 [x,y]=at(a,x,y);assert.equal(a.updateRaisingHand(id(a),{x,y,inside:true,checkpoint}),true);tick(a,30);
 assert.equal(a.endRaisingHand(id(a),{cancelled,checkpoint}),true);
}
function one(a,allowFailedSave=false){
 const t=a.getInteractiveTutorial(),checkpoint=cp(a),s=checkpoint.stage;
 if(t.dialogue){const result=a.acknowledgeInteractiveTutorial(checkpoint);assert.equal(result.ok,!(allowFailedSave&&a.getInteractiveTutorial().pendingSave));return;}
 if(t.action==='select'){assert.equal(a.selectInteractiveTutorialTool(t.tool,checkpoint),true);return;}
 if(s==='raising-feed-place'){const [x,y]=at(a,100,120);assert.equal(a.placeRaisingFood({x,y,checkpoint}).ok,true);return;}
 if(s==='raising-clean'){
   const mask=checkpoint.message-1,index=[0,1,2].find(i=>!(mask&(1<<i)));
   if(index!==undefined){const [x,y]=at(a,...[[100,112],[160,92],[80,72]][index]);assert.equal(a.cleanRaisingFood({x,y,checkpoint}),true);}
   tick(a,21);return;
 }
 if(s==='raising-illness-treat'||s==='raising-injury-treat'){assert.equal(a.treatRaisingResident(id(a),s.includes('illness')?1:0,checkpoint).ok,true);return;}
 if(s==='raising-camera'){assert.equal(a.selectInteractiveTutorialTool('hand',checkpoint),true);assert.equal(a.panInteractiveTutorial({x:100,checkpoint,tool:'hand'}),true);return;}
 if(s==='raising-training-drop'||s==='raising-recovery-drop'){drag(a,s.includes('training')?280:380,s.includes('training')?80:112);tick(a,120);return;}
 if(s==='raising-gate-menu'){assert.equal(a.openInteractiveTutorialMenu('hunt',checkpoint),true);return;}
 tick(a,120);
}
function until(a,stage,limit=100){for(let i=0;i<limit&&cp(a).stage!==stage;i++)one(a);assert.equal(cp(a).stage,stage,JSON.stringify(frame(a)));}

// ONBOARDING_FIRST_TEN_20261211: the guided ranch is hatch -> feed -> carry to the training cage -> set out.
const LIVE=['raising-intro','raising-hatch','raising-hatched','raising-hunger-wait','raising-feed-intro','raising-feed-select','raising-feed-place',
 'raising-feed-eat','raising-carry-intro','raising-training-drop','raising-training-wait','raising-training-done','raising-gate-intro','raising-gate-menu','raising-gate-wait'];
// A game saved inside a lesson that left the path still loads there and plays on.
const inside=(bytes,stage,message=0)=>{const s=JSON.parse(bytes);s.progression.nativeOpening.checkpoint={version:1,stage,message};return JSON.stringify(s);};
async function resumeInside(t,bytes,stage){const f=fixture(t,inside(bytes,stage));await f.app.continueGame();assert.equal(cp(f.app).stage,stage);return f;}
const hatchPool=index=>index>=8&&index<20;
// What leaving keeps: the partner, the Dex entry and the RNG the hatch drew from. Everything else is the new game.
function kept(bytes,baseline){
 const saved=normal(bytes),{creature,gameplayRng}=saved,book=saved.progression.registeredSpecies;
 saved.creature=baseline.creature;saved.gameplayRng=baseline.gameplayRng;saved.progression.registeredSpecies=baseline.progression.registeredSpecies;
 assert.deepEqual(saved,baseline);return {creature,gameplayRng,book};
}

test('the guided ranch hatches the own egg, feeds and trains it on real predicates, and leaving keeps that partner',async t=>{
 const {app:a,storage,baseline}=await start(t),seen=[];
 for(let i=0;i<200&&cp(a).stage!=='raising-gate-ready';i++){
   const before=cp(a);if(seen.at(-1)!==before.stage)seen.push(before.stage);one(a);
   assert.deepEqual(normal(storage.getItem(KEY)),baseline,before.stage);
 }
 assert.equal(cp(a).stage,'raising-gate-ready');assert.equal(a.getInteractiveTutorial().available,true);
 assert.deepEqual(seen,LIVE);
 assert.equal(frame(a).state,1);assert.equal(a.getScreen(),'RAISING_HOME');assert.equal(frame(a).cageDefinitionIndex,1);
 const shown=frame(a).speciesIndex;assert.ok(hatchPool(shown),String(shown));
 assert.equal(a.getCreature().displayName,'小蛋乙');
 await a.exitInteractiveTutorial(cp(a));a.save();
 const {creature,book}=kept(storage.getItem(KEY),baseline);
 // The partner the player watched hatch is the one in the save: same species, own name, fed and trained once.
 assert.equal(creature.speciesId,`species-${String(shown).padStart(3,'0')}`);assert.equal(creature.nativeProfile.fields['000'],shown);
 assert.equal(creature.nativeProfile.name,baseline.creature.nativeProfile.name);assert.equal(creature.creatureId,baseline.creature.creatureId);
 assert.equal(creature.nativeProfile.fields['040'],2,'one training in the training cage');
 assert.ok(book.includes(shown));assert.equal(frame(a).speciesIndex,shown);
 assert.equal(a.getInteractiveTutorial().checkpoint.stage,'declined');
});

test('hex world new game runs the guided ranch on its own placed cages, not in the void',async t=>{
 const f=fixture(t,null,{playtestPolicy:FRIENDS_PLAYTEST_POLICY});await f.app.newGame({trainerName:'玩家甲',eggName:'小蛋乙'});f.app.save();
 const a=f.app;assert.equal(a.getCageEditFrame().layoutVersion,PRODUCT_RANCH_GRID);
 const before=frame(a).positionQ12;a.offerInteractiveTutorial();await a.chooseInteractiveTutorial(true);
 // The egg is the player's own, where it was drawn.
 assert.deepEqual(frame(a).positionQ12.slice(0,2),at(a,128,96).map(v=>v*4096));
 assert.deepEqual(frame(a).positionQ12.slice(0,2),before.slice(0,2));
 const seen=new Set();
 for(let i=0;i<200&&cp(a).stage!=='raising-gate-ready';i++){
   seen.add(cp(a).stage);one(a);
 }
 assert.equal(cp(a).stage,'raising-gate-ready');
 for(const stage of LIVE)assert.ok(seen.has(stage),stage);
});

test('every one of the eight eggs hatches its own partner, never the old demo species by rote',async t=>{
 const species=new Set();
 for(let egg=0;egg<8;egg++){
   const f=fixture(t);await f.app.newGame({trainerName:'玩家甲',eggName:'小蛋乙',eggSpeciesIndex:egg});f.app.save();
   const a=f.app;a.offerInteractiveTutorial();await a.chooseInteractiveTutorial(true);
   assert.equal(frame(a).speciesIndex,egg);until(a,'raising-gate-ready',200);
   const shown=frame(a).speciesIndex;assert.ok(hatchPool(shown),String(shown));species.add(shown);
   await a.exitInteractiveTutorial(cp(a));a.save();
   const saved=JSON.parse(f.storage.getItem(KEY));assert.equal(saved.creature.nativeProfile.fields['000'],shown);
   // Reloading the kept game shows that same partner on the real ranch.
   const again=fixture(t,f.storage.getItem(KEY));await again.app.continueGame();assert.equal(frame(again.app).speciesIndex,shown);
   assert.equal(again.app.getInteractiveTutorial().finished,true);
 }
 assert.ok(species.size>1,'the hatch is the real draw, not one fixed species');
});

test('wrong tool, wrong ground point, stale input, cancelled and wrong-cage drops cannot advance',async t=>{
 const {app:a}=await start(t);until(a,'raising-feed-select');const old=cp(a);
 assert.equal(a.selectInteractiveTutorialTool('clean',old),false);assert.equal(a.placeRaisingFood({x:100,y:120,checkpoint:old}).ok,false);
 one(a);one(a);const feed=cp(a);assert.equal(feed.stage,'raising-feed-place');assert.equal(a.placeRaisingFood({x:220,y:130,checkpoint:feed}).ok,false);
 assert.equal(a.placeRaisingFood({x:100,y:120,protein:true,checkpoint:feed}).ok,false);assert.equal(a.placeRaisingFood({x:100,y:120,checkpoint:old}).ok,false);
 one(a);assert.ok(a.getRaisingFoodFrame().length);tick(a,90);assert.ok([2,5,9,1].includes(frame(a).state));
 assert.ok(a.getRaisingFoodFrame()[0].remaining<16,'a real animation bite consumes the food');
 until(a,'raising-training-drop');const drop=cp(a);
 const position=frame(a).positionQ12;
 assert.equal(a.beginRaisingHand(id(a),{x:position[0]/4096,y:position[1]/4096,checkpoint:drop}),true);
 tick(a,3);assert.equal(frame(a).state,1);tick(a,1);assert.equal(frame(a).state,6);
 a.endRaisingHand(id(a),{cancelled:true,checkpoint:drop});
 drag(a,100,80,{cancelled:true});tick(a,120);assert.deepEqual(cp(a),drop);
 drag(a,100,80);tick(a,120);assert.deepEqual(cp(a),drop);assert.equal(frame(a).cageDefinitionIndex,35);
 assert.equal(a.endRaisingHand(id(a),{checkpoint:feed}),false);
 until(a,'raising-gate-menu');tick(a,600);assert.equal(frame(a).state,1);assert.equal(cp(a).stage,'raising-gate-menu');
 assert.equal(a.openInteractiveTutorialMenu('battle',cp(a)),false);assert.equal(a.acknowledgeInteractiveTutorial(cp(a)).ok,false);
});

test('a game saved inside a lesson that left the path still plays it: clean, medicine, camera, recovery, wound, sleep',async t=>{
 const {app:a,storage}=await start(t);until(a,'raising-feed-eat');const bytes=storage.getItem(KEY);
 // Clean, medicine and the ranch camera lead back onto the path at the carry.
 let f=await resumeInside(t,bytes,'raising-clean-intro'),seen=new Set();
 until(f.app,'raising-clean');one(f.app);
 for(const [x,y] of [[100,112],[160,92]]){assert.equal(f.app.cleanRaisingFood({x,y,checkpoint:cp(f.app)}),true);tick(f.app,21);}
 tick(f.app,600);assert.equal(cp(f.app).stage,'raising-clean');assert.equal(cp(f.app).message,4);
 assert.equal(f.app.cleanRaisingFood({x:230,y:80,checkpoint:cp(f.app)}),false);
 for(let i=0;i<200&&cp(f.app).stage!=='raising-gate-ready';i++){seen.add(cp(f.app).stage);one(f.app);}
 assert.equal(cp(f.app).stage,'raising-gate-ready');
 for(const stage of ['raising-clean','raising-clean-wait','raising-illness-intro','raising-illness-select','raising-illness-treat','raising-illness-wait',
   'raising-camera-intro','raising-camera','raising-carry-intro','raising-training-drop','raising-training-done','raising-gate-menu'])assert.ok(seen.has(stage),stage);
 assert.equal(f.app.getCreature().nativeProfile.fields['138'],0);
 // Recovery, the wound medicine and sleep lead to the gate menu, asleep as that lesson left the partner.
 f=await resumeInside(t,bytes,'raising-recovery-intro');seen=new Set();
 until(f.app,'raising-recovery-drop');const recovery=cp(f.app);
 assert.equal(f.app.getCreature().nativeProfile.fields['050'],1);drag(f.app,100,80);tick(f.app,120);assert.deepEqual(cp(f.app),recovery);
 for(let i=0;i<200&&cp(f.app).stage!=='raising-gate-ready';i++){seen.add(cp(f.app).stage);one(f.app);}
 assert.equal(cp(f.app).stage,'raising-gate-ready');assert.equal(frame(f.app).state,4);
 for(const stage of ['raising-recovery-drop','raising-recovery-done','raising-injury-intro','raising-injury-select','raising-injury-treat','raising-injury-wait',
   'raising-sleep-wait','raising-sleep','raising-gate-intro','raising-gate-menu'])assert.ok(seen.has(stage),stage);
 assert.equal(f.app.getCreature().nativeProfile.fields['134'],0);
 for(const stage of Object.keys(TUTORIAL_RAISING_STEPS))assert.ok(LIVE.includes(stage)||stage==='raising-gate-ready'
   ||/^raising-(clean|illness|camera|recovery|injury|sleep)/.test(stage),stage);
});

test('every declared semantic boundary reloads, blocks stale input, and leaves with the same kept partner',async t=>{
 const {app:a,storage,baseline}=await start(t),snapshots=new Map();
 for(let i=0;i<250;i++){
   snapshots.set(cp(a).stage+':'+cp(a).message,storage.getItem(KEY));
   if(cp(a).stage==='raising-gate-ready')break;one(a);
 }
 let reference=null;
 for(const [key,bytes] of snapshots){
   const f=fixture(t,bytes);await f.app.continueGame();assert.equal(cp(f.app).stage+':'+cp(f.app).message,key);
   assert.equal(frame(f.app).actorAuthority,'TUTORIAL_SPECIAL_19_STATE');
   assert.equal(f.app.openInteractiveTutorialMenu('hunt',{version:1,stage:'raising-intro',message:0}),false);
   f.app.save();assert.deepEqual(normal(f.storage.getItem(KEY)),baseline,key);
   until(f.app,"raising-gate-ready",200);
   await f.app.exitInteractiveTutorial(cp(f.app));f.app.save();
   // Wherever the session was reloaded, the partner it leaves with is the same one, byte for byte.
   const left=kept(f.storage.getItem(KEY),baseline);reference??=left;assert.deepEqual(left,reference,key);
 }
 assert.ok(hatchPool(reference.creature.nativeProfile.fields['000']));
 for(const [stage,step] of Object.entries(TUTORIAL_RAISING_STEPS)){
   for(let message=0;message<step.count;message++)assert.doesNotThrow(()=>normalizeInteractiveTutorialCheckpoint({version:1,stage,message}));
   assert.throws(()=>normalizeInteractiveTutorialCheckpoint({version:1,stage,message:step.count}));
 }
 assert.throws(()=>normalizeInteractiveTutorialCheckpoint({version:1,stage:{toString:()=> 'raising-hatch'},message:0}));
});

test('leaving early keeps exactly what was done: nothing before the hatch, the partner after it, its training after that',async t=>{
 const {app:a,storage,baseline}=await start(t),left={};
 for(const stage of ['raising-hatch','raising-feed-select','raising-carry-intro','raising-gate-menu']){
   until(a,stage,200);const f=fixture(t,storage.getItem(KEY));await f.app.continueGame();
   await f.app.exitInteractiveTutorial(cp(f.app));f.app.save();left[stage]=kept(f.storage.getItem(KEY),baseline).creature;
   assert.equal(f.app.getInteractiveTutorial().finished,true);
 }
 assert.deepEqual(left['raising-hatch'],baseline.creature,'the egg is still an egg');
 const species=left['raising-feed-select'].nativeProfile.fields['000'];assert.ok(hatchPool(species));
 for(const stage of ['raising-carry-intro','raising-gate-menu'])assert.equal(left[stage].nativeProfile.fields['000'],species,stage);
 assert.equal(left['raising-feed-select'].nativeProfile.fields['040'],0);assert.equal(left['raising-carry-intro'].nativeProfile.fields['040'],0);
 assert.equal(left['raising-gate-menu'].nativeProfile.fields['040'],2);
 assert.ok(left['raising-carry-intro'].nativeProfile.fields['008']>left['raising-feed-select'].nativeProfile.fields['008'],'the meal is kept');
});

test('failed operation checkpoint preserves bytes, freezes actor, retries once, and resumes without duplicate stock or reward',async t=>{
 const {app:a,storage,baseline}=await start(t);until(a,'raising-feed-place');one(a);
 const before=storage.getItem(KEY),checkpoint=cp(a);storage.fail=true;
 const [x,y]=at(a,100,120);
 assert.equal(a.placeRaisingFood({x,y,checkpoint}).ok,true);assert.equal(a.getInteractiveTutorial().pendingSave,true);
 const f=frame(a),rng=a.getGameplayRngState();tick(a,600);assert.deepEqual(frame(a),f);assert.deepEqual(a.getGameplayRngState(),rng);assert.equal(storage.getItem(KEY),before);
 assert.equal(a.placeRaisingFood({x,y,checkpoint}).ok,false);storage.fail=false;a.persistenceFacade().retry();assert.notEqual(cp(a).stage+':'+cp(a).message,checkpoint.stage+':'+checkpoint.message);
 assert.deepEqual(a.getGameplayRngState(),rng);assert.deepEqual(normal(storage.getItem(KEY)),baseline);
 until(a,'raising-gate-ready');assert.deepEqual(normal(storage.getItem(KEY)),baseline);
});

test('each Raising transition can fail its canonical write and resume once through the same retry owner',async t=>{
 const {app:a,storage,baseline}=await start(t),failed=new Set();
 for(let i=0;i<250&&cp(a).stage!=='raising-gate-ready';i++){
   const before=storage.getItem(KEY),previous=cp(a);storage.fail=true;one(a,true);
   if(a.getInteractiveTutorial().pendingSave){
     failed.add(previous.stage+':'+previous.message);assert.equal(storage.getItem(KEY),before);
     const actorBefore=frame(a),rng=a.getGameplayRngState();tick(a,120);
     assert.deepEqual(frame(a),actorBefore);assert.deepEqual(a.getGameplayRngState(),rng);
     storage.fail=false;a.persistenceFacade().retry();assert.equal(a.getInteractiveTutorial().pendingSave,false);
     assert.deepEqual(normal(storage.getItem(KEY)),baseline);
   }else storage.fail=false;
 }
 assert.equal(cp(a).stage,'raising-gate-ready');assert.ok(failed.size>=LIVE.length,String(failed.size));
});

test('all partial three-target masks survive reload independently of cleaning order',async t=>{
 const {app:a,storage}=await start(t);until(a,'raising-feed-eat');
 const lesson=await resumeInside(t,storage.getItem(KEY),'raising-clean-intro');until(lesson.app,'raising-clean');one(lesson.app);const initial=lesson.storage.getItem(KEY);
 const targets=[[100,112],[160,92],[80,72]],masks=new Set();
 for(const order of [[0,1,2],[1,2,0],[2,0,1]]){
   const f=fixture(t,initial);await f.app.continueGame();let mask=0;
   for(const index of order.slice(0,2)){
     const [x,y]=targets[index];f.app.cleanRaisingFood({x,y,checkpoint:cp(f.app)});tick(f.app,21);mask|=1<<index;masks.add(mask);
     assert.equal(cp(f.app).message,mask+1);
     const resumed=fixture(t,f.storage.getItem(KEY));await resumed.app.continueGame();
     assert.equal(cp(resumed.app).message,mask+1);assert.equal(resumed.app.getRaisingFoodFrame().length+resumed.app.getRaisingWasteFrame().length,3-order.slice(0,2).indexOf(index)-1);
     until(resumed.app,'raising-illness-intro');
   }
 }
 assert.deepEqual([...masks].sort((a,b)=>a-b),[1,2,3,4,5,6]);
});
