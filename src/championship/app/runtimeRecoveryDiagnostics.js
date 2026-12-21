import {createChampionshipDiagnosticPort} from './ChampionshipPersistentSavePort.js';

export const DIAGNOSTIC_LIMIT = Object.freeze({entries:32,bytes:8192});
const TYPES=new Set(['BOOT','PAGE_SHOW','PAGE_HIDE','VISIBILITY','SCREEN','LOAD','LOAD_FAILED','ASSET_FAILED',
  'TITLE_RETURN','DOCUMENT_RELOAD','CONTEXT_LOST','CONTEXT_RESTORED','ERROR','REJECTION','CONTINUE_FAILED','RANCH_REPAIRED','AUTO_RESUME','CLOUD_RESTORE','BACKUP_IMPORT',
  // Owner 2026-12-21 (iPhone, Free Battle): 「打到一半他又卡住了又不動」 with no ERROR row. A battle whose clock stops, and
  // every fault the battle screen used to keep to the console, now leave a row.
  'BATTLE_STALL','BATTLE_FAULT']);
const FAULTS=new Set(['REDRAW','VIEW','OBSERVER','SETTLE','SETTLE_REFUSED']);
const STALLS=new Set(['CLOCK_STOPPED','NO_PROGRESS','ENDED_NO_RESULT']);
const SCREENS=new Set(['TITLE','RAISING_HOME','HUNT_FIELD','HUNT_RESULT','HUNT_LOADOUT','GATE_SELECT','BATTLE_SELECT',
  'BATTLE_FIELD','BATTLE_RESULT','CHAMPIONSHIP','SHOP','DATABASE','MEDALS','CAGE_EDIT','PARTNER_LIST','SCHEDULE','HELP','TAMER_INFO']);
const STAGES=new Set(['engine','facilities','partners','scene','arena','fighters','effects','overlay','loading','ready','error','cancelled',
  'loading-card','first-render','audio','gpu-warmup','first-vfx-render']);
const CODES=['NATIVE_CHARACTER_TEXTURE_MISSING','UNVERIFIED_NATIVE_CHARACTER_FRAME','RESIDENT_ART_UNAVAILABLE',
  'RAISING_CORE_ART_UNAVAILABLE','BATTLE_CORE_ART_UNAVAILABLE','BATTLE_CORE_VFX_UNAVAILABLE','LOAD_TIMEOUT','LOAD_STALLED','SAVE_FAILED',
  'CHAMPIONSHIP_MODERN_SAVE_CONFLICT','CHARACTER_RUNTIME_BUNDLE_DISPOSED',
  // Owner 2026-11-04: which ranch check refused a saved layout (longer codes first: matched by includes()).
  'NATIVE_RANCH_OWNERSHIP_OR_RANK_MISMATCH','INVALID_NATIVE_RANCH_MIGRATION','INVALID_PRODUCT_RANCH_ACCESS','RANCH_EXPANSION_WITHOUT_DECKS_LAYOUT',
  'RANCH_EXPANSION_REQUIRED','UNKNOWN_RANCH_LAYOUT','INVALID_PRODUCT_RANCH','INVALID_NATIVE_RANCH'];
const NAMES=new Set(['Error','TypeError','RangeError','SyntaxError','SecurityError','QuotaExceededError','AbortError','ChampionshipCageEditError']);
const SOURCES=new Set(['save-and-quit','raising-load-return','raising-load-reload']);
const kind='CHAMPIONSHIP_RUNTIME_DIAGNOSTICS';
const boundedInt=n=>Number.isFinite(n)?Math.max(0,Math.min(2147483647,Math.round(n))):0;
const code=message=>CODES.find(c=>typeof message==='string'&&message.includes(c))??'OTHER';

// Never retain raw messages, URL queries, stacks, names or application state.
function sanitize(row) {
  if(!row||!TYPES.has(row.type)||!/^[a-f0-9]{8}$/.test(row.document))return null;
  const out={type:row.type,document:row.document,build:/^main-[A-Z0-9]+\.js$/.test(row.build)?row.build:'source',
    elapsedMs:boundedInt(row.elapsedMs),screen:SCREENS.has(row.screen)?row.screen:'UNKNOWN'};
  if(STAGES.has(row.stage))out.stage=row.stage;
  if(['start','done','error'].includes(row.phase))out.phase=row.phase;
  if(['raising','hunt','battle'].includes(row.area))out.area=row.area;
  if(CODES.includes(row.code)||row.code==='OTHER')out.code=row.code;
  if(NAMES.has(row.errorName))out.errorName=row.errorName;
  if(SOURCES.has(row.source))out.source=row.source;
  if(Number.isInteger(row.gpuWarmupGroups)&&row.gpuWarmupGroups>=0&&row.gpuWarmupGroups<=82)out.gpuWarmupGroups=row.gpuWarmupGroups;
  for(const key of ['persisted','wasDiscarded'])if(typeof row[key]==='boolean')out[key]=row[key];
  if(['navigate','reload','back_forward'].includes(row.navigation))out.navigation=row.navigation;
  if(['hidden','visible'].includes(row.visibility))out.visibility=row.visibility;
  if(['PIXI','OTHER'].includes(row.renderer))out.renderer=row.renderer;
  // Where the home-screen app resumed to after an unannounced reload, and how the Hunt map was drawn.
  if(SCREENS.has(row.target)||row.target==='DATA_ARENA')out.target=row.target;
  if(['THREE','FLAT'].includes(row.map))out.map=row.map;
  if(FAULTS.has(row.fault))out.fault=row.fault;
  // A refused settlement names its reason code; a stall names which check fired.
  if(typeof row.reason==='string'&&(STALLS.has(row.reason)||(row.type==='BATTLE_FAULT'&&/^[A-Z][A-Z0-9_]{2,47}$/.test(row.reason))))out.reason=row.reason;
  // A stalled battle: numbers only (frames, counts), never names or saved values.
  for(const key of ['clock','stillMs','frameDelta','advances','ticks','pause','slowdown','engaged','faults'])if(Number.isFinite(row[key]))out[key]=boundedInt(row[key]);
  for(const key of ['prelude','opening'])if(typeof row[key]==='boolean')out[key]=row[key];
  if(Array.isArray(row.slots))out.slots=row.slots.slice(0,6).filter(Array.isArray).map(entry=>entry.slice(0,7).map(n=>Number.isFinite(n)?boundedInt(n):0));
  if(typeof row.module==='string'&&/^src\/championship\/[a-zA-Z0-9_/-]+\.js:\d+:\d+$/.test(row.module))out.module=row.module.slice(0,200);
  if(typeof row.asset==='string'&&/^assets\/production\/[a-zA-Z0-9_/-]+(?:\/[a-zA-Z0-9_.-]+)*\.(png|webp|json|svg|glb)$/.test(row.asset)
    &&!row.asset.split('/').some(p=>p==='..'||p==='.')&&row.asset.length<=200)out.asset=row.asset;
  return out;
}
function read(text) {
  try{if(typeof text!=='string'||text.length>DIAGNOSTIC_LIMIT.bytes)return [];
    const p=JSON.parse(text);return p?.kind===kind&&p.schemaVersion===1&&Array.isArray(p.events)
      ?p.events.slice(-DIAGNOSTIC_LIMIT.entries).map(sanitize).filter(Boolean):[];
  }catch{return [];}
}

// Drop routine progress before document/lifecycle/failure and battle/hunt-boundary
// evidence. Keep chronological order and the newest event within the same cap.
// Owner 2026-11-12 (iPhone): the page was killed entering a Hunt, and the next
// document's BOOT evicted the only row that said where it had been. Each
// document's last SCREEN and the Hunt entry steps now outlive routine progress.
function evict(events) {
  const lastScreen=new Map();events.forEach((e,i)=>{if(e.type==='SCREEN')lastScreen.set(e.document,i);});
  let index=events.findIndex((e,i)=>i<events.length-1&&e.type==='LOAD'&&e.area!=='hunt'
    &&!(e.area==='battle'&&['overlay','scene','ready','loading-card','first-render','audio','gpu-warmup','first-vfx-render'].includes(e.stage)));
  if(index<0)index=events.findIndex((e,i)=>i<events.length-1&&e.type==='SCREEN'&&lastScreen.get(e.document)!==i);
  events.splice(index<0?0:index,1);
}

// Owner 2026-12-21: 「正式服我覺得要把這個拿掉」. The 系統診斷 card is for this computer and the test site;
// a public host keeps recording but shows the card only after the reveal gesture (settingsPanel.js).
const DIAGNOSTIC_CARD_HOSTS=new Set(['localhost','127.0.0.1','[::1]','::1','test.cyberpartnergame.com']);
export function diagnosticsCardShownOn(hostname){return DIAGNOSTIC_CARD_HOSTS.has(String(hostname??''));}

// Owner 2026-12-21 (Free Battle, both sides alive, 「打到一半他又卡住了又不動」): the export had no ERROR row
// and could not say whether the battle or only its picture had stopped. Sampled about once a second while a
// battle is on screen, this writes at most one row per check and three per battle. It only reads the published
// view and the scene's own counters: it never steps, pauses or changes the battle.
//  CLOCK_STOPPED   the battle clock has not moved for clockStillMs on a visible page
//  NO_PROGRESS     the clock ran quietFrames with no HP, TP, status or knock-down change on any fighter
//  ENDED_NO_RESULT the battle ended but the field is still up endedStillMs later
// advances = scene ticker callbacks and ticks = battle frames stepped in that window (0 advances: the ticker
// itself stopped; advances but no ticks: the scene ran without stepping; ticks but no clock: the battle held).
export const BATTLE_STALL_LIMIT=Object.freeze({clockStillMs:8000,quietFrames:1200,endedStillMs:15000,rows:3});
const finiteOr0=n=>Number.isFinite(Number(n))?Number(n):0;
function stallSlots(view){
  const flow=view?.nativeLifecycle?.normalFlow?.slots??[],reactions=view?.nativeLifecycle?.reactions?.combatants??[];
  return (Array.isArray(view?.combatants)?view.combatants:[]).slice(0,6).map((c,i)=>c?.present
    ?[1|(c.down?2:0)|(c.engaged?4:0)|(reactions[i]?.suspended?8:0),finiteOr0(flow[i]?.state??c.state),finiteOr0(reactions[i]?.notification),
      finiteOr0(c.hp?.current),finiteOr0(c.resource?.current),finiteOr0(c.cooldown),finiteOr0(c.status?.code)]
    :[0,0,0,0,0,0,0]);
}
const progressOf=view=>(Array.isArray(view?.combatants)?view.combatants:[]).map(c=>c?.present
  ?[c.hp?.current,c.resource?.current,c.status?.code,c.down?1:0].join(','):'-').join('|');
export function createBattleStallWatch({readView,readProbe=()=>null,record,now=()=>globalThis.performance.now(),
  isHidden=()=>globalThis.document?.hidden===true,resultPending=()=>true,faults=()=>0,limit=BATTLE_STALL_LIMIT}={}) {
  const said=new Set();let clockBase=null,quietBase=null,endedAt=null;
  const probe=()=>{try{const p=readProbe();return {advances:finiteOr0(p?.advances),ticks:finiteOr0(p?.ticks)};}catch{return {advances:0,ticks:0};}};
  function write(reason,view,stillMs,base){
    if(said.has(reason)||said.size>=limit.rows)return;
    said.add(reason);
    const p=probe();let count=0;try{count=finiteOr0(faults());}catch{}
    try{record('BATTLE_STALL',{reason,clock:finiteOr0(view.clock?.frames),stillMs,
      frameDelta:base?finiteOr0(view.animationFrame)-base.frame:0,advances:base?p.advances-base.advances:0,ticks:base?p.ticks-base.ticks:0,
      pause:finiteOr0(view.nativeLifecycle?.timing?.pause),slowdown:finiteOr0(view.nativeLifecycle?.timing?.slowdown),
      engaged:(view.combatants??[]).filter(c=>c?.present&&c.engaged).length,prelude:Boolean(view.specialPrelude),
      opening:Boolean(view.opening?.armed&&view.opening.phase!=='ACTIVE'),faults:count,slots:stallSlots(view)});}catch{}
  }
  function sample(){
    if(said.size>=limit.rows)return;
    // A hidden page does not play; the window starts again when it is shown.
    let hidden=false;try{hidden=isHidden();}catch{}
    if(hidden){clockBase=null;quietBase=null;endedAt=null;return;}
    let view=null;try{view=readView();}catch{}
    if(!view)return;
    const t=now(),clock=finiteOr0(view.clock?.frames),frame=finiteOr0(view.animationFrame);
    if(view.outcome?.ended){
      clockBase=null;quietBase=null;
      let pending=false;try{pending=resultPending();}catch{}
      if(!pending){endedAt=null;return;}
      endedAt??=t;
      if(t-endedAt>=limit.endedStillMs)write('ENDED_NO_RESULT',view,t-endedAt,null);
      return;
    }
    endedAt=null;
    if(!clockBase||clockBase.clock!==clock)clockBase={clock,at:t,frame,...probe()};
    else if(t-clockBase.at>=limit.clockStillMs)write('CLOCK_STOPPED',view,t-clockBase.at,clockBase);
    const progress=progressOf(view);
    if(!quietBase||quietBase.progress!==progress)quietBase={progress,clock,at:t,frame,...probe()};
    else if(clock-quietBase.clock>=limit.quietFrames)write('NO_PROGRESS',view,t-quietBase.at,quietBase);
  }
  return Object.freeze({sample,reported:()=>[...said]});
}

// Observe one existing renderer call, without rendering, ticking or waiting.
// A successful return confirms command submission, not compositor/GPU paint.
export function observeBattleFirstRender({renderer,record,isActive=()=>true}={}) {
  const original=renderer?.render;
  if(typeof original!=='function')return ()=>{};
  let started=false,stopped=false;
  const write=phase=>{try{record('LOAD',{area:'battle',stage:'first-render',phase,renderer:'PIXI'});}catch{}};
  function observed(...args){
    const target=args[0]?.target??args[1]?.renderTexture;
    if(stopped||started||!isActive()||(target&&target!==renderer.view?.renderTarget))return original.apply(this,args);
    started=true;write('start');
    try{const result=original.apply(this,args);write('done');return result;}
    finally{stop();}
  }
  function stop(){stopped=true;if(renderer.render===observed)renderer.render=original;}
  try{renderer.render=observed;}catch{return ()=>{};}
  return stop;
}

export function createRuntimeRecoveryDiagnostics({storage=()=>globalThis.localStorage,win=globalThis.window,
  doc=globalThis.document,now=()=>globalThis.performance.now(),getScreen=()=> 'TITLE',getRenderer=()=> 'OTHER',build='source',onRecord=null,
  documentId=()=>{let n;try{n=globalThis.crypto.getRandomValues(new Uint32Array(1))[0];}catch{n=Math.floor(Math.random()*4294967296);}return n.toString(16).padStart(8,'0');}}={}) {
  const document=documentId(),start=now(),cleanups=[];
  let port=null,events=[],persistent=false,observer=typeof onRecord==='function'?onRecord:null;
  try{port=createChampionshipDiagnosticPort(typeof storage==='function'?storage():storage);events=read(port.read());persistent=true;}catch{}
  function record(type,data={}) {
    if(!TYPES.has(type))return;
    const error=data.error;
    const module=typeof error?.stack==='string'?error.stack.match(/src\/championship\/[a-zA-Z0-9_/-]+\.js:\d+:\d+/)?.[0]:null;
    let asset=null;
    try{const path=new URL(data.url,doc?.baseURI).pathname;asset=path.match(/assets\/production\/.+$/)?.[0];}catch{}
    let screen='UNKNOWN';try{screen=getScreen();}catch{}
    const row=sanitize({...data,type,document,build,elapsedMs:now()-start,screen,
      ...(error?{code:code(error.message),errorName:error.name,module}:{}),...(asset?{asset}:{})});
    if(!row)return;
    // Native frame errors may repeat every tick. One identical event is enough.
    const signature=r=>JSON.stringify({...r,elapsedMs:0});
    if(events.at(-1)&&signature(events.at(-1))===signature(row))return;
    // A failed write leaves newer evidence only in memory; rereading the stale
    // stored ring must not discard it on the next event.
    try{if(port&&persistent){const stored=read(port.read());if(stored.length)events=stored;}}catch{persistent=false;}
    events.push(row);while(events.length>DIAGNOSTIC_LIMIT.entries)evict(events);
    let text=JSON.stringify({schemaVersion:1,kind,events});
    while(new TextEncoder().encode(text).length>DIAGNOSTIC_LIMIT.bytes-64&&events.length){evict(events);text=JSON.stringify({schemaVersion:1,kind,events});}
    try{if(port){port.write(text);persistent=true;}}catch{persistent=false;}
    if(observer){try{observer(row);}catch{}}
  }
  const listen=(target,event,fn,capture=false)=>{target?.addEventListener?.(event,fn,capture);cleanups.push(()=>target?.removeEventListener?.(event,fn,capture));};
  record('BOOT',{navigation:win?.performance?.getEntriesByType?.('navigation')?.[0]?.type,wasDiscarded:doc?.wasDiscarded});
  listen(win,'pageshow',e=>record('PAGE_SHOW',{persisted:e.persisted}));
  listen(win,'pagehide',e=>record('PAGE_HIDE',{persisted:e.persisted}));
  listen(doc,'visibilitychange',()=>record('VISIBILITY',{visibility:doc.visibilityState}));
  listen(win,'error',e=>record('ERROR',{error:e.error??{name:'Error',message:''}}));
  listen(win,'unhandledrejection',e=>record('REJECTION',{error:e.reason instanceof Error?e.reason:{name:'Error',message:''}}));
  for(const [event,type]of [['webglcontextlost','CONTEXT_LOST'],['webglcontextrestored','CONTEXT_RESTORED']])
    listen(win,event,e=>record(type,{renderer:getRenderer(e.target)}),true);
  return Object.freeze({record,setObserver(fn){observer=typeof fn==='function'?fn:null;},exportText(){return JSON.stringify({schemaVersion:1,kind,persistent,events});},
    dispose(){for(const cleanup of cleanups)cleanup();observer=null;}});
}
