import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {createNativeRaisingGround} from '../src/championship/raising/nativeRaisingGround.js';
import {constructNativeIndividualForm} from '../src/championship/raising/nativeIndividualEvolution.js';
import {getCageDefinition} from '../src/championship/cage/cageCatalog.js';
import {deserializeRaisingHomeSaveR2,restoreRaisingHomeSnapshotR2,serializeRaisingHomeSaveR2,stageRaisingResidentRelease} from '../src/championship/raising/raisingHomePersistenceR2.js';
const read=p=>JSON.parse(readFileSync(new URL('../'+p,import.meta.url)));
const catalog=read('src/data/championship/catalogs/creature-species.r1.json');
const cages=read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
function setup(){const data=new Map();let fail=false;const storage={getItem:k=>data.get(k)??null,setItem(k,v){if(fail)throw Error('QUOTA');data.set(k,v);},removeItem:k=>data.delete(k)};
  return {data,storage,setFail:value=>fail=value,create:()=>createChampionshipStandaloneApp({storage,catalog,cages,rngClock:()=>({hour:12,minute:34,second:56})})};}
function frames(app,n){for(let i=0;i<n;i++){if(app.hasRaisingPresentation())app.advanceRaisingPresentation({frames:1});else app.advanceNaturalClock({frames:1});
  const mailbox=app.getRaisingMailbox();if(mailbox.activeId!==null&&mailbox.queue.find(q=>q.id===mailbox.activeId)?.system)app.acknowledgeRaisingMail();}}
async function hatch(app){const id=app.getRaisingInstances()[0].instanceId;for(let i=0;i<3;i++){app.touchRaisingEgg(id);frames(app,1);}frames(app,200);assert.ok(app.getRaisingActorFrame(id).speciesIndex>=8);return id;}

test('carrying across the camera seam keeps gentle input and releases onto the native ground',async()=>{
  const h=setup(),app=h.create();await app.newGame();const id=await hatch(app);
  for(let i=0;i<300&&! [1,2,3,5,17].includes(app.getRaisingActorFrame(id).state);i++)frames(app,1);
  const ground=createNativeRaisingGround(app.getCageEditFrame());
  assert.equal(app.beginRaisingCarry(id,{x:ground.pixelWidth-1,y:70}),true);
  frames(app,1);app.updateRaisingCarry(id,{x:1,y:70,cameraX:ground.pixelWidth-100});frames(app,1);
  const actor=app.getRaisingActorFrame(id);
  assert.equal(actor.positionQ12[0],4096);
  assert.equal(app.releaseRaisingCarry(id),true);
  frames(app,1);
  const nextX=app.getRaisingActorFrame(id).positionQ12[0]/4096;
  assert.ok(Math.min(Math.abs(nextX-1),Math.abs(nextX-1+ground.pixelWidth),Math.abs(nextX-1-ground.pixelWidth))<3,'the seam is not a full-width throw');
  for(let i=0;i<600&&app.getRaisingActorFrame(id).state===7;i++)frames(app,1);
  assert.notEqual(app.getRaisingActorFrame(id).state,7);
  assert.equal(app.getRaisingActorFrame(id).positionQ12[2],0);
  await app.dispose();
});

test('normal hand input hatches the starter, strokes with movement, releases and retains individual care through Save/Continue',async()=>{
  const h=setup(),app=h.create();await app.newGame();const id=app.getRaisingInstances()[0].instanceId;
  for(let i=0;i<3;i++){const f=app.getRaisingActorFrame(id),point={x:f.positionQ12[0]/4096,y:f.positionQ12[1]/4096};
    assert.equal(app.beginRaisingHand(id,point),true);assert.equal(app.endRaisingHand(id),true);frames(app,1);}
  frames(app,200);assert.ok(app.getRaisingActorFrame(id).speciesIndex>=8);
  for(let i=0;i<300&&! [1,2,3,5,17].includes(app.getRaisingActorFrame(id).state);i++)frames(app,1);
  app.save();const before=JSON.parse([...h.data.values()][0]).creature.nativeProfile.fields;
  const f=app.getRaisingActorFrame(id),point={x:f.positionQ12[0]/4096,y:f.positionQ12[1]/4096};
  assert.equal(app.beginRaisingHand(id,point),true);app.updateRaisingHand(id,{x:point.x+4,y:point.y});frames(app,1);
  assert.equal(app.getRaisingActorFrame(id).state,8);assert.equal(app.getRaisingActorFrame(id).sequenceId,28);
  for(let i=0;i<1000;i++){app.updateRaisingHand(id,{x:point.x+(i%2?8:4),y:point.y});frames(app,1);}
  assert.equal(app.getRaisingActorFrame(id).state,8);assert.equal(app.endRaisingHand(id),true);frames(app,2);
  assert.notEqual(app.getRaisingActorFrame(id).state,8);
  app.save();const after=JSON.parse([...h.data.values()][0]).creature.nativeProfile.fields;
  assert.ok(after['020']>before['020'],'stroke age writer raises affection');
  await app.dispose();const restored=h.create();assert.ok(await restored.continueGame());
  assert.notEqual(restored.getRaisingActorFrame(id).state,8);restored.save();
  assert.equal(JSON.parse([...h.data.values()][0]).creature.nativeProfile.fields['020'],after['020']);await restored.dispose();
});

test('native hand hold lifts after four updates and cancelled gestures cannot remain latched across navigation',async()=>{
  const h=setup(),app=h.create();await app.newGame();const id=await hatch(app),f=app.getRaisingActorFrame(id);
  const point={x:f.positionQ12[0]/4096,y:80};
  assert.equal(app.beginRaisingHand(id,point),true);frames(app,3);assert.notEqual(app.getRaisingActorFrame(id).state,6);
  frames(app,1);assert.equal(app.getRaisingActorFrame(id).state,6);
  assert.equal(app.endRaisingHand(id,{cancelled:true}),true);assert.equal(app.getRaisingActorFrame(id).state,7);frames(app,300);
  assert.equal(app.beginRaisingHand(id,point),true);assert.equal(app.beginRaisingHand(id,point),false);
  assert.equal(app.endRaisingHand(id,{cancelled:true}),true);frames(app,4);assert.notEqual(app.getRaisingActorFrame(id).state,6);
  assert.equal(app.beginRaisingHand(id,point),true);app.openHelp();app.leaveScreen();
  assert.equal(app.beginRaisingHand(id,point),true);app.endRaisingHand(id,{cancelled:true});await app.dispose();
});

test('held resident advances on the app clock, releases into native flight, lands and persists its original cage',async()=>{
  const h=setup(),app=h.create();await app.newGame();const id=await hatch(app);
  const before=app.getRaisingActorFrame(id),point={x:before.positionQ12[0]/4096,y:80};
  assert.equal(app.beginRaisingCarry(id,point),true);assert.equal(app.getRaisingActorFrame(id).state,6);
  assert.equal(app.getRaisingActorFrame(id).sequenceId,11);
  for(let i=0;i<6;i++){app.updateRaisingCarry(id,{x:point.x,y:80-i*12});frames(app,1);}
  const held=app.getRaisingActorFrame(id);assert.equal(held.positionQ12[2],81920);
  assert.equal(app.releaseRaisingCarry(id),true);assert.equal(app.getRaisingActorFrame(id).state,7);
  assert.equal(app.getRaisingActorFrame(id).sequenceId,5);assert.equal(app.releaseRaisingCarry(id),false);
  let airborne=false;for(let i=0;i<600&&app.getRaisingActorFrame(id).state===7;i++){
    frames(app,1);airborne||=app.getRaisingActorFrame(id).positionQ12[2]>held.positionQ12[2];}
  assert.equal(airborne,true);assert.notEqual(app.getRaisingActorFrame(id).state,7);
  assert.equal(app.getRaisingActorFrame(id).positionQ12[2],0);assert.equal(app.getRaisingActorFrame(id).cageDefinitionIndex,before.cageDefinitionIndex);
  assert.equal(app.save().phase,'SAVED');await app.dispose();const restored=h.create();assert.ok(await restored.continueGame());
  assert.equal(restored.getRaisingActorFrame(id).cageDefinitionIndex,before.cageDefinitionIndex);await restored.dispose();
});

test('controlled neglected-adult save follows native disappearance and Continue does not resurrect the released starter',async()=>{
  const h=setup(),initial=h.create();await initial.newGame();await hatch(initial);initial.save();await initial.dispose();
  const [key,text]=[...h.data][0],save=JSON.parse(text),id=save.creature.creatureId;
  const p=structuredClone(constructNativeIndividualForm(save.creature.nativeProfile,71,{next:()=>51}));
  p.fields['18c']=20000;p.fields['020']=0;p.fields['024']=0;p.fields['04c']=0;
  save.creature.nativeProfile=p;save.creature.speciesId='species-071';h.data.set(key,JSON.stringify(save));
  const app=h.create();assert.ok(await app.continueGame());
  let started=false;
  for(let i=0;i<500&&app.getRaisingActorFrame(id);i++){started||=app.getRaisingLifecycleFrame().evolution?.target===-1;frames(app,1);}
  assert.equal(started,true);assert.equal(app.getRaisingInstances().length,0);assert.equal(app.hasRaisingPresentation(),false);
  // The departed starter keeps its Dex entry but no longer counts as raised in the Data Arena.
  const arena=app.getDataArenaProgress();
  assert.deepEqual([arena.ownedSpecies,arena.ownedInstances],[[],[]]);assert.ok(arena.registeredSpecies.includes(71));
  assert.equal(app.save().phase,'SAVED');await app.dispose();const restored=h.create();assert.ok(await restored.continueGame());
  assert.equal(restored.getRaisingInstances().length,0);await restored.dispose();
});

test('normal ground relocation runs the original Cage program once; same-Cage drops do not retrain',async()=>{
  const h=setup(),app=h.create();await app.newGame();const id=await hatch(app);app.save();
  const ground=createNativeRaisingGround(app.getCageEditFrame());
  const tile=Array.from(ground.owners).findIndex((definition,i)=>definition===0&&ground.terrain[i]!==1&&ground.clearance[i]>2);
  assert.ok(tile>=0);const point={x:tile%ground.width*8+4,y:Math.floor(tile/ground.width)*8+4};
  const before=JSON.parse([...h.data.values()][0]).creature.nativeProfile;
  assert.equal(app.moveRaisingResidentToGround(id,point),true);
  let training=false;for(let i=0;i<600;i++){frames(app,1);training||=app.getRaisingActorFrame(id)?.state===11;}
  assert.equal(training,true);app.save();const after=JSON.parse([...h.data.values()][0]).creature.nativeProfile;
  const trainingFields=[...Array.from({length:11},(_,i)=>(0x58+i*4).toString(16).padStart(3,'0')),...Array.from({length:11},(_,i)=>(0x100+i*4).toString(16))];
  assert.ok(trainingFields.some(k=>after.fields[k]!==before.fields[k]),'one of the three native weighted programs changes its own stat or attribute channels');
  assert.equal(app.moveRaisingResidentToGround(id,point),true);
  for(let i=0;i<200;i++){frames(app,1);assert.notEqual(app.getRaisingActorFrame(id)?.state,11);}
  await app.dispose();
});

test('normal food, sleep and repeated days reach automatic evolution and retain identity across Save/Continue',async()=>{
  const h=setup(),app=h.create();await app.newGame();const id=await hatch(app);let evolved=false;
  for(let day=0;day<12&&!evolved;day++){
    const actor=app.getRaisingActorFrame(id);assert.ok(actor,'care path retains its individual');
    if(actor.speciesIndex<8){for(let t=0;t<3;t++){app.touchRaisingEgg(id);frames(app,1);}}
    app.placeRaisingFood({x:actor.positionQ12[0]/4096,y:actor.positionQ12[1]/4096});
    for(let tick=0;tick<600;tick++){const e=app.getRaisingLifecycleFrame().evolution;evolved||=!!e&&e.target>=8;frames(app,1);}
    if(evolved)break;
    assert.equal(app.endDay().accepted,true);frames(app,40);assert.equal(app.acknowledgeRaisingCalendar(),true);frames(app,26);
  }
  assert.ok(evolved);frames(app,350);const species=app.getRaisingActorFrame(id).speciesIndex;
  app.save();await app.dispose();const restored=h.create();assert.ok(await restored.continueGame());
  assert.equal(restored.getRaisingInstances()[0].instanceId,id);assert.equal(restored.getRaisingActorFrame(id).speciesIndex,species);await restored.dispose();
});

test('new-game hatch, food, two-pass night, original calendar acknowledgement and Continue share one durable state',async()=>{
  const h=setup(),app=h.create();await app.newGame();const id=await hatch(app);
  app.placeRaisingFood({x:180,y:100});frames(app,200);app.save();const before=JSON.parse([...h.data.values()][0]);
  const oldClock=app.getSnapshot().clockMinutes;
  assert.equal(app.requestRaisingDayEnd(),true);frames(app,40);assert.equal(app.getSnapshot().clockMinutes,oldClock);
  assert.equal(app.confirmRaisingDayEnd(false),true);assert.equal(app.getSnapshot().dayOfSeason,0);
  assert.equal(app.requestRaisingDayEnd(),true);assert.equal(app.confirmRaisingDayEnd(true).accepted,true);
  const morning=app.getSnapshot();assert.equal(morning.dayOfSeason,1);assert.equal(morning.clockMinutes,420);
  app.advanceRaisingPresentation({frames:40});assert.equal(app.getRaisingLifecycleFrame().day.phase,'calendar');assert.equal(app.getRaisingLifecycleFrame().day.calendar.days.length,8);
  frames(app,120);assert.equal(app.getSnapshot().clockUnits,0);assert.equal(app.placeRaisingFood({x:180,y:100}).ok,false);
  assert.equal(app.endDay().accepted,false);assert.equal(app.acknowledgeRaisingCalendar(),true);assert.equal(app.acknowledgeRaisingCalendar(),false);
  frames(app,26);assert.equal(app.hasRaisingPresentation(),false);assert.equal(app.getRaisingActorFrame(id).speciesIndex,before.creature.nativeProfile.fields['000']);
  app.save();const after=JSON.parse([...h.data.values()][0]);assert.equal(after.schemaVersion,5);
  assert.ok(after.creature.nativeProfile.fields['18c']>before.creature.nativeProfile.fields['18c']);assert.equal(after.creature.nativeProfile.fields['00c'],0);
  const waste=app.getRaisingWasteFrame();assert.ok(waste.length>0);const food=app.getRaisingFoodFrame();await app.dispose();
  const restored=h.create();assert.ok(await restored.continueGame());assert.deepEqual(restored.getRaisingWasteFrame(),waste);assert.deepEqual(restored.getRaisingFoodFrame(),food);
  const w=waste[0],x=w.positionQ12[0]/4096,y=w.positionQ12[1]/4096;
  assert.equal(restored.cleanRaisingFood({x:x-7,y}),false);assert.equal(restored.cleanRaisingFood({x,y}),true);assert.equal(restored.cleanRaisingFood({x,y}),false);
  restored.save();await restored.dispose();
});
test('failed day-end save preserves the last complete save and retry never settles overnight twice',async()=>{
  const h=setup(),app=h.create();await app.newGame();await hatch(app);app.save();const old=[...h.data.values()][0];h.setFail(true);
  app.endDay();frames(app,10);assert.equal(app.getRaisingLifecycleFrame().day.savePhase,'SAVE_FAILED');assert.equal([...h.data.values()][0],old);
  const count=app.getRaisingWasteFrame().length;frames(app,120);assert.equal(app.getSnapshot().clockUnits,0);assert.equal(app.getRaisingWasteFrame().length,count);
  h.setFail(false);assert.equal(app.save().phase,'SAVED');const once=[...h.data.values()][0];frames(app,30);
  assert.equal(app.getRaisingLifecycleFrame().day.phase,'calendar');assert.equal([...h.data.values()][0],once);assert.equal(app.getSnapshot().dayOfSeason,1);await app.dispose();
});

test('Continue from the calendar save settles the same pending night exactly once with the same RNG and ground objects',async()=>{
  const h=setup(),app=h.create();await app.newGame();await hatch(app);
  app.placeRaisingFood({x:180,y:100});frames(app,200);app.save();
  const [key,priorText]=[...h.data][0],prior=JSON.parse(priorText);
  assert.equal(app.endDay().accepted,true);app.advanceRaisingPresentation({frames:40});
  const pendingText=h.data.get(key),pending=JSON.parse(pendingText);
  assert.equal(app.getRaisingLifecycleFrame().day.phase,'calendar');
  assert.ok(Number.isInteger(pending.raising.nativeHome.pendingOvernightMinutes));
  assert.equal(pending.creature.nativeProfile.fields['18c'],prior.creature.nativeProfile.fields['18c']);
  assert.equal(app.acknowledgeRaisingCalendar(),true);app.advanceRaisingPresentation({frames:24});app.save();
  const uninterrupted=JSON.parse(h.data.get(key));await app.dispose();
  h.data.set(key,pendingText);const resumed=h.create();await resumed.continueGame();resumed.prepareMorningMessages();resumed.save();
  const restored=JSON.parse(h.data.get(key));
  for(const field of ['creature','gameplayRng'])assert.deepEqual(restored[field],uninterrupted[field],field);
  assert.deepEqual(restored.raising.nativeHome,uninterrupted.raising.nativeHome);
  assert.equal(restored.raising.nativeHome.pendingOvernightMinutes,undefined);
  assert.ok(restored.creature.nativeProfile.fields['18c']>pending.creature.nativeProfile.fields['18c']);
  const settledAge=restored.creature.nativeProfile.fields['18c'];await resumed.dispose();
  const again=h.create();await again.continueGame();again.save();
  assert.equal(JSON.parse(h.data.get(key)).creature.nativeProfile.fields['18c'],settledAge);await again.dispose();
});

test('Batch 1: hunger collapse (184>=1200) is rescued by placing fresh food in the same cage on REALTIME_V1',async()=>{
  const h=setup(),initial=createChampionshipStandaloneApp({storage:h.storage,catalog,cages,partnerLife:true,clockPolicy:'REALTIME_V1',rngClock:()=>({hour:12,minute:0,second:0}),now:()=>new Date(2026,11,27,12,0,0).toISOString()});
  await initial.newGame({trainerName:'Max',eggName:'小蛋'});await hatch(initial);initial.save();await initial.dispose();
  const [key,text]=[...h.data][0],save=JSON.parse(text),id=save.creature.creatureId;
  const p=structuredClone(constructNativeIndividualForm(save.creature.nativeProfile,34,{next:()=>51}));
  p.fields['008']=2;p.fields['184']=1200;p.fields['13c']=1;p.fields['188']=200;
  save.creature.nativeProfile=p;save.creature.speciesId='species-034';h.data.set(key,JSON.stringify(save));
  const app=createChampionshipStandaloneApp({storage:h.storage,catalog,cages,partnerLife:true,clockPolicy:'REALTIME_V1',rngClock:()=>({hour:12,minute:0,second:0}),now:()=>new Date(2026,11,27,12,0,0).toISOString()});
  assert.ok(await app.continueGame());
  frames(app,2);
  const before=app.getPartnerReading(id);
  assert.equal(before?.collapse?.cause,'HUNGER');
  assert.equal(before?.collapse?.rescueTool,'feed');
  const pos=app.getRaisingActorFrame(id).positionQ12;
  const placed=app.placeRaisingFood({x:Math.round(pos[0]/4096),y:Math.round(pos[1]/4096),protein:false});
  assert.equal(placed.ok,true);
  frames(app,5);
  assert.equal(app.getPartnerReading(id)?.collapse,null,'hunger-collapsed partner recovers after fresh food is placed');
  assert.notEqual(app.getRaisingActorFrame(id).state,18);
  await app.dispose();
});

test('Batch 1: Infirmary cage 28 pauses collapse countdown (state=19) for a low-HP partner on REALTIME_V1',async()=>{
  const h=setup(),initial=createChampionshipStandaloneApp({storage:h.storage,catalog,cages,partnerLife:true,clockPolicy:'REALTIME_V1',rngClock:()=>({hour:12,minute:0,second:0}),now:()=>new Date(2026,11,27,12,0,0).toISOString()});
  await initial.newGame({trainerName:'Max',eggName:'小蛋'});await hatch(initial);initial.save();await initial.dispose();
  const [key,text]=[...h.data][0],save=JSON.parse(text),id=save.creature.creatureId;
  const p=structuredClone(constructNativeIndividualForm(save.creature.nativeProfile,34,{next:()=>51}));
  p.fields['014']=28;p.fields['1c0']=0;p.fields['1c4']=0;
  p.fields['050']=1;p.fields['13c']=1;p.fields['188']=200;
  save.creature.nativeProfile=p;save.creature.speciesId='species-034';
  const cage28=getCageDefinition(28);
  save.shop.cageOwned=[...new Set([...save.shop.cageOwned,cage28.shopRecordIndex])];
  save.cageEdit.placements=save.cageEdit.placements.filter(pl=>pl.moduleId!=='championship:2026:cage:15');
  save.cageEdit.placements.push({moduleId:cage28.moduleId,slotIndex:10});
  delete save.raising.nativeHome.cageAssignments[id];
  h.data.set(key,JSON.stringify(save));
  const app=createChampionshipStandaloneApp({storage:h.storage,catalog,cages,partnerLife:true,clockPolicy:'REALTIME_V1',rngClock:()=>({hour:12,minute:0,second:0}),now:()=>new Date(2026,11,27,12,0,0).toISOString()});
  assert.ok(await app.continueGame());
  frames(app,3);
  const actor=app.getRaisingActorFrame(id);
  const reading=app.getPartnerReading(id);
  assert.equal(actor.cageDefinitionIndex,28);
  assert.equal(actor.state,19,'cage 28 enters state 19 recovery pause');
  assert.equal(reading?.collapse?.cause,'LOW_HP');
  assert.equal(reading?.collapse?.paused,true);
  await app.dispose();
});

test('Batch 1: New-Player Protection converts collapse expiry into egg rebirth preserving Sync Level & Stars with cause',async()=>{
  const h=setup(),initial=createChampionshipStandaloneApp({storage:h.storage,catalog,cages,clockPolicy:'REALTIME_V1',rngClock:()=>({hour:12,minute:0,second:0}),now:()=>new Date(2026,11,27,12,0,0).toISOString()});
  await initial.newGame({trainerName:'Max',eggName:'小蛋'});await hatch(initial);initial.save();await initial.dispose();
  const [key,text]=[...h.data][0],save=JSON.parse(text),id=save.creature.creatureId;
  const p=structuredClone(constructNativeIndividualForm(save.creature.nativeProfile,34,{next:()=>51}));
  p.fields['138']=1;p.fields['180']=1200;p.fields['13c']=1;p.fields['188']=1441;p.fields['024']=0;
  save.creature.nativeProfile=p;save.creature.speciesId='species-034';
  save.progression.syncLevels={version:1,crystals:0,partners:{[id]:{level:8,exp:20,rebirths:0,star:2,starPoints:0}}};
  h.data.set(key,JSON.stringify(save));
  const app=createChampionshipStandaloneApp({storage:h.storage,catalog,cages,clockPolicy:'REALTIME_V1',rngClock:()=>({hour:12,minute:0,second:0}),now:()=>new Date(2026,11,27,12,0,0).toISOString()});
  assert.ok(await app.continueGame());
  for(let i=0;i<360&&app.getRaisingLifecycleFrame().message?.kind!=='REBORN';i++)frames(app,1);
  const msg=app.getRaisingLifecycleFrame().message;
  assert.equal(msg?.kind,'REBORN');
  assert.equal(msg?.cause,'COLLAPSE_ILLNESS');
  assert.equal(msg?.protectedRebirth,true);
  assert.equal(msg?.preservedLevel,8);
  assert.equal(msg?.preservedStar,2);
  assert.equal(msg?.partnerName,'小蛋');
  assert.equal(app.getSyncLevel(id).level,8,'Sync level is kept at 100% under New-Player Protection');
  assert.equal(app.getSyncLevel(id).star,2);
  assert.ok(app.getRaisingActorFrame(id).speciesIndex<8,'partner returned to an egg');
  await app.dispose();
});

// A veteran's ranch (tamer level 15, two partners): New-Player Protection is off. `who` is the partner that collapsed.
async function veteranRanch(who,patch,species=34){
  const options={catalog,cages,clockPolicy:'REALTIME_V1',rngClock:()=>({hour:12,minute:0,second:0}),now:()=>new Date(2026,11,27,12,0,0).toISOString()};
  const h=setup(),initial=createChampionshipStandaloneApp({storage:h.storage,...options});
  await initial.newGame({trainerName:'Vet',eggName:'阿火'});await hatch(initial);initial.save();await initial.dispose();
  const [key,text]=[...h.data][0],save=JSON.parse(text),first=save.creature.creatureId,buddyId='collection:buddy-1';
  const form=()=>structuredClone(constructNativeIndividualForm(save.creature.nativeProfile,species,{next:()=>51}));
  const own=form(),buddy=form(),speciesId=`species-${String(species).padStart(3,'0')}`;
  for(const [k,v] of Object.entries(patch))(who==='first'?own:buddy).fields[k]=v;
  save.creature.nativeProfile=own;save.creature.speciesId=speciesId;
  save.raising.collection=[{instanceId:buddyId,speciesId,displayName:'小藍',origin:'HUNT',nativeProfile:buddy}];
  save.raising.assignments[buddyId]=save.raising.assignments[first];
  save.progression.tamerTalents={version:1,level:15,exp:0,ranks:{},overdriveLevel:0,daily:{day:null,battle:0,hunt:0,care:0}};
  save.progression.syncLevels={version:1,crystals:0,partners:Object.fromEntries([first,buddyId].map(id=>[id,{level:23,exp:20,rebirths:0,star:3,starPoints:0}]))};
  h.data.set(key,JSON.stringify(save));
  const open=()=>createChampionshipStandaloneApp({storage:h.storage,...options}),app=open();
  assert.ok(await app.continueGame());
  return {app,open,first,buddyId,data:h.data};
}
const COLLAPSES=[
  ['injury',{'134':1,'180':1200,'13c':1,'188':1441,'024':0},'COLLAPSE_INJURY'],
  ['hunger',{'008':2,'184':1200,'13c':1,'188':1441,'024':0},'COLLAPSE_HUNGER'],
  ['lowHp',{'050':1,'13c':1,'188':1441,'024':0},'COLLAPSE_LOW_HP']
];

test('Batch 1: outside New-Player Protection, each collapse cause (injury/hunger/low HP) reports exact name and cause on disappearance',async()=>{
  for(const [label,patch,expectedCause] of COLLAPSES){
    const {app,first,buddyId}=await veteranRanch('buddy',patch);
    for(let i=0;i<360&&app.getRaisingLifecycleFrame().message?.kind!=='DISAPPEARED';i++)frames(app,1);
    const msg=app.getRaisingLifecycleFrame().message;
    assert.equal(msg?.kind,'DISAPPEARED',label);
    assert.equal(msg?.cause,expectedCause,label);
    assert.equal(msg?.partnerName,'小藍',label);
    assert.equal(msg?.speciesIndex,34,label);
    assert.deepEqual(app.getRaisingInstances().map(entry=>entry.instanceId),[first],label);
    assert.equal(app.resolveRaisingInstance(buddyId),null,label);
    await app.dispose();
  }
});

test('the first partner never disappears: a veteran\'s collapsed one turns into an egg with its level and stars',async()=>{
  for(const [label,patch,expectedCause] of [...COLLAPSES,['illness',{'138':1,'180':1200,'13c':1,'188':1441,'024':0},'COLLAPSE_ILLNESS']]){
    const {app,open,first}=await veteranRanch('first',patch);
    for(let i=0;i<360&&!['REBORN','DISAPPEARED'].includes(app.getRaisingLifecycleFrame().message?.kind);i++)frames(app,1);
    const msg=app.getRaisingLifecycleFrame().message;
    assert.deepEqual([msg?.kind,msg?.cause,msg?.instanceId,msg?.firstPartner,msg?.protectedRebirth],['REBORN',expectedCause,first,true,true],label);
    assert.deepEqual([msg.preservedLevel,msg.preservedStar,app.getSyncLevel(first).level,app.getSyncLevel(first).star],[23,3,23,3],label);
    assert.equal(app.save().phase,'SAVED');await app.dispose();
    const again=open();assert.ok(await again.continueGame());
    assert.ok(again.resolveRaisingInstance(first),label);
    assert.deepEqual([again.getSyncLevel(first).level,again.getSyncLevel(first).star],[23,3],label);
    await again.dispose();
  }
});

test('the level a protected egg keeps survives a save and a restart in the middle of the show',async()=>{
  const {app,open,first}=await veteranRanch('first',COLLAPSES[1][1]),running=(one)=>Boolean(one.getRaisingActorFrame(first)?.evolution);
  for(let i=0;i<120&&!running(app);i++)frames(app,1);
  assert.equal(running(app),true,'the show runs');
  assert.equal(app.save().phase,'SAVED');
  assert.deepEqual([app.getSyncLevel(first).level,app.getSyncLevel(first).star],[23,3],'read during the show');
  await app.dispose();
  const again=open();assert.ok(await again.continueGame());
  assert.deepEqual([again.getSyncLevel(first).level,again.getSyncLevel(first).star],[23,3],'after the restart');
  for(let i=0;i<360&&again.getRaisingLifecycleFrame().message?.kind!=='REBORN';i++)frames(again,1);
  const msg=again.getRaisingLifecycleFrame().message;
  assert.deepEqual([msg?.kind,msg?.preservedLevel,again.getSyncLevel(first).level],['REBORN',23,23]);
  await again.dispose();
});

// The partner's own record as the save holds it.
const stored=(h,id)=>{const save=JSON.parse([...h.data.values()][0]);return (id===save.creature.creatureId?save.creature:save.raising.collection.find(entry=>entry.instanceId===id)).nativeProfile;};
const cycles=(h,id)=>((stored(h,id).narrowFields['03c']??0)<<24)>>24;
const untilEgg=app=>{for(let i=0;i<360&&!['REBORN','DISAPPEARED'].includes(app.getRaisingLifecycleFrame().message?.kind);i++)frames(app,1);return app.getRaisingLifecycleFrame().message;};
const untilShow=(app,id)=>{for(let i=0;i<120&&!app.getRaisingActorFrame(id)?.evolution;i++)frames(app,1);assert.ok(app.getRaisingActorFrame(id)?.evolution,'the show runs');};

test('the first partner keeps its level however many battles it fought; another partner pays 30 % once',async()=>{
  for(const [who,level] of [['first',23],['buddy',6]]){
    const h=await veteranRanch(who,{...COLLAPSES[1][1],'024':40},72),id=who==='first'?h.first:h.buddyId;
    // Closed in the middle of the show, three times over: nothing is cut and no rebirth is counted before the egg stands.
    let app=h.app;const before=cycles(h,id);
    for(let i=0;i<3;i++){
      untilShow(app,id);
      assert.equal(app.getSyncLevel(id).level,23,`${who}: read during show ${i}`);
      assert.equal(app.save().phase,'SAVED');await app.dispose();
      app=h.open();assert.ok(await app.continueGame());
      assert.deepEqual([app.getSyncLevel(id).level,cycles(h,id)],[23,before],`${who}: after restart ${i}`);
    }
    const msg=untilEgg(app);
    assert.deepEqual([msg?.kind,msg?.instanceId,msg?.firstPartner,msg?.protectedRebirth],['REBORN',id,who==='first',who==='first'],who);
    assert.equal(app.save().phase,'SAVED');
    assert.deepEqual([app.getSyncLevel(id).level,app.getSyncLevel(id).star,cycles(h,id)],[level,3,before+1],who);
    await app.dispose();
    const again=h.open();assert.ok(await again.continueGame());
    assert.deepEqual([again.getSyncLevel(id).level,again.getSyncLevel(id).star,cycles(h,id)],[level,3,before+1],`${who}: stays`);
    await again.dispose();
  }
});

test('a first partner lost in an older version comes back once, healthy, with its level and stars',async()=>{
  for(const [label,patch] of COLLAPSES){
    const h=await veteranRanch('first',{...patch,'024':0});await h.app.dispose();
    // The save an older version left behind: the partner is off the ranch, its record is still there.
    const [key,text]=[...h.data][0],save=JSON.parse(text),{document}=deserializeRaisingHomeSaveR2(save.raisingHome);
    const lost=stageRaisingResidentRelease(restoreRaisingHomeSnapshotR2(document,{sessionId:'lost-first'}),[h.first]);
    save.raisingHome=serializeRaisingHomeSaveR2(lost,{revision:document.revision+1}).serialized;
    delete save.raising.assignments[h.first];delete save.raising.interactions?.[h.first];
    h.data.set(key,JSON.stringify(save));
    const app=h.open();assert.ok(await app.continueGame(),label);
    assert.deepEqual(app.getRaisingInstances().map(entry=>entry.instanceId).sort(),[h.first,h.buddyId].sort(),label);
    const msg=app.getRaisingLifecycleFrame().message;
    assert.deepEqual([msg?.kind,msg?.instanceId,msg?.partnerName,msg?.preservedLevel,msg?.preservedStar],['RETURNED',h.first,'阿火',23,3],label);
    assert.equal(app.save().phase,'SAVED');const f=stored(h,h.first).fields;
    assert.deepEqual([f['000'],f['134'],f['138'],f['13c'],f['180'],f['184'],f['188'],f['050']],[34,0,0,0,0,0,0,f['058']],label);
    assert.ok(app.getRaisingActorFrame(h.first),`${label}: it stands on the ranch`);
    frames(app,240);
    assert.ok(app.resolveRaisingInstance(h.first),`${label}: it does not collapse again`);
    assert.equal(app.getRaisingLifecycleFrame().message?.kind,'RETURNED',label);
    assert.equal(app.save().phase,'SAVED');await app.dispose();
    const again=h.open();assert.ok(await again.continueGame());
    assert.deepEqual([again.getRaisingInstances().length,again.getRaisingLifecycleFrame().message,again.getSyncLevel(h.first).level],[2,null,23],`${label}: told once`);
    await again.dispose();
  }
});

test('Batch 1: 3v3 grantArenaSync increments battle count (024) & wins (028) and manual rebirth reports PLAYER_REBIRTH',async()=>{
  const h=setup(),app=createChampionshipStandaloneApp({storage:h.storage,catalog,cages,clockPolicy:'REALTIME_V1',rngClock:()=>({hour:12,minute:0,second:0}),now:()=>new Date(2026,11,27,12,0,0).toISOString()});
  await app.newGame({trainerName:'Max',eggName:'小蛋'});const id=await hatch(app);
  app.grantArenaSync({instanceIds:[id],won:true,attemptId:'arena-1'});
  app.grantArenaSync({instanceIds:[id],won:true,attemptId:'arena-1'}); // deduplicated
  app.grantArenaSync({instanceIds:[id],won:false,attemptId:'arena-2'});
  app.save();
  const savedProfile=JSON.parse([...h.data.values()][0]).creature.nativeProfile;
  assert.equal(savedProfile.fields['024'],2,'two distinct 3v3 battles counted into field 024');
  assert.equal(savedProfile.fields['028'],1,'one 3v3 win counted into field 028');
  // Test manual rebirth cause on a 成熟期 partner
  const mature=structuredClone(constructNativeIndividualForm(savedProfile,72,{next:()=>51}));
  const [key,raw]=[...h.data][0],save=JSON.parse(raw);
  save.creature.nativeProfile=mature;save.creature.speciesId='species-072';h.data.set(key,JSON.stringify(save));
  await app.dispose();
  const app2=createChampionshipStandaloneApp({storage:h.storage,catalog,cages,clockPolicy:'REALTIME_V1',rngClock:()=>({hour:12,minute:0,second:0}),now:()=>new Date(2026,11,27,12,0,0).toISOString()});
  assert.ok(await app2.continueGame());
  assert.equal(app2.rebirthRaisingPartner(id).ok,true);
  for(let i=0;i<360&&app2.getRaisingLifecycleFrame().message?.kind!=='REBORN';i++)frames(app2,1);
  const msg=app2.getRaisingLifecycleFrame().message;
  assert.equal(msg?.kind,'REBORN');
  assert.equal(msg?.cause,'PLAYER_REBIRTH');
  assert.equal(msg?.protectedRebirth,false);
  await app2.dispose();
});
