import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {projectPublicRenderSources,PUBLIC_RENDER_RECIPE} from '../scripts/lib/public-render-projection.mjs';
import {validatePublicRenderDescriptor,loadPublicRenderDescriptor} from '../src/championship/presentation/publicRenderDescriptors.js';
import {loadRegisteredBattleEffectArt} from '../src/championship/presentation/battleEffectArt.js';
import {loadRegisteredRaisingFeedbackArt} from '../src/championship/presentation/raisingFeedbackArt.js';
import {loadRegisteredHuntFeedbackArt} from '../src/championship/presentation/huntFeedbackArt.js';
import {loadOriginalSharedVfxReview} from '../src/championship/presentation/originalSharedVfxReview.js';
import { PUBLIC_PLAYTEST_BASE } from './lib/publicPlaytestUrl.mjs';
const root=process.cwd(),read=file=>JSON.parse(fs.readFileSync(file,'utf8')),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const input=read('docs/contracts/championship/WEB_BUILD_INPUTS.v1.json');
const index=read('assets/production/ART_PRODUCTION_INDEX.json');
const projection=projectPublicRenderSources({root,input,index});
const byRole=new Map(projection.descriptors.map(value=>[value.role,value]));
const baseUrl=PUBLIC_PLAYTEST_BASE;
function transport(calls){return async url=>{
 const request=String(url);calls.push(request);assert.equal(request.includes('ART_PRODUCTION_INDEX'),false);
 const selected=projection.descriptors.find(row=>new URL(row.path,baseUrl).href===request);assert.ok(selected,request);
 return {ok:true,status:200,text:async()=>selected.bytes.toString('utf8')};
};}
function pixi(images){
 const loads=[],unloads=[];
 class Rectangle{constructor(...args){this.values=args;}}
 class Texture{constructor(value){Object.assign(this,value);}destroy(){this.destroyed=true;}}
 return {loads,unloads,Rectangle,Texture,Assets:{async load(src){loads.push(src);const row=images.get(src);assert.ok(row,src);return {width:row.rasterWidth??row.width,height:row.rasterHeight??row.height,source:{scaleMode:'linear'}};},async unload(src){unloads.push(src);}}};
}

test('v2 permanently excludes authoring index and policy from public file selection while retaining the originals',()=>{
 assert.equal(input.schemaVersion,2);assert.equal(input.authoring.indexPath,'assets/production/ART_PRODUCTION_INDEX.json');
 assert.ok(fs.existsSync(input.authoring.indexPath));assert.ok(Array.isArray(index.entries));
 assert.ok(!input.files.includes(input.authoring.indexPath));assert.ok(!input.files.includes(input.authoring.policyPath));
 const publicIndex=read('assets/production/PUBLIC_RUNTIME_INDEX.json');assert.deepEqual(Object.keys(publicIndex),['schemaVersion','assets']);
 for(const row of publicIndex.assets)assert.ok(Object.keys(row).every(key=>['id','src','sha256','width','height'].includes(key)));
 assert.ok(index.entries.some(row=>row.localOnly===true),'Private production records remain available to authoring and are not promoted into public runtime data.');
});

test('all five render descriptions re-export byte-for-byte without production, source or rights metadata',()=>{
 // The shared web atlas ships its lossless webp beside the png (Owner 2026-11-02). The hunt placed-tool banks that
 // were animated again bring more frames than the bank they replace (HUNT_PLACED_ANIMATION_V2_20261214).
 assert.equal(projection.descriptors.length,5);assert.equal(projection.media.size,563);
 const prohibited=/"(?:localOnly|reviewOnly|runtimeEligible|publicReleasePermitted|shippingReady|humanApproved|rightsStatus|provenance|romSha256|sourceBankSha256|sourceHashes|sourceSha256|sourceRgbaSha256|pcmSha256)"|libfile_|Sentinel_/;
 for(const row of projection.descriptors){assert.ok(fs.readFileSync(row.path).equals(row.bytes));assert.equal(sha(row.bytes),row.sha256);assert.doesNotMatch(row.bytes.toString(),prohibited);}
});

test('runtime projection refuses a missing existing media hash rather than granting approval from a filename or production flag',()=>{
 const [file]=projection.media.keys();const changed=structuredClone(input);changed.publicPlaytest.files=changed.publicPlaytest.files.filter(row=>row.path!==file);
 assert.throws(()=>projectPublicRenderSources({root,input:changed,index}),/PUBLIC_RENDER_MEDIA_NOT_HASH_SELECTED/);
});

test('private or unknown fields cannot be smuggled into any render descriptor',()=>{
 for(const row of projection.descriptors)for(const key of ['localOnly','provenance','libraryFileId','approval']){
  const changed=structuredClone(row.value);changed[key]={secret:'must stay in authoring'};
  assert.throws(()=>validatePublicRenderDescriptor(changed,row.role),/PUBLIC_RENDER_DESCRIPTOR_SCHEMA/);
 }
 const changed=structuredClone(byRole.get('battle-effects').value);changed.cells[0].sourceBankSha256='f'.repeat(64);
 assert.throws(()=>validatePublicRenderDescriptor(changed,'battle-effects'),/PUBLIC_RENDER_DESCRIPTOR_CELL/);
});

test('all five runtime loaders fetch only the selected public descriptor and enforce its exact bytes',async()=>{
 const calls=[];
 for(const row of projection.descriptors){
  const value=await loadPublicRenderDescriptor(row.role,{baseUrl,fetchImpl:transport(calls)});assert.deepEqual(value,row.value);
  await assert.rejects(loadPublicRenderDescriptor(row.role,{baseUrl,fetchImpl:async()=>({ok:true,text:async()=>row.bytes.toString()+' '})}),/PUBLIC_RENDER_HASH/);
 }
 assert.equal(calls.length,5);assert.ok(calls.every(url=>url.includes('/public-runtime/')&&!url.includes('/internal-')));
});

test('a browser that still holds the last version of a description asks the server once more, and only once',async()=>{
 const row=byRole.get('battle-effects'),asked=[];
 const held=async(url,options)=>{asked.push(options.cache);return {ok:true,status:200,text:async()=>options.cache==='reload'?row.bytes.toString('utf8'):'{"image":"last version"}'};};
 assert.deepEqual(await loadPublicRenderDescriptor('battle-effects',{baseUrl,fetchImpl:held}),row.value);
 assert.deepEqual(asked,[undefined,'reload']);
 asked.length=0;
 await assert.rejects(loadPublicRenderDescriptor('battle-effects',{baseUrl,fetchImpl:async(url,options)=>{asked.push(options.cache);return {ok:true,text:async()=>'{}'};}}),/PUBLIC_RENDER_HASH/);
 assert.deepEqual(asked,[undefined,'reload']);
});

test('battle effects publish numbers only: 1231 cells keep their size, origin and blank flag, and no picture is named or loaded',async()=>{
 const data=byRole.get('battle-effects').value,calls=[],PIXI=pixi(new Map());PIXI.Texture.EMPTY={empty:true};
 const source=read('assets/production/internal-faithful-baseline/battle-effects-v1/manifest.json');
 const native=new Map(source.cells.map(row=>[`${row.bankId}:${row.cell}`,row]));
 assert.equal(data.cells.length,1231);assert.equal(data.image,undefined);assert.doesNotMatch(JSON.stringify(data),/assets\/|\.png/);
 const art=await loadRegisteredBattleEffectArt({PIXI,baseUrl,fetchImpl:transport(calls)});
 for(const row of data.cells){
  const result=art.getCell(row.bankId,row.cell),from=native.get(`${row.bankId}:${row.cell}`);
  assert.deepEqual(result.origin,from.origin);assert.equal(result.blank,from.blank);assert.deepEqual(result.frame,[0,0,from.frame[2],from.frame[3]]);
 }
 await art.dispose();assert.deepEqual(PIXI.loads,[]);assert.equal(calls.length,1);
});

test('the reference battle atlas is on no publication list and every one of its visible cells has the game\'s own drawing',async()=>{
 const reference='assets/production/internal-faithful-baseline/battle-effects-v1/';
 assert.ok(!input.files.some(file=>file.startsWith(reference)));
 assert.ok(!input.publicPlaytest.files.some(row=>row.path.startsWith(reference)));
 assert.ok(!read('docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json').files.some(row=>row.path.startsWith(reference)));
 const {remadeCellLook}=await import('../src/championship/presentation/vfx/remadeEffectCells.js');
 const missing=byRole.get('battle-effects').value.cells.filter(row=>!row.blank&&!remadeCellLook(row.bankId,row.cell,row)).map(row=>`${row.bankId}:${row.cell}`);
 const drawn=new Set(byRole.get('shared-vfx').value.cells.map(row=>`${row.bankId}:${row.cell}`));
 assert.deepEqual(missing.filter(key=>!drawn.has(key)),[]);
});

test('raising feedback retains the same 48 selected reaction/treatment/star cells',async()=>{
 const data=byRole.get('raising-feedback').value,calls=[],PIXI=pixi(new Map(data.cells.map(row=>[row.src,row])));
 const art=await loadRegisteredRaisingFeedbackArt({PIXI,baseUrl,fetchImpl:transport(calls)});
 assert.equal(PIXI.loads.length,48);assert.equal(art.getCell(144).src,data.cells.find(row=>row.cell===144).src);assert.equal(art.getCell(100),null);
 // RANCH_REACTIONS_20261217: every picture is this game's own, at four times the native size, never the reference bank.
 const own=read('assets/production/items/ranch-reactions-r1/manifest.json'),lists=JSON.stringify([input.publicPlaytest.files,read('docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json').files]);
 assert.deepEqual(data.cells.map(({cell,src,origin})=>({cell,src,origin})),own.cells.map(({cell,src,origin})=>({cell,src,origin})));
 for(const row of data.cells){assert.equal(art.getCell(row.cell).pixelsPerNativePixel,4);assert.match(row.src,/^assets\/production\/items\/ranch-reactions-r1\/cell-\d{3}\.webp$/);}
 assert.doesNotMatch(lists,/raising-feedback-v1\/cell-/);
 await art.dispose();assert.equal(PIXI.unloads.length,48);assert.equal(calls.length,1);
});

test('Hunt lazily loads only carried kinds and uses the same approved care-meat pose/scale without fetching its production manifest',async()=>{
 const data=byRole.get('hunt-feedback').value,calls=[],all=data.banks.flatMap(bank=>bank.cells),PIXI=pixi(new Map(all.map(row=>[row.src,row])));
 const art=await loadRegisteredHuntFeedbackArt({PIXI,baseUrl,fetchImpl:transport(calls),kinds:['MEAT']});
 const frame=art.getFrame({kind:'MEAT',itemIndex:0,tier:3});assert.equal(frame.src,'assets/production/original-ui-intake-20261007/items/care19/meat-0.png');assert.equal(frame.displayScale,.5);
 assert.equal(PIXI.loads.length,data.banks.filter(bank=>bank.kind==='MEAT').flatMap(bank=>bank.cells).length);assert.equal(calls.length,1);
 await art.dispose();
});

test('shared effects preserve native blank state, full sequence coverage and locale atlas selection using only public rendering data',async()=>{
 const data=byRole.get('shared-vfx').value,base=byRole.get('battle-effects').value,calls=[];
 const native=new Map(base.cells.map(row=>[`${row.bankId}:${row.cell}`,row]));
 const webp={...data.image,src:data.image.src.replace(/\.png$/,'.webp')};
 const images=[webp,...Object.values(data.localizedText.sets).map(set=>set.image)],PIXI=pixi(new Map(images.map(row=>[row.src,row])));
 let baseDisposals=0;
 const art=await loadOriginalSharedVfxReview({PIXI,baseArt:{getCell:(bank,cell)=>native.get(`${bank}:${cell}`),dispose:async()=>{baseDisposals++;}},
  href:baseUrl+'?vfxOriginal=shared-v1',baseUrl,fetchImpl:transport(calls),getLocale:()=> 'zh-Hant',onLocaleChange:()=>()=>{},deferRelease:callback=>callback()});
 assert.equal(calls.length,1);assert.deepEqual(PIXI.loads,[webp.src,data.localizedText.sets['zh-Hant'].image.src],'the atlas loads as webp; the png is only a fallback');
 for(const row of data.cells)assert.deepEqual(art.getCell(row.bankId,row.cell).origin,row.origin);
 await art.dispose();assert.equal(baseDisposals,1);
});

test('audio export preserves all 54 sample IDs, channels, rates, lengths and exact original media hashes',()=>{
 const data=byRole.get('battle-audio').value,recipe=read(PUBLIC_RENDER_RECIPE);
 const original=read(recipe.sources.find(row=>row.role==='battle-audio').path);
 const fields=['soundId','src','sha256','channels','sampleRate','sampleFrames','loop'];
 assert.deepEqual(data.sounds,original.sounds.map(row=>Object.fromEntries(fields.map(field=>[field,row[field]]))));
});
