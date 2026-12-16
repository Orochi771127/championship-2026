// Real UI only. No fixture edits, clock manipulation, private app access, GPU flags,
// changes to production readiness. Separate compiled instrumented QA; NOT byte-identical public runtime.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createHash}=require('node:crypto');
const {resolveAsset,assertMigrated,assertBattleLoaders}=require('./alternate-form-browser-support.cjs');
const root=path.resolve(process.env.CHAMPIONSHIP_QA_ARTIFACT||'dist/github-playtest');
const {validatedPair,assertBurstBattleLoaders}=require('./alternate-form-compiled-support.cjs');
const {webRenditions}=require('./helpers/dex-web-renditions.cjs');
const qaRoot=path.resolve(process.env.CHAMPIONSHIP_ALTERNATE_QA_ARTIFACT||'.tmp/alternate-form-compiled-qa');
const output=require('./browser-qa-output.cjs')('alternate-forms');fs.mkdirSync(output,{recursive:true});
const { PUBLIC_PLAYTEST_BASE } = require('./lib/publicPlaytestUrl.cjs');
const publicBase=PUBLIC_PLAYTEST_BASE;
const saveKey='championshipModernSave:v1',qaKey='championshipAlternateFormsQA:r1:'+saveKey;
const evidence={status:'RUNNING',commit:process.env.GITHUB_SHA||null,assertions:[],console:[],pageErrors:[],networkErrors:[],diagnostics:[],gpu:null};

// BEGIN ALTERNATE ATOMIC READY (read-only test observation)
function alternateReadySnapshot(){
 const visible=n=>Boolean(n&&!n.hidden&&n.getClientRects().length&&getComputedStyle(n).display!=='none'&&getComputedStyle(n).visibility!=='hidden');
 const roots=[...document.querySelectorAll('#cm-root[data-active-screen="RAISING_HOME"]')],root=roots[0],fields=[...(root?.querySelectorAll('.int-rh2-field-host')??[])],field=fields[0],canvases=[...(field?.querySelectorAll('canvas.cm-field-canvas')??[])],canvas=canvases[0];
 return {rootCount:roots.length,fieldCount:fields.length,fieldVisible:visible(field),loadState:field?.dataset.loadState??null,busy:field?.getAttribute('aria-busy')??null,residents:JSON.parse(field?.dataset.residentAssets||'[]'),panelVisible:[...document.querySelectorAll('#cm-root .int-rh2-resident-assets[data-load-owner="raising"]')].some(visible),fallbackCount:document.querySelectorAll('#cm-root[data-field-fallback="true"]').length,canvas:{count:canvases.length,visible:visible(canvas),width:canvas?.width??0,height:canvas?.height??0}};
}
function alternateSnapshotReady(s){
 if(s.fallbackCount!==0)throw Error('ALTERNATE_ACTUAL_FIELD_FALLBACK');
 if(s.rootCount>1||s.fieldCount>1||s.canvas.count>1)throw Error('ALTERNATE_DUPLICATE_FIELD_OR_CANVAS');
 if(s.loadState==='error'||s.residents.some(r=>r.state==='error'||r.error))throw Error('ALTERNATE_ACTUAL_ASSET_ERROR');
 return s.rootCount===1&&s.fieldCount===1&&s.fieldVisible&&s.loadState==='ready'&&s.busy==='false'&&!s.panelVisible&&s.residents.length>0&&s.residents.every(r=>r.state==='ready')&&s.canvas.count===1&&s.canvas.visible&&s.canvas.width>0&&s.canvas.height>0;
}
function alternateMakeReady(){return new Function(`const s=(${alternateReadySnapshot.toString()})();return (${alternateSnapshotReady.toString()})(s)?s:false;`);}
async function alternateAwaitReady(api){
 const deadline=api.now()+180000;const row={label:api.label,startedAt:api.wall()};api.record(row);
 try{row.initial=await api.snapshot();api.write();let left=deadline-api.now();if(left<=0)throw Error('Original Alternate readiness deadline exhausted');
  if(alternateSnapshotReady(row.initial)){row.final=row.initial;row.waited=false;}
  else{row.waited=true;row.pollBudgetMs=left;row.final=await api.poll(left);}
  if(api.now()>=deadline)throw Error('Original Alternate readiness deadline exhausted');
  if(!alternateSnapshotReady(row.final))throw Error('ALTERNATE_FINAL_SNAPSHOT_NOT_READY');row.finishedAt=api.wall();api.write();return row.final;
 }catch(error){row.error=String(error.stack||error);api.write();throw error;}
}
// END ALTERNATE ATOMIC READY

(async()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'pages-build.json')));evidence.buildId=manifest.buildId;assert.equal(manifest.target,'GITHUB_PAGES_OWNER_PLAYTEST');assert.equal(manifest.publicPlaytest?.ownerApproved,true);
 assert.equal(resolveAsset(root,'/alternate-form-qa.html'),null,'Private QA entry must never enter the public artifact');
 const pair=await validatedPair({publicRoot:root,qaRoot});
 evidence.validationScope=pair.manifest.validationScope;evidence.privateBuildId=pair.manifest.buildId;evidence.privateParentPublicBuildId=pair.manifest.publicBuildId;
 assert.equal(pair.manifest.publicBuildId,manifest.buildId);
 assert.ok(pair.resolve('/alternate-form-qa.html'),'Validated private compiled QA entry required');
 for(const entry of JSON.parse(fs.readFileSync(pair.resolve('/src/data/championship/product-species-extensions.r1.json'))).entries)for(const gate of ['runtimeReady','evolutionReady','networkReady'])assert.equal(entry[gate],true,'Promotion requires production readiness, not a forced QA-only gate');
 const readCatalog=file=>JSON.parse(fs.readFileSync(pair.resolve('/'+file)));
 assert.deepEqual(readCatalog('src/data/championship/product-species-extensions.r1.json').entries,readCatalog('qa/alternate-form-product-catalog.json').entries,'Observed QA gameplay must use the same product identities and readiness');
 const coreAsset=entry=>{const {blockers,...core}=entry;return core;};
 assert.deepEqual(readCatalog('src/data/championship/alternate-form-assets.r1.json').characters.map(coreAsset),readCatalog('qa/alternate-form-asset-catalog.json').characters.map(coreAsset),'QA and production must use the same four action/geometry/own-art configurations');
 const fixture=JSON.parse(fs.readFileSync(pair.resolve('/qa/alternate-form-save.json')));
 // OWNER_APPROVED_ADAPTATION 2026-11-02 (STAGE_REDESIGN_BURST_20261102): 覺醒體/究極體 -- 229/230 included -- are battle burst
 // forms. The fixture's 211/222/229/230/139/144 partners load as their 成熟期 with those forms unlocked; nothing evolves into 229/230.
 const burstTable=JSON.parse(fs.readFileSync('src/data/championship/product-burst-evolution.r1.json','utf8'));
 const burstBase=form=>burstTable.bases.find(entry=>entry.forms.some(f=>f.form===form||f.alternates?.includes(form))).base;
 assert.equal(fixture.raising.collection.find(i=>i.instanceId.endsWith(':0005')).speciesId,'species-139');
 assert.equal(fixture.raising.collection.find(i=>i.instanceId.endsWith(':0006')).speciesId,'species-144');
 const server=await pair.serve();let browser,context,page;
 const write=()=>fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(evidence,null,2));
 try{
  // Official full Chromium new headless; sandbox retained. Unsupported runners fail.
  browser=await chromium.launch({channel:'chromium',headless:true,chromiumSandbox:true});
  evidence.browserVersion=browser.version();evidence.launch={channel:'chromium',headless:true,chromiumSandbox:true,customArgs:[]};
  context=await browser.newContext({viewport:{width:844,height:390},locale:'zh-TW',serviceWorkers:'block'});
  await context.tracing.start({screenshots:true,snapshots:true,sources:true});
  await context.route('**/*',async route=>{
   const url=route.request().url();
   if(url.startsWith(server.origin+'/'))return route.continue();
   // Some published asset URLs are absolute: serve exact reviewed build bytes.
   if(url.startsWith(publicBase)){
    const file=pair.resolve('/'+new URL(url).pathname.slice(new URL(publicBase).pathname.length));
    if(file){const localUrl=server.origin+'/'+new URL(url).pathname.slice(new URL(publicBase).pathname.length)+new URL(url).search;const response=await route.fetch({url:localUrl,maxRedirects:0});return route.fulfill({response});}
   }
   evidence.networkErrors.push({url,error:'NON_BUILD_REQUEST_BLOCKED'});return route.abort();
  });
  page=await context.newPage();page.setDefaultTimeout(60000);
  page.on('console',m=>evidence.console.push({type:m.type(),text:m.text()}));
  page.on('pageerror',e=>evidence.pageErrors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)evidence.networkErrors.push({url:r.url(),status:r.status()});});
  page.on('requestfailed',r=>{const error=r.failure()?.errorText;if(error!=='net::ERR_ABORTED')evidence.networkErrors.push({url:r.url(),error});});
  const shot=label=>page.screenshot({path:path.join(output,label+'.png'),fullPage:true});
  async function diagnostics(label){
   const panel=page.locator('#alternate-form-qa-diagnostics');
   if(await panel.getAttribute('open')===null)await panel.locator('summary').click();
   await page.getByRole('button',{name:'Refresh read-only diagnostics',exact:true}).click();
   const report=JSON.parse(await page.locator('#alternate-form-qa-report').innerText());
   evidence.diagnostics.push({label,report});await shot(label);await panel.locator('summary').click();await shot(label+'-scene');write();return report;
  }
  async function raisingReady(label){
   const state=await alternateAwaitReady({label,now:()=>Date.now(),wall:()=>new Date().toISOString(),record:row=>{(evidence.raisingReadyObservations??=[]).push(row);write();},write,snapshot:()=>page.evaluate(alternateReadySnapshot),poll:async timeout=>{const handle=await page.waitForFunction(alternateMakeReady(),undefined,{timeout});try{return await handle.jsonValue();}finally{await handle.dispose();}}});
   // The returned snapshot itself satisfied all original field/panel/canvas checks.
   // No later locator re-read can substitute a newer busy state for this receipt.
   (evidence.raisingReady??=[]).push({label,...state});write();
  }
  async function captureFourFormDatabase(){
   // Existing isolated QA session, normal menu/list navigation and DOM reads only.
   const registry=JSON.parse(fs.readFileSync(pair.resolve('/src/data/championship/database-hero-portraits.public.v1.json')));
   const masters=JSON.parse(fs.readFileSync('src/data/championship/database-hero-portraits.r1.json'));
   const derivations=JSON.parse(fs.readFileSync('docs/contracts/championship/DATABASE_HERO_DISPLAY_RENDITIONS.v1.json'));
   const approvedHashes={222:'4d1dae7fb4470338818dd8a4213ee77dba8cc59234bbcfe4f29f8cabda13a7c3',230:'09ebff7fb323886eae495e557158cdd204a04dc2d18aa686ad0060ac250e2e39',211:'20c03ae43a26d960c9a947a9ff8dc03fe8d5cbeed4ba528e39e2f36dd5865634',229:'f1e1a23e891b9345f4b759e910c5f67efd8a844a2de53e14183a1a2fe3310424'};
   const codes=new Map([[222,'UL02'],[230,'UL03'],[211,'UL33'],[229,'UL34']]);
   const previewExpected=await require('./dex-preview-contract.cjs').previewExpectations(root,registry);
   const expected=new Map([...codes].map(([id,code])=>{
    const art=registry.entries.find(e=>e.speciesIndex===id);assert.ok(art);
    // Owner-approved web renditions (2026-10-29) supersede the lossless 10-18 display renditions.
    const web=webRenditions.get(art.src),lossless=web?web.supersedes:art;
    assert.equal(lossless.src,`assets/production/database-display-20261018/species-${id}.display.${lossless.sha256.slice(0,16)}.webp`);
    const master=masters.entries.find(e=>e.speciesIndex===id),derived=derivations.rows.find(e=>e.speciesIndex===id);
    assert.equal(master.src,`assets/production/database-handpainted-r1-20261015/species-${id}.png`);
    assert.equal(master.sha256,approvedHashes[id]);assert.equal(createHash('sha256').update(fs.readFileSync(master.src)).digest('hex'),approvedHashes[id]);
    for(const key of ['src','sha256','width','height'])assert.equal(derived.source[key],master[key]);
    assert.equal(derived.display.sha256,art.sha256);assert.equal(derived.display.rgbaExactlyMatchesResizedSource,!web);
    if(web)assert.equal(derived.display.alphaExactlyMatchesResizedSource,true);
    const bytes=fs.readFileSync(pair.resolve('/'+art.src));assert.equal(createHash('sha256').update(bytes).digest('hex'),art.sha256);
    return [id,{...art,code,url:new URL(art.src,publicBase).href}];
   }));
   const imageJobs=[],received=new Map();
   const observe=response=>{const art=[...expected.values()].find(a=>a.url===response.url());if(art)imageJobs.push((async()=>{const bytes=await response.body();assert.equal(response.status(),200);const hash=createHash('sha256').update(bytes).digest('hex');assert.equal(hash,art.sha256);received.set(art.speciesIndex,{speciesIndex:art.speciesIndex,url:response.url(),sha256:hash,bytes:bytes.length});})().catch(error=>evidence.networkErrors.push({url:response.url(),error:String(error)})));};
   page.on('response',observe);
   const identitySnapshot=()=>page.evaluate(key=>{const save=JSON.parse(sessionStorage.getItem(key));return {schemaVersion:save?.schemaVersion,registeredSpecies:save?.progression?.registeredSpecies,collection:save?.raising?.collection?.map(i=>({instanceId:i.instanceId,speciesId:i.speciesId}))};},qaKey);
   evidence.dexIdentityBefore=await identitySnapshot();evidence.dexCaptures=[];
   await page.locator('button[data-menu-id="SYSTEM"]').click();await page.locator('[data-entry-id="database"]').click();
   await page.locator('#cm-root[data-active-screen="DATABASE"]').waitFor({state:'visible'});
   await page.locator('.cm-vs2-database__stage').selectOption('');
   const detail=page.locator('.cm-vs2-database__detail'),back=page.locator('.cm-vs2-root[data-screen="DATABASE"] .cm-vs2-footer button');
   async function select(id){
    if(await detail.isVisible()){await back.click();await detail.waitFor({state:'hidden'});}
    const row=page.locator(`.cm-vs2-database__row[data-species-index="${id}"]`);await row.scrollIntoViewIfNeeded();await row.click();await detail.waitFor({state:'visible'});
    if(codes.has(id))assert.equal(await row.getAttribute('data-display-code'),codes.get(id));
   }
   async function capture(holder,id,kind,viewport){
    const img=holder.locator('img');await img.waitFor({state:'visible',timeout:30000});
    await holder.scrollIntoViewIfNeeded();await img.evaluate(image=>image.decode());
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const snapshot=await holder.evaluate(n=>{const image=n.querySelector('img'),rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};return {art:n.dataset.art,revealed:n.dataset.revealed??null,src:image.currentSrc||image.src,complete:image.complete,hidden:image.hidden,natural:[image.naturalWidth,image.naturalHeight],imageRect:rect(image),holderRect:rect(n),objectFit:getComputedStyle(image).objectFit};});
    const imageExpected=kind==='hero'?expected.get(id):previewExpected.get(id);
    assert.equal(snapshot.art,'ready');assert.equal(snapshot.hidden,false);assert.equal(snapshot.complete,true);assert.deepEqual(snapshot.natural,[imageExpected.width,imageExpected.height]);assert.equal(snapshot.src,imageExpected.url);assert.ok(snapshot.imageRect.width>0&&snapshot.imageRect.height>0);assert.equal(snapshot.objectFit,'contain');
    const name=`dex-${id}-${kind}-${viewport.width}`;await shot(name);await holder.screenshot({path:path.join(output,name+'-image.png')});evidence.dexCaptures.push({speciesIndex:id,displayCode:codes.get(id),kind,viewport,screenshot:name+'.png',imageScreenshot:name+'-image.png',...snapshot});write();
   }
   for(const viewport of [{width:844,height:390},{width:390,height:844}]){
    await page.setViewportSize(viewport);
    for(const id of [222,230,211,229]){await select(id);await capture(detail.locator('.cm-dex-hero'),id,'hero',viewport);await capture(detail.locator('.cm-dex-routes__source .cm-dex-portrait'),id,'source-preview',viewport);}
    // OWNER_APPROVED_ADAPTATION 2026-11-02: the four forms are burst forms on their 成熟期's page (each alternate beside its form).
    for(const [source,ids] of [[burstBase(211),[211,229]],[burstBase(222),[222,230]]]){
     await select(source);
     for(const id of ids){const target=detail.locator(`.cm-dex-burst__target[aria-label^="${codes.get(id)} · "]`);assert.equal(await target.count(),1);assert.equal(await target.getAttribute('data-revealed'),'true');await capture(target.locator('.cm-dex-portrait'),id,'burst-form-preview',viewport);}
    }
   }
   evidence.dexIdentityAfter=await identitySnapshot();assert.deepEqual(evidence.dexIdentityAfter,evidence.dexIdentityBefore,'Read-only Dex navigation must not change saved identity or registration');
   await Promise.all(imageJobs);page.off('response',observe);for(const id of codes.keys())assert.ok(received.has(id),`Missing actual hero image response ${id}`);evidence.dexImageResponses=[...received.values()];
   if(await detail.isVisible()){await back.click();await detail.waitFor({state:'hidden'});}await back.click();
   await page.locator('#cm-root.int-rh2-root[data-active-screen="RAISING_HOME"]').waitFor({state:'visible'});await raisingReady('dex-return');
   evidence.assertions.push('FOUR_FORM_DEX_HERO_SOURCE_AND_CHOICE_PREVIEW_CAPTURE_PASS');evidence.dexVisualReview='PENDING_ROOT_SCREENSHOT_REVIEW';
  }
  async function boot(){
   await page.locator('#form-qa-start').click();
   const skip=page.locator('#cm-film-skip');
   await page.locator('#cm-login').waitFor({state:'visible'});
   await page.waitForFunction(()=>document.querySelector('#cm-login')?.disabled===false);
   if(await skip.isVisible()){await skip.click();await page.locator('#cm-opening-film').waitFor({state:'hidden'});await page.waitForTimeout(400);}
   // Respect the film's real 350ms input guard; never alter browser/game clocks.
   await page.locator('#cm-login').click();await page.locator('#cm-continue').waitFor({state:'visible'});await page.locator('#cm-continue').click();
   await page.locator('[data-active-screen="RAISING_HOME"]').waitFor();await raisingReady('continue');
  }
  await page.goto(publicBase+'alternate-form-qa.html',{waitUntil:'domcontentloaded'});
  // A separate unattached canvas probes capability, without changing app getContext.
  evidence.gpu=await page.evaluate(()=>['webgl','webgl2'].map(kind=>{
   const canvas=document.createElement('canvas'),gl=canvas.getContext(kind);
   if(!gl)return {kind,available:false};const ext=gl.getExtension('WEBGL_debug_renderer_info');
   const result={kind,available:true,lost:gl.isContextLost(),vendor:gl.getParameter(gl.VENDOR),renderer:gl.getParameter(gl.RENDERER),unmaskedVendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):null,unmaskedRenderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};
   gl.getExtension('WEBGL_lose_context')?.loseContext();return result;
  }));write();
  if(!evidence.gpu.some(g=>g.available&&!g.lost&&!/Disabled/i.test(JSON.stringify(g))))throw Error('BLOCKED_GPU: standard official Chromium has no usable WebGL');
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),saveKey),null);
  await boot();
  await page.setViewportSize({width:844,height:390});
  await page.locator('button[data-menu-id="SYSTEM"]').click();await page.locator('[data-entry-id="saveQuit"]').click();await page.locator('#cm-login').waitFor({state:'visible'});
  const saved=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),qaKey);
  assert.equal(saved.schemaVersion,7);
  assert.equal(saved.cageEdit?.layoutVersion,'PRODUCT_HEX_WORLD_V1');
  // Cage stock as the game reads it (championshipStandaloneSave.js): the per-cage table is written only with
  // repeated cages (friends playtest); otherwise each owned cage counts one.
  const cageStock=saved.shop?.cageQuantities??Object.fromEntries((saved.shop?.cageOwned??[]).map(index=>[index,1]));
  assert.deepEqual(cageStock,Object.fromEntries(fixture.shop.cageOwned.map(index=>[index,1])));
  for(const [suffix,form]of [['0001',211],['0002',222],['0003',229],['0004',230]]){
   const id=`championship:2026:instance:${suffix}`;
   assert.equal(saved.raising.collection.find(i=>i.instanceId===id).speciesId,`species-${String(burstBase(form)).padStart(3,'0')}`,`${suffix} returns to its 成熟期`);
   assert.ok(saved.progression.burstEvolution.unlocks[id].includes(form),`${suffix} keeps ${form} as a burst form`);
   assert.equal(saved.progression.burstEvolution.preferred[id],form,`${suffix} still bursts into ${form}`);
  }
  await page.reload({waitUntil:'domcontentloaded'});await boot();
  const reloaded=await diagnostics('save-reload-evolved');
  const reloadedSaved=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),qaKey);
  assertMigrated(assert,reloaded,reloadedSaved,burstBase);assert.deepEqual(reloadedSaved.shop?.cageQuantities,saved.shop.cageQuantities,'Reload must retain exact fixture-owned quantities');const beforeBattleReportCount=reloaded.actualLoaderReports.length;evidence.assertions.push('NORMAL_SAVE_EXIT_RELOAD_BURST_FORMS_PASS');
  await page.locator('button[data-menu-id="SYSTEM"]').click();await page.locator('[data-entry-id="battle"]').click();
  await page.locator('[data-face-id="PRACTICE_BATTLE"]').dispatchEvent('click');
  for(const [id,team]of [[211,'A'],[229,'A'],[222,'B'],[230,'B']]){
   const name=fixture.raising.collection.find(i=>i.speciesId===`species-${id}`).displayName;
   await page.getByRole('button',{name:`${name} ${team} 隊`,exact:true}).click();
  }
  await page.getByRole('button',{name:'開始練習',exact:true}).click();
  await page.locator('.cm-vs5-field[aria-busy="false"]').waitFor({timeout:180000});
  assert.equal(await page.locator('.cm-vs5-field__loading[data-state="error"]').count(),0);await page.locator('.cm-vs5-field__loading:visible').waitFor({state:'hidden'});
  assert.equal(await page.locator('.cm-vs5-fighter__name').count(),4);
  assert.equal(await page.locator('#cm-root[data-field-fallback="true"]').count(),0);
  evidence.renderCanvases=[];
  for(const selector of ['canvas.cm-field-canvas','canvas.cm-vs5-vfx-overlay']){
   const canvas=page.locator(selector);assert.equal(await canvas.count(),1);assert.equal(await canvas.isVisible(),true);
   const size=await canvas.evaluate(n=>({width:n.width,height:n.height,boxWidth:n.getBoundingClientRect().width,boxHeight:n.getBoundingClientRect().height}));
   assert.ok(Object.values(size).every(v=>v>0));evidence.renderCanvases.push({selector,...size});
  }
  const runtimeDiagnosticsKey='championshipAlternateFormsQA:r1:championshipModernSave:runtimeDiagnostics:v1';
  await page.waitForFunction(key=>JSON.parse(sessionStorage.getItem(key)||'null')?.events?.some(e=>e.area==='battle'&&e.stage==='first-render'&&e.phase==='done'),runtimeDiagnosticsKey);
  evidence.actualFirstRender=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),runtimeDiagnosticsKey);
  const qaCatalog=JSON.parse(fs.readFileSync(pair.resolve('/qa/alternate-form-product-catalog.json')));
  const extensionName=id=>{const entry=qaCatalog.entries.find(e=>e.speciesIndex===id);return entry.displayNameByLocale?.['zh-Hant']??entry.displayNameZh;};
  evidence.hudTeams=await page.locator('.cm-vs5-fighter[data-present="true"]').evaluateAll(nodes=>nodes.map(n=>({team:Number(n.dataset.team),name:n.querySelector('.cm-vs5-fighter__name').textContent})));
  // Each side starts as its two 成熟期 and bursts into 211/229 (team A) or 222/230 (team B) during the match.
  assert.equal(evidence.hudTeams.filter(n=>n.team===0).length,2);assert.equal(evidence.hudTeams.filter(n=>n.team===1).length,2);
  await page.evaluate(()=>{window.__burstNamesSeen=new Set();const record=()=>{for(const card of document.querySelectorAll('.cm-vs5-fighter[data-burst="BURST"] .cm-vs5-fighter__name'))window.__burstNamesSeen.add(card.textContent);};
   window.__burstObserver=new MutationObserver(record);window.__burstObserver.observe(document.body,{subtree:true,attributes:true,attributeFilter:['data-burst'],childList:true,characterData:true});record();});
  await diagnostics('four-actors-battle-running');
  // Natural game clock only. Timeout is failure, never a synthetic victory.
  await page.locator('#cm-root[data-active-screen="BATTLE_RESULT"]').waitFor({state:'visible',timeout:600000});await shot('battle-result');
  evidence.result=await page.locator('#cm-root[data-active-screen="BATTLE_RESULT"] .cm-vs5-shell').evaluate(n=>({verdict:n.dataset.verdict,reason:n.dataset.endReason,text:n.innerText}));
  evidence.burstNamesSeen=await page.evaluate(()=>{window.__burstObserver?.disconnect();return [...(window.__burstNamesSeen??[])];});
  assert.ok(evidence.burstNamesSeen.length>0,'at least one partner burst during the match');
  assert.ok(['TEAM_ZERO_AHEAD','TEAM_ONE_AHEAD','LEVEL'].includes(evidence.result.verdict));assert.ok(['TIME_UP','TEAM_DOWN'].includes(evidence.result.reason));evidence.assertions.push('NATURAL_FOUR_ACTOR_BATTLE_RESULT_PASS');
  for(let n=0;n<12&&!(await page.locator('.cm-vs5-exit').isVisible());n++)await page.getByRole('button',{name:'下一頁',exact:true}).click();
  await page.locator('.cm-vs5-exit').click();await page.locator('#cm-root.int-rh2-root[data-active-screen="RAISING_HOME"]').waitFor({state:'visible'});assert.equal(await page.locator('#cm-root .cm-vs5-result__body').count(),0);
  await raisingReady('battle-return');const last=await diagnostics('battle-complete');
  assert.deepEqual(last.errors,[]);assert.deepEqual(evidence.pageErrors,[]);assert.deepEqual(evidence.networkErrors,[]);assert.deepEqual(evidence.console.filter(m=>m.type==='error'||/CHAMPIONSHIP_VFX_ART_FALLBACK|BATTLE_CORE_VFX_UNAVAILABLE/.test(m.text)),[],'No product error or VFX fallback is accepted');
  evidence.battleLoaderReport=assertBurstBattleLoaders(assert,last.actualLoaderReports,beforeBattleReportCount);
  await captureFourFormDatabase();
  assert.deepEqual(evidence.pageErrors,[]);assert.deepEqual(evidence.networkErrors,[]);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),saveKey),null);
  evidence.assertions.push('FORMAL_SAVE_UNTOUCHED');evidence.status='PASS';console.log('ALTERNATE_FORM_BROWSER_PASS');
 }catch(error){evidence.status=String(error).includes('BLOCKED_GPU')?'BLOCKED_GPU':'FAIL';evidence.error=String(error.stack||error);if(page){evidence.failureDiagnostics=await page.locator('#alternate-form-qa-report').textContent().catch(()=>null);await page.screenshot({path:path.join(output,'failure.png'),fullPage:true}).catch(()=>{});fs.writeFileSync(path.join(output,'failure-dom.html'),await page.content().catch(()=>''));}throw error;
 }finally{write();await context?.tracing.stop({path:path.join(output,'trace.zip')}).catch(()=>{});await browser?.close();await server.close();}
})().catch(e=>{if(evidence.status==='RUNNING'){evidence.status='FAIL';evidence.error=String(e.stack||e);fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(evidence,null,2));}console.error(e);process.exitCode=1;});
