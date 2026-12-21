// Partner life (Owner 2026-10-28): moods from the original fields, habitat fit
// from the original cage table, stroll finds paid atomically into the Shop
// inventory with a saved log, greetings that hold two partners face to face.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as life from '../src/championship/raising/ranchPartnerLife.js';
import {actorInConnectedRanchRegion} from '../src/championship/raising/ranchExplorationWalk.js';
import {nativeRaisingPeerStopDistanceQ12} from '../src/championship/raising/nativeRaisingMovement.js';
import {anchorPartnerSignal,placeCareNotice,placeRanchIndicator,placeTrainingLabel,EMOTE_ICONS,drawRanchPixels} from '../src/championship/presentation/intRh2/ranchPixelIndicators.js';
import {PARTNER_LIFE_RULES,PARTNER_MOOD_TIERS,PARTNER_MOOD_MOMENTS,PARTNER_MOOD_BATTLE,moodBattleProfile,cappedMoodTier,moodArenaPower,partnerMoodScore,partnerMoodTier,partnerMoodForTier,strollFindChance,partnerHabitatFit,partnerMood,partnerAffectionHearts,partnerTypeBits,partnerPeerRelation,
  strollFindWeights,rollStrollFind,strollIntervalFrames,emptyStrollLog,normalizeStrollLog,appendStrollEntry,pendingStrollEntries,claimStrollEntries,greetingGapFrames,strollLogForDay,
  canStrollFind,canGreet,canTapAffection,recordTap,strollLogName} from '../src/championship/raising/ranchPartnerLife.js';
import {boostSyncNativeProfile,restoreSyncNativeProfile} from '../src/championship/contracts/productSyncLevel.js';
import {normalizeNativeRaisingHome} from '../src/championship/raising/nativeRaisingHomeState.js';
import {createNativeRaisingActor,initializeNativeRaisingActor,stepNativeRaisingActor,holdNativeRaisingActorForGreeting} from '../src/championship/raising/nativeRaisingActor.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {FRIENDS_PLAYTEST_POLICY} from '../src/championship/app/friendsPlaytestPolicy.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY,deserializeChampionshipModernSave} from '../src/championship/app/championshipStandaloneSave.js';

const read=f=>JSON.parse(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'));
const activity=read('src/data/championship/catalogs/raising-activity.r1.json');
const speciesWithBits=bits=>{for(let i=8;i<228;i++){try{if(partnerTypeBits(i)===bits)return i;}catch{}}return null;};
const VOLCANO=6,INFIRMARY=15;
const entry=(over={})=>({kind:'find',reward:'feed',quantity:1,partnerId:'championship:2026:instance:0001',partnerName:'焰角丸',
  cage:1,season:0,day:2,minute:1174,...over});

test('habitat fit reads the original cage like/dislike masks, infirmary care and litter',()=>{
  const [,,liked,disliked]=activity.cage[VOLCANO];
  assert.equal(liked,16);assert.equal(disliked,32);
  const likes=speciesWithBits(16),dislikes=speciesWithBits(32),neutral=speciesWithBits(1);
  assert.ok(likes&&dislikes&&neutral,'catalog has fire, water and plain types');
  assert.equal(partnerHabitatFit({speciesIndex:likes,cageDefinitionIndex:VOLCANO}),'cozy');
  assert.equal(partnerHabitatFit({speciesIndex:dislikes,cageDefinitionIndex:VOLCANO}),'poor');
  assert.equal(partnerHabitatFit({speciesIndex:neutral,cageDefinitionIndex:VOLCANO}),'neutral');
  assert.equal(partnerHabitatFit({speciesIndex:likes,cageDefinitionIndex:VOLCANO,dirty:true}),'neutral','litter costs one step');
  assert.equal(partnerHabitatFit({speciesIndex:neutral,cageDefinitionIndex:INFIRMARY,hpRatio:.4}),'cozy','a hurt partner rests well');
  assert.equal(partnerHabitatFit({speciesIndex:neutral,cageDefinitionIndex:null}),'neutral');
});

test('mood follows the original wound, illness, stress, hunger, sleep, stroke and affection fields',()=>{
  const base={'134':0,'138':0,'00c':0,'178':100,'13c':0,'020':40,'050':50,'058':100};
  const mood=(fields={},extra={})=>partnerMood({fields:{...base,...fields},growth:{},...extra});
  assert.equal(mood({'134':1}),'unwell');assert.equal(mood({'138':1}),'unwell');
  assert.equal(mood({},{growth:{'404':1}}),'unwell');
  assert.equal(mood({},{growth:{'418':1}}),'hungry');
  assert.equal(mood({},{state:4}),'sleepy');assert.equal(mood({'00c':85}),'sleepy');assert.equal(mood({'13c':1}),'sleepy');
  assert.equal(mood({},{statusMusic:1}),'happy');
  assert.equal(mood({'020':85}),'love');
  assert.equal(mood({},{habitat:'cozy'}),'happy');assert.equal(mood({},{habitat:'poor'}),'unwell');
  assert.equal(mood({'050':95}),'energetic');assert.equal(mood(),'calm');
  assert.deepEqual([0,9,10,50,89,90,100].map(n=>partnerAffectionHearts({'020':n})),[0,0,1,3,4,5,5]);
});

test('mood score (Owner 2026-11-16): affection lifts it, illness and injury pressure and needs weigh it down',()=>{
  const base={'134':0,'138':0,'00c':0,'178':100,'13c':0,'020':50,'01c':0,'040':0,'050':50,'058':100};
  const score=(fields={},extra={})=>partnerMoodScore({fields:{...base,...fields},growth:{},...extra});
  assert.deepEqual(score(),{score:10,tier:'normal',reasons:[]});
  assert.equal(score({'020':100,'050':100},{habitat:'cozy'}).tier,'superb');
  assert.equal(score({'020':0}).score,-10);
  assert.equal(score({'01c':90}).tier,'low');assert.ok(score({'01c':90}).reasons.includes('stressed'));
  assert.ok(score({'040':80}).reasons.includes('strained'));
  assert.equal(score({'134':1}).reasons[0],'hurt');
  assert.equal(score({},{growth:{'418':1}}).score,-15);
  assert.equal(score({},{state:4}).reasons.includes('sleepy'),true);
  assert.equal(score({},{dirty:true,habitat:'poor'}).tier,'low');
  assert.deepEqual(score({},{moments:['greeted','found','unknown']}).reasons,['greeted','found']);
  assert.equal(score({},{moments:['disturbed']}).score,10+PARTNER_MOOD_MOMENTS.disturbed);
  assert.equal(score({'134':1,'138':1,'01c':100,'040':100,'020':0},{growth:{'418':1},state:4,dirty:true,habitat:'poor'}).score,-100);
  assert.deepEqual([60,45,44,15,14,-14,-15,-44,-45,-100].map(n=>partnerMoodTier(n).id),['superb','superb','good','good','normal','normal','low','low','awful','awful']);
  assert.deepEqual(PARTNER_MOOD_TIERS.map(t=>t.segments),[5,4,3,2,1]);
  assert.equal(partnerMoodForTier('calm','superb'),'energetic');assert.equal(partnerMoodForTier('calm','good'),'happy');
  assert.equal(partnerMoodForTier('energetic','low'),'gloomy');assert.equal(partnerMoodForTier('hungry','awful'),'hungry');
  assert.equal(partnerMoodForTier('love','awful'),'love');assert.equal(partnerMoodForTier('calm','normal'),'calm');assert.equal(partnerMoodForTier('energetic','normal'),'calm');assert.equal(partnerMoodForTier('happy','normal'),'happy');
  assert.ok(strollFindChance('neutral','gloomy')<strollFindChance('neutral','calm'));
});

test('mood in battle (Owner 2026-11-16) moves only the battle copy and the result restore takes it back',()=>{
  const profile={fields:{'050':300,'054':40,'058':400,'05c':50,'084':10,'088':8,'08c':6,'090':5,'020':70}};
  assert.equal(moodBattleProfile(profile,'normal'),profile,'normal changes nothing');
  const superb=moodBattleProfile(profile,'superb');
  assert.deepEqual([superb.fields['05c'],superb.fields['054'],superb.fields['084']],[55,44,11]);
  assert.equal(superb.fields['058'],400,'mood never touches HP');
  assert.equal(profile.fields['05c'],50,'the saved profile is untouched');
  const awful=moodBattleProfile(profile,'awful');
  assert.deepEqual([awful.fields['05c'],awful.fields['054'],awful.fields['08c']],[45,36,5]);
  assert.equal(moodBattleProfile({fields:{...profile.fields,'08c':0}},'awful').fields['08c'],0,'a curve step never drops below 0');
  const battleCopy=moodBattleProfile(boostSyncNativeProfile(profile,30),'superb');
  const result={fields:{...battleCopy.fields,'054':20,'050':150,'020':73}};
  const back=restoreSyncNativeProfile(result,profile);
  assert.deepEqual([back.fields['058'],back.fields['05c'],back.fields['084'],back.fields['08c']],[400,50,10,6]);
  assert.equal(back.fields['020'],73,'what the battle wrote (affection) stays');
  assert.deepEqual(['superb','good','normal','low','awful','x'].map(cappedMoodTier),['good','good','normal','normal','normal','normal']);
  assert.deepEqual(['superb','good','normal','low','awful'].map(moodArenaPower),[1.04,1.02,1,0.98,0.96]);
  for(const effect of Object.values(PARTNER_MOOD_BATTLE))assert.ok(Math.abs(effect.tp)<=10&&Math.abs(effect.arena)<=.04,'every effect stays within 10 %');
});

test('stroll finds weigh the cage ecology; greetings double the find',()=>{
  const infirmary=strollFindWeights(INFIRMARY),gym=strollFindWeights(4),forest=strollFindWeights(10);
  assert.ok(infirmary.medicine>infirmary.protein&&infirmary.woundMedicine>infirmary.protein);
  assert.ok(gym.protein>=gym.feed);assert.ok(forest.feed>gym.feed);
  assert.deepEqual(rollStrollFind(0,10),{kind:'feed',quantity:1});
  assert.deepEqual(rollStrollFind(.9999,10),{kind:'bits',quantity:1});
  assert.equal(rollStrollFind(.5,10,{greeting:true}).quantity,2);
  const [low,high]=PARTNER_LIFE_RULES.findIntervalFrames;
  assert.equal(strollIntervalFrames(0),low);assert.ok(strollIntervalFrames(.9999)<high);
  assert.equal(partnerPeerRelation({speciesIndex:20,typeBits:16},{speciesIndex:20,typeBits:16}),'friendly');
  assert.equal(partnerPeerRelation({speciesIndex:20,typeBits:16,attribute:3},{speciesIndex:21,typeBits:1,attribute:4}),'rival');
});

test('stroll log validates, caps at 40, resets daily counters and keeps cooldowns',()=>{
  let log=emptyStrollLog();const at=Date.parse('2026-10-28T10:00:00Z');
  for(let i=0;i<45;i++)log=appendStrollEntry(log,entry(),{dayKey:'0:2',at:at+i});
  assert.equal(log.entries.length,PARTNER_LIFE_RULES.logCap);assert.equal(log.sequence,45);assert.equal(log.entries[0].id,6);
  assert.equal(log.day.finds,45);assert.equal(canStrollFind(log,'0:2'),false);assert.equal(canStrollFind(log,'0:3'),true);
  assert.equal(strollLogForDay(log,'0:3').day.finds,0);
  assert.deepEqual(normalizeStrollLog(JSON.parse(JSON.stringify(log))),log);
  assert.throws(()=>normalizeStrollLog({...log,entries:[...log.entries,log.entries[0]]}),/INVALID_STROLL_LOG/);
  assert.throws(()=>normalizeStrollLog({...log,entries:[{...log.entries[0],reward:'cake'}]}),/INVALID_STROLL_LOG/);
  const a='championship:2026:instance:0001',b='championship:2026:instance:0002';
  let greet=appendStrollEntry(emptyStrollLog(),entry({kind:'greeting',quantity:2,partnerB:b,partnerBName:'腐泥滑怪',relation:'friendly'}),{dayKey:'0:2',at});
  assert.equal(canGreet(greet,'0:2',b,a,at+1000),false,'same pair waits');
  assert.equal(canGreet(greet,'0:2',a,b,at+PARTNER_LIFE_RULES.pairCooldownMs),true);
  const tapped=recordTap(emptyStrollLog(),a,at,'0:2');
  assert.equal(canTapAffection(tapped,a,at+1000),false);assert.equal(canTapAffection(tapped,a,at+PARTNER_LIFE_RULES.tapCooldownMs),true);
  assert.equal(strollLogName('  石淮升　'),'石淮升');assert.equal(strollLogName(''),'拍檔');
  const home=normalizeNativeRaisingHome({version:1,poolSlots:{},foods:[],strollLog:greet});
  assert.deepEqual(normalizeNativeRaisingHome(JSON.parse(JSON.stringify(home))).strollLog,greet);
});

test('a greeting holds an idle partner in place, facing its peer, then the original idle resumes',()=>{
  let seed=0x51a7;const rng={next:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%103;}};
  const ground={pixelWidth:672,readTerrain:()=>0,readClearance:()=>4};
  let profile=nativeIndividualProfile(createNativeHuntIndividual({species:nativeHuntSpeciesByIndex(8),rng}));
  const actor=createNativeRaisingActor(profile,0);initializeNativeRaisingActor(actor,profile,[100*4096,100*4096,0],35,rng);
  actor.state=1;actor.foodSlot=null;
  assert.equal(holdNativeRaisingActorForGreeting(actor,[140*4096,100*4096,0],PARTNER_LIFE_RULES.greetingFrames),true);
  assert.equal(actor.flipBits,1,'peer on the right: mirrored like the original face-off');
  assert.equal(holdNativeRaisingActorForGreeting(actor,[140*4096,100*4096,0],10),false,'no second hold');
  const start=[...actor.positionQ12];
  for(let i=0;i<PARTNER_LIFE_RULES.greetingFrames;i++){
    profile=stepNativeRaisingActor(actor,profile,{ageDelta:0,rng,feeding:{ground,foods:[],signals:new Map(),actors:[actor]}}).profile;
    assert.deepEqual(actor.positionQ12,start,`held at frame ${i}`);
  }
  assert.equal(actor.greetingHold,0);
  const moved=new Set();
  for(let i=0;i<900;i++){profile=stepNativeRaisingActor(actor,profile,{ageDelta:0,rng,feeding:{ground,foods:[],signals:new Map(),actors:[actor]}}).profile;moved.add(actor.positionQ12.join());}
  assert.ok(moved.size>5,'roams again after the greeting');
  const eating={...actor,state:2,foodSlot:3,mode:0,greetingHold:0};
  assert.equal(holdNativeRaisingActorForGreeting(eating,[0,0,0],10),false,'a partner bound for food is left alone');
});

test('CX-H1: only moving on a stroll advances solo time and meetings still pay', t=>{
  const rng={next:()=>68},q=4096,id='test:1',before={season:1,dayOfSeason:1,clockMinutes:720};
  const profile=nativeIndividualProfile(createNativeHuntIndividual({species:nativeHuntSpeciesByIndex(35),rng}));
  const ground={pixelWidth:672,readTerrain:()=>0,readClearance:()=>4,placements:[{ownerIndex:0,instanceId:'home'}],
    navigation:{connections:[1],ownerAt:()=>({ownerIndex:0}),connectedOwners:()=>[0,1]}};
  function resident(slot){
    const actor=createNativeRaisingActor(profile,slot);
    initializeNativeRaisingActor(actor,profile,[42*q,36*q,0],1,rng);
    Object.assign(actor,{state:1,foodSlot:null,cageInstanceId:'home'});
    return actor;
  }
  const actor=resident(0),actors=new Map([[id,actor]]),requests=[];
  // Run the app's private clock with a fixed product seed and a reward spy, without a live save.
  const source=fs.readFileSync(new URL('../src/championship/app/championshipStandaloneApp.js',import.meta.url),'utf8');
  const ctx={...life,actorInConnectedRanchRegion,holdNativeRaisingActorForGreeting,nativeRaisingPeerStopDistanceQ12,nativeHuntSpeciesByIndex,
    partnerLife:true,raisingActors:actors,raising:{nativeHome:{strollLog:emptyStrollLog()}},raisingGround:ground,
    tutorialBaseline:false,raisingHand:null,raisingDayTransition:null,screens:{current:()=>1},CHAMPIONSHIP_SCREENS:{RAISING_HOME:1},
    partnerReading:()=>({habitat:'cozy',mood:'happy'}),talent:()=>0,grantStrollDiscoveryReward:args=>requests.push(args),
    nativeRaisingActor:key=>actors.get(key),partnerRegion:()=>0,emitPartnerLife:()=>{}};
  const {tick,state}=Function(...Object.keys(ctx),
    source.slice(source.indexOf('const partnerLifeState='),source.indexOf('function partnerName('))+'partnerLifeSeed=5;'+
    source.slice(source.indexOf('function partnerOffHome('),source.indexOf('function storeNativeRaisingPositions('))+
    'return {tick:stepPartnerLife,state:partnerLifeState};')(...Object.values(ctx));
  const still=new Set();
  for(let i=0;i<95728;i++)tick(before,still);
  t.diagnostic(JSON.stringify({idleRequests:requests.length,frames:state.strollFrames.get(id)??0}));
  assert.equal(requests.length,0);
  const move=()=>stepNativeRaisingActor(actor,profile,{ageDelta:0,rng,feeding:{ground,foods:[],signals:new Map(),actors:[actor]}}).strollProgress;
  const startWalk=()=>Object.assign(actor,{state:2,mode:0,explorationGround:ground,explorationRoute:[[120*q,36*q,0]],destinationQ12:[120*q,36*q,0]});
  startWalk();
  ground.readTerrain=()=>1;
  assert.equal(move(),false,'a blocked step earns nothing');
  tick(before,still);
  assert.equal(state.strollFrames.get(id)??0,0,'a stalled route earns nothing');
  ground.readTerrain=()=>0;
  startWalk();
  const progress=move();
  assert.ok(progress && actor.positionQ12[0]>42*q);
  tick(before,progress?new Set([id]):still);
  assert.equal(state.strollFrames.get(id),1);
  state.nextFindAt.set(id,2);
  assert.ok(move());
  tick(before,new Set([id]));
  assert.deepEqual(requests.map(r=>[r.partnerId,r.quantity]),[[id,1]]);
  requests.length=0;
  state.greetingGap=1;
  actors.set('test:2',resident(1));
  for(let i=0;i<=PARTNER_LIFE_RULES.greetingFrames;i++)tick(before,still);
  assert.deepEqual(requests.map(r=>[r.partnerB,r.quantity]),[['test:2',2]]);
  // Review 2026-12-21: a greeting in progress keeps its journal place. One place left and a greeting
  // holding it: a solo find waits (the fill is from another day, so the daily cap is not what stops it).
  requests.length=0;
  let full=life.emptyStrollLog();
  for(let i=0;i<PARTNER_LIFE_RULES.logCap-1;i++)full=life.appendStrollEntry(full,entry({claimed:false}),{dayKey:'0:9',at:1000+i});
  assert.equal(life.pendingStrollEntries(full).length,PARTNER_LIFE_RULES.logCap-1);
  ctx.raising.nativeHome.strollLog=full;
  actor.greetingHold=0; // the partner stepped this frame (the stroller set says so); the pair held is another one
  state.greetings.push({a:'test:2',b:'test:3',relation:'friendly',frames:1e6});
  for(let i=0;i<40;i++){state.nextFindAt.set(id,1);tick(before,new Set([id]));}
  assert.deepEqual(requests,[],'no solo find takes the greeting\'s place');
  state.greetings.length=0;
  for(let i=0;i<40&&!requests.length;i++){state.nextFindAt.set(id,1);tick(before,new Set([id]));}
  assert.equal(requests.length,1,'with no greeting waiting, the last place goes to a find (control)');
});

async function appHarness({partnerLife=true,full=false,strollLog=null}={}){
  let blocked=false;
  const seed=read('qa/championship-full-qa-save.json');
  if(strollLog)seed.raising.nativeHome.strollLog=strollLog;
  for(const i of [0,1,2,3])seed.shop.quantities[i]=full?99:46;
  const data=new Map([[CHAMPIONSHIP_MODERN_SAVE_KEY,JSON.stringify(seed)]]);
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(blocked)throw Error('QA_QUOTA');data.set(k,String(v));},removeItem:k=>data.delete(k)};
  const create=()=>createChampionshipStandaloneApp({storage,locks:null,playtestPolicy:FRIENDS_PLAYTEST_POLICY,partnerLife,
    catalog:read('src/data/championship/catalogs/creature-species.r1.json'),cages:read('docs/contracts/championship/raising-home-presentation.v1.json').cages});
  const app=create();await app.continueGame();
  const partner=app.getRaisingInstances().map(i=>i.instanceId).find(id=>(app.getRaisingActorFrame(id)?.speciesIndex??0)>=8);
  return {app,create,data,partner,block:v=>{blocked=v;}};
}
const owned=(app,record)=>app.getShopFrame().listings.find(r=>r.shopRecordIndex===record).owned;

// Owner 2026-11-03: a find waits in the saved log until 收下發現, which pays the same Shop
// inventory the toolbar badges and the bag read, and tells the toolbar what each tool gained.
test('a stroll find waits in the saved log; 收下發現 pays it into the Shop inventory and the toolbar hears it',async()=>{
  const h=await appHarness();let a=h.app;
  try{
    assert.ok(h.partner,'the QA save has an adult partner on the ranch');
    const events=[];const stop=a.subscribePartnerLife(e=>events.push(e));
    const shopSeen=[];const unsubscribe=a.subscribeShop(frame=>shopSeen.push(frame));
    for(const [reward,record] of [['feed',0],['protein',1],['medicine',3],['woundMedicine',2]]){
      const before=owned(a,record),result=a.grantStrollDiscoveryReward({partnerId:h.partner,reward});
      assert.equal(result.ok,true,reward);assert.equal(result.pending,true);assert.equal(owned(a,record),before,'nothing is paid before 收下發現');
      assert.equal(result.tool,reward);assert.equal(result.entry.claimed,false);
    }
    assert.equal(shopSeen.length,0,'a waiting find changes no count');
    assert.deepEqual(events.map(e=>e.kind),['find','find','find','find']);
    assert.ok(events.every(e=>e.pending===true));
    let saved=deserializeChampionshipModernSave(h.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY));
    assert.equal(saved.raising.nativeHome.strollLog.entries.length,4);
    assert.ok(saved.raising.nativeHome.strollLog.entries.every(e=>e.claimed===false),'the waiting finds are saved');
    stop();await a.dispose();a=h.create();await a.continueGame();
    assert.equal(pendingStrollEntries(a.getPartnerLifeFrame().log).length,4,'reload keeps them waiting');
    const heard=[];const stop2=a.subscribePartnerLife(e=>heard.push(e));const seen=[];const unsubscribe2=a.subscribeShop(frame=>seen.push(frame));
    const collected=a.collectRanchDiscoveries();
    assert.equal(collected.ok,true,collected.reason);
    assert.deepEqual([0,1,2,3].map(i=>owned(a,i)),[47,47,47,47]);
    assert.deepEqual({...collected.gains},{feed:1,protein:1,medicine:1,woundMedicine:1});
    assert.equal(seen.length,1,'the toolbar badges repaint at once');
    assert.deepEqual(heard.filter(e=>e.kind==='collected').map(e=>({...e.gains})),[{feed:1,protein:1,medicine:1,woundMedicine:1}]);
    assert.equal(pendingStrollEntries(a.getPartnerLifeFrame().log).length,0);
    saved=deserializeChampionshipModernSave(h.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY));
    assert.deepEqual(saved.shop.quantities.slice(0,4),[47,47,47,47]);
    assert.ok(saved.raising.nativeHome.strollLog.entries.every(e=>e.claimed!==false),'collected in the same write');
    assert.equal(a.collectRanchDiscoveries().ok,false,'a second collect pays nothing');
    stop2();unsubscribe2();unsubscribe();await a.dispose();a=h.create();await a.continueGame();
    assert.deepEqual([0,1,2,3].map(i=>owned(a,i)),[47,47,47,47]);
  }finally{await a.dispose();}
});

test('a failed save keeps both the inventory and the log untouched; a full slot waits for nothing',async()=>{
  const h=await appHarness();const a=h.app;
  try{
    const before=JSON.stringify(a.getShopFrame());
    h.block(true);assert.equal(a.grantStrollDiscoveryReward({partnerId:h.partner,reward:'feed'}).reason,'SAVE_FAILED');
    assert.equal(JSON.stringify(a.getShopFrame()),before);assert.equal(a.getPartnerLifeFrame().log,null);
    h.block(false);assert.equal(a.grantStrollDiscoveryReward({partnerId:h.partner,reward:'feed',quantity:2}).ok,true);
    assert.equal(a.getPartnerLifeFrame().log.entries.at(-1).quantity,2);
    h.block(true);assert.equal(a.collectRanchDiscoveries().reason,'SAVE_FAILED');h.block(false);
    assert.equal(owned(a,0),46,'a failed collect pays nothing');
    assert.equal(pendingStrollEntries(a.getPartnerLifeFrame().log).length,1,'and the find keeps waiting');
    assert.equal(a.collectRanchDiscoveries().ok,true);assert.equal(owned(a,0),48);
  }finally{await a.dispose();}
  const full=await appHarness({full:true});
  try{assert.equal(full.app.grantStrollDiscoveryReward({partnerId:full.partner,reward:'feed'}).reason,'INVENTORY_FULL');}
  finally{await full.app.dispose();}
});

test('the stroll log keeps a waiting find past its cap and slows greetings to 15–30 minutes',()=>{
  assert.deepEqual([...PARTNER_LIFE_RULES.findIntervalFrames],[54000,108000]);
  assert.deepEqual([...PARTNER_LIFE_RULES.greetingGapFrames],[54000,108000]);
  assert.equal(PARTNER_LIFE_RULES.pairCooldownMs,30*60*1000);
  assert.equal(greetingGapFrames(0),54000);assert.equal(greetingGapFrames(.999999),108000);
  let log=null;const base={reward:'feed',quantity:1,partnerId:'raising:aa',partnerName:'A',cage:null,season:0,day:0,minute:0};
  log=appendStrollEntry(log,{...base,kind:'find',claimed:false},{dayKey:'0:0',at:1});
  for(let i=0;i<PARTNER_LIFE_RULES.logCap+5;i++)log=appendStrollEntry(log,{...base,kind:'find'},{dayKey:'0:0',at:2+i});
  assert.equal(log.entries.length,PARTNER_LIFE_RULES.logCap);
  assert.equal(pendingStrollEntries(log).length,1,'the unclaimed find survives the cap');
  assert.equal(pendingStrollEntries(claimStrollEntries(log,[pendingStrollEntries(log)[0].id])).length,0);
});

test('CX-H2: a full pending journal survives save, load and exactly one claim',async t=>{
  let log=emptyStrollLog();
  for(let i=0;i<39;i++){
    const day=1+Math.floor(i/8);
    log=appendStrollEntry(log,entry({claimed:false,day}),{dayKey:'0:'+day,at:1000+i});
  }
  const h=await appHarness({strollLog:log});let app=h.app;
  try{
    const grant=()=>app.grantStrollDiscoveryReward({partnerId:h.partner,reward:'feed'});
    assert.equal(grant().entry.id,40);
    log=deserializeChampionshipModernSave(h.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)).raising.nativeHome.strollLog;
    const attempt=appendStrollEntry(log,entry({claimed:false,day:6}),{dayKey:'0:6',at:1040});
    const heard=[];app.subscribePartnerLife(e=>heard.push(e));
    const refused=grant();
    t.diagnostic(JSON.stringify([attempt.sequence,attempt.entries[0].id,refused.ok,heard.length]));
    assert.deepEqual(attempt,log);
    assert.equal(canStrollFind(log,'0:6'),false);
    assert.equal(canGreet(log,'0:6','test:1','test:2',1040),false);
    assert.deepEqual([refused.ok,heard.length],[false,0]);
    await app.dispose();app=h.create();await app.continueGame();
    assert.deepEqual(pendingStrollEntries(app.getPartnerLifeFrame().log).map(e=>e.id),log.entries.map(e=>e.id));
    assert.equal(app.collectRanchDiscoveries().gains.feed,40);
    assert.equal(app.collectRanchDiscoveries().ok,false);
    assert.equal(grant().entry.id,41);
    await app.dispose();app=h.create();await app.continueGame();
    assert.equal(owned(app,0),86);
    assert.deepEqual(pendingStrollEntries(app.getPartnerLifeFrame().log).map(e=>e.id),[41]);
  }finally{await app.dispose();}
});

test('a tap reads the mood and adds one affection per cooldown; harnesses without partner life are untouched',async()=>{
  const h=await appHarness();const a=h.app;
  try{
    const first=a.touchRaisingPartner(h.partner),second=a.touchRaisingPartner(h.partner);
    assert.ok(first&&first.mood&&first.icon === 'mood-' + first.mood);
    assert.equal(first.gained,first.affection>=100&&first.gained===0?0:1);
    assert.equal(second.gained,0,'cooldown');
    assert.ok(a.getPartnerReading(h.partner).hearts>=0);
  }finally{await a.dispose();}
  const off=await appHarness({partnerLife:false});
  try{
    assert.equal(off.app.isPartnerLifeEnabled(),false);assert.equal(off.app.touchRaisingPartner(off.partner),null);
    assert.equal(off.app.getPartnerLifeFrame(),null);
    assert.equal(off.app.grantStrollDiscoveryReward({partnerId:off.partner,reward:'feed'}).reason,'UNAVAILABLE');
  }finally{await off.app.dispose();}
});

test('ranch reactions leave room for status, other residents and the open companion card',()=>{
  const area={left:2,right:373,top:229,bottom:750};
  const occupied=[{x:145,y:288,width:41,height:44},{x:90,y:262,width:45,height:61}];
  for(const box of [
    {x:140,y:220,width:68,height:63}, // pop with affection label
    {x:142,y:228,width:48,height:48}, // concurrent condition
    {x:99,y:210,width:48,height:48},  // neighbour
    {x:366,y:400,width:32,height:40}, // sleep near the right edge
  ]){
    const before={...box},p=placeRanchIndicator(box,occupied,area);
    assert.deepEqual(box,before);
    assert.ok(p.x>=area.left&&p.y>=area.top&&p.x+p.width<=area.right&&p.y+p.height<=area.bottom);
    for(const b of occupied)assert.ok(p.x>=b.x+b.width||b.x>=p.x+p.width||p.y>=b.y+b.height||b.y>=p.y+p.height);
    occupied.push(p);
  }
});

test('a free indicator returns to its own anchor without accumulating offsets',()=>{
  const box={x:80,y:85,width:48,height:48},area={left:2,right:373,top:60,bottom:750};
  const blocked=placeRanchIndicator(box,[box],area);
  assert.ok(blocked.dx||blocked.dy);
  assert.deepEqual(placeRanchIndicator(box,[box],area,blocked),blocked);
  assert.deepEqual(placeRanchIndicator(box,[],area,blocked),{...box,dx:0,dy:0});
});

test('a side card clears only its own column and does not push unrelated indicators down',()=>{
  const card={x:1018,y:72,width:340,height:284},area={left:2,right:1364,top:62,bottom:702};
  const local={x:661,y:170,width:48,height:48};
  assert.deepEqual(placeRanchIndicator(local,[card],area),{...local,dx:0,dy:0});
  const near=placeRanchIndicator({...local,x:1004},[card],area);
  assert.ok(near.x+near.width<=card.x);
  assert.equal(near.y,local.y);
});

test('Training values fit at the gym edge and clear the bodies and overhead marks',()=>{
  const area={left:2,top:62,right:373,bottom:735};
  const bodies=[
    {x:171,y:361,width:38,height:45},{x:117,y:316,width:44,height:54},
    {x:149,y:300,width:43,height:45},{x:337,y:350,width:28,height:30}
  ];
  const mark={x:160,y:268,width:26,height:28};
  const occupied=[...bodies,mark], space={area,occupied};
  const clear=(a,b)=>a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y;
  for(const [i,body] of bodies.entries()){
    const label={y:[341,315,279,315][i]};
    const text={width:i===3?80:69,height:22};
    const box=placeTrainingLabel(label,body,text,space);
    assert.ok(box.x>=area.left&&box.x+box.width<=area.right);
    assert.ok(box.y>=area.top&&box.y+box.height<=area.bottom);
    assert.ok(occupied.every(b=>clear(box,b)));
    assert.deepEqual(placeTrainingLabel(label,body,text,space,box),box);
    occupied.push(box);
  }
});

test('An unobstructed training value follows its own rise and leaves room for the outline',()=>{
  const body={x:172,y:310,width:32,height:40};
  const area={left:2,top:62,right:373,bottom:735};
  const space={area,occupied:[body]};
  const place=y=>placeTrainingLabel({y},body,{width:102,height:25},space);
  const start=place(328),later=place(275);
  assert.equal(start.x+start.width/2,188);
  assert.equal(start.y+start.height,308);
  assert.equal(later.y+later.height,275);
  assert.ok(later.width>102&&later.height>25);
});

test('a remaining condition can sit beside the treatment result on a small ranch screen',()=>{
  const area={left:2,top:62,right:373,bottom:735};
  const body={x:64,y:285,width:40,height:28};
  const result=placeRanchIndicator({x:65,y:230,width:36,height:36},[body],area);
  const other=placeRanchIndicator({x:63,y:236,width:40,height:40},[body,result],area);
  assert.ok(result.x+result.width<=other.x || other.x+other.width<=result.x ||
    result.y+result.height<=other.y || other.y+other.height<=result.y);
  assert.ok(other.x>=area.left&&other.x+other.width<=area.right);
});

test('sleep glyph uses bright strokes with a dark edge on both kinds of ranch floor',()=>{
  const colors=new Set();
  const graphics={rect(){return this;},fill(color){colors.add(color);return this;}};
  drawRanchPixels(graphics,EMOTE_ICONS.sleepZ,1);
  assert.ok(colors.has(0xffffff)&&colors.has(0x2a1e3f));
});

test('factory training can clear the last row when the usual band is full',()=>{
  const area={left:2,top:62,right:373,bottom:749};
  // Four residents at the conveyor and the seven values already placed.
  const occupied=[[208,332,34,39],[192,337,37,44],[89,372,53,54],[39,362,43,46],
    [178,287,95,28],[178,257,95,28],[95,317,95,28],[163,383,95,28],
    [68,287,95,28],[9,332,84,28],[13,257,95,28]]
    .map(([x,y,width,height])=>({x,y,width,height}));
  const body=occupied[3],size={width:87,height:22},label={y:359};
  const placed=placeTrainingLabel(label,body,size,{area,occupied});
  assert.ok(placed.y>=area.top&&placed.dy>=-126&&Math.abs(placed.dx)<=96);
  for(const b of occupied)assert.ok(placed.x+placed.width<=b.x||b.x+b.width<=placed.x||
    placed.y+placed.height<=b.y||b.y+b.height<=placed.y);
  // When the upper band fills first there is still a free row just below.
  const dense=[[209,341,34,39],[174,330,37,44],[90,373,54,54],[40,362,43,47],
    [179,287,95,28],[179,257,95,28],[82,287,95,28],[77,317,95,28],
    [70,257,95,28],[146,382,84,28],[14,227,95,28]]
    .map(([x,y,width,height])=>({x,y,width,height}));
  const next=placeTrainingLabel({y:365},dense[3],size,{area,occupied:dense},placed);
  assert.ok(next.y>=427&&next.dy<=126&&Math.abs(next.dx)<=96);
  const clear=placeTrainingLabel(label,body,size,{area,occupied:[body]},placed);
  assert.equal(clear.dy,0);
});

test('meat and affection share one visible row, clear the timer and reserve the entire rise',()=>{
  for(const width of [320,375,390,844]){
    const area={left:2,right:width-2,top:62,bottom:702};
    for(const x of [-50,0,85,width/2,width-4,width+35]){
      const parts=[{width:120,height:31},{width:52,height:28}];
      const event={x,y:390};
      const tag={x:Math.max(0,Math.min(width-62,x-30)),y:182,width:62,height:24};
      const {placed,centres,y}=placeCareNotice(event,parts,area,[tag]);
      assert.ok(centres[0]-60>=area.left&&centres[1]+26<=area.right);
      assert.ok(centres[0]+60<centres[1]-26);
      assert.ok(y+6<=placed.y+placed.height&&y-31-30>=placed.y);
      assert.ok(placed.y>=area.top&&placed.y+placed.height<=area.bottom);
      const clears=(a,b)=>a.x+a.width<=b.x||b.x+b.width<=a.x||a.y+a.height<=b.y||b.y+b.height<=a.y;
      assert.ok(clears(placed,tag));
      const clean=placeCareNotice(event,[{width:89,height:27}],area,[tag,placed]);
      assert.ok(clears(clean.placed,placed));
      assert.ok(clears(clean.placed,tag));
    }
  }
});

test('status and reaction tips stay on their own visible head through crossings and camera edges',()=>{
  const status={x:90,y:12,width:40,height:40};
  const counted={x:205,y:31,width:62,height:45},tip={x:225,y:76};
  for(const cx of [-32,0,102.5,103,102.5,320,378,426]){
    const body={x:cx-16,y:104,width:32,height:24};
    const first=anchorPartnerSignal(body,status,body.y-4);
    assert.equal(first.x+20,cx);
    assert.equal(first.y+40,body.y-4);
    for(const end of [body.y-4,first.y-2]){
      const reaction=anchorPartnerSignal(body,counted,end,tip);
      assert.equal(reaction.x+20,cx);
      assert.equal(reaction.y+45,end);
    }
    assert.deepEqual(anchorPartnerSignal(body,first,body.y-4),first);
  }
});

test('ranch meal and care notices reserve the title button and late hint at enlarged text size',()=>{
  const area={left:2,right:318,top:62,bottom:383};
  const title={x:7,y:75,width:112,height:49};
  const hint={x:0,y:262,width:260,height:60};
  const reserved=[title,hint];
  for(const parts of [[{width:97,height:32},{width:54,height:31}],[{width:35,height:29}]]){
    const {placed}=placeCareNotice({x:49,y:297},parts,area,[],Infinity,reserved);
    for(const b of reserved){
      assert.ok(placed.x+placed.width<=b.x||b.x+b.width<=placed.x||
        placed.y+placed.height<=b.y||b.y+b.height<=placed.y);
    }
    reserved.push(placed);
  }
});
