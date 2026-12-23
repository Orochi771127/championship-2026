// Right after a site update the browser may hold the last version of a file the game knows by hash.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fetchVerified} from '../src/championship/presentation/verifiedFetch.js';
import {readPublicHudManifest} from '../src/championship/presentation/publicHudManifestCache.js';
import {loadPublicRenderDescriptor,publicRenderId} from '../src/championship/presentation/publicRenderDescriptors.js';
import {fetchPublicMetadataResponse,publicMetadataPath,PUBLIC_METADATA_ROLES} from '../src/championship/presentation/publicMetadata.js';
import {loadPublicCharacterRoster} from '../src/championship/presentation/publicCharacterRoster.js';
import {PUBLIC_CHARACTER_DATA,publicCharacterConfig} from '../src/championship/presentation/publicCharacterCatalog.js';
import {publicRuntimeAsset} from '../src/championship/presentation/publicRuntimeAssets.js';

const sha=text=>createHash('sha256').update(text).digest('hex');
const NEW='{"version":2}',OLD='{"version":1}';
/** Answers in order; the last one stays. Remembers how each request was made. */
function server(...answers){
  const calls=[];
  const fetchImpl=async(url,init)=>{const a=answers[Math.min(calls.length,answers.length-1)];calls.push(init??{});
    return typeof a==='number'?new Response('',{status:a}):new Response(a);};
  return {calls,fetchImpl};
}
const get=s=>options=>s.fetchImpl('file.json',options);

test('the right file the first time is one plain fetch',async()=>{
  const s=server(NEW),r=await fetchVerified(get(s),sha(NEW));
  assert.equal(r.body,NEW);assert.equal(r.hash,sha(NEW));
  assert.deepEqual(s.calls,[{}]);
});
test('an old copy is asked for once more, past the cache',async()=>{
  const s=server(OLD,NEW),r=await fetchVerified(get(s),sha(NEW));
  assert.equal(r.body,NEW);assert.equal(r.hash,sha(NEW));
  assert.deepEqual(s.calls,[{},{cache:'reload'}]);
});
test('wrong twice is handed back as wrong, after two fetches and no more',async()=>{
  const s=server(OLD),r=await fetchVerified(get(s),sha(NEW));
  assert.equal(r.hash,sha(OLD));assert.equal(s.calls.length,2);
});
test('an answer that is not ok is not asked for again, and a failed second answer leaves the first verdict',async()=>{
  const gone=server(404);assert.equal((await fetchVerified(get(gone),sha(NEW))).response.status,404);assert.equal(gone.calls.length,1);
  const half=server(OLD,503),r=await fetchVerified(get(half),sha(NEW));
  assert.equal(r.response.ok,true);assert.equal(r.hash,sha(OLD));
});
test('bytes are checked as bytes, and an aborted load is not asked for again',async()=>{
  const bytes=new Uint8Array([0,255,3]),calls=[];
  const r=await fetchVerified(async o=>{calls.push(o);return new Response(calls.length>1?bytes:new Uint8Array([1]));},createHash('sha256').update(bytes).digest('hex'),{as:'arrayBuffer'});
  assert.deepEqual(new Uint8Array(r.body),bytes);assert.equal(calls.length,2);
  const stop=new AbortController(),s=server(OLD);
  await assert.rejects(fetchVerified(async o=>{const a=await s.fetchImpl('x',o);stop.abort();return a;},sha(NEW),{signal:stop.signal}),{name:'AbortError'});
  assert.equal(s.calls.length,1);
});
test('a page without crypto.subtle gets the file once and no hash',async()=>{
  const s=server(OLD),r=await fetchVerified(get(s),sha(NEW),{subtle:null});
  assert.equal(r.hash,null);assert.equal(s.calls.length,1);
});

test('HUD, metadata and render files heal from an old copy and still fail when wrong twice',async()=>{
  const hud=server(OLD,NEW);
  assert.deepEqual(await readPublicHudManifest('https://example.test/hud.json',sha(NEW),hud.fetchImpl),{version:2});
  assert.equal(hud.calls.length,2);assert.equal(hud.calls[1].cache,'reload');
  await assert.rejects(readPublicHudManifest('https://example.test/hud.json',sha(NEW),server(OLD).fetchImpl),/PUBLIC_HUD_HASH/);

  const base='https://example.test/',role=PUBLIC_METADATA_ROLES[0],file=fs.readFileSync(publicMetadataPath(role),'utf8');
  const meta=server(OLD,file);
  assert.equal((await fetchPublicMetadataResponse(publicMetadataPath(role),base,{fetchImpl:meta.fetchImpl})).ok,true);
  assert.deepEqual(meta.calls.map(c=>c.cache),[undefined,'reload']);
  const plain=server(file);await fetchPublicMetadataResponse(publicMetadataPath(role),base,{fetchImpl:plain.fetchImpl});assert.equal(plain.calls.length,1);
  await assert.rejects(fetchPublicMetadataResponse(publicMetadataPath(role),base,{fetchImpl:server(OLD).fetchImpl}),/PUBLIC_METADATA_HASH/);

  const source=fs.readFileSync('src/championship/presentation/publicRenderDescriptors.js','utf8');
  const name=[...source.matchAll(/['"]([a-z0-9-]+)['"]/g)].map(m=>m[1]).find(r=>{try{return publicRuntimeAsset(publicRenderId(r));}catch{return false;}});
  assert.ok(name,'a published render file');
  const text=fs.readFileSync(publicRuntimeAsset(publicRenderId(name)).src,'utf8'),render=server(OLD,text);
  assert.ok(await loadPublicRenderDescriptor(name,{baseUrl:base,fetchImpl:render.fetchImpl}));
  assert.equal(render.calls[1].cache,'reload');
});

test('a dropped line on the second fetch leaves the first verdict, leaving the scene does not',async()=>{
  let calls=0;const drop=async()=>{if(++calls>1)throw new TypeError('fetch failed');return new Response(OLD);};
  assert.equal((await fetchVerified(drop,sha(NEW))).hash,sha(OLD));assert.equal(calls,2);
  const stop=new AbortController();calls=0;
  await assert.rejects(fetchVerified(async()=>{if(++calls>1){stop.abort();throw stop.signal.reason;}return new Response(OLD);},sha(NEW),{signal:stop.signal}),{name:'AbortError'});
});

test('the character roster heals from an old runtime file, and still names a file that is wrong twice',async()=>{
  const config=publicCharacterConfig('species-001')??PUBLIC_CHARACTER_DATA.characters[0],seen=[];
  // Only the first fetch and its check are of interest: after them the roster asks for pictures, which this server has not.
  const run=async first=>{seen.length=0;const fetchImpl=async(url,init)=>{if(!String(url).endsWith(config.runtimePath))return new Response('',{status:404});
      seen.push(init.cache);return new Response(seen.length===1||first==='always'?OLD:fs.readFileSync(config.runtimePath,'utf8'));};
    const roster=await loadPublicCharacterRoster({PIXI:{Assets:{load:async()=>{throw Error('NO_PICTURES');}}},speciesIds:[config.speciesId],fetchImpl},'https://example.test/').catch(error=>({getDiagnostics:()=>({error:error.message})}));
    return JSON.stringify(roster.getDiagnostics());};
  assert.doesNotMatch(await run('once'),/PUBLIC_CHARACTER_RUNTIME_HASH/);assert.deepEqual(seen,[undefined,'reload']);
  assert.match(await run('always'),/PUBLIC_CHARACTER_RUNTIME_HASH/);assert.deepEqual(seen,[undefined,'reload']);
});

// Every file under src that computes a hash itself, with the reason why it does not go through the helper.
const OWN_HASH={
  'app/ranchTitlePreload.js':'a wrong file only skips the preload',
  'online/cloudSaveEnvelope.js':'the save, not a fetched file',
  'online/championshipCloudService.js':'the save, not a fetched file',
  'app/onlineAccountPanel.js':'the save, not a fetched file',
  'app/main.js':'the save id for the account gift',
  'raising/raisingHomePersistenceR2.js':'the save, not a fetched file',
  'presentation/originalSharedVfxReview.js':'checks how a hash is written',
  'presentation/characterOriginGeometry.js':'checks parsed data',
  'presentation/publicCharacterRoster.js':'checks motion and geometry inside a file that was already checked',
  'presentation/publicMapRequests.js':'hunt maps: changed together with them',
  'presentation/ranchContactHeight.js':'export without a user',
  'presentation/ranchPhysicalSupport.js':'checks text the ranch fetched through the helper',
  'presentation/reviewedCharacterLoader.js':'pictures are named by their hash',
  'presentation/verifiedFetch.js':'the helper',
  'presentation/vs2/huntThree/createHuntThreeMap.mjs':'hunt maps: changed together with them',
  'presentation/vs2/huntThree/externalMapAssets.mjs':'hunt maps: changed together with them'};
test('a loader that knows a hash uses the shared helper, and every use passes the second fetch its options',()=>{
  const root='src/championship/';let uses=0;
  for(const name of fs.readdirSync(root,{recursive:true})){
    const file=String(name).replaceAll('\\','/');if(!/\.m?js$/.test(file))continue;
    const source=fs.readFileSync(root+file,'utf8');
    if(/(subtle|digest)\??\.digest\(|\bsha256(Hex)?\(/.test(source))assert.ok(OWN_HASH[file],file+' hashes a file by itself: use fetchVerified, or say here why not');
    if(file==='presentation/verifiedFetch.js')continue;
    for(const use of source.matchAll(/fetchVerified\((?!\*)([^\n]*)/g)){
      uses++;const call=use[1].startsWith('getDonor')?source.match(/getDonor=([^\n]*)/)[1]:use[1];
      assert.match(call,/^options ?=>.*(\.\.\.options|options\.cache\?options)/,file+': '+use[0].slice(0,90));
    }
  }
  assert.ok(uses>=14,'uses found: '+uses);
  assert.match(fs.readFileSync(root+'presentation/reviewedCharacterLoader.js','utf8'),/await fetchVerified\(/,'its document has no hash in its name');
  // The cage list and the walk table have no hash of their own: the browser must ask whether its copy is still the newest.
  assert.match(fs.readFileSync(root+'presentation/ranchThreeScene.js','utf8'),/\[MANIFEST, '[^']*walk-surfaces\.json'\]\s*\.map\(file => retryingFetch\(file, \{ signal, cache: 'no-cache' \}\)\)/);
});
