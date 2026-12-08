import {runInNewContext} from 'node:vm';import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {registerHooks} from 'node:module';
registerHooks({load(url,c,next){const r=next(url,c);for(const [suffix,file] of [['/product-species-extensions.r1.json','alternate-form-product-catalog.json'],['/alternate-form-assets.r1.json','alternate-form-asset-catalog.json']])if(url.endsWith(suffix))return {...r,source:fs.readFileSync(new URL(`../qa/${file}`,import.meta.url))};return r;}});
const {createChampionshipStandaloneApp,getIsolatedQaStorage}=await import('../src/championship/app/alternateFormQaApp.js');
const {deserializeChampionshipModernSave}=await import('../src/championship/app/championshipStandaloneSave.js');
const read=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url)));
function installPageAdapter(storage){const html=fs.readFileSync(new URL('../alternate-form-qa.html',import.meta.url),'utf8'),script=html.match(/<script>\s*\/\/ QA page-owned storage[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g,'');const window={sessionStorage:storage};runInNewContext(script,{window});globalThis.__alternateFormQaStorage=window.__alternateFormQaStorage;}
test('QA page adapter never accesses normal save keys and src only consumes it',()=>{globalThis.location={pathname:'/alternate-form-qa.html'};const calls=[];installPageAdapter({getItem:k=>calls.push(k),setItem:k=>calls.push(k),removeItem:k=>calls.push(k)});const s=getIsolatedQaStorage();s.getItem('championshipModernSave:v1');s.setItem('championshipModernSave:v1','{}');s.removeItem('championshipModernSave:v1');assert.ok(calls.every(k=>k==='championshipAlternateFormsQA:r1:championshipModernSave:v1'));delete globalThis.location;delete globalThis.__alternateFormQaStorage;});
test('real app returns six legacy QA identities to their 成熟期 with those burst forms, saves v6 and reloads without changing main storage',async()=>{
 globalThis.location={pathname:'/alternate-form-qa.html'};const data=new Map();globalThis.sessionStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};installPageAdapter(globalThis.sessionStorage);
 const options={catalog:read('src/data/championship/catalogs/creature-species.r1.json'),cages:read('docs/contracts/championship/raising-home-presentation.v1.json').cages,storage:{getItem(){throw Error('MUST_NOT_READ_MAIN_STORAGE')},setItem(){throw Error('MUST_NOT_WRITE_MAIN_STORAGE')}}};
 let app=createChampionshipStandaloneApp(options),next;try{await app.continueGame();
  // OWNER_APPROVED_ADAPTATION 2026-11-02 (STAGE_REDESIGN_BURST_20261102): the six legacy QA identities
  // (211, 222, 229, 230, 139, 144) return to their 成熟期; each keeps the form it was as an unlocked burst form.
  const legacy=[[1,211],[2,222],[3,229],[4,230],[5,139],[6,144]].map(([n,form])=>({id:`championship:2026:instance:${String(n).padStart(4,'0')}`,form}));
  for(const {id,form} of legacy){
   const entry=app.getRaisingInstances().find(x=>x.instanceId===id);assert.ok(entry,id);
   const burst=app.getPartnerBurst(id);assert.ok(burst.length,`${id} is a 成熟期 with burst forms`);
   assert.ok(burst.some(f=>(f.form===form&&f.unlocked)||f.alternatesUnlocked.includes(form)),`${id} keeps ${form}`);
  }
  const ids=app.getRaisingInstances().map(x=>x.speciesId);
  assert.equal(app.save().phase,'SAVED');const saved=deserializeChampionshipModernSave([...data.entries()].find(([k])=>/championshipModernSave:v1$/.test(k))[1]); // PL-011: the save, not its backup copyassert.equal(saved.schemaVersion,6);
  assert.equal(saved.progression.burstEvolution.migrated,true);assert.equal(saved.progression.burstEvolution.preferred[legacy[2].id],229);
  await app.dispose();next=createChampionshipStandaloneApp(options);await next.continueGame();
  assert.deepEqual(next.getRaisingInstances().map(x=>x.speciesId),ids);
 }finally{await app.dispose();await next?.dispose();delete globalThis.location;delete globalThis.sessionStorage;delete globalThis.__alternateFormQaStorage;}
});
test('QA preference and diagnostic ports retain guards while writing only page-owned session namespace',async()=>{globalThis.location={pathname:'/alternate-form-qa.html'};const data=new Map();installPageAdapter({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});const {createChampionshipPreferencePort,createChampionshipDiagnosticPort}=await import('../src/championship/app/alternateFormQaPorts.js');const forbidden={getItem(){throw Error('MAIN_STORAGE_READ')},setItem(){throw Error('MAIN_STORAGE_WRITE')}};const prefs=createChampionshipPreferencePort({storage:forbidden}),diagnostic=createChampionshipDiagnosticPort(forbidden);assert.equal(prefs.write('{}').ok,true);diagnostic.write('{"qa":true}');assert.equal(prefs.read().text,'{}');assert.equal(diagnostic.read(),'{"qa":true}');assert.deepEqual([...data.keys()].sort(),['championshipAlternateFormsQA:r1:championshipModernSave:preferences:v1','championshipAlternateFormsQA:r1:championshipModernSave:runtimeDiagnostics:v1']);assert.throws(()=>diagnostic.write('x'.repeat(9000)),/DIAGNOSTIC_BYTE_LIMIT/);delete globalThis.location;delete globalThis.__alternateFormQaStorage;});
