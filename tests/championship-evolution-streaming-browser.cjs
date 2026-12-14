// Dedicated loopback CI regression. Production files remain unchanged.
// Test-only response transforms expose app state and trigger the real native
// evolution state machine on a synthetic owned resident; no renderer/clock mock.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const base=process.argv[2]||'http://127.0.0.1:8765/';
const engine=process.argv[3]||'chromium';
const out=process.argv[4]||'.tmp/browser-qa/evolution';
const baseline=process.argv.includes('--baseline');
const TARGET=21,TARGET_ID=`species-${String(TARGET).padStart(3,'0')}`;
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
const exactReplace=(s,a,b)=>{assert.equal(s.split(a).length,2,`Unique test seam: ${a}`);return s.replace(a,b);};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
/** An Etc/GMT zone (whole hours, no daylight saving) where the local hour is about 12 right now. */
function middayTimeZone(now=new Date()){
  let offset=12-now.getUTCHours();
  if(offset>12)offset-=24;if(offset<-12)offset+=24;
  // Etc/GMT names invert the sign: Etc/GMT-8 is UTC+8.
  return offset===0?'Etc/GMT':`Etc/GMT${offset>0?'-':'+'}${Math.abs(offset)}`;
}
// Test-only bounded writer history survives the preparation/window boundary.
// No stored values are copied; preference change records contain only IDs and
// the known boolean hint flag. Stack capture adds overhead, not a timing control.
function observeEvolutionStorage(){
 const diagnostic={events:[],dropped:0,observerErrors:0,truncated:0,phase:'preparation'};
 let sequence=0;const set=Storage.prototype.setItem,get=Storage.prototype.getItem;
 const record=(type,detail)=>{
  try{
   if(diagnostic.events.length>=256){diagnostic.dropped++;return null;}
   const raw=new Error().stack||'';if(raw.length>4096)diagnostic.truncated++;
   const entry={sequence:++sequence,type,timeMs:performance.now(),epochMs:performance.timeOrigin+performance.now(),phase:diagnostic.phase,stack:raw.slice(0,4096),...detail};
   diagnostic.events.push(entry);return entry;
  }catch{diagnostic.observerErrors++;return null;}
 };
 globalThis.__freezeWrites=[];
 Storage.prototype.setItem=function(k,v){
  const key=String(k);globalThis.__freezeWrites.push(key);
  let entry=null;
  try{if(key.length>256)diagnostic.truncated++;entry=record('setItem',{key:key.slice(0,256),local:this===globalThis.localStorage,existedBefore:get.call(this,key)!==null,valueLength:typeof v==='string'?v.length:null});}catch{diagnostic.observerErrors++;}
  try{const result=set.call(this,k,v);if(entry)entry.succeeded=true;return result;}
  catch(error){if(entry)entry.succeeded=false;throw error;}
 };
 globalThis.__freezeStorageQA={
  begin(){
   // Synchronous: no browser task can write between keys and counter reset.
   const keys=Object.keys(localStorage),preparationWriteKeys=[...new Set(globalThis.__freezeWrites)];
   globalThis.__freezeWrites=[];diagnostic.phase='evolution';
   const marker=record('window-start',{});
   return {keys,preparationWriteKeys,timeMs:marker?.timeMs??null,epochMs:marker?.epochMs??null};
  },
  preferenceChange(changed,raisingHintSeen){
   try{if(changed.length>32)diagnostic.truncated++;record('preference-change',{changed:changed.slice(0,32),raisingHintSeen:raisingHintSeen===true});}catch{diagnostic.observerErrors++;}
  },
  snapshot(){return {...diagnostic,events:diagnostic.events.map(x=>({...x}))};}
 };
 globalThis.__freezeRaf=0;function frame(){globalThis.__freezeRaf++;requestAnimationFrame(frame)}requestAnimationFrame(frame);
}
const results=[];
// Baseline evidence must never masquerade as a candidate summary.
const summaryPath=`${out}/${engine}-${baseline?'baseline-':''}summary.json`;
const writeSummary=(status,failure)=>fs.writeFile(summaryPath,JSON.stringify({status,runKind:baseline?'baseline':'candidate',results,...(failure?{failure}: {})},null,2));
(async()=>{
 await fs.mkdir(out,{recursive:true});await writeSummary('RUNNING');
 const catalog=JSON.parse(await fs.readFile('src/data/championship/public-character-catalog.v1.json','utf8'));
 // The target must still draw its original streamed atlas: species drawn with reviewed art
 // (reviewed-animation-selection.v1.json, #114) retire their original pages, so they have no
 // late sequence-39 page to withhold. species-035 moved to reviewed art, and GR04 (036) to the chibi set
 // (2026-11-27); Koromon (021) still streams its original pages.
 const selection=JSON.parse(await fs.readFile('src/data/championship/reviewed-animation-selection.v1.json','utf8'));
 assert.ok(!selection.characters.some(x=>x.speciesId===TARGET_ID),`${TARGET_ID} is drawn with reviewed art; pick a native streamed target`);
 const binding=catalog.speciesBindings.find(x=>x.speciesId===TARGET_ID);
 const config=catalog.characters.find(x=>x.entityId===binding.entityId);
 const runtime=JSON.parse(await fs.readFile(config.runtimePath,'utf8'));
 const sequence=runtime.sides.main.animations.find(x=>x.id===39);
 assert.ok(sequence?.frames.length&&runtime.streaming,'Real streamed target sequence39');
 const pages=[...new Set(sequence.frames.map(f=>runtime.streaming.texturePages[f.texture]))];
 const initial=new Set(runtime.sides.main.animations.find(x=>x.id===0).frames.map(f=>runtime.streaming.texturePages[f.texture]));
 const delayed=pages.filter(p=>!initial.has(p));assert.ok(delayed.length,'Target39 must have noninitial pages');
 const targetPaths=new Set(delayed.map(p=>'/'+path.posix.join(path.posix.dirname(config.runtimePath),runtime.streaming.pages[p].image)));
 const browser=await ({chromium,webkit}[engine]).launch({headless:true});
 try{
  for(const mode of baseline?['baseline']:['delay','reject']){
   // The ranch runs on the device's local time and partners sleep from 22:00; a drag at night lands on a sleeping
   // partner's card. Pick a whole-hour time zone whose local time is now about noon, so the gate is daytime at any
   // hour the CI runs. The clock itself is real and unmocked.
   const context=await browser.newContext({viewport:engine==='webkit'?{width:390,height:844}:{width:320,height:712},deviceScaleFactor:engine==='webkit'?3:1,isMobile:true,hasTouch:true,locale:'zh-TW',timezoneId:middayTimeZone()});
   const page=await context.newPage();page.setDefaultTimeout(120000);
   const evidence={mode,engine,target:TARGET,targetEntity:config.entityId,targetPaths:[...targetPaths],errors:[],console:[],network:[],httpFailures:[],requestFailures:[],writes:[]};
   let release,blocked=0,allow=false,baselinePresenterRequests=0,baselineCareRequests=0;const injectedRequests=new WeakSet();
   const barrier=new Promise(r=>release=r);
   page.on('pageerror',e=>evidence.errors.push(e.message));
   page.on('console',m=>{if(['error','warning'].includes(m.type()))evidence.console.push({type:m.type(),text:m.text(),location:m.location()})});
   page.on('response',r=>{if(targetPaths.has(new URL(r.url()).pathname))evidence.network.push({url:r.url(),status:r.status()});if(r.status()>=400)evidence.httpFailures.push({url:r.url(),status:r.status(),method:r.request().method(),injected:injectedRequests.has(r.request())})});
   page.on('requestfailed',r=>evidence.requestFailures.push({url:r.url(),failure:r.failure()?.errorText,method:r.method(),injected:injectedRequests.has(r)}));
   await page.addInitScript(observeEvolutionStorage);
   // Shared-streamed target control: both owned residents begin with seq0.
   // A previously unseen species is eagerly loaded by production roster and
   // cannot reproduce the cached-streaming missing39 incident.
   await page.route(url=>url.origin===new URL(base).origin&&url.pathname==='/tests/fixtures/championship-owned-party.html',async route=>{
    const response=await route.fetch();let text=await response.text();
    text=exactReplace(text,"speciesId:'species-034',displayName:'乙隊驗收'",`speciesId:'${TARGET_ID}',displayName:'乙隊驗收'`);
    text=exactReplace(text,'nativeHuntSpeciesByIndex(34),rng:{next:()=>11}',`nativeHuntSpeciesByIndex(${TARGET}),rng:{next:()=>11}`);
    await route.fulfill({response,body:text});
   });
   await page.route('**/src/championship/app/championshipStandaloneApp.js' ,async route=>{
    const response=await route.fetch();let text=await response.text();
    text="import {beginNativeRaisingEvolution as __testBeginEvolution} from '../raising/nativeRaisingActor.js';\n"+text;
    text=exactReplace(text,'    getRaisingState() {',`    __testBeginEvolution(target) {
      const id = requireSession().getRaisingHomeSnapshot().residents[0].residentId;
      const actor = nativeRaisingActor(id);
      if (!actor || actor.evolution) throw Error('TEST_RESIDENT_NOT_READY');
      __testBeginEvolution(actor,{target,productChoiceConfirmed:true},{next:()=>11},raisingFoods);
      publishRaising(); return id;
    },
    getRaisingState() {`);
    await route.fulfill({response,body:text});
   });
   await page.route(url=>url.origin===new URL(base).origin&&url.pathname==='/src/championship/app/main.js',async route=>{
    const response=await route.fetch();let text=await response.text();
    text=exactReplace(text,'scene = next; owner.stopTimer();','scene = next; globalThis.__freezeScene = scene; owner.stopTimer();');
    text+='\nObject.defineProperty(globalThis,"__freezeApp",{get:()=>app});Object.defineProperty(globalThis,"__freezeSource",{get:()=>raisingSource});\n';
    text+='\nsettings.store.subscribe((values,changed)=>globalThis.__freezeStorageQA?.preferenceChange(changed,values.raisingHintSeen));\n';
    await route.fulfill({response,body:text});
   });
   if(baseline)await page.route('**/src/championship/presentation/intRh2/createRaisingFieldPixiPresentation.js',async route=>{
    // The historical presenter requires the historical zoom API. Isolate that
    // dependency under a test-only URL so current modules keep their own API.
    const original=await fs.readFile('.tmp/evolution-baseline-presenter.js','utf8');
    const body=exactReplace(original,"from './raisingZoomInput.js'","from './evolution-baseline-zoom.js'");
    baselinePresenterRequests++;await route.fulfill({status:200,contentType:'text/javascript',body});
   });
   // The historical presenter also loads the platter and cake vectors of its day; they have left the
   // repository, so they come from the same historical commit (see the workflow), never from current art.
   if(baseline)await page.route(/\/assets\/production\/raising-care-r1\/(?:feast|cake)-[0-3]\.svg(?:\?.*)?$/,async route=>{
    const name=new URL(route.request().url()).pathname.split('/').pop();
    baselineCareRequests++;await route.fulfill({status:200,contentType:'image/svg+xml',body:await fs.readFile(`.tmp/evolution-baseline-care/${name}`)});
   });
   if(baseline)await page.route('**/src/championship/presentation/intRh2/evolution-baseline-zoom.js',async route=>{
    const body=await fs.readFile('.tmp/evolution-baseline-zoom.js','utf8');
    evidence.baselineZoomSHA256=require('node:crypto').createHash('sha256').update(body).digest('hex');
    assert.equal(evidence.baselineZoomSHA256,'ed564907fee53887838421ab43a00e26d1f86edd6eb8482b69cd356636de8085','Exact historical zoom bytes required');
    await route.fulfill({status:200,contentType:'text/javascript',body});
   });
   await page.route('**/*',async route=>{
    if(!targetPaths.has(new URL(route.request().url()).pathname)||allow)return route.fallback();
    blocked++;if(mode==='reject'){injectedRequests.add(route.request());return route.fulfill({status:503,body:'Controlled target sequence39 failure'});}
    await barrier;await route.continue();
   });
   const save=async()=>{const storage=await page.evaluate(()=>({diagnostic:globalThis.__freezeStorageQA?.snapshot()??{unavailable:true},boundary:globalThis.__freezeEvolutionBoundary??null})).catch(error=>({diagnostic:{unavailable:true,error:String(error)}}));evidence.storageDiagnostics=storage.diagnostic;evidence.storageBoundary??=storage.boundary;evidence.writes=await page.evaluate(()=>[...new Set(globalThis.__freezeWrites)]).catch(()=>[]);await fs.writeFile(`${out}/${engine}-${mode}.json`,JSON.stringify(evidence,null,2));};
   const snapshot=()=>page.evaluate(()=>({life:__freezeApp.getRaisingLifecycleFrame(),scene:__freezeScene.getDiagnostics(),playable:__freezeScene.isPlayable,raf:__freezeRaf,residents:__freezeSource.getFrame().residents.map(r=>({id:r.creatureId,speciesId:r.speciesId})),actor:__freezeApp.getRaisingActorFrame(__freezeApp.getRaisingLifecycleFrame().evolution?.instanceId)}));
   const mark=phase=>console.log(JSON.stringify({engine,mode,phase,time:new Date().toISOString()}));
   try{
    mark('prepare-valid-owned-fixture');
    // Existing fixture constructs a valid isolated local profile, not user data.
    await page.goto(new URL('tests/fixtures/championship-owned-party.html',base).href);
    await page.locator('#prepare-practice').click();await page.locator('#status').filter({hasText:'受控存檔已準備'}).waitFor();
    await page.goto(new URL('championship.html?presentation=developer',base).href);
    await page.locator('#cm-login').waitFor();
    if(await page.locator('#cm-film-skip').isVisible()){await page.locator('#cm-film-skip').click();await page.locator('#cm-opening-film').waitFor({state:'hidden'});}
    await page.waitForFunction(()=>document.querySelector('#cm-login')?.disabled===false);
    assert.equal(await page.evaluate(()=>Object.getOwnPropertyDescriptor(globalThis,'__freezeApp')?.get instanceof Function),true,'Exact main.js test seam installed (including cache query)');
    await page.locator('#cm-login').click();await page.locator('#cm-continue').click();
    await page.waitForFunction(()=>globalThis.__freezeScene?.isPlayable===true&&document.querySelector('.int-rh2-field-host')?.dataset.loadState==='ready');
    // First-entry hint persistence is preparation, not an evolution side effect.
    // Observe its real debounced write before taking the storage boundary;
    // do not flush, seed a key, sleep, or allow new keys during evolution.
    const preferenceReady=await page.waitForFunction(()=>{
      const events=globalThis.__freezeStorageQA?.snapshot().events||[];
      const hint=[...events].reverse().find(e=>e.type==='preference-change'&&e.raisingHintSeen===true&&e.changed?.includes('raisingHintSeen'));
      if(!hint)return false;
      const write=events.find(e=>e.type==='setItem'&&e.key==='championshipModernSave:preferences:v1'&&e.local&&e.succeeded===true&&e.sequence>hint.sequence);
      return write&&localStorage.getItem(write.key)!==null?{hintSequence:hint.sequence,writeSequence:write.sequence,hintTimeMs:hint.timeMs,writeTimeMs:write.timeMs,phase:write.phase}:false;
    },null,{timeout:15000});
    evidence.preparationPreferenceWrite=await preferenceReady.jsonValue();await preferenceReady.dispose();
    assert.equal(evidence.preparationPreferenceWrite.phase,'preparation','Initial hint preference must settle before the evolution measurement');
    // Required system mail can open during startup. The runtime deliberately
    // pauses native lifecycle ticks until it is acknowledged. Close the real
    // UI before beginning the fixture's direct evolution intent.
    const mailAck=page.locator('.int-rh2-letter__ack');
    if(await page.evaluate(()=>__freezeApp.getRaisingLifecycleFrame().mailbox?.activeId!=null)){
      await mailAck.click();
      await page.waitForFunction(()=>__freezeApp.getRaisingLifecycleFrame().mailbox?.activeId==null);
      mark('startup-mail-acknowledged');
    }
    mark('actual-home-ready');
    evidence.before=await snapshot();assert.equal(evidence.before.life.evolution,null);
    const ownedId=evidence.before.residents[0].id;assert.equal(evidence.before.residents.length,2);
    assert.ok(evidence.before.residents[0].speciesId.endsWith('species-034'));
    assert.equal(new Set(evidence.before.residents.map(r=>r.id)).size,2,'Distinct owned residents');
    assert.ok(evidence.before.residents.some(r=>r.speciesId.endsWith(TARGET_ID)),'Target is an already-streamed resident');
    assert.equal(blocked,0,'Target39 page has not been requested before evolution');
    assert.deepEqual(evidence.network,[],'No target39 response before evolution');
    const loadedPages=evidence.before.scene.characterArt.textureMemory.atlasPages;
    assert.ok(loadedPages.some(p=>p.entityId===config.entityId),'Target initial atlas is actually resident');
    // Reviewed-art pages (side 'reviewed') carry no imageUrl and are never target pages.
    assert.ok(!loadedPages.some(p=>p.imageUrl&&targetPaths.has(new URL(p.imageUrl).pathname)),'Target39 page absent from real loaded atlas diagnostics');
    if(baseline){assert.ok(baselinePresenterRequests>0,'Baseline presenter response actually installed');assert.ok(evidence.baselineZoomSHA256,'Historical zoom dependency actually loaded');assert.ok(baselineCareRequests>=8,'Historical platter and cake pictures actually served');}
    assert.deepEqual(evidence.errors,[],'No startup page error');
    evidence.preparation={console:evidence.console,httpFailures:evidence.httpFailures,requestFailures:evidence.requestFailures};
    evidence.console=[];evidence.httpFailures=[];evidence.requestFailures=[];
    mark(`begin-native-evolution-target${TARGET}-sequence39`);
    evidence.storageBoundary=await page.evaluate(target=>{globalThis.__freezeEvolutionBoundary=globalThis.__freezeStorageQA.begin();__freezeApp.__testBeginEvolution(target);return globalThis.__freezeEvolutionBoundary;},TARGET);
    const storageBefore=evidence.storageBoundary.keys;
    if(baseline){
     await page.waitForFunction(()=>globalThis.__freezeApp.getRaisingLifecycleFrame().evolution!==null);
     for(let i=0;i<150&&!evidence.errors.some(x=>x.includes(`NATIVE_CHARACTER_TEXTURE_MISSING:${config.entityId}:39:`));i++)await delay(100);
     evidence.baselineState=await snapshot();evidence.baselinePresenterRequests=baselinePresenterRequests;evidence.interceptedRequests=blocked;
     assert.ok(evidence.errors.some(x=>x.includes(`NATIVE_CHARACTER_TEXTURE_MISSING:${config.entityId}:39:`)),'Baseline reproduces exact exception in actual browser');
     evidence.status='EXPECTED_BASELINE_REPRODUCED';await page.screenshot({path:`${out}/${engine}-baseline.png`,fullPage:true});
    }else{
     await page.waitForFunction(expected=>JSON.parse(document.querySelector('.int-rh2-field-host').dataset.residentAssets||'[]').some(x=>x.state===expected),mode==='reject'?'error':'loading');
     for(let i=0;i<1200&&blocked===0;i++)await delay(100);
     assert.ok(blocked>0,'Actual sequence39 image intercepted');
     mark('target39-intercepted');
     evidence.pending=await snapshot();assert.equal(evidence.pending.playable,false);
     const existingTarget=evidence.before.residents.find(r=>r.id!==ownedId);
     assert.equal(evidence.pending.scene.residentAssets.find(r=>r.creatureId===existingTarget.id).state,'ready','Existing target resident stays independently ready');
     assert.equal(evidence.pending.life.evolution.phase,0);assert.equal(evidence.pending.life.evolution.reveal,false);
     await delay(700);evidence.stillPending=await snapshot();
     assert.equal(evidence.stillPending.life.evolution.totalFrames,evidence.pending.life.evolution.totalFrames,'Native evolution clock is paused');
     assert.deepEqual(evidence.stillPending.actor,evidence.pending.actor,'Source native frame unchanged while target pending');
     assert.ok(evidence.stillPending.raf>evidence.pending.raf,'Browser animation loop remains alive');
     // Exercise real visibility handlers with a labelled synthetic event;
     // this is not proof of OS/iPhone process suspension.
     await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
     await delay(250);
     await page.evaluate(()=>{delete document.hidden;delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'));});
     evidence.syntheticVisibilityResume=await snapshot();
     assert.equal(evidence.syntheticVisibilityResume.life.evolution.totalFrames,evidence.pending.life.evolution.totalFrames,'Visibility resume does not advance unready lifecycle');
     await page.screenshot({path:`${out}/${engine}-${mode}-pending.png`,fullPage:true});
     if(mode==='reject'){
      const retry=page.locator('.int-rh2-resident-assets--recovery [data-load-action="retry"]');await retry.waitFor({state:'visible'});
      evidence.retry=await retry.evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {inert:!!el.closest('[inert]'),hit:hit===el||el.contains(hit),rect:r.toJSON(),viewport:[innerWidth,innerHeight],z:getComputedStyle(el.parentElement).zIndex}});
      assert.equal(evidence.retry.inert,false);assert.equal(evidence.retry.hit,true);assert.ok(evidence.retry.rect.y>=0&&evidence.retry.rect.bottom<=evidence.retry.viewport[1]);
      mark('real-retry-click');allow=true;release();await retry.click();
     }else{allow=true;release();}
     await page.waitForFunction(()=>!__freezeApp.getRaisingLifecycleFrame().evolution&&__freezeScene.isPlayable===true);
     mark('native-evolution-completed');
     evidence.after=await snapshot();assert.deepEqual(evidence.after.residents,evidence.before.residents.map(r=>r.id===ownedId?{...r,speciesId:r.speciesId.replace(/species-\d+$/, TARGET_ID)}:r),'Same owned resident, no duplication/reset');assert.equal(evidence.after.life.message?.target,TARGET);assert.equal(evidence.after.life.message?.kind,'EVOLVED');
     // Evolution completion starts ordinary idle streaming and a 2.8-second
     // auto-dismiss ceremony -- or, in the arcade themes (2026-10-28), the
     // evolution runner's own auto-dismissing panel in its place. Either may
     // finish between protocol round-trips. Do not require permanent readiness
     // or force the overlay off.
     const ceremony=page.locator('.cm-ceremony[data-kind="evolve"], .cm-morph').first();
     evidence.ceremonyObserved=await ceremony.isVisible();
     // Let the production auto-dismiss timer finish; no synthetic dismissal.
     await ceremony.waitFor({state:'detached'});
     await page.waitForFunction(()=>__freezeScene.isPlayable===true&&
       document.querySelector('.int-rh2-field-host')?.inert===false&&
       document.querySelector('.int-rh2-resident-assets--recovery')?.hidden===true);
     // Real browser pointer input after recovery, not a direct camera mutation.
     // Dispatch synthetic touch events to the input-owning Pixi canvas,
     // not whichever decorative Three.js canvas happens to be first.
     const canvas=page.locator('.int-rh2-field-host canvas.cm-raising-pixi-canvas');
     assert.equal(await canvas.count(),1,'Exactly one interactive raising canvas');
     evidence.inputSurfaces=await page.locator('.int-rh2-field-host canvas').evaluateAll(nodes=>nodes.map(node=>({className:node.className,pointerEvents:getComputedStyle(node).pointerEvents,inputOwner:node.classList.contains('cm-raising-pixi-canvas')})));
     const box=await canvas.boundingBox();assert.ok(box&&box.width>0&&box.height>0);
     // A camera swipe begins on open ground: a press on a partner picks it up
     // instead (attachActorInput). From 22:00 to 07:00 device time the partners
     // nap where they stand (time/realtimeClock.js); a lying partner is wider and
     // covered the fixed 0.65 lane whenever the gate ran at night on a UTC
     // runner. Take the first lane, 0.65 first, whose gesture points reach the
     // input canvas clear of every partner box and crest the presenter itself
     // reports; the gestures are otherwise unchanged. No clock is mocked.
     const GESTURE_XS=[.7,.25,.5,.35,.65,.425,.575];
     const lane=await page.evaluate(({fractions,xs,margin})=>{
      const node=document.querySelector('.int-rh2-field-host canvas.cm-raising-pixi-canvas'),r=node.getBoundingClientRect();
      const s=r.width/__freezeScene.getDiagnostics().viewport.width,ids=__freezeSource.getFrame().residents.map(x=>x.creatureId);
      const boxes=ids.map(id=>{const a=__freezeScene.actorScreenRect(id);return a&&{id,x:r.left+a.x*s,y:r.top+a.y*s,width:a.width*s,height:a.height*s};}).filter(Boolean);
      const crests=ids.map(id=>__freezeScene.awakeningCrestPoint?.(id)).filter(Boolean).map(p=>({x:p.x,y:p.y,radius:22*s}));
      const clear=p=>boxes.every(b=>p.x<b.x-margin||p.x>b.x+b.width+margin||p.y<b.y-margin||p.y>b.y+b.height+margin)&&crests.every(c=>Math.hypot(p.x-c.x,p.y-c.y)>c.radius+margin);
      for(const fraction of fractions){
       const y=r.top+r.height*fraction,points=xs.map(x=>({x:r.left+r.width*x,y}));
       if(points.every(p=>document.elementFromPoint(p.x,p.y)===node&&clear(p)))return {fraction,y,scale:s,boxes,crests};
      }
      return {fraction:null,scale:s,boxes,crests};
     },{fractions:[.65,.6,.7,.55,.75,.5,.8,.45,.85,.4],xs:GESTURE_XS,margin:16});
     evidence.gestureLane=lane;
     assert.ok(Number.isFinite(lane.scale)&&lane.scale>0&&lane.boxes.length>0,'Partner hit boxes measured on the input canvas');
     assert.ok(lane.fraction!==null,'An open ground lane for the camera swipe');
     const cameraBefore=await page.evaluate(()=>__freezeScene.getDiagnostics().cameraX);
     await page.mouse.move(box.x+box.width*.7,lane.y);await page.mouse.down();
     await page.mouse.move(box.x+box.width*.25,lane.y,{steps:12});await page.mouse.up();
     await delay(100);const cameraAfter=await page.evaluate(()=>__freezeScene.getDiagnostics().cameraX);
     evidence.drag={cameraBefore,cameraAfter,lane:lane.fraction};assert.notEqual(cameraAfter,cameraBefore,'Recovered world responds to drag');
     const zoomBefore=await page.evaluate(()=>__freezeScene.getDiagnostics().zoom);
     // Current ranch input is continuous wheel/pinch zoom; the old button was
     // removed. Playwright cannot send wheel or multi-touch gestures in mobile
     // WebKit. Keep its mobile context and label the controlled pointer pinch;
     // real browser drag above and HUD clicks below still prove input recovery.
     const zoomInput=engine==='webkit'?'synthetic-pointer-pinch':'mouse-wheel';
     if(engine==='webkit')await canvas.evaluate((node,fraction)=>{
      const r=node.getBoundingClientRect(),x=r.x+r.width*.5,y=r.y+r.height*fraction,gap=r.width*.15;
      const fire=(type,id,clientX)=>node.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:id,isPrimary:id===1,clientX,clientY:y,button:0,buttons:type==='pointerup'?0:1}));
      fire('pointerdown',1,x-gap);fire('pointerdown',2,x+gap);
      fire('pointermove',1,x-gap*.5);fire('pointermove',2,x+gap*.5);
      fire('pointerup',1,x-gap*.5);fire('pointerup',2,x+gap*.5);
     },lane.fraction);
     else{await page.mouse.move(box.x+box.width*.5,lane.y);await page.mouse.wheel(0,120);}
     await page.waitForFunction(before=>__freezeScene.getDiagnostics().zoom<before,zoomBefore,{timeout:5000});
     const zoomAfter=await page.evaluate(()=>__freezeScene.getDiagnostics().zoom);
     evidence.zoom={input:zoomInput,zoomBefore,zoomAfter};assert.ok(zoomAfter<zoomBefore&&zoomAfter>=.5,'Recovered continuous zoom responds within bounds');
     await page.locator('button.cm-toolbar__cell[data-menu-id="SYSTEM"]').click();
     assert.ok(await page.locator('.cm-toolbar__menu:not([hidden])').isVisible(),'HUD toolbar is interactive after resume');
     await page.screenshot({path:`${out}/${engine}-${mode}-resumed.png`,fullPage:true});
     const storageAfter=await page.evaluate(()=>Object.keys(localStorage));evidence.storageAfter=storageAfter;
     evidence.writeKeys=await page.evaluate(()=>[...new Set(__freezeWrites)]);
     // PL-011: the save's backup copy may appear with its next write; it is the one key allowed to.
     const backupKey='championshipModernSave:backup:v1';
     assert.deepEqual(storageAfter.filter(k=>!storageBefore.includes(k)&&k!==backupKey),[],'No new save/migration key');
     assert.deepEqual(storageBefore.filter(k=>!storageAfter.includes(k)),[],'No deleted save/preference key');
     assert.deepEqual(evidence.writeKeys.filter(k=>!storageBefore.includes(k)&&k!==backupKey),[],'Writes restricted to existing keys');
     await delay(300);const settled=await snapshot();
     assert.deepEqual(settled.residents,evidence.after.residents,'No duplicate lifecycle commit');
     assert.equal(settled.life.message?.instanceId,ownedId);
     assert.deepEqual(evidence.errors,[],'No page error through recovery interactions');
     const controlled=url=>mode==='reject'&&url&&targetPaths.has(new URL(url,base).pathname);
     assert.deepEqual(evidence.httpFailures.filter(x=>!(x.injected&&controlled(x.url)&&x.status===503&&x.method==='GET')),[],'No unrelated HTTP failure');
     // The browser cancels a still-loading background-music fetch when the screen changes its
     // track (net::ERR_ABORTED / cancelled). It is not a loader failure; any other failure counts.
     const cancelledMusic=x=>x.method==='GET'&&/ABORTED|cancel/i.test(x.failure??'')&&new URL(x.url,base).pathname.startsWith('/assets/production/original-music-r1/');
     assert.deepEqual(evidence.requestFailures.filter(x=>!(x.injected&&controlled(x.url)&&x.method==='GET')&&!cancelledMusic(x)),[],'No unrelated request failure');
     assert.ok(evidence.httpFailures.length<=8*targetPaths.size,'Bounded controlled loader retries');
     assert.ok(evidence.requestFailures.length<=8*targetPaths.size,'Bounded controlled request failures');
     const expectedWarning=x=>mode==='reject'&&(
       x.text.startsWith(`CHAMPIONSHIP_EVOLUTION_ART_FAILED ${TARGET}:`)&&[...targetPaths].some(p=>x.text.includes(p))||
       controlled(x.location?.url)&&/^Failed to load resource:.*503/.test(x.text));
     assert.deepEqual(evidence.console.filter(x=>!expectedWarning(x)),[],'No unrelated console warning/error');
     assert.ok(evidence.console.length<=10*targetPaths.size,'Bounded expected warnings');
     evidence.status='PASS_ACTUAL_APP_NATIVE_EVOLUTION_AND_RETRY';
    }
    mark(evidence.status);await save();results.push({mode,status:evidence.status});
   }catch(error){evidence.status='FAIL';evidence.failure=String(error);results.push({mode,status:'FAIL',failure:String(error)});evidence.failureState=await snapshot().catch(()=>null);evidence.interceptedRequests=blocked;await page.screenshot({path:`${out}/${engine}-${mode}-failure.png`,fullPage:true}).catch(()=>{});await save();throw error;}
   finally{allow=true;release();await context.close();}
  }
  await writeSummary('PASS');
 }finally{await browser.close();}
})().catch(async e=>{console.error(e);process.exitCode=1;await writeSummary('FAIL',String(e)).catch(error=>console.error('SUMMARY_WRITE_FAILED',error));});
