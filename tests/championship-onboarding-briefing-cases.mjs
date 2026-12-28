// ONBOARDING_UNLOCK_BRIEFING_20261227, finished 2026-12-28: a game in progress keeps its place in the new goal
// order, and a briefing never outlives the screen it was claimed on.
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeFirstSteps,firstStepFrame,firstStepLock,claimFirstStep,recordFirstStep,FIRST_STEP_GOALS,FIRST_STEP_FEATURES} from '../src/championship/contracts/productFirstSteps.js';
import {createBriefingRun,showUnlockBriefing,showRookiePlaybook,liveUnlockBriefing,liveRookiePlaybook} from '../src/championship/app/ui/unlockBriefing.js';

// The chain that was live on 2026-12-27 and 12-28: what each goal paid for and opened.
const LIVE=[['STORY_ONE',['SHOP']],['FIRST_BATTLE',[]],['CATCH_TWO',['GACHA']],['TRAIN_THREE',['LAND']],['JOURNEY_1_3',['CAGE_LAYOUT']],['FUSE_ONE',[]],
  ['ZONE_ONE',['ARENA']],['STORY_TWO',['TALENTS']],['TAMER_FIVE',['SKILL_CARDS','HUNT_MAP_2']],['ZONE_TWO',['WORLD_MAP']],['TITLE_ENTRY',['CHAMPIONSHIP','SCHEDULE']]];
// The opening's order, live 2026-12-24 to 12-26: no fusion goal, and no fusion count in the slice.
const FIRST=[['STORY_ONE',[]],['FIRST_BATTLE',['SHOP']],['CATCH_TWO',['GACHA']],['JOURNEY_1_3',['CAGE_LAYOUT']],['TRAIN_THREE',['LAND']],
  ['ZONE_ONE',['ARENA']],['STORY_TWO',['TALENTS']],['TAMER_FIVE',['SKILL_CARDS','HUNT_MAP_2']],['ZONE_TWO',['WORLD_MAP']],['TITLE_ENTRY',['CHAMPIONSHIP','SCHEDULE']]];
const zone=n=>Object.fromEntries(Array.from({length:6},(_,i)=>[`${n}-${i+1}`,3]));
const ALL={chapter1Seen:true,chapter2Seen:true,storyRead:true,towerBest:1,tamerLevel:9,campaignStars:{...zone(1),...zone(2)}};
const DONE={catch:9,train:9,fuse:9,story:9,title:9};

test('from every step of the old order: nothing opened shuts, nothing paid is paid again, nothing is left out',()=>{
  for(let old=0;old<=LIVE.length;old++){
    const claimed=LIVE.slice(0,old).map(([id])=>id),open=LIVE.slice(0,old).flatMap(([,features])=>features);
    let state=normalizeFirstSteps({version:1,index:old,counts:DONE,cards:['GACHA'],hints:['NIGHT']});
    assert.equal(state.version,2);assert.deepEqual(state.cards,['GACHA']);assert.deepEqual(state.hints,['NIGHT']);
    assert.deepEqual(FIRST_STEP_FEATURES.filter(f=>!firstStepLock(state,f)),FIRST_STEP_FEATURES.filter(f=>open.includes(f)),`open after ${old}`);
    assert.deepEqual(normalizeFirstSteps(JSON.parse(JSON.stringify(state))),state,'a saved place reads back as it is');
    const paid=[],announced=[];
    for(let guard=0;firstStepFrame(state,ALL)&&guard<20;guard++){
      const frame=firstStepFrame(state,ALL),claim=claimFirstStep(state,ALL);
      assert.equal(claim.goal.id,frame.id);assert.deepEqual(claim.goal.unlocks,frame.unlocks);
      assert.equal(claim.index,frame.index);
      paid.push(claim.goal.id);announced.push(...claim.goal.unlocks);state=claim.state;
      state=recordFirstStep(state,'catch',1);
    }
    assert.equal(paid.some(id=>claimed.includes(id)),false,`paid twice after ${old}: ${paid}`);
    assert.equal(announced.some(f=>open.includes(f)),false,`opened twice after ${old}`);
    const skipped=FIRST_STEP_GOALS.map(g=>g.id).filter(id=>!paid.includes(id)&&!claimed.includes(id));
    assert.deepEqual(skipped,old>=3?['SYNC_TOWER_ONE']:[],'only the new tower goal is passed over, and only for a player already past its place');
    assert.equal(state.index,FIRST_STEP_GOALS.length);assert.equal(state.early,undefined);
    assert.deepEqual(FIRST_STEP_FEATURES.filter(f=>firstStepLock(state,f)),[]);
  }
});

test('a finished old line stays finished',()=>{
  assert.equal(firstStepFrame(normalizeFirstSteps({version:1,index:11,counts:{}}),null),null);
  assert.equal(firstStepFrame(normalizeFirstSteps({version:1,index:99,counts:{}}),null),null);
});

test('a save of the opening days keeps all it opened and is never paid twice',()=>{
  const {fuse,...counts}=DONE;
  for(let old=0;old<=FIRST.length;old++){
    const claimed=FIRST.slice(0,old).map(([id])=>id),open=FIRST.slice(0,old).flatMap(([,features])=>features);
    let state=normalizeFirstSteps({version:1,index:old,counts});
    for(const feature of open)assert.equal(firstStepLock(state,feature),null,`${feature} stays open after ${old}`);
    const paid=[];
    for(let guard=0;firstStepFrame(state,ALL)?.met&&guard<20;guard++){const claim=claimFirstStep(state,ALL);paid.push(claim.goal.id);state=recordFirstStep(claim.state,'fuse',1);}
    if(old<3)state=recordFirstStep(state,'fuse',1);
    for(let guard=0;firstStepFrame(state,ALL)?.met&&guard<20;guard++){const claim=claimFirstStep(state,ALL);paid.push(claim.goal.id);state=claim.state;}
    assert.equal(paid.some(id=>claimed.includes(id)),false,`paid twice after ${old}: ${paid}`);
    assert.deepEqual([firstStepFrame(state,ALL)?.id??null,old===3],[old===3?'FUSE_ONE':null,old===3],`the line ends after ${old}`);
  }
});

function clock(){
  let now=0,serial=0;const due=new Map();
  return {later:(run,ms)=>{due.set(++serial,{at:now+ms,run});return serial;},forget:id=>due.delete(id),size:()=>due.size,
    tick(ms){const end=now+ms;for(;;){const next=[...due].filter(([,d])=>d.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;due.delete(next[0]);now=next[1].at;next[1].run();}now=end;}};
}

test('a briefing waits for the card, and leaving the screen or the game ends whatever is pending',()=>{
  const time=clock(),shown=[];let screen='RANCH',blocked=false,cards=0,gone=0;
  const run=createBriefingRun({screen:()=>screen,blocked:()=>blocked,show:o=>shown.push(o.id),later:time.later,forget:time.forget});
  const playCard=landed=>{cards++;time.later(landed,500);return {dispose(){gone++;landed();}};};
  run.claim({unlocks:['SHOP'],briefId:'SHOP',playCard});
  time.tick(700);assert.equal(cards,1);assert.deepEqual(shown,[]);
  time.tick(2000);assert.deepEqual(shown,['SHOP']);
  // Reduced motion: the icons are home at once, and the briefing still waits until the card has gone.
  const still={element:{isConnected:true},dispose(){}};
  run.claim({unlocks:['LAND'],briefId:'JOURNEY',playCard:landed=>{landed();return still;}});
  time.tick(2500);assert.deepEqual(shown,['SHOP']);still.element.isConnected=false;time.tick(200);assert.deepEqual(shown.splice(1),['JOURNEY']);
  // Left before the card has landed: the card goes, and its landing asks for nothing.
  run.claim({unlocks:['GACHA'],briefId:'GACHA',playCard});time.tick(700);
  screen='SHOP';run.moved();assert.equal(gone>=1,true);time.tick(9000);assert.deepEqual(shown,['SHOP']);
  // Back to the title while it waits.
  screen='RANCH';run.claim({briefId:'FUSION'});run.drop();assert.equal(time.size(),0);time.tick(9000);assert.deepEqual(shown,['SHOP']);
  // A publication without a move changes nothing; another layer only delays it.
  run.claim({briefId:'FUSION'});run.moved();blocked=true;time.tick(4000);assert.deepEqual(shown,['SHOP']);
  blocked=false;time.tick(2000);assert.deepEqual(shown,['SHOP','FUSION']);
});

class Node_{
  constructor(tag,doc){Object.assign(this,{tagName:tag.toUpperCase(),ownerDocument:doc,children:[],parentNode:null,dataset:{},attributes:{},style:{},className:'',textContent:'',hidden:false,on:{}});}
  get classList(){return {add:(...c)=>{this.className+=' '+c.join(' ');}};}
  append(...nodes){for(const n of nodes)if(n&&typeof n==='object'){n.parentNode=this;this.children.push(n);}}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}}
  get isConnected(){let n=this;while(n.parentNode)n=n.parentNode;return n===this.ownerDocument.body;}
  setAttribute(k,v){this.attributes[k]=String(v);}
  addEventListener(type,fn){(this.on[type]??=[]).push(fn);}
  click(){for(const fn of this.on.click??[])fn({target:this});}
  focus(){this.ownerDocument.activeElement=this;}
  dispatchEvent(){return true;}
  all(){return this.children.flatMap(c=>[c,...(c.all?.()??[])]);}
  contains(n){return n===this||this.all().includes(n);}
  querySelectorAll(){return this.all().filter(n=>n.tagName==='BUTTON');}
  one(cls){return this.all().find(n=>String(n.className).split(' ').includes(cls))??null;}
}
function page(){
  const keys=new Set(),doc={activeElement:null,createElement:t=>new Node_(t,doc),createTextNode:s=>({textContent:s}),
    defaultView:{addEventListener:(type,fn)=>type==='keydown'&&keys.add(fn),removeEventListener:(type,fn)=>keys.delete(fn),requestAnimationFrame:fn=>fn()}};
  doc.body=doc.createElement('body');
  const press=(key,shiftKey=false)=>{const e={key,shiftKey,prevented:false,stopped:false,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}};
    for(const fn of [...keys]){if(e.stopped)break;fn(e);}return e;};
  return {doc,press,keys};
}

test('the keyboard stays in the playbook and in a card without a second key',()=>{
  const {doc,press,keys}=page(),under=doc.createElement('button');doc.body.append(under);under.focus();
  const book=showRookiePlaybook({doc,getFeatureLock:f=>f==='ARENA'?{feature:'ARENA',id:'ZONE_ONE',index:7}:null});
  const inside=()=>book.element.contains(doc.activeElement);
  assert.ok(inside());
  assert.equal(press('Tab',true).prevented,true);assert.ok(inside(),'Shift+Tab from the first key goes to the last');
  for(let i=0;i<30;i++){press('Tab');assert.ok(inside());}
  under.focus();assert.equal(press('Enter').prevented,true,'a key under the playbook cannot be pressed');
  press('Tab');assert.ok(inside());
  // A locked preview has one key; the playbook under it stays quiet.
  book.element.all().find(n=>n.dataset.briefId==='ARENA').click();
  const card=liveUnlockBriefing();assert.equal(card.element.querySelectorAll('button').length,1);
  press('Tab',true);assert.ok(card.element.contains(doc.activeElement));press('Tab');assert.ok(card.element.contains(doc.activeElement));
  press('Escape');assert.equal(liveUnlockBriefing(),null);assert.equal(liveRookiePlaybook(),book,'Escape closes one layer');
  press('Escape');assert.equal(liveRookiePlaybook(),null);assert.equal(keys.size,0,'no key listener is left');
});

test('leaving the screen closes an open briefing and an open playbook',()=>{
  const {doc,keys}=page();let screen='HELP';
  const run=createBriefingRun({screen:()=>screen});
  run.playbook({doc});showUnlockBriefing({id:'SHOP',doc,replay:true,onGo(){}});
  screen='RANCH';run.moved();
  assert.equal(liveRookiePlaybook(),null);assert.equal(liveUnlockBriefing(),null);assert.equal(doc.body.children.length,0);assert.equal(keys.size,0);
});
