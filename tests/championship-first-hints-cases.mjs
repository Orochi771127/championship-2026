// FIRST_HINTS_20261212 (plan 「新手引導重整規劃」, batch 4: 「每個觸發時亮起對應工具，並給一行提示。」
// 「完成標準：每個觸發點各有一個單元測試」): each first-time hint is owed when its thing happens, once, and
// only in a new player's game. One test per trigger, then the hint on the page and the wiring.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FIRST_HINTS,FIRST_HINT_IDS,FIRST_HINT_FOOD_FRESHNESS,FIRST_STEP_GOALS,createFirstSteps,normalizeFirstSteps,firstHintDue,
  markFirstHintShown,markModeCardsShown} from '../src/championship/contracts/productFirstSteps.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_SCREENS} from '../src/championship/app/championshipScreenStack.js';
import {TOOLBAR_TOOLS,TOOLBAR_MENUS} from '../src/championship/app/championshipToolbar.js';
import {HUNT_DOCK_TOOL_TAGS} from '../src/championship/app/huntTacticalDock.js';
import {showFirstHint,liveFirstHint,FIRST_HINT_HOLD_MS,FIRST_HINT_QUIET_HOLD_MS} from '../src/championship/app/ui/firstHint.js';
import {uiText} from '../src/championship/text/uiText.js';
import {setLocale} from '../src/championship/text/locale.js';

const KEY='championshipModernSave:v1';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const source=p=>fs.readFileSync(p,'utf8');
const catalog=read('src/data/championship/catalogs/creature-species.r1.json');
const cages=read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
// A local time of day on a fixed local date, whatever the machine's time zone.
const at=(hour,minute=0)=>new Date(2026,10,2,hour,minute,0).getTime();
function open(t,storage,options={}){
  const app=createChampionshipStandaloneApp({storage,locks:null,catalog,cages,rngClock:()=>({hour:1,minute:2,second:3}),
    now:()=>'2026-09-05T10:00:00.000Z',huntHerds:false,...options});
  t.after(()=>app.dispose());return app;
}
const saved=storage=>JSON.parse(storage.getItem(KEY));
/**
 * A game a new player started (the guide declined) whose egg has hatched, reloaded with `edit` applied to its
 * save (`edit` is also given the definition index of a cage on the ranch). `options` go to both applications;
 * `later` only to the reloaded one (a later hour, say).
 */
async function started(t,edit=null,options={},later={}){
  const storage=memory(),first=open(t,storage,options);
  await first.newGame({trainerName:'Test',eggName:'Egg'});first.offerInteractiveTutorial();await first.chooseInteractiveTutorial(false);
  const id=first.getRaisingInstances()[0].instanceId;
  for(let i=0;i<4;i++){first.touchRaisingEgg(id);first.advanceNaturalClock({frames:1});}
  for(let i=0;i<4;i++)first.advanceNaturalClock({frames:120});
  first.save();
  const text=saved(storage);assert.ok(text.creature.nativeProfile.fields['000']>=8,'the egg has hatched');
  const cage=first.getRaisingActorFrame(id).cageDefinitionIndex;assert.ok(Number.isInteger(cage),'the partner stands in a cage');
  edit?.(text,cage);await first.dispose();storage.setItem(KEY,JSON.stringify(text));
  const app=open(t,storage,{...options,...later});await app.continueGame();
  return {app,storage,id};
}
/** The hint is owed with this light, shown once, kept by the save, and not owed again after a reload. */
async function once(t,{app,storage},id,light,options={}){
  const hint=app.getFirstHint();
  assert.deepEqual([hint?.id,hint?.where,hint?.text],[id,FIRST_HINTS.find(one=>one.id===id).where,`FIRST_HINT_${id}`]);
  assert.deepEqual(hint.light,light);
  assert.equal(app.markFirstHintShown(id),true,'the first showing is recorded');
  assert.equal(app.markFirstHintShown(id),false,'and only the first');
  assert.notEqual(app.getFirstHint()?.id,id,'it is not owed twice');
  app.save();assert.ok(saved(storage).progression.firstSteps.hints.includes(id),'the save keeps it');
  await app.dispose();const again=open(t,storage,options);await again.continueGame();
  assert.notEqual(again.getFirstHint()?.id,id,'nor after the game is loaded again');
  return again;
}
const REAL={clockPolicy:'REALTIME_V1'};

test('the slice: ten hints in a fixed order, each owed once where it belongs, kept beside the cards, and none for an older game',()=>{
  assert.deepEqual(FIRST_HINT_IDS,['COLLAPSED','ILLNESS','INJURY','WASTE','FOOD_OLD','NIGHT','TALENT_POINT','GROWTH','HUNT_BAIT','HUNT_SLEEP_SHOT']);
  // The plan's triggers + Batch 1 COLLAPSED: collapsed; illness or injury; droppings; old food; the first night; a talent point; growth; a bait or a sleep shot.
  assert.deepEqual(FIRST_HINTS.map(hint=>hint.where),['RANCH','RANCH','RANCH','RANCH','RANCH','RANCH','RANCH','ROW','HUNT','HUNT']);
  assert.equal(FIRST_HINT_FOOD_FRESHNESS,1440/4,'three of the four hours gone');
  for(const hint of FIRST_HINTS){assert.equal(hint.text,`FIRST_HINT_${hint.id}`);assert.ok(Object.isFrozen(hint));}
  // Every lit key is one the game has.
  const tools=TOOLBAR_TOOLS.map(tool=>tool.id);
  for(const hint of FIRST_HINTS){
    if(hint.light?.tool)assert.ok(tools.includes(hint.light.tool),hint.id);
    if(hint.light?.huntTool)assert.ok(hint.light.huntTool in HUNT_DOCK_TOOL_TAGS,hint.id);
    if(hint.light?.menu)assert.ok(TOOLBAR_MENUS.find(menu=>menu.id===hint.light.menu).entries.some(entry=>entry.id===hint.light.entry),hint.id);
  }
  assert.deepEqual(FIRST_HINTS.filter(hint=>hint.light===null).map(hint=>hint.id),['NIGHT','GROWTH'],'the night lights nothing; growth is the row itself');

  let state=createFirstSteps();
  assert.equal(state.hints,undefined,'a new game has shown none');
  assert.equal(firstHintDue(state,'RANCH',{WASTE:true,NIGHT:true,ILLNESS:true}).id,'ILLNESS','what hurts a partner is said first');
  assert.equal(firstHintDue(state,'HUNT',{WASTE:true,HUNT_SLEEP_SHOT:true}).id,'HUNT_SLEEP_SHOT','a hunt is told only hunt hints');
  assert.equal(firstHintDue(state,'RANCH',{}),null);
  assert.equal(firstHintDue(state,'RANCH',{WASTE:1}),null,'a fact is true or it is not');
  state=markFirstHintShown(state,'WASTE');state=markModeCardsShown(state,'JOURNEY');state=markFirstHintShown(state,'ILLNESS');
  assert.deepEqual([state.hints,state.cards],[['ILLNESS','WASTE'],['JOURNEY']],'list order, and the cards stay');
  assert.equal(markFirstHintShown(state,'WASTE'),state,'shown once');
  assert.equal(markFirstHintShown(state,'NOPE'),state);
  assert.equal(firstHintDue(state,'RANCH',{WASTE:true,NIGHT:true,ILLNESS:true}).id,'NIGHT');
  assert.deepEqual(normalizeFirstSteps(JSON.parse(JSON.stringify(state))),state,'a saved slice reads back the same');
  assert.deepEqual(normalizeFirstSteps({...JSON.parse(JSON.stringify(state)),hints:['WASTE','WASTE','X','ILLNESS']}).hints,['ILLNESS','WASTE']);
  assert.equal(firstHintDue(null,'RANCH',{WASTE:true}),null,'an older game is told nothing');
  assert.equal(markFirstHintShown(null,'WASTE'),null);
});

test('collapsed: the first collapsed partner takes priority and lights the matching rescue tool',async t=>{
  const sick=await started(t,save=>{save.creature.nativeProfile.fields['138']=1;save.creature.nativeProfile.fields['180']=1200;save.creature.nativeProfile.fields['13c']=1;});
  await once(t,sick,'COLLAPSED',{tool:'medicine'});
  const hurt=await started(t,save=>{save.creature.nativeProfile.fields['134']=1;save.creature.nativeProfile.fields['180']=1200;save.creature.nativeProfile.fields['13c']=1;});
  await once(t,hurt,'COLLAPSED',{tool:'woundMedicine'});
  const hungry=await started(t,save=>{save.creature.nativeProfile.fields['008']=2;save.creature.nativeProfile.fields['184']=1200;save.creature.nativeProfile.fields['13c']=1;});
  await once(t,hungry,'COLLAPSED',{tool:'feed'});
});

test('illness: the first sick partner lights 藥品',async t=>{
  const game=await started(t,save=>{save.creature.nativeProfile.fields['138']=1;});
  await once(t,game,'ILLNESS',{tool:'medicine'});
});

test('injury: the first hurt partner lights 傷藥',async t=>{
  const game=await started(t,save=>{save.creature.nativeProfile.fields['134']=1;});
  await once(t,game,'INJURY',{tool:'woundMedicine'});
});

test('droppings: the first one on the ground lights 清潔',async t=>{
  const clean=await started(t);
  assert.equal(clean.app.getFirstHint(),null,'a clean ranch with a well partner owes nothing');
  const game=await started(t,(save,cage)=>{save.raising.nativeHome.waste=[{slot:0,speciesIndex:17,cageDefinitionIndex:cage,localPositionQ12:[60*4096,90*4096,0]}];});
  assert.equal(game.app.getRaisingWasteFrame().length,1);
  await once(t,game,'WASTE',{tool:'clean'});
});

test('old food: with an hour of its four left it lights 清潔, on the real clock only',async t=>{
  const food=freshness=>(save,cage)=>{save.raising.nativeHome.foods=[{slot:0,cageDefinitionIndex:cage,localPositionQ12:[128*4096,120*4096,0],protein:false,remaining:16,freshness}];};
  // The original clock has no four hours to speak of.
  assert.equal((await started(t,food(300))).app.getFirstHint(),null);
  const noon={...REAL,now:()=>new Date(at(12)).toISOString()};
  assert.equal((await started(t,food(FIRST_HINT_FOOD_FRESHNESS+200),noon)).app.getFirstHint(),null,'fresh enough');
  const game=await started(t,food(300),noon);
  await once(t,game,'FOOD_OLD',{tool:'clean'},noon);
});

test('the first night: from 22:00 a hatched partner is asleep, and the line says so with no key lit',async t=>{
  const noon={...REAL,now:()=>new Date(at(12)).toISOString()},night={...REAL,now:()=>new Date(at(22,5)).toISOString()};
  assert.equal((await started(t,null,noon)).app.getFirstHint(),null,'by day there is nothing to say');
  const game=await started(t,null,noon,night);
  assert.equal(game.app.getDayPeriod().nightNap,true);
  await once(t,game,'NIGHT',null,night);
  // The original clock has no night nap.
  assert.equal((await started(t)).app.getFirstHint(),null);
});

test('a talent point: said once talents are open, and it lights 管理 then 馴獸師',async t=>{
  const talentsIndex=FIRST_STEP_GOALS.findIndex(goal=>goal.unlocks.includes('TALENTS'));
  const level=index=>save=>{save.progression.firstSteps.index=index;save.progression.tamerTalents={version:1,level:5,exp:0,nodes:{},keystones:{},respecs:0};};
  const held=await started(t,level(talentsIndex));
  assert.ok(held.app.getTamerTalentFrame().free>0,'points are waiting');
  assert.equal(held.app.getFirstStepLock('TALENTS')?.id,FIRST_STEP_GOALS[talentsIndex].id);
  assert.equal(held.app.getFirstHint(),null,'but talents are still shut, so nothing points at them');
  const game=await started(t,level(talentsIndex+1));
  assert.equal(game.app.getFirstStepLock('TALENTS'),null);
  const again=await once(t,game,'TALENT_POINT',{menu:'MANAGEMENT',entry:'tamer'});
  assert.ok(again.getTamerTalentFrame().free>0,'the points are still there; the hint is not');
});

test('growth: the ranch row is the hint the first time, through the same record',async t=>{
  const {app,storage}=await started(t);
  assert.equal(app.getFirstHint(),null,'growth is never a bubble: the row says it');
  assert.equal(app.markFirstHintShown('GROWTH'),true);
  assert.equal(app.markFirstHintShown('GROWTH'),false);
  app.save();assert.deepEqual(saved(storage).progression.firstSteps.hints,['GROWTH']);
  // The row asks once per thing it shows, frames itself on a yes, and patrol results are not growth.
  const view=source('src/championship/app/raisingHomeP1RView.js'),main=source('src/championship/app/main.js');
  assert.match(view,/writeData\(glance, "first", action\.kind !== "PATROL_READY" && markGlanceFirst\?\.\(action\.kind\) === true \? "true" : "false"\);/);
  assert.match(view,/glance\.dataset\.first = "false";/,'pressing the row takes the frame off');
  assert.match(main,/markGlanceFirst: \(\) => \{ const first = app\.markFirstHintShown\?\.\('GROWTH'\) === true; if \(first\) autosave\.request\(\); return first; \},/);
  assert.match(source('src/championship/app/styles.css'),/\.int-rh2-glance\[data-first="true"\]::after \{[^}]*border: 3px solid var\(--ax-yellow, #ffd23f\)/);
});

/** A new player's hunt with `carry` chosen on the loadout screen. */
async function hunting(t,edit,carry){
  const game=await started(t,edit),{app}=game;
  app.openGate();app.selectGate(app.getGates().find(gate=>app.getGateAdmission(gate.gateId).canConfigure).gateId);app.confirmGate();
  assert.equal(app.getScreen(),CHAMPIONSHIP_SCREENS.HUNT_LOADOUT);
  const shelf=Object.fromEntries(app.getHuntLoadout().listAvailableEquipment().map(row=>[row.equipmentClass,row.items]));
  for(const [equipmentClass,name] of carry)app.selectHuntEquipment(equipmentClass,shelf[equipmentClass].find(item=>name.test(item.displayName)).itemId);
  assert.equal(app.getFirstHint(),null,'nothing is said on the loadout screen');
  await app.beginHunt();
  assert.equal(app.getScreen(),CHAMPIONSHIP_SCREENS.HUNT_FIELD);
  return game;
}

test('a bait on a hunt: the first 普通肉餌 carried lights the lure key',async t=>{
  const plain=await hunting(t,null,[]);
  assert.equal(plain.app.getFirstHint(),null,'a hunt with rope alone owes nothing');
  const {app,storage}=await hunting(t,null,[['ENTRAP',/^普通肉餌$/]]);
  const hint=app.getFirstHint();
  assert.deepEqual([hint.id,hint.where,hint.light],['HUNT_BAIT','HUNT',{huntTool:'ENTRAP'}]);
  assert.equal(app.markFirstHintShown('HUNT_BAIT'),true);
  assert.equal(app.getFirstHint(),null);
  app.exitHunt();app.save();assert.deepEqual(saved(storage).progression.firstSteps.hints,['HUNT_BAIT']);
});

test('a sleep shot on a hunt: the first 睡眠步槍 carried lights the shot key, an ordinary shot does not',async t=>{
  const stock=save=>{save.shop.toolTiers['shot-sleep']=0;save.shop.quantities[20]=5;};
  const ordinary=await hunting(t,stock,[['SHOT',/^手槍/]]);
  assert.equal(ordinary.app.getFirstHint(),null);
  const {app,storage}=await hunting(t,stock,[['SHOT',/^睡眠步槍/],['ENTRAP',/^普通肉餌$/]]);
  assert.equal(app.getFirstHint().id,'HUNT_BAIT','one at a time, in list order');
  app.markFirstHintShown('HUNT_BAIT');
  const hint=app.getFirstHint();
  assert.deepEqual([hint.id,hint.light],['HUNT_SLEEP_SHOT',{huntTool:'SHOT'}]);
  assert.equal(app.markFirstHintShown('HUNT_SLEEP_SHOT'),true);
  assert.equal(app.getFirstHint(),null);
  app.exitHunt();app.save();assert.deepEqual(saved(storage).progression.firstSteps.hints,['HUNT_BAIT','HUNT_SLEEP_SHOT']);
});

test('who is told: not the guided session, not an older game, and not a screen that is neither ranch nor hunt',async t=>{
  const sick=save=>{save.creature.nativeProfile.fields['138']=1;};
  // An older game: the same sick partner, no first-steps slice.
  const older=await started(t,save=>{sick(save);delete save.progression.firstSteps;});
  assert.equal(older.app.getFirstSteps(),null);
  assert.equal(older.app.getFirstHint(),null);
  assert.equal(older.app.markFirstHintShown('ILLNESS'),false);
  // Another screen in front.
  const {app}=await started(t,sick);
  assert.equal(app.getFirstHint().id,'ILLNESS');
  app.openGate();assert.equal(app.getFirstHint(),null);
  // The guided session teaches its own steps.
  const storage=memory(),guided=open(t,storage);
  await guided.newGame({trainerName:'Test',eggName:'Egg'});guided.offerInteractiveTutorial();await guided.chooseInteractiveTutorial(true);
  assert.equal(guided.getFirstHint(),null);
  assert.equal(guided.markFirstHintShown('WASTE'),false);
});

// ---- A page small enough to read: boxes, one thing on top, timers by hand ---------------------------
class Node{
  constructor(tag,doc){this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.parentNode=null;this.dataset={};this.attributes={};
    this.style={left:'',top:'',width:'',height:'',vars:{},setProperty(key,value){this.vars[key]=value;}};this.className='';this.textContent='';this.hidden=false;
    this.listeners=new Map();this.fx=[];this.box=null;this.offsetWidth=200;this.offsetHeight=44;}
  append(...nodes){for(const node of nodes){node.parentNode=this;this.children.push(node);}}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(child=>child!==this);this.parentNode=null;}}
  get isConnected(){let node=this;while(node.parentNode)node=node.parentNode;return node===this.ownerDocument.body;}
  setAttribute(key,value){this.attributes[key]=String(value);}
  getAttribute(key){return this.attributes[key]??null;}
  addEventListener(type,run){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(run);}
  contains(node){for(let at=node;at;at=at.parentNode)if(at===this)return true;return false;}
  dispatchEvent(event){this.fx.push(event.detail?.kind);return true;}
  getClientRects(){return this.box?[this.box]:[];}
  getBoundingClientRect(){const [left,top,width,height]=this.box??[0,0,0,0];return {left,top,width,height,right:left+width,bottom:top+height};}
  closest(selector){
    if(selector==='[hidden],[inert]'){for(let at=this;at;at=at.parentNode)if(at.hidden||at.inert)return at;return null;}
    for(let at=this;at;at=at.parentNode)if(this.ownerDocument.named.get(selector)===at)return at;return null;}
}
function page(){
  const doc={named:new Map(),top:null},timers=[],docClicks=[];
  doc.createElement=tag=>new Node(tag,doc);
  doc.body=doc.createElement('body');
  doc.querySelector=selector=>doc.named.get(selector)??null;
  doc.elementFromPoint=()=>doc.top;
  doc.addEventListener=(type,run,capture)=>{if(type==='click')docClicks.push({run,capture});};
  doc.removeEventListener=(type,run)=>{const index=docClicks.findIndex(one=>one.run===run);if(index>=0)docClicks.splice(index,1);};
  doc.defaultView={innerWidth:375,innerHeight:812,listeners:[],
    addEventListener(type,run){this.listeners.push(type);},removeEventListener(type){this.listeners.splice(this.listeners.indexOf(type),1);},
    setInterval:(run,ms)=>{timers.push({run,ms,every:true});return timers.length;},setTimeout:(run,ms)=>{timers.push({run,ms});return timers.length;},
    clearInterval:id=>{timers[id-1]=null;},clearTimeout:id=>{timers[id-1]=null;}};
  /** A key on the page under `selector`, drawn at `box` ([left, top, width, height]). */
  const key=(selector,box)=>{const node=doc.createElement('button');node.box=box;doc.named.set(selector,node);doc.body.append(node);return node;};
  return {doc,key,docClicks,
    /** A click as the page hears it: the document's capture listeners first, then the element's own. */
    click(node){for(const one of [...docClicks])one.run({target:node});for(const run of [...(node.listeners.get('click')??[])])run({target:node});},
    /** Run the repeating follow once; or the timers of `ms` (the hold, the next-tick refollow). */
    tick(){for(const timer of timers)if(timer?.every)timer.run();},
    fire(ms){for(const [index,timer] of timers.entries())if(timer&&!timer.every&&timer.ms===ms){timers[index]=null;timer.run();}},
    live(){return timers.filter(Boolean).length;}};
}

test('the hint on the page: a frame on the key, one line beside it, nothing blocked, gone when the key is pressed',()=>{
  const {doc,key,click,docClicks,live}=page();
  const clean=key('.clean',[150,740,56,56]);
  const ends=[];
  const hint=showFirstHint({id:'WASTE',text:'有便便！選清潔，點它掃掉',targets:['.clean'],anchor:'.bar',dismiss:'點一下關閉提示',doc,onDone:how=>ends.push(how)});
  assert.equal(liveFirstHint(),hint);
  const [ring,bubble]=doc.body.children.slice(-2);
  assert.deepEqual([ring.className,bubble.className,bubble.tagName,bubble.dataset.hint],['cm-first-hint__ring','cm-first-hint','BUTTON','WASTE']);
  assert.equal(bubble.children[0].textContent,'有便便！選清潔，點它掃掉');
  assert.deepEqual([bubble.attributes['aria-live'],bubble.title],['polite','點一下關閉提示']);
  assert.deepEqual(bubble.fx,['open'],'it arrives with the arcade pop');
  // The frame is four pixels outside the key; the key itself is only tagged.
  assert.deepEqual([ring.hidden,ring.style.left,ring.style.top,ring.style.width,ring.style.height],[false,'146px','736px','64px','64px']);
  assert.equal(clean.dataset.firstHint,'true');
  assert.equal(hint.lit(),clean);
  // The bubble sits above the key, centred on it, inside the screen, its tip over the key's middle.
  assert.deepEqual([bubble.dataset.side,bubble.style.left,bubble.style.top,bubble.style.vars['--tip-x']],['above','78px','684px','100px']);
  // Pressing the lit key is the answer: the press reaches the key (the hint only listens) and the hint goes.
  let pressed=0;clean.addEventListener('click',()=>{pressed+=1;});
  click(clean);
  assert.deepEqual([pressed,ends,liveFirstHint(),clean.dataset.firstHint,doc.body.children.includes(bubble),doc.body.children.includes(ring)],
    [1,['done'],null,undefined,false,false]);
  assert.deepEqual([docClicks.length,doc.defaultView.listeners.length,live()],[0,0,0],'no listener or timer is left behind');
});

test('the hint on the page: it leaves on its own press or in time, keeps inside a narrow screen, and waits while its key is covered',()=>{
  const {doc,key,click,tick,fire}=page();
  const medicine=key('.medicine',[310,740,56,56]);
  let ends=[];
  let hint=showFirstHint({id:'ILLNESS',text:'生病了！選藥品，點牠治療',targets:['.medicine'],doc,onDone:how=>ends.push(how)});
  let bubble=hint.element;
  // A key at the right edge: the bubble stays eight pixels inside, and its tip still points at the key.
  assert.deepEqual([bubble.style.left,bubble.style.vars['--tip-x']],['167px','171px']);
  click(bubble);assert.deepEqual([ends,liveFirstHint()],[['dismissed'],null]);
  // Left alone, it goes after the hold.
  ends=[];hint=showFirstHint({id:'ILLNESS',text:'x',targets:['.medicine'],doc,onDone:how=>ends.push(how)});
  fire(FIRST_HINT_HOLD_MS);assert.deepEqual([ends,liveFirstHint()],[['timeout'],null]);
  assert.ok(FIRST_HINT_QUIET_HOLD_MS<FIRST_HINT_HOLD_MS);
  // Something over the key (a sheet): the hint steps aside, and comes back when the key is clear again.
  hint=showFirstHint({id:'ILLNESS',text:'x',targets:['.medicine'],doc});
  const sheet=doc.createElement('div');doc.top=sheet;tick();
  assert.deepEqual([hint.element.hidden,hint.ring.hidden,medicine.dataset.firstHint],[true,true,undefined]);
  doc.top=null;tick();
  assert.deepEqual([hint.element.hidden,hint.ring.hidden,medicine.dataset.firstHint],[false,false,'true']);
  // A key near the top: the bubble goes under it.
  medicine.box=[310,20,56,56];tick();
  assert.deepEqual([hint.element.dataset.side,hint.element.style.top],['below','88px']);
  // Another key in the way (the ranch's Go key): the bubble slides off it and its tip still points at the lit key.
  hint.dispose();medicine.box=[225,740,56,56];
  const go=key('.go',[313,690,52,52]);
  hint=showFirstHint({id:'ILLNESS',text:'x',targets:['.medicine'],avoid:['.go','.nowhere'],doc});
  assert.deepEqual([hint.element.style.left,hint.element.style.top,hint.element.style.vars['--tip-x']],['107px','684px','146px']);
  assert.equal(hint.element.dataset.side,'above');
  // With no room beside it (the lit key is right under the other one), the bubble sits over it, with no tip.
  medicine.box=[300,746,56,56];go.box=[250,690,120,52];tick();
  assert.deepEqual([hint.element.style.top,hint.element.dataset.side,hint.ring.style.top],['640px','over','742px']);
  // One that is off the page is ignored.
  go.hidden=true;tick();assert.deepEqual([hint.element.style.top,hint.element.dataset.side],['690px','above']);
  hint.dispose();doc.named.delete('.go');go.remove();medicine.box=[310,20,56,56];
  // A page state the hint steps aside for (a partner's card open): not shown while it lasts, hidden when it comes.
  const card=key('.card',[0,0,10,10]);
  assert.equal(showFirstHint({id:'ILLNESS',text:'x',targets:['.medicine'],hold:['.card'],doc}),null,'held: still owed');
  doc.named.delete('.card');
  hint=showFirstHint({id:'ILLNESS',text:'x',targets:['.medicine'],hold:['.nowhere','.card'],doc});
  assert.deepEqual([hint.element.hidden,hint.ring.hidden,hint.lit()],[false,false,medicine]);
  doc.named.set('.card',card);tick();
  assert.deepEqual([hint.element.hidden,hint.ring.hidden,hint.lit()],[true,true,null]);
  doc.named.delete('.card');tick();
  assert.deepEqual([hint.element.hidden,hint.ring.hidden,hint.lit()],[false,false,medicine]);
  hint.dispose();card.remove();
  // A second hint replaces the first.
  ends=[];const first=showFirstHint({id:'A',text:'a',targets:['.medicine'],doc,onDone:how=>ends.push(how)});
  const second=showFirstHint({id:'B',text:'b',targets:['.medicine'],doc});
  assert.deepEqual([ends,liveFirstHint()===second,first!==second],[['replaced'],true,true]);
  second.dispose();assert.equal(liveFirstHint(),null);
  // Not shown at all (so still owed) when the key is missing, hidden, switched off or covered, or there is no line.
  assert.equal(showFirstHint({id:'X',text:'x',targets:['.nowhere'],doc}),null);
  medicine.disabled=true;assert.equal(showFirstHint({id:'X',text:'x',targets:['.medicine'],doc}),null,'a key that cannot be pressed yet (a hunt still opening)');
  medicine.disabled=false;medicine.setAttribute('aria-disabled','true');assert.equal(showFirstHint({id:'X',text:'x',targets:['.medicine'],doc}),null);
  medicine.setAttribute('aria-disabled','false');
  medicine.hidden=true;assert.equal(showFirstHint({id:'X',text:'x',targets:['.medicine'],doc}),null);
  medicine.hidden=false;doc.top=sheet;assert.equal(showFirstHint({id:'X',text:'x',targets:['.medicine'],doc}),null);
  doc.top=null;assert.equal(showFirstHint({id:'X',text:'',targets:['.medicine'],doc}),null);
  assert.equal(liveFirstHint(),null);
});

test('the hint on the page: a key inside a menu is lit through its menu key, and a hint with no key sits over the toolbar',()=>{
  const {doc,key,click,fire,tick}=page();
  const menu=key('.menu',[20,740,56,56]);
  const ends=[];
  const hint=showFirstHint({id:'TALENT_POINT',text:'有天賦點！到馴獸師點亮天賦',targets:['.menu','.entry'],doc,onDone:how=>ends.push(how)});
  assert.equal(hint.lit(),menu,'the entry is not on the page yet: the menu key is lit');
  // Pressing the menu key opens the menu; the frame moves to the entry.
  const entry=key('.entry',[40,600,160,48]);
  click(menu);assert.deepEqual(ends,[]);fire(0);
  assert.deepEqual([hint.lit(),menu.dataset.firstHint,entry.dataset.firstHint,hint.ring.style.top],[entry,undefined,'true','596px']);
  // The menu closed again without a choice: back to the menu key.
  entry.remove();tick();assert.equal(hint.lit(),menu);
  doc.body.append(entry);tick();click(entry);
  assert.deepEqual([ends,liveFirstHint()],[['done'],null]);
  // The night: nothing to light, the line sits over the toolbar and leaves sooner.
  const bar=key('.bar',[8,730,359,74]);
  const night=showFirstHint({id:'NIGHT',text:'22:00–7:00 睡覺，吵醒親密 -5',anchor:'.bar',doc,onDone:how=>ends.push(how)});
  assert.deepEqual([night.lit(),night.ring.hidden,night.element.hidden,night.element.dataset.side,night.element.style.top],[null,true,false,'above','674px']);
  assert.equal(bar.dataset.firstHint,undefined);
  fire(FIRST_HINT_QUIET_HOLD_MS);assert.deepEqual([ends.at(-1),liveFirstHint()],['timeout',null]);
  assert.equal(showFirstHint({id:'NIGHT',text:'x',anchor:'.gone',doc}),null,'no toolbar, no hint');
});

test('the lines: one short line each, numbers as the game shows them, said in every language',t=>{
  t.after(()=>setLocale('zh-Hant'));
  const keys=[...FIRST_HINTS.filter(hint=>hint.where!=='ROW').map(hint=>hint.text),'FIRST_HINT_DISMISS'];
  assert.equal(keys.length,10,'growth has no line of its own: its row already speaks');
  setLocale('zh-Hant');
  const zh=Object.fromEntries(keys.map(key=>[key,uiText(key)]));
  for(const [key,line] of Object.entries(zh)){
    assert.notEqual(line,key,`${key} is written`);
    assert.ok(line.replace(/\s/g,'').length<=24,`「${line}」 is ${line.replace(/\s/g,'').length} characters`);
    assert.doesNotMatch(line,/夥伴|[。]$/);
    assert.doesNotMatch(line,/\p{Extended_Pictographic}/u,'no system emoji');
  }
  // The numbers are the game's own: four hours to spoil, the night nap's hours, the affection a waking costs.
  assert.match(zh.FIRST_HINT_FOOD_OLD,/4 小時/);
  assert.match(zh.FIRST_HINT_NIGHT,/22:00–7:00.*親密 -5/);
  const clock=source('src/championship/time/realtimeClock.js');
  assert.match(clock,/REALTIME_NIGHT_START_MINUTE = 22 \* 60/);assert.match(clock,/REALTIME_NIGHT_END_MINUTE = 7 \* 60/);
  assert.match(clock,/REALTIME_DISTURBANCE = Object\.freeze\(\{careMistakes: 1, careMistakeMaximum: 7, affectionLoss: 5\}\)/);
  assert.match(source('src/championship/raising/nativeRaisingFood.js'),/1440/);
  for(const locale of ['en','ja','th','vi']){
    setLocale(locale);
    for(const key of keys){
      const line=uiText(key);
      assert.notEqual(line,key,`${locale} ${key}`);assert.notEqual(line,zh[key],`${locale} ${key} is translated`);
      assert.doesNotMatch(line,/\p{Script=Han}/u.test(zh[key])&&locale!=='ja'?/\p{Script=Han}/u:/^$/,`${locale} ${key}`);
    }
    assert.match(uiText('FIRST_HINT_NIGHT'),/22:00–7:00.*-5/);assert.match(uiText('FIRST_HINT_FOOD_OLD'),/4/);
  }
});

test('the game: one hint at a time on the screen it belongs to, never over a goal or a card set, and the look keeps the UI rules',()=>{
  const main=source('src/championship/app/main.js'),css=source('src/championship/app/styles.css');
  const block0=()=>css.slice(css.indexOf('/* FIRST_HINTS_20261212: a first-time hint'),css.indexOf('.cm-tamer-badge {'));
  assert.match(main,/import \{ showFirstHint, liveFirstHint \} from '\.\/ui\/firstHint\.js';/);
  assert.match(main,/setInterval\(offerFirstHint, FIRST_HINT_POLL_MS\);/);
  const offer=main.slice(main.indexOf('function offerFirstHint() {'),main.indexOf('function offerModeCards(id) {'));
  // A hint leaves with its screen; it waits for cards and goal rewards; it is recorded when it is really shown.
  assert.match(offer,/if \(shown && firstHintScreen !== app\?\.getScreen\?\.\(\)\) shown\.end\('left'\);/);
  assert.match(offer,/if \(liveFirstHint\(\) \|\| liveModeCards\(\) \|\| document\.querySelector\('\.cm-goal-unlock'\)\) return false;/);
  assert.ok(offer.indexOf('if (!live) return false;')<offer.indexOf('app.markFirstHintShown(hint.id)'),'a hint that could not be shown stays owed');
  assert.match(offer,/if \(app\.markFirstHintShown\(hint\.id\)\) autosave\.request\(\);/);
  assert.match(offer,/avoid: \['\.cm-toolbar__quick-toggle', '\.cm-toolbar__quick', '\.int-rh2-glance'\],/,'the bubble keeps off the Go key and the growth row');
  assert.match(offer,/hold: \['\.int-rh2-root\[data-selection="selected"\]'\], dismiss: uiText\('FIRST_HINT_DISMISS'\)/,'and waits while a partner\'s card is open');
  assert.match(block0(),/\.cm-first-hint\[data-side="over"\] \.cm-first-hint__tip \{ visibility: hidden; \}/);
  // The keys it can light are the ranch toolbar's and the hunt dock's own.
  // A tool already in hand is not lit: pressing its key again would put it down.
  assert.match(main,/const FIRST_HINT_FREE_KEY = ':not\(\[aria-pressed="true"\]\)';/);
  assert.match(main,/`\.cm-toolbar__cell\[data-tool-id="\$\{light\.tool\}"\]\$\{FIRST_HINT_FREE_KEY\}`/);
  assert.match(main,/`\.cm-hunt-tools button\[data-tool="\$\{light\.huntTool\}"\]\$\{FIRST_HINT_FREE_KEY\}`/);
  assert.match(main,/`\.cm-toolbar__cell\[data-menu-id="\$\{light\.menu\}"\]`, `\.cm-toolbar \[data-entry-id="\$\{light\.entry\}"\]`/);
  const toolbar=source('src/championship/app/championshipToolbar.js'),hunt=source('src/championship/app/vs2Screens.js');
  assert.match(toolbar,/button\.dataset\.toolId = cell\.tool\.id;/);assert.match(toolbar,/button\.dataset\.menuId = cell\.menu\.id;/);
  assert.match(toolbar,/button\.dataset\.entryId = entry\.id;/);assert.match(toolbar,/const bar = element\("div", "cm-toolbar"\);/);
  assert.match(hunt,/element\("nav","cm-hunt-tools"\)/);assert.match(hunt,/button\.dataset\.tool *= *tool\.id/);
  // The look: over the game and under the dialogs, the page's own width, a shown-only display, the loop easing, no blur.
  const block=css.slice(css.indexOf('/* FIRST_HINTS_20261212: a first-time hint'),css.indexOf('.cm-tamer-badge {'));
  assert.ok(block.length>500);
  assert.match(block,/\.cm-first-hint:where\(:not\(\[hidden\]\)\) \{ position: fixed; z-index: 90; display: inline-flex;/);
  assert.match(block,/\.cm-first-hint__ring:where\(:not\(\[hidden\]\)\) \{ position: fixed; z-index: 89; display: block;[^}]*pointer-events: none;/);
  assert.match(block,/min-height: 44px;/,'the bubble is a full touch target');
  assert.match(block,/calc\(100 \* var\(--cm-vw, 1vw\)\)/);
  assert.doesNotMatch(block,/100vw|100vh|backdrop-filter|blur\(|ease-in-out/);
  assert.match(block,/animation: cm-mode-cards-mark 900ms var\(--ease-loop\) infinite alternate;/);
  assert.match(block,/:root\[data-motion="reduced"\] :is\(\.cm-first-hint, \.cm-first-hint__ring\) \{ animation: none; \}/);
  assert.match(block,/@media \(prefers-reduced-motion: reduce\)/);
  // The lines that sit where the bubble lands step aside while it is up.
  assert.match(block,/:root\[data-first-hint\] :is\(\.cm-toolbar__tool-hint, \.int-rh2-hint, \.cm-vs2-field__hint\) \{ visibility: hidden; \}/);
  assert.match(source('src/championship/app/ui/firstHint.js'),/doc\.documentElement\.dataset\.firstHint = id;/);
  // Under the mode cards (96) and the goal reward (97).
  assert.match(css,/\.cm-goal-unlock \{ position: fixed; inset: 0; z-index: 97;/);
});
