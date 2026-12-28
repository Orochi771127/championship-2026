// FIRST_STEPS_20261211: the new player's goal line (contracts/productFirstSteps.js) and how the application
// keeps it: only a game a player started carries it, it survives the guided session and a reload, a catch
// counts whichever goal is showing, and an older save shows nothing.
// GOAL_CHAIN_20261211: a goal that is met waits for its claim; the claim pays Bits and opens what it holds.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createFirstSteps,normalizeFirstSteps,recordFirstStep,claimFirstStep,firstStepFrame,eggStepFrame,EGG_TAPS,firstStepLock,firstStepLocks,FIRST_STEP_GOALS,FIRST_STEP_FEATURES} from '../src/championship/contracts/productFirstSteps.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {UNLOCK_BRIEFING_IDS,UNLOCK_BRIEFINGS,CORE_LOOP_NODES,briefingForGoalClaim} from '../src/championship/app/ui/unlockBriefingData.js';
import {showUnlockBriefing,liveUnlockBriefing,showRookiePlaybook,liveRookiePlaybook} from '../src/championship/app/ui/unlockBriefing.js';
import {uiText} from '../src/championship/text/uiText.js';
import {setLocale} from '../src/championship/text/locale.js';

const KEY='championshipModernSave:v1';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
function fixture(t,storage=null){
  const data=new Map();storage??={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const app=createChampionshipStandaloneApp({storage,locks:null,catalog:read('src/data/championship/catalogs/creature-species.r1.json'),
    cages:read('docs/contracts/championship/raising-home-presentation.v1.json').cages,rngClock:()=>({hour:1,minute:2,second:3})});
  t.after(()=>app.dispose());return {app,storage};
}
const saved=storage=>JSON.parse(storage.getItem(KEY));

const ZERO={catch:0,train:0,fuse:0,story:0,title:0};
const TOTAL=FIRST_STEP_GOALS.length;
const frameOf=(index,extra)=>({index,total:TOTAL,id:FIRST_STEP_GOALS[index].id,go:FIRST_STEP_GOALS[index].go,count:0,target:FIRST_STEP_GOALS[index].target,
  met:false,bits:FIRST_STEP_GOALS[index].bits,unlocks:FIRST_STEP_GOALS[index].unlocks,...extra});
const zone=(n,stages=6)=>Object.fromEntries(Array.from({length:stages},(_,i)=>[`${n}-${i+1}`,1]));

test('a new line starts on story chapter 1 before 1-1; a goal that is met waits for its claim',()=>{
  const fresh=createFirstSteps();
  assert.deepEqual(fresh,{version:2,index:0,counts:ZERO});
  assert.deepEqual(firstStepFrame(fresh,null),frameOf(0));
  assert.equal(claimFirstStep(fresh,{campaignStars:{}}),null,'nothing met: nothing to claim');
  const readCh1={chapter1Seen:true};
  assert.deepEqual(firstStepFrame(fresh,readCh1),frameOf(0,{count:1,met:true}),'met, and still the goal in play');
  const claim=claimFirstStep(fresh,readCh1);
  assert.equal(claim.goal.id,'STORY_ONE');assert.equal(claim.goal.bits,300);
  assert.deepEqual(claim.state,{version:2,index:1,counts:ZERO});
  assert.equal(firstStepFrame(claim.state,readCh1).id,'FIRST_BATTLE');
  // A lost first battle (no star) is not a win.
  assert.equal(firstStepFrame(claim.state,{campaignStars:{'1-1':0}}).met,false);
});

test('counts run whichever goal is showing, so nothing done early is asked for twice',()=>{
  let state=createFirstSteps();
  state=recordFirstStep(state,'catch',1);
  assert.equal(firstStepFrame(state,null).id,'STORY_ONE','still on story chapter 1');
  state=recordFirstStep(recordFirstStep(recordFirstStep(state,'catch',3),'train',5),'fuse',2);
  const won={chapter1Seen:true,campaignStars:zone(1,3),towerBest:1};
  state=claimFirstStep(state,won).state;                       // STORY_ONE
  state=claimFirstStep(state,won).state;                       // FIRST_BATTLE (1-1)
  assert.deepEqual(firstStepFrame(state,won),frameOf(2,{count:1,met:true}),'sync tower 1F is already met');
  state=claimFirstStep(state,won).state;                       // SYNC_TOWER_ONE
  assert.deepEqual(firstStepFrame(state,won),frameOf(3,{count:2,met:true}),'the earlier catches are already counted, up to the target');
  state=claimFirstStep(state,won).state;                       // CATCH_TWO
  assert.deepEqual(firstStepFrame(state,won),frameOf(4,{count:1,met:true}),'and so is partner fusion right after catching');
  state=claimFirstStep(state,won).state;                       // FUSE_ONE
  assert.deepEqual(firstStepFrame(state,won),frameOf(5,{count:3,met:true}),'and so is training before 1-3');
  state=claimFirstStep(state,won).state;                       // TRAIN_THREE
  assert.deepEqual(firstStepFrame(state,won),frameOf(6,{count:1,met:true}),'JOURNEY_1_3 was already cleared');
});

test('the whole chain: each claim pays once and opens exactly what its goal holds',()=>{
  assert.deepEqual(FIRST_STEP_GOALS.map(goal=>goal.id),['STORY_ONE','FIRST_BATTLE','SYNC_TOWER_ONE','CATCH_TWO','FUSE_ONE','TRAIN_THREE','JOURNEY_1_3','ZONE_ONE','STORY_TWO','TAMER_FIVE','ZONE_TWO','TITLE_ENTRY']);
  // Every lockable mode has exactly one goal, and every goal pays positive Bits. STORY is open from start.
  assert.deepEqual([...FIRST_STEP_GOALS.flatMap(goal=>goal.unlocks)].sort(),[...FIRST_STEP_FEATURES].sort());
  assert.ok(FIRST_STEP_GOALS.every(goal=>Number.isSafeInteger(goal.bits)&&goal.bits>0));
  let state=createFirstSteps();
  assert.deepEqual(firstStepLocks(state).map(lock=>lock.feature),FIRST_STEP_FEATURES,'a new game starts with every one of them shut');
  assert.deepEqual(firstStepLock(state,'SHOP'),{feature:'SHOP',id:'STORY_ONE',index:0});
  assert.equal(firstStepLock(state,'JOURNEY'),null,'a mode no goal holds is open');
  assert.equal(firstStepLock(state,'STORY'),null,'story & star map are open from the start');
  const steps=[
    [{chapter1Seen:true},null,['SHOP']],
    [{campaignStars:{'1-1':1}},null,[]],
    [{towerBest:1},null,[]],
    [null,s=>recordFirstStep(s,'catch',2),['GACHA']],
    [null,s=>recordFirstStep(s,'fuse',1),['LAND']],
    [null,s=>recordFirstStep(s,'train',3),[]],
    [{campaignStars:zone(1,3)},null,['CAGE_LAYOUT']],
    [{campaignStars:zone(1)},null,['ARENA']],
    [{chapter2Seen:true},null,['TALENTS']],
    [{tamerLevel:5},null,['SKILL_CARDS','HUNT_MAP_2']],
    [{campaignStars:zone(2)},null,['WORLD_MAP']],
    [null,s=>recordFirstStep(s,'title',1),['CHAMPIONSHIP','SCHEDULE']]
  ];
  let paid=0;const open=[];
  for(const [facts,act,unlocks] of steps){
    assert.equal(claimFirstStep(state,null),null,`${firstStepFrame(state,null).id} is not met by itself`);
    if(act)state=act(state);
    const before=firstStepLocks(state).length;
    const claim=claimFirstStep(state,facts);
    assert.deepEqual([...claim.goal.unlocks],unlocks,claim.goal.id);
    state=claim.state;paid+=claim.goal.bits;open.push(...unlocks);
    assert.equal(firstStepLocks(state).length,before-unlocks.length);
    for(const feature of open)assert.equal(firstStepLock(state,feature),null,`${feature} stays open`);
    assert.equal(claimFirstStep(state,facts)?.goal.id===claim.goal.id,false,'a goal is never claimed twice');
  }
  assert.equal(firstStepFrame(state,null),null,'every goal claimed: the line is gone');
  assert.deepEqual(firstStepLocks(state),[]);
  assert.equal(paid,FIRST_STEP_GOALS.reduce((sum,goal)=>sum+goal.bits,0));
  assert.equal(state.index,TOTAL);
});

test('the story goals read chapters ended in this game or sealed before; a zone needs all six stages',()=>{
  const at=index=>({version:2,index,counts:ZERO});
  assert.equal(firstStepFrame(at(0),null).met,false);
  assert.equal(firstStepFrame(at(0),{storyRead:true}).met,true);
  assert.equal(firstStepFrame(recordFirstStep(at(0),'story',1),null).met,true);
  assert.equal(firstStepFrame(at(8),null).met,false);
  assert.equal(firstStepFrame(at(8),{chapter2Seen:true}).met,true);
  assert.equal(firstStepFrame(recordFirstStep(at(8),'story',2),null).met,true);
  assert.deepEqual([firstStepFrame(at(7),{campaignStars:zone(1,5)}).count,firstStepFrame(at(7),{campaignStars:zone(1,5)}).met],[5,false]);
  assert.equal(firstStepFrame(at(7),{campaignStars:{...zone(1,5),'1-6':0,'2-1':3}}).count,5,'a lost boss and another zone add nothing');
  assert.deepEqual([firstStepFrame(at(9),{tamerLevel:3}).count,firstStepFrame(at(9),{tamerLevel:9}).count],[3,5]);
});

test('an absent slice is an older game: nothing is shown, counted, locked or invented',()=>{
  assert.equal(firstStepFrame(null,{campaignStars:{'1-1':3}}),null);
  assert.equal(recordFirstStep(null,'catch',1),null);
  assert.equal(claimFirstStep(null,{campaignStars:{'1-1':3}}),null);
  assert.deepEqual(firstStepLocks(null),[]);
  for(const feature of FIRST_STEP_FEATURES)assert.equal(firstStepLock(null,feature),null);
  for(const bad of [undefined,null,[],'x',{},{version:3,index:0},{version:2,index:-1},{version:2,index:1.5},{version:2}])
    assert.equal(normalizeFirstSteps(bad),null,JSON.stringify(bad));
  assert.deepEqual(normalizeFirstSteps({version:2,index:99,counts:{catch:-3,other:7}}),{version:2,index:TOTAL,counts:ZERO});
  assert.deepEqual(normalizeFirstSteps({version:2,index:1,counts:{catch:1e12,train:2}}).counts,{...ZERO,catch:9999,train:2});
  // A slice from the first batch (one count) reads on with the new counts at zero.
  assert.deepEqual(normalizeFirstSteps({version:2,index:1,counts:{catch:1}}),{version:2,index:1,counts:{...ZERO,catch:1}});
  const state=createFirstSteps();
  assert.equal(recordFirstStep(state,'battle',1),state,'an unknown kind changes nothing');
  assert.equal(recordFirstStep(state,'catch',0),state);
});

test('only a game a player started carries the line; it waits out the guided session and survives a reload',async t=>{
  const {app,storage}=fixture(t);
  await app.newGame({trainerName:'Test',eggName:'Egg'});app.save();
  assert.deepEqual(saved(storage).progression.firstSteps,{version:2,index:0,counts:ZERO});
  assert.equal(app.getFirstSteps().id,'STORY_ONE','before the guide is offered the ranch may show it');
  app.offerInteractiveTutorial();
  assert.equal(app.getFirstSteps(),null,'the invitation is up');
  await app.chooseInteractiveTutorial(true);
  assert.equal(app.getFirstSteps(),null,'the guided session is on');
  assert.deepEqual(saved(storage).progression.firstSteps,{version:2,index:0,counts:ZERO},'the session keeps the slice');
  await app.exitInteractiveTutorial(app.getInteractiveTutorial().checkpoint);
  assert.deepEqual(app.getFirstSteps(),frameOf(0));
  assert.deepEqual(saved(storage).progression.firstSteps,{version:2,index:0,counts:ZERO});
  await app.dispose();
  const again=fixture(t,storage).app;await again.continueGame();
  assert.equal(again.getFirstSteps().id,'STORY_ONE');
});

test('declining the guide still shows the line; a bare harness game and an older save show none',async t=>{
  const declined=fixture(t);
  await declined.app.newGame({trainerName:'Test',eggName:'Egg'});declined.app.offerInteractiveTutorial();
  await declined.app.chooseInteractiveTutorial(false);
  assert.equal(declined.app.getFirstSteps().id,'STORY_ONE');
  const bare=fixture(t);await bare.app.newGame();bare.app.save();
  assert.equal(bare.app.getFirstSteps(),null);assert.equal('firstSteps' in saved(bare.storage).progression,false);
  // An older save: the same game with the slice taken out.
  const older=saved(declined.storage);delete older.progression.firstSteps;
  await declined.app.dispose();declined.storage.setItem(KEY,JSON.stringify(older));
  const next=fixture(t,declined.storage).app;await next.continueGame();
  assert.equal(next.getFirstSteps(),null);next.save();
  assert.equal('firstSteps' in saved(declined.storage).progression,false,'an older game never grows a line');
});

test('the guided session hands over what was done exactly once',async t=>{
  const {app}=fixture(t);
  await app.newGame({trainerName:'Test',eggName:'Egg'});app.offerInteractiveTutorial();await app.chooseInteractiveTutorial(true);
  assert.equal(app.consumeTutorialGraduation(),null);
  for(let i=0;i<2;i++)app.acknowledgeInteractiveTutorial(app.getInteractiveTutorial().checkpoint);
  for(let i=0;i<10&&app.getInteractiveTutorial().checkpoint.stage==='raising-hatch';i++)app.advanceRaisingPresentation({frames:60});
  assert.equal(app.getInteractiveTutorial().checkpoint.stage,'raising-hatched');
  await app.exitInteractiveTutorial(app.getInteractiveTutorial().checkpoint);
  const notice=app.consumeTutorialGraduation();
  assert.deepEqual({hatched:notice.hatched,fed:notice.fed,trained:notice.trained,caught:notice.caught,completed:notice.completed,caughtSpeciesId:notice.caughtSpeciesId},
    {hatched:true,fed:false,trained:false,caught:false,completed:false,caughtSpeciesId:null});
  assert.equal(notice.ownSpeciesId,app.getCreature().speciesId);
  assert.equal(app.consumeTutorialGraduation(),null,'read once');
});

// FIRST_EGG_20261222: a player who skips the guided session starts with an egg and nothing in hand.
test('while every partner is an egg the line asks for the egg: all eight eggs, derived and never saved',()=>{
  const state=createFirstSteps(),open=firstStepFrame(state,null);
  for(let speciesIndex=0;speciesIndex<8;speciesIndex+=1)for(let eggTouches=0;eggTouches<=2;eggTouches+=1){
    const frame=eggStepFrame(open,[{speciesIndex,eggTouches,eggPhase:0}]);
    assert.deepEqual({id:frame.id,go:frame.go,count:frame.count,target:frame.target,met:frame.met,bits:frame.bits,index:frame.index},
      {id:'HATCH_EGG',go:'EGG',count:eggTouches,target:EGG_TAPS,met:false,bits:0,index:0},`egg ${speciesIndex}, ${eggTouches} taps`);
  }
  assert.equal(eggStepFrame(open,[{speciesIndex:3,eggTouches:0,eggPhase:1}]).count,EGG_TAPS,'hatching by itself reads as done');
  assert.deepEqual(state,createFirstSteps(),'the saved line is untouched');
  // Hatched, or somebody else has: the ordinary goal. A ranch that is not read yet changes nothing either.
  assert.equal('label' in eggStepFrame({...open,label:'Ch. 3'},[{speciesIndex:3,eggTouches:0,eggPhase:0}]),false,'the egg keeps its own words, not the main line\'s');
  assert.equal(eggStepFrame(open,[{speciesIndex:14}]),open);
  assert.equal(eggStepFrame(open,[{speciesIndex:2,eggTouches:0},{speciesIndex:40}]),open);
  assert.equal(eggStepFrame(open,[]),open);assert.equal(eggStepFrame(open,[{creatureId:'x'}]),open);
  assert.equal(eggStepFrame(null,[{speciesIndex:0}]),null);
  const met=firstStepFrame(state,{chapter1Seen:true});
  assert.equal(eggStepFrame(met,[{speciesIndex:0,eggTouches:0}]),met,'a reward that waits is never hidden by an egg');
});

test('with no tool in hand a tap on an egg counts, and its card does not cover the count',()=>{
  const field=fs.readFileSync(new URL('../src/championship/presentation/intRh2/createRaisingFieldPixiPresentation.js',import.meta.url),'utf8');
  assert.match(field,/completed\.tool === "hand" \? Number\.isInteger\(nativeFrame\) && nativeFrame-completed\.nativeFrame < 10\s*: !completed\.tool && completed\.freePlay\)/);
  assert.match(field,/const freePlay = frame => !frame\?\.tutorial \|\| frame\.tutorial\.finished === true;/,'a declined session leaves a finished record behind');
  assert.match(field,/if \(getSelectedTool\(\) \|\| !freePlay\(source\.getFrame\(\)\) \|\| !isHatchGoal\(\)\) source\.intents\.selectCreature\(creatureId\);/,'only while the goal is the egg: a later egg opens its card');
  const view=fs.readFileSync(new URL('../src/championship/app/raisingHomeP1RView.js',import.meta.url),'utf8');
  assert.match(view,/const goalNow = \(\) => typeof getFirstStep === "function" \? eggStepFrame\(getFirstStep\(\), ranchActors\(\)\) : null;/);
  assert.match(view,/getGoal: goalNow,/);assert.match(view,/isHatchGoal:\(\)=>goalNow\(\)\?\.id==='HATCH_EGG'/,'the field asks the same goal the line shows');
  assert.match(view,/goal\.go === "EGG"\) field\.focusResident/,'the key looks at the egg');
});

test('3-second unlock briefings cover all 10 systems, valid assets, goal mappings, and 5 locales',t=>{
  t.after(()=>setLocale('zh-Hant'));
  assert.equal(UNLOCK_BRIEFING_IDS.length,10);
  assert.equal(CORE_LOOP_NODES.length,4);
  assert.equal(briefingForGoalClaim('STORY_ONE',['SHOP']),'SHOP');
  assert.equal(briefingForGoalClaim('FIRST_BATTLE',[]),'SYNC_TOWER');
  assert.equal(briefingForGoalClaim('CATCH_TWO',['GACHA']),'GACHA');
  assert.equal(briefingForGoalClaim('FUSE_ONE',['LAND']),'FUSION');
  assert.equal(briefingForGoalClaim('ZONE_ONE',['ARENA']),'ARENA');
  assert.equal(briefingForGoalClaim('ZONE_TWO',['WORLD_MAP']),'WORLD_MAP');
  assert.equal(briefingForGoalClaim('TITLE_ENTRY',['CHAMPIONSHIP','SCHEDULE']),'CHAMPIONSHIP');

  const keys=[
    'FIRST_STEPS_SYNC_TOWER_ONE','FIRST_STEPS_NEED_SYNC_TOWER_ONE','FIRST_STEPS_STEP_TAG','FIRST_STEPS_GUIDE_BTN','FIRST_STEPS_GUIDE_LABEL',
    'BRIEF_AICHAN_NAME','BRIEF_KICKER_GUIDE','BRIEF_KICKER_PREVIEW','BRIEF_SEC_WHAT','BRIEF_SEC_HOW','BRIEF_SEC_REWARD','BRIEF_BTN_GOT_IT',
    'PLAYBOOK_TITLE','PLAYBOOK_SUB','PLAYBOOK_HELP_BTN','PLAYBOOK_HELP_SUB','PLAYBOOK_LOOP_TITLE','PLAYBOOK_LOOP_HINT','PLAYBOOK_VIEW_BRIEF',
    'PLAYBOOK_DUET_TITLE','PLAYBOOK_DUET_STATUS','PLAYBOOK_DUET_HINT','PLAYBOOK_TRACK_LV_TITLE','PLAYBOOK_TRACK_LV_DESC','PLAYBOOK_TRACK_LV_BTN',
    'PLAYBOOK_TRACK_STAR_TITLE','PLAYBOOK_TRACK_STAR_DESC','PLAYBOOK_TRACK_STAR_BTN','PLAYBOOK_ENCY_TITLE','PLAYBOOK_ENCY_COUNT','PLAYBOOK_CARD_REPLAY','PLAYBOOK_CARD_PREVIEW'
  ];
  for(const node of CORE_LOOP_NODES){
    const u=node.id.toUpperCase();
    keys.push(`PLAYBOOK_NODE_${u}_TITLE`,`PLAYBOOK_NODE_${u}_SUB`,`PLAYBOOK_NODE_${u}_DESC`);
  }
  for(const id of UNLOCK_BRIEFING_IDS){
    const spec=UNLOCK_BRIEFINGS[id];
    assert.ok(spec&&spec.steps.length===3&&spec.rewards.length===3,id);
    assert.ok(fs.existsSync(spec.icon),`${id} icon exists: ${spec.icon}`);
    if(spec.shot)assert.ok(fs.existsSync(spec.shot),`${id} shot exists: ${spec.shot}`);
    for(const st of spec.steps)assert.ok(fs.existsSync(st.icon),`${id} step icon exists: ${st.icon}`);
    for(const rw of spec.rewards)assert.ok(fs.existsSync(rw.icon),`${id} reward icon exists: ${rw.icon}`);
    keys.push(`BRIEF_${id}_SHORT`,`BRIEF_${id}_KICKER`,`BRIEF_${id}_NAME`,`BRIEF_${id}_SUB`,`BRIEF_${id}_QUOTE`,`BRIEF_${id}_WHAT`,
      `BRIEF_${id}_STEP_1`,`BRIEF_${id}_STEP_2`,`BRIEF_${id}_STEP_3`,`BRIEF_${id}_DEMO_MAIN`,`BRIEF_${id}_DEMO_NOTE`,
      `BRIEF_${id}_REW_1`,`BRIEF_${id}_REW_2`,`BRIEF_${id}_REW_3`,`BRIEF_${id}_GO`);
    if(spec.demoKind==='level'||spec.demoKind==='star')keys.push(`BRIEF_${id}_DEMO_UP`);
  }
  setLocale('zh-Hant');
  for(const key of keys){
    const val=uiText(key,{n:3,total:12,name:'小火角獸',lv:8,cap:10,stars:1,open:6});
    assert.ok(val&&val!==key,`zh-Hant missing ${key}`);
    assert.doesNotMatch(val,/夥伴/,`zh-Hant ${key} must say 拍檔`);
  }
  for(const loc of ['en','ja','th','vi']){
    setLocale(loc);
    for(const key of keys){
      const val=uiText(key,{n:3,total:12,name:'Test',lv:8,cap:10,stars:1,open:6});
      assert.ok(val&&val!==key,`${loc} missing ${key}`);
      if(loc==='vi')assert.doesNotMatch(val,/\bBits\b/,`vi ${key} must use Bit`);
    }
  }
});

test('showUnlockBriefing and showRookiePlaybook mount, navigate, and clean up safely',()=>{
  class StubNode{
    constructor(tag,doc){this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.parentNode=null;this.dataset={};this.attributes={};this.style={};this.className='';this.textContent='';this.hidden=false;this.listeners=new Map();}
    get classList(){return {add:(...c)=>{this.className=[...new Set([...this.className.split(' ').filter(Boolean),...c])].join(' ');}};}
    append(...nodes){for(const n of nodes){if(n&&typeof n==='object'){n.parentNode=this;this.children.push(n);}}}
    remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}}
    get isConnected(){let n=this;while(n.parentNode)n=n.parentNode;return n===this.ownerDocument.body;}
    setAttribute(k,v){this.attributes[k]=String(v);}
    addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
    click(){for(const fn of [...(this.listeners.get('click')??[])])fn({target:this});}
    focus(){this.ownerDocument.activeElement=this;}
    dispatchEvent(){return true;}
    all(){return this.children.flatMap(c=>[c,...(c.all?.()??[])]);}
    one(cls){return this.all().find(n=>String(n.className).split(' ').includes(cls))??null;}
  }
  const doc={activeElement:null,createElement:t=>new StubNode(t,doc),createTextNode:s=>({nodeType:3,textContent:s}),defaultView:{addEventListener(){},removeEventListener(){},requestAnimationFrame:fn=>fn()}};
  doc.body=doc.createElement('body');
  const went=[];
  const br=showUnlockBriefing({id:'SYNC_TOWER',doc,onGo:id=>went.push(id)});
  assert.equal(liveUnlockBriefing(),br);
  assert.equal(br.element.dataset.briefing,'SYNC_TOWER');
  br.element.one('cm-briefing__go').click();
  assert.deepEqual(went,['SYNC_TOWER']);
  assert.equal(liveUnlockBriefing(),null);

  const pb=showRookiePlaybook({doc,getPartnerSummary:()=>({name:'小火角獸',level:10,cap:10,stars:1}),getFeatureLock:f=>f==='ARENA'?{feature:'ARENA',id:'ZONE_ONE',index:7}:null,onGo:id=>went.push(id)});
  assert.equal(liveRookiePlaybook(),pb);
  assert.equal(pb.element.all().filter(n=>String(n.className).split(' ').includes('cm-playbook__card')).length,10);
  pb.element.one('cm-playbook__x').click();
  assert.equal(liveRookiePlaybook(),null);
});
