import test from 'node:test';
import assert from 'node:assert/strict';
import {BATTLE_STALL_LIMIT,createBattleStallWatch,createRuntimeRecoveryDiagnostics,diagnosticsCardShownOn,DIAGNOSTIC_LIMIT,observeBattleFirstRender} from '../src/championship/app/runtimeRecoveryDiagnostics.js';
import {revealOnRepeatedTaps} from '../src/championship/app/settings/settingsPanel.js';
import {createBattleRuntime} from '../src/championship/app/battleRuntime.js';
import {FREE_BATTLE_ARENAS} from '../src/championship/battle/nativeFreeBattle.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {CHAMPIONSHIP_DIAGNOSTICS_KEY,createChampionshipDiagnosticPort} from '../src/championship/app/ChampionshipPersistentSavePort.js';
import {downloadRuntimeDiagnostics} from '../src/championship/app/downloadSaveBackup.js';
import {setLocale} from '../src/championship/text/locale.js';
import {uiText} from '../src/championship/text/uiText.js';

function fixture(document='00000001',data=new Map()) {
  const keys=[];
  const storage={getItem:k=>{keys.push(k);return data.get(k)??null;},setItem:(k,v)=>{keys.push(k);data.set(k,v);}};
  const win=new EventTarget(),doc=new EventTarget();doc.baseURI='https://example.test/game/';doc.visibilityState='visible';
  win.performance={getEntriesByType:()=>[{type:'reload'}]};let ms=0,screen='TITLE';
  const journal=createRuntimeRecoveryDiagnostics({storage,win,doc,documentId:()=>document,now:()=>ms,
    getScreen:()=>screen,getRenderer:()=> 'PIXI',build:'main-TEST1234.js'});
  return {journal,data,keys,win,doc,setScreen:s=>{screen=s;},advance:()=>{ms+=100;},events:()=>JSON.parse(journal.exportText()).events};
}
const send=(target,type,fields={})=>{const event=Object.assign(new Event(type,{cancelable:true}),fields);target.dispatchEvent(event);return event;};
function rendererFixture(){return {view:{renderTarget:{}},calls:[],render(...args){this.calls.push(args);return args[0];}};}

test('first screen render is recorded once and preserves renderer this, arguments, return and later calls',()=>{
  const renderer=rendererFixture(),records=[],screen={target:renderer.view.renderTarget},offscreen={target:{}};
  const original=renderer.render;
  const stop=observeBattleFirstRender({renderer,record:(type,row)=>records.push({type,...row})});
  assert.equal(renderer.calls.length,0,'installing the observer cannot render');
  assert.equal(renderer.render(offscreen),offscreen);assert.equal(records.length,0);
  assert.equal(renderer.render(screen,'unchanged argument'),screen);assert.deepEqual(records.map(e=>e.phase),['start','done']);
  assert.deepEqual(renderer.calls[1],[screen,'unchanged argument']);assert.equal(renderer.render,original);
  for(let i=0;i<30;i++)renderer.render(screen);
  assert.equal(records.length,2);assert.equal(renderer.calls.length,32);assert.ok(records.every(e=>e.area==='battle'&&e.stage==='first-render'&&e.renderer==='PIXI'));
  stop();stop();
});

test('leaving before render removes the observer; renderer failures remain failures without fake completion',()=>{
  const renderer=rendererFixture(),records=[],original=renderer.render;
  const stop=observeBattleFirstRender({renderer,record:(type,row)=>records.push(row)});stop();renderer.render({});
  assert.equal(renderer.render,original);assert.equal(records.length,0);
  const failure=Error('controlled renderer failure'),failed={render(){throw failure;}};
  const failedOriginal=failed.render;observeBattleFirstRender({renderer:failed,record:(type,row)=>records.push(row)});
  assert.throws(()=>failed.render({}),e=>e===failure);assert.equal(failed.render,failedOriginal);
  assert.deepEqual(records.map(e=>e.phase),['start']);
  assert.doesNotThrow(()=>observeBattleFirstRender({renderer:{}})());
});

test('technical history survives another document and keeps navigation separate from title return and context loss',()=>{
  const a=fixture();a.setScreen('BATTLE_FIELD');a.journal.record('LOAD',{area:'battle',stage:'overlay',phase:'start'});
  a.journal.dispose(); // An absent pagehide is evidence of no observed event, not an OOM diagnosis.
  const b=fixture('00000002',a.data);
  assert.equal(b.events().filter(e=>e.type==='BOOT').length,2);
  assert.equal(b.events().some(e=>e.type==='PAGE_HIDE'),false);
  assert.equal(b.events().findLast(e=>e.type==='BOOT').navigation,'reload');
  b.setScreen('RAISING_HOME');b.journal.record('TITLE_RETURN',{source:'save-and-quit'});
  b.journal.record('DOCUMENT_RELOAD',{source:'raising-load-reload'});
  assert.equal(send(b.win,'webglcontextlost').defaultPrevented,false,'diagnostics cannot change restoration behaviour');
  send(b.win,'webglcontextrestored');send(b.win,'pagehide',{persisted:true});send(b.win,'pageshow',{persisted:true});
  const events=b.events();assert.ok(events.some(e=>e.type==='CONTEXT_LOST'&&e.renderer==='PIXI'));
  assert.ok(events.some(e=>e.type==='CONTEXT_RESTORED'));
  assert.ok(events.some(e=>e.type==='PAGE_SHOW'&&e.persisted));
  assert.equal(events.filter(e=>e.type==='TITLE_RETURN').length,1);b.journal.dispose();
});

test('only the diagnostic key is accessed; names, save fields, raw errors and URL parameters never enter the log',()=>{
  const data=new Map([['championshipModernSave:v1','PRIVATE_PLAYER_SAVE'],['championshipModernSave:preferences:v1','PRIVATE_PREFS']]);
  const h=fixture('00000001',data),error=new Error('PRIVATE_PLAYER_NAME NATIVE_CHARACTER_TEXTURE_MISSING:PRIVATE_ID');
  error.stack='PRIVATE_PLAYER_NAME\n at src/championship/presentation/nativeHuntCharacterAction.js:48:27?name=PRIVATE_QUERY';
  h.journal.record('ERROR',{error,playerName:'PRIVATE_PLAYER_NAME',save:'PRIVATE_PLAYER_SAVE',nickname:'PRIVATE_NICKNAME'});
  h.journal.record('ASSET_FAILED',{url:'https://PRIVATE_HOST/game/assets/production/test/main.png?name=PRIVATE_QUERY#PRIVATE_FRAGMENT'});
  const text=h.journal.exportText();assert.doesNotMatch(text,/PRIVATE_/);
  assert.ok(h.events().some(e=>e.code==='NATIVE_CHARACTER_TEXTURE_MISSING'));
  assert.equal(h.events().find(e=>e.module)?.module,'src/championship/presentation/nativeHuntCharacterAction.js:48:27');
  assert.equal(h.events().find(e=>e.asset)?.asset,'assets/production/test/main.png');
  assert.ok(h.keys.every(k=>k===CHAMPIONSHIP_DIAGNOSTICS_KEY));
  assert.equal(data.get('championshipModernSave:v1'),'PRIVATE_PLAYER_SAVE');h.journal.dispose();
});

test('entry and UTF-8 byte limits apply to storage and export, with repeated ticker errors deduplicated',()=>{
  const h=fixture();const error=new Error('NATIVE_CHARACTER_TEXTURE_MISSING');
  for(let i=0;i<200;i++){h.advance();h.journal.record('ERROR',{error});}
  assert.equal(h.events().length,2);
  for(let i=0;i<200;i++){h.advance();h.journal.record('ASSET_FAILED',{url:'https://example.test/assets/production/test/'+('a'.repeat(100))+i+'.png'});}
  assert.ok(h.events().length<=DIAGNOSTIC_LIMIT.entries);
  assert.ok(Buffer.byteLength(h.journal.exportText())<=DIAGNOSTIC_LIMIT.bytes);
  assert.ok(Buffer.byteLength(h.data.get(CHAMPIONSHIP_DIAGNOSTICS_KEY))<=DIAGNOSTIC_LIMIT.bytes);
  assert.throws(()=>createChampionshipDiagnosticPort({setItem(){}}).write('a'.repeat(8193)),/BYTE_LIMIT/);h.journal.dispose();
});

test('routine loading cannot evict document boundaries or the battle ready-to-render window',()=>{
  const a=fixture();a.setScreen('BATTLE_FIELD');
  for(const [stage,phase]of [['ready',undefined],['loading-card','done'],['audio','start'],['first-render','start'],['first-render','done']])a.journal.record('LOAD',{area:'battle',stage,phase});
  for(let i=0;i<60;i++){a.advance();a.journal.record('LOAD',{area:'raising',stage:i%2?'engine':'partners',phase:'done'});}
  const b=fixture('00000002',a.data);send(b.win,'pageshow',{persisted:false});
  const events=b.events();assert.equal(events.filter(e=>e.type==='BOOT').length,2);
  assert.deepEqual(events.filter(e=>e.type==='LOAD'&&e.area==='battle').map(e=>[e.stage,e.phase]),
    [['ready',undefined],['loading-card','done'],['audio','start'],['first-render','start'],['first-render','done']]);
  assert.ok(events.length<=32);assert.ok(Buffer.byteLength(b.journal.exportText())<=8192);a.journal.dispose();b.journal.dispose();
});

test('blocked or corrupt diagnostic storage never blocks recording or touches game data',()=>{
  const blocked=createRuntimeRecoveryDiagnostics({storage:()=>{throw Error('blocked');},documentId:()=> '00000001',win:null,doc:null,now:()=>0});
  blocked.record('LOAD_FAILED',{area:'raising',error:new Error('LOAD_TIMEOUT')});
  const exported=JSON.parse(blocked.exportText());assert.equal(exported.persistent,false);assert.equal(exported.events.length,2);
  const data=new Map([[CHAMPIONSHIP_DIAGNOSTICS_KEY,'{"player":"PRIVATE_NAME"}']]);const h=fixture('00000002',data);
  assert.doesNotMatch(h.journal.exportText(),/PRIVATE_NAME/);assert.equal(h.events().length,1);h.journal.dispose();blocked.dispose();
});

test('readable storage with failed writes retains every new event in memory',()=>{
  const old=fixture();old.journal.dispose();
  const journal=createRuntimeRecoveryDiagnostics({storage:{getItem:k=>old.data.get(k),setItem(){throw new Error('quota');}},
    documentId:()=> '00000002',win:null,doc:null,now:()=>0});
  journal.record('LOAD_FAILED',{area:'raising',error:new Error('LOAD_TIMEOUT')});
  journal.record('DOCUMENT_RELOAD',{source:'raising-load-reload'});
  const exported=JSON.parse(journal.exportText());assert.equal(exported.persistent,false);
  assert.deepEqual(exported.events.map(e=>e.type),['BOOT','BOOT','LOAD_FAILED','DOCUMENT_RELOAD']);journal.dispose();
});

test('download is an explicit JSON file with cleanup, and diagnostic UI keys work in five locales',()=>{
  const clicked=[],revoked=[],deferred=[];let value;
  class BlobMock{constructor(parts){value=parts.join('');}}
  const doc={body:{append(){}},createElement:()=>({click(){clicked.push(this.download);},remove(){}})};
  const h=fixture();const result=downloadRuntimeDiagnostics(()=>h.journal.exportText(),{doc,BlobClass:BlobMock,
    urls:{createObjectURL:()=> 'blob:test',revokeObjectURL:u=>revoked.push(u)},defer:fn=>deferred.push(fn)});
  assert.equal(result.ok,true);assert.deepEqual(clicked,['championship-runtime-diagnostics.json']);
  assert.equal(JSON.parse(value).kind,'CHAMPIONSHIP_RUNTIME_DIAGNOSTICS');deferred[0]();assert.deepEqual(revoked,['blob:test']);
  try{for(const locale of ['zh-Hant','en','ja','th','vi']){setLocale(locale);for(const key of ['DIAGNOSTIC_DOWNLOAD','DIAGNOSTIC_HINT','DIAGNOSTIC_READY','DIAGNOSTIC_FAILED'])assert.notEqual(uiText(key),key);}}
  finally{setLocale('zh-Hant');h.journal.dispose();}
});

test('first-use GPU boundaries retain bounded counts without raw errors or a false GPU completion claim',()=>{
 const h=fixture();
 h.journal.record('LOAD',{area:'battle',stage:'gpu-warmup',phase:'start',gpuWarmupGroups:0});
 h.journal.record('LOAD',{area:'battle',stage:'gpu-warmup',phase:'done',gpuWarmupGroups:81});
 h.journal.record('LOAD',{area:'battle',stage:'first-vfx-render',phase:'start'});
 h.journal.record('LOAD',{area:'battle',stage:'first-vfx-render',phase:'error',error:Error('PRIVATE_BROWSER_DETAIL')});
 for(let i=0;i<50;i++)h.journal.record('LOAD',{area:'raising',stage:i%2?'engine':'partners'});
 assert.ok(h.events().some(e=>e.stage==='gpu-warmup'&&e.phase==='done'&&e.gpuWarmupGroups===81));
 assert.ok(h.events().some(e=>e.stage==='first-vfx-render'&&e.phase==='error'));
 assert.doesNotMatch(h.journal.exportText(),/PRIVATE_BROWSER_DETAIL/);
 h.journal.record('LOAD',{stage:'gpu-warmup',gpuWarmupGroups:83});assert.equal(h.events().at(-1).gpuWarmupGroups,undefined);h.journal.dispose();
});

// Owner 2026-11-12 (iPhone home-screen app): the page was ended while entering a Hunt. The export
// showed three battles and nothing of the Hunt: its steps were never written, and the next
// document's BOOT evicted the one SCREEN row that said where the old page had been.
test('a page ended inside a Hunt entry leaves its steps and its last screen for the next document',()=>{
  const a=fixture();
  for(let i=0;i<40;i++){a.advance();a.journal.record('LOAD',{area:'battle',stage:i%2?'ready':'scene',phase:i%2?undefined:'start'});}
  a.setScreen('GATE_SELECT');a.advance();a.journal.record('SCREEN');
  a.setScreen('HUNT_LOADOUT');a.advance();a.journal.record('SCREEN');
  a.setScreen('HUNT_FIELD');
  for(const [stage,phase,extra]of [['engine','start'],['partners','done'],['arena','start'],['arena','done',{map:'THREE'}],['scene','start']]){
    a.advance();a.journal.record('LOAD',{area:'hunt',stage,phase,...extra});
  }
  // No pagehide: the page is simply gone. The next document boots, resumes and loads the ranch.
  const b=fixture('00000002',a.data);send(b.win,'pageshow',{persisted:false});
  b.journal.record('AUTO_RESUME',{target:'HUNT_FIELD'});
  b.setScreen('RAISING_HOME');
  for(let i=0;i<30;i++){b.advance();b.journal.record('LOAD',{area:'raising',stage:i%2?'engine':'partners',phase:'done'});}
  b.advance();b.journal.record('SCREEN');b.setScreen('HUNT_LOADOUT');b.advance();b.journal.record('SCREEN');
  const events=b.events(),old=events.filter(e=>e.document==='00000001');
  assert.deepEqual(old.filter(e=>e.area==='hunt').map(e=>[e.stage,e.phase,e.map]),
    [['engine','start',undefined],['partners','done',undefined],['arena','start',undefined],['arena','done','THREE'],['scene','start',undefined]]);
  assert.equal(old.some(e=>e.area==='hunt'&&e.stage==='ready'),false,'the entry never finished');
  assert.deepEqual(old.filter(e=>e.type==='SCREEN').map(e=>e.screen),['HUNT_LOADOUT'],'only the last screen of the ended page is kept');
  assert.equal(old.some(e=>e.type==='PAGE_HIDE'),false);
  assert.deepEqual(events.filter(e=>e.type==='AUTO_RESUME').map(e=>[e.document,e.target]),[['00000002','HUNT_FIELD']]);
  assert.deepEqual(events.filter(e=>e.document==='00000002'&&e.type==='SCREEN').map(e=>e.screen),['HUNT_LOADOUT']);
  assert.ok(events.length<=DIAGNOSTIC_LIMIT.entries);assert.ok(Buffer.byteLength(b.journal.exportText())<=DIAGNOSTIC_LIMIT.bytes);
  a.journal.dispose();b.journal.dispose();
});

test('resume targets and the Hunt map kind are closed sets; anything else is dropped',()=>{
  const h=fixture();
  h.journal.record('AUTO_RESUME',{target:'DATA_ARENA'});h.advance();
  h.journal.record('AUTO_RESUME',{target:'https://example.test/?name=secret'});h.advance();
  h.journal.record('LOAD',{area:'hunt',stage:'arena',phase:'error',map:'FLAT'});h.advance();
  h.journal.record('LOAD',{area:'hunt',stage:'arena',phase:'done',map:'species-037'});
  const events=h.events().slice(1);
  assert.deepEqual(events.map(e=>[e.type,e.target,e.map]),[['AUTO_RESUME','DATA_ARENA',undefined],['AUTO_RESUME',undefined,undefined],
    ['LOAD',undefined,'FLAT'],['LOAD',undefined,undefined]]);
  assert.doesNotMatch(h.journal.exportText(),/secret|species-037/);h.journal.dispose();
});

// Owner 2026-12-21 (Free Battle, both sides alive): 「打到一半他又卡住了又不動」, and the export had no row to say why.
const fighter=(hp,tp,extra={})=>({present:true,hp:{current:hp},resource:{current:tp},status:{code:0},cooldown:0,state:1,engaged:false,down:false,
  speciesId:'species-025',displayName:'PRIVATE_NAME',...extra});
function stallFixture({view,probe={advances:0,ticks:0},hidden=false,pending=true}={}) {
  const rows=[];let ms=0;const state={view,probe,hidden,pending};
  const watch=createBattleStallWatch({readView:()=>state.view,readProbe:()=>state.probe,record:(type,data)=>rows.push({type,...data}),
    now:()=>ms,isHidden:()=>state.hidden,resultPending:()=>state.pending,faults:()=>2});
  return {watch,rows,state,step(seconds=1){for(let i=0;i<seconds;i++){ms+=1000;watch.sample();}}};
}
const runningView=(clock,hp=[300,300])=>({clock:{frames:clock},animationFrame:clock,outcome:{ended:false},opening:{armed:true,phase:'ACTIVE'},
  specialPrelude:null,nativeLifecycle:{timing:{pause:0,slowdown:0}},combatants:[fighter(hp[0],14),null,null,fighter(hp[1],14),null,null]});

test('a stopped battle clock leaves one numbers-only row that says whether the ticker, the steps or the battle held',()=>{
  const h=stallFixture({view:runningView(3200)});
  h.watch.sample();h.state.probe={advances:480,ticks:0};h.step(BATTLE_STALL_LIMIT.clockStillMs/1000);
  assert.equal(h.rows.length,1);const row=h.rows[0];
  assert.equal(row.type,'BATTLE_STALL');assert.equal(row.reason,'CLOCK_STOPPED');assert.equal(row.clock,3200);
  assert.equal(row.advances,480,'the ticker kept calling the scene');assert.equal(row.ticks,0,'but no battle frame was stepped');
  assert.equal(row.stillMs,8000);assert.equal(row.faults,2);assert.equal(row.slots.length,6);assert.deepEqual(row.slots[1],[0,0,0,0,0,0,0]);
  assert.deepEqual(row.slots[0].slice(3,5),[300,14]);
  h.step(30);assert.equal(h.rows.length,1,'one row per check and battle');
  // Through the journal: only the closed fields survive.
  const j=fixture();j.journal.record('BATTLE_STALL',{...row,displayName:'PRIVATE_NAME',slots:[...row.slots,[9,9,9,9,9,9,9,9]],note:'PRIVATE_NOTE'});
  const kept=j.events().at(-1);
  assert.deepEqual(Object.keys(kept).sort(),['advances','build','clock','document','elapsedMs','engaged','faults','frameDelta','opening','pause','prelude',
    'reason','screen','slots','slowdown','stillMs','ticks','type'].sort());
  assert.equal(kept.slots.length,6);assert.ok(kept.slots.every(r=>r.length===7));
  assert.doesNotMatch(j.journal.exportText(),/PRIVATE/);j.journal.dispose();
});

test('a hidden page, a running clock and a battle that reaches its result never write a stall row',()=>{
  const hidden=stallFixture({view:runningView(100),hidden:true});hidden.step(20);assert.equal(hidden.rows.length,0);
  // The first visible sample starts the window, so eight still seconds need nine samples.
  hidden.state.hidden=false;hidden.step(8);assert.equal(hidden.rows.length,0,'the window starts again when the page is shown');
  hidden.step(1);assert.equal(hidden.rows.length,1);
  const running=stallFixture({view:runningView(0)});
  for(let s=1;s<=40;s++){running.state.view=runningView(s*120,[300-s,300-s]);running.step();}
  assert.equal(running.rows.length,0);
  const ended=stallFixture({view:{...runningView(4000),outcome:{ended:true}},pending:false});ended.step(60);assert.equal(ended.rows.length,0);
});

test('a quiet battle and an ended battle that never reaches its result are reported, at most three rows in all',()=>{
  const quiet=stallFixture({view:runningView(0)});quiet.watch.sample();
  for(let s=1;s<=10;s++){quiet.state.view=runningView(s*120);quiet.step();}
  assert.deepEqual(quiet.rows.map(r=>r.reason),['NO_PROGRESS'],'no HP, TP or status change for 1200 battle frames');
  quiet.state.view={...runningView(1200),outcome:{ended:true}};quiet.step(BATTLE_STALL_LIMIT.endedStillMs/1000+1);
  assert.deepEqual(quiet.rows.map(r=>r.reason),['NO_PROGRESS','ENDED_NO_RESULT']);
  const broken=createBattleStallWatch({readView:()=>{throw new Error('PRIVATE_VIEW');},readProbe:()=>{throw new Error('x');},record:()=>{throw new Error('y');}});
  assert.doesNotThrow(()=>broken.sample());
  const capped=stallFixture({view:runningView(5)});capped.watch.sample();capped.step(9);
  capped.state.view={...runningView(5),outcome:{ended:true}};capped.step(16);
  assert.ok(capped.rows.length<=BATTLE_STALL_LIMIT.rows);
});

const mirrorPartner=()=>({instanceId:'A',tactic:1,nativeProfile:structuredClone(nativeIndividualProfile(createNativeHuntIndividual({
  species:nativeHuntSpeciesByIndex(25),rng:{next:()=>4}})))});
test('a real Free Battle runs to its end with no stall row, and holding it writes CLOCK_STOPPED with no stepped frame',()=>{
  // Live Free Battle options (main.js): the Owner's mirror, a 呼嚕喵 against preset 458's 呼嚕喵, at 2x speed with one
  // watch sample per second. Before the pose-count fix two of these arenas stood still from frame 289 to the time limit.
  for(const arenaIndex of FREE_BATTLE_ARENAS.slice(0,3)){
    const rt=createBattleRuntime({mode:2,battleType:0,seed:7919+arenaIndex,aiPolicy:'IMPROVED_V1',castPolicy:'COMMITTED_V1',taxonomyPolicy:'TAXONOMY_V1',
      burstPolicy:'BURST_V1',burstManual:true,personalityPolicy:'ORIGINAL',playerIndividuals:[mirrorPartner()]});
    rt.chooseFreeBattle({presetIndices:[458],arenaIndex});
    const source=rt.startMatch();let ms=0,ticks=0;const rows=[];
    const watch=createBattleStallWatch({readView:()=>source.getView(),readProbe:()=>({advances:ticks,ticks}),record:(type,data)=>rows.push(data),
      now:()=>ms,isHidden:()=>false,resultPending:()=>false});
    for(let t=0;t<7200*2&&!source.getView().outcome.ended;t++){source.tick();ticks++;if(ticks%120===0){ms+=1000;watch.sample();}}
    assert.equal(source.getView().outcome.reason,'TEAM_DOWN','the mirror is fought to a knockout, not run out on the clock');
    assert.deepEqual(rows,[],'arena '+arenaIndex);rt.dispose?.();
  }
  const rt=createBattleRuntime({mode:2,battleType:0,seed:11,aiPolicy:'IMPROVED_V1',castPolicy:'COMMITTED_V1',personalityPolicy:'ORIGINAL',playerIndividuals:[mirrorPartner()]});
  rt.chooseFreeBattle({presetIndices:[458],arenaIndex:0});
  const source=rt.startMatch();for(let t=0;t<600;t++)source.tick();
  assert.equal(source.getView().outcome.ended,false);
  let ms=0;const rows=[];
  const watch=createBattleStallWatch({readView:()=>source.getView(),readProbe:()=>({advances:Math.floor(ms/16),ticks:600}),record:(type,data)=>rows.push(data),
    now:()=>ms,isHidden:()=>false});
  for(let s=0;s<=8;s++){watch.sample();ms+=1000;}
  assert.equal(rows.length,1);assert.equal(rows[0].reason,'CLOCK_STOPPED');assert.equal(rows[0].ticks,0);assert.equal(rows[0].frameDelta,0);
  assert.ok(rows[0].advances>0);assert.equal(rows[0].slots.filter(r=>r[0]&1).length,2);rt.dispose?.();
});

test('BATTLE_FAULT keeps a closed fault kind and a refusal code, never the message',()=>{
  const h=fixture();
  h.journal.record('BATTLE_FAULT',{fault:'REDRAW',error:new TypeError('PRIVATE_MESSAGE?name=PRIVATE_QUERY')});h.advance();
  h.journal.record('BATTLE_FAULT',{fault:'SETTLE_REFUSED',reason:'BATTLE_PARTY_RESULT_MISMATCH'});h.advance();
  h.journal.record('BATTLE_FAULT',{fault:'PRIVATE_KIND',reason:'private reason'});
  const rows=h.events().filter(e=>e.type==='BATTLE_FAULT');
  assert.deepEqual(rows.map(e=>[e.fault,e.reason,e.errorName]),[['REDRAW',undefined,'TypeError'],['SETTLE_REFUSED','BATTLE_PARTY_RESULT_MISMATCH',undefined],
    [undefined,undefined,undefined]]);
  assert.doesNotMatch(h.journal.exportText(),/PRIVATE|private/);h.journal.dispose();
});

test('the 系統診斷 card shows on this computer and the test site; a public host needs five quick taps on 存檔',()=>{
  for(const host of ['localhost','127.0.0.1','[::1]','test.cyberpartnergame.com'])assert.equal(diagnosticsCardShownOn(host),true,host);
  for(const host of ['cyberpartnergame.com','www.cyberpartnergame.com','orochi771127.github.io','',undefined])assert.equal(diagnosticsCardShownOn(host),false,String(host));
  let t=0;const trigger=new EventTarget(),card={hidden:true,style:{display:'none'}};
  const stop=revealOnRepeatedTaps(trigger,card,{now:()=>t});
  for(let i=0;i<4;i++){trigger.dispatchEvent(new Event('click'));t+=900;}
  t+=3000;trigger.dispatchEvent(new Event('click'));assert.equal(card.hidden,true,'slow taps start again');
  for(let i=0;i<4;i++){t+=300;trigger.dispatchEvent(new Event('click'));}
  assert.equal(card.hidden,false);assert.equal(card.style.display,'');stop();
});
