// GOAL_CHAIN_20261211 (plan 「新手引導重整規劃」, batch 2): how the application keeps the goal chain.
// A met goal is claimed for Bits in one save, the modes a goal holds stay shut until then, an older game
// and the friends playtest have nothing shut, and a title match entered counts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FIRST_STEP_GOALS,FIRST_STEP_FEATURES} from '../src/championship/contracts/productFirstSteps.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_SCREENS} from '../src/championship/app/championshipScreenStack.js';

const KEY='championshipModernSave:v1';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const catalog=read('src/data/championship/catalogs/creature-species.r1.json');
const cages=read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
function open(t,storage=memory(),options={}){
  const app=createChampionshipStandaloneApp({storage,locks:null,catalog,cages,rngClock:()=>({hour:1,minute:2,second:3}),
    now:()=>'2026-09-05T10:00:00.000Z',...options});
  t.after(()=>app.dispose());return {app,storage};
}
const saved=storage=>JSON.parse(storage.getItem(KEY));
const zone=(n,stages=6)=>Object.fromEntries(Array.from({length:stages},(_,i)=>[`${n}-${i+1}`,2]));
/** A game a player started (the guide declined), then reloaded with `edit` applied to its save. */
async function started(t,edit=null,options={}){
  const first=open(t,memory(),options);
  await first.app.newGame({trainerName:'Test',eggName:'Egg'});first.app.offerInteractiveTutorial();
  await first.app.chooseInteractiveTutorial(false);first.app.save();
  if(!edit)return first;
  const text=saved(first.storage);edit(text);await first.app.dispose();first.storage.setItem(KEY,JSON.stringify(text));
  const next=open(t,first.storage,options);await next.app.continueGame();return next;
}
const steps=(index,counts={})=>({version:2,index,counts});

test('a new game: every held mode is shut and says which goal opens it',async t=>{
  const {app}=await started(t);
  assert.deepEqual(app.getFirstStepLocks().map(lock=>lock.feature),FIRST_STEP_FEATURES);
  assert.deepEqual(app.getFirstStepLock('SHOP'),{feature:'SHOP',id:'STORY_ONE',index:0});
  assert.equal(app.getFirstStepLock('JOURNEY'),null);
  assert.equal(app.getFirstStepLock('STORY'),null);
  // The screens stay where they are; nothing throws.
  for(const enter of ['openShop','openCageEdit','openSchedule','openChampionship'])
    assert.equal(app[enter](),CHAMPIONSHIP_SCREENS.RAISING_HOME,enter);
  // The first field only, and the rank-gated ones keep their own reason.
  const gates=app.getGates();
  assert.equal(gates.filter(gate=>gate.state==='AVAILABLE').length,1);
  assert.equal(gates.find(gate=>gate.state==='AVAILABLE').unlockKind,0);
  assert.equal(app.getGateAdmission(gates.find(gate=>gate.unlockKind===1).gateId).firstStepLock,undefined,'its rank is what holds it');
  for(const [call,feature] of [[()=>app.learnTamerTalent('x'),'TALENTS'],[()=>app.expandRanchLand(),'LAND'],[()=>app.beginChampionship(0),'CHAMPIONSHIP']]){
    const refused=call();
    assert.deepEqual([refused.ok,refused.reason,refused.lock.feature],[false,'FIRST_STEP_LOCKED',feature]);
  }
  assert.equal(app.getBattleSkillHand('TITLE'),null);
  assert.deepEqual(app.claimFirstStep(),{ok:false,reason:'NOT_MET'});
});

test('a claim pays its Bits and moves the line on in one save; it cannot be taken twice',async t=>{
  const {app,storage}=await started(t,save=>{save.progression.firstSteps=steps(0,{story:1});});
  assert.deepEqual([app.getFirstSteps().id,app.getFirstSteps().met],['STORY_ONE',true]);
  const before=app.getShopFrame().bits;
  const receipt=app.claimFirstStep();
  assert.deepEqual({ok:receipt.ok,id:receipt.id,index:receipt.index,bits:receipt.bits,unlocks:[...receipt.unlocks],next:receipt.next.id},
    {ok:true,id:'STORY_ONE',index:0,bits:300,unlocks:['SHOP'],next:'FIRST_BATTLE'});
  assert.equal(app.getShopFrame().bits,before+300);
  // Already on disk: nothing waits for a later save.
  assert.equal(saved(storage).progression.firstSteps.index,1);
  assert.equal(saved(storage).shop.bits,before+300);
  assert.deepEqual(app.claimFirstStep(),{ok:false,reason:'NOT_MET'});
  assert.equal(app.getShopFrame().bits,before+300);
  await app.dispose();
  const again=open(t,storage).app;await again.continueGame();
  assert.equal(again.getFirstSteps().id,'FIRST_BATTLE');assert.equal(again.getShopFrame().bits,before+300);
});

test('claiming opens what the goal holds and nothing else',async t=>{
  const {app}=await started(t,save=>{save.progression.firstSteps=steps(0,{story:1});});
  assert.equal(app.openShop(),CHAMPIONSHIP_SCREENS.RAISING_HOME,'met but not claimed: still shut');
  const receipt=app.claimFirstStep();
  assert.deepEqual([receipt.id,[...receipt.unlocks],receipt.bits],['STORY_ONE',['SHOP'],300]);
  assert.equal(app.getFirstStepLock('SHOP'),null);
  assert.deepEqual(app.getFirstStepLocks().map(lock=>lock.feature),FIRST_STEP_FEATURES.filter(feature=>feature!=='SHOP'));
  assert.equal(app.openShop(),CHAMPIONSHIP_SCREENS.SHOP);
  // The gachapon lives in the Shop and keeps its own goal.
  assert.equal(app.gachaPull('BITS',1).reason,'FIRST_STEP_LOCKED');
});

test('sync tower floor 1 counts toward SYNC_TOWER_ONE right after 1-1',async t=>{
  const {app}=await started(t,save=>{
    save.progression.firstSteps=steps(2);
    save.progression.journey={version:1,tower:{best:1,team:[]}};
  });
  assert.deepEqual([app.getFirstSteps().id,app.getFirstSteps().count,app.getFirstSteps().met],['SYNC_TOWER_ONE',1,true]);
  const receipt=app.claimFirstStep();
  assert.deepEqual([receipt.id,receipt.bits,receipt.next.id],['SYNC_TOWER_ONE',400,'CATCH_TWO']);
});

test('fusing a partner in the roster counts toward FUSE_ONE in the same atomic save',async t=>{
  const {app,storage}=await started(t,save=>{
    save.progression.firstSteps=steps(4);
    const base=structuredClone(save.creature);
    base.speciesId='species-036';
    base.nativeProfile.fields['000']=36;
    save.creature=base;
    save.raising.collection=[{
      instanceId:'inst-fuse-fodder',speciesId:'species-036',displayName:'Fodder',
      enclosedAt:'2026-09-05T10:00:00.000Z',originGateId:'gate-01',cageId:cages[0].cageId,
      nativeProfile:structuredClone(base.nativeProfile)
    }];
  });
  assert.deepEqual([app.getFirstSteps().id,app.getFirstSteps().met],['FUSE_ONE',false]);
  const res=app.fusePartners(app.getCreature().creatureId,['inst-fuse-fodder']);
  assert.equal(res.ok,true,res.reason);
  assert.deepEqual([app.getFirstSteps().id,app.getFirstSteps().count,app.getFirstSteps().met],['FUSE_ONE',1,true]);
  assert.equal(saved(storage).progression.firstSteps.counts.fuse,1);
  const receipt=app.claimFirstStep();
  assert.deepEqual([receipt.id,receipt.bits,[...receipt.unlocks],receipt.next.id],['FUSE_ONE',600,['LAND'],'TRAIN_THREE']);
});

test('the facts the later goals read come from the live game',async t=>{
  const {app}=await started(t,save=>{
    save.progression.firstSteps=steps(7,{story:1});
    save.progression.journey={version:1,campaign:{stars:{...zone(1),...zone(2,2)}}};
  });
  assert.deepEqual([app.getFirstSteps().id,app.getFirstSteps().count,app.getFirstSteps().met],['ZONE_ONE',6,true]);
  assert.deepEqual([...app.claimFirstStep().unlocks],['ARENA']);
  assert.deepEqual([app.getFirstSteps().id,app.getFirstSteps().met],['STORY_TWO',false]);
  app.noteStoryRead();
  assert.equal(app.getFirstSteps().met,true,'chapter 2 played to its end or skipped');
  assert.deepEqual([...app.claimFirstStep().unlocks],['TALENTS']);
  const tamer=app.getFirstSteps();
  assert.deepEqual([tamer.id,tamer.count,tamer.target,tamer.met],['TAMER_FIVE',app.getTamerTalentFrame().level,5,false]);
});

test('reaching the tamer level opens the second field only once the goal is claimed',async t=>{
  const {app}=await started(t,save=>{
    save.progression.firstSteps=steps(9);
    save.progression.tamerTalents={version:1,level:5,exp:0};
  });
  assert.equal(app.getTamerTalentFrame().level,5);
  const rankOne=app.getGates().filter(gate=>gate.unlockKind===1&&gate.unlockParameter===1);
  assert.ok(rankOne.length>0);
  assert.ok(rankOne.every(gate=>gate.state==='LOCKED'),'the rank allows them, the goal still holds them');
  const held=app.getGateAdmission(rankOne[0].gateId);
  assert.deepEqual([held.canConfigure,held.canEnter,held.reason,held.firstStepLock.id],[false,false,'GATE_LOCKED','TAMER_FIVE']);
  assert.deepEqual([...app.claimFirstStep().unlocks],['SKILL_CARDS','HUNT_MAP_2']);
  assert.ok(app.getGates().filter(gate=>gate.unlockKind===1&&gate.unlockParameter===1).every(gate=>gate.state==='AVAILABLE'));
  assert.equal(app.getGateAdmission(rankOne[0].gateId).canConfigure,true);
  assert.notEqual(app.learnTamerTalent('x').reason,'FIRST_STEP_LOCKED');
});

test('a finished line, old or new, hands the ranch over to the main-line compass',async t=>{
  for(const kept of [{version:1,index:11,counts:{}},steps(12)]){
    const {app}=await started(t,save=>{save.progression.firstSteps=kept;});
    assert.equal(app.getFirstSteps(),null);
    assert.equal(app.isFirstStepsCompleted(),true);
    assert.deepEqual(app.getFirstStepLocks(),[]);
  }
  const {app}=await started(t,save=>{save.progression.firstSteps=steps(11);});
  assert.equal(app.isFirstStepsCompleted(),false);
});

test('entering a title match counts toward the last goal, whatever the result',async t=>{
  const {app,storage}=await started(t,save=>{save.progression.firstSteps=steps(11);});
  assert.deepEqual([app.getFirstSteps().id,app.getFirstSteps().met],['TITLE_ENTRY',false]);
  // The catalog date of MATCH 00 (the fixture the economy tests use), and its fee.
  app.advanceClock({units:19*1440*400});app.creditBits(150);
  app.openBattle();
  const entered=await app.enterMatch({attemptId:'battle:1',recordIndex:0,mode:0,battleType:0});
  assert.equal(entered.ok,true,entered.reason);
  app.finishMatch({attemptId:'battle:1',ended:true,matchIndex:0,mode:0,battleType:0,outcomeEntries:[0]});
  assert.equal(app.getFirstSteps().met,true);
  app.returnToRaisingHome?.();
  app.save();
  assert.equal(saved(storage).progression.firstSteps.counts.title,1);
});

test('an older game, a retired chain and the friends playtest hold nothing shut',async t=>{
  const older=await started(t,save=>{delete save.progression.firstSteps;});
  assert.equal(older.app.getFirstSteps(),null);
  assert.deepEqual(older.app.getFirstStepLocks(),[]);
  assert.equal(older.app.getGates().filter(gate=>gate.state==='AVAILABLE').length,1,'rank still decides the fields');
  assert.deepEqual(older.app.claimFirstStep(),{ok:false,reason:'NOT_MET'});
  assert.equal(older.app.openShop(),CHAMPIONSHIP_SCREENS.SHOP);

  const retired=await started(t);
  assert.equal(retired.app.retireFirstSteps(),true);
  assert.equal(retired.app.getFirstSteps(),null);assert.deepEqual(retired.app.getFirstStepLocks(),[]);
  assert.equal(retired.app.retireFirstSteps(),true,'asking again changes nothing');
  retired.app.save();
  assert.equal('firstSteps' in saved(retired.storage).progression,false);
  assert.equal(retired.app.openSchedule(),CHAMPIONSHIP_SCREENS.SCHEDULE);

  const friends=await started(t,null,{friendsPlaytest:true});
  if(friends.app.isFriendsPlaytest?.()){
    assert.equal(friends.app.getFirstSteps().id,'STORY_ONE','the line still points the way');
    assert.deepEqual(friends.app.getFirstStepLocks(),[]);
    assert.equal(friends.app.openShop(),CHAMPIONSHIP_SCREENS.SHOP);
  }
});

test('nothing is claimed or counted while the guided session runs',async t=>{
  const {app}=open(t);
  await app.newGame({trainerName:'Test',eggName:'Egg'});app.offerInteractiveTutorial();await app.chooseInteractiveTutorial(true);
  assert.deepEqual(app.claimFirstStep(),{ok:false,reason:'UNAVAILABLE'});
  assert.equal(app.retireFirstSteps(),false);
  assert.deepEqual(app.getFirstStepLocks(),[],'the session has its own rules');
  assert.equal(FIRST_STEP_GOALS.length,12);
});

test('chapter 1 seen on this device but not in the save: the line that shows it as done can also be claimed',async t=>{
  const {app}=await started(t);
  const seen={chapter1Seen:true};
  assert.equal(app.getFirstSteps().met,false,'the save alone knows nothing of it');
  assert.equal(app.getFirstSteps(seen).met,true);
  assert.deepEqual(app.claimFirstStep(),{ok:false,reason:'NOT_MET'});
  const receipt=app.claimFirstStep(seen);
  assert.equal(receipt.ok,true);
  assert.equal(receipt.id,'STORY_ONE');
  assert.equal(app.getFirstSteps(seen).id,'FIRST_BATTLE');
  const main=fs.readFileSync('src/championship/app/main.js','utf8');
  assert.match(main,/app\.getFirstSteps\?\.\(\{ chapter1Seen: storyChapterOneSeen\(\) \}\)/);
  assert.match(main,/app\.claimFirstStep\?\.\(\{ chapter1Seen: storyChapterOneSeen\(\) \}\)/);
});
