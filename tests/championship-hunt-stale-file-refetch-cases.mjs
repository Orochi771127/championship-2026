import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifiedExternalBytes} from '../src/championship/presentation/vs2/huntThree/externalMapAssets.mjs';
import {fetchRuntimeMapResponse,publicMapManifestPath} from '../src/championship/presentation/publicMapRequests.js';

// Right after a site update the browser may still hold the last version of a hunt file: it is asked for once more past
// that copy, and only a second wrong answer is an error.
const now=new TextEncoder().encode('{"map":"new"}'),old=new TextEncoder().encode('{"map":"old"}');
const asset={file:'map.glb',bytes:now.byteLength,sha256:createHash('sha256').update(now).digest('hex')};
const server=answers=>{const calls=[];return {calls,fetcher:async(url,options)=>{calls.push(options.cache??'default');return new Response(answers[Math.min(calls.length,answers.length)-1]);}};};
const text=bytes=>new TextDecoder().decode(bytes);

test('a hunt file that is right is fetched once',async()=>{
  const s=server([now]);assert.equal(text(await verifiedExternalBytes(asset,'https://example.test/',null,{fetcher:s.fetcher})),text(now));
  assert.deepEqual(s.calls,['default']);
});
test('an old hunt file is replaced by a second fetch past the cache, also when its length differs',async()=>{
  for(const stale of [old,new Uint8Array(3)]){
    const s=server([stale,now]);assert.equal(text(await verifiedExternalBytes(asset,'https://example.test/',null,{fetcher:s.fetcher})),text(now));
    assert.deepEqual(s.calls,['default','reload']);
  }
});
test('wrong twice keeps the errors of before',async()=>{
  for(const [stale,error] of [[old,/HUNT_THREE_ASSET_HASH_MISMATCH:map\.glb/],[new Uint8Array(3),/HUNT_THREE_ASSET_BYTE_MISMATCH:map\.glb/]]){
    const s=server([stale]);await assert.rejects(verifiedExternalBytes(asset,'https://example.test/',null,{fetcher:s.fetcher}),error);assert.equal(s.calls.length,2);
  }
});
test('leaving the hunt between the two fetches stops the second one',async()=>{
  const leave=new AbortController();let calls=0;
  await assert.rejects(verifiedExternalBytes(asset,'https://example.test/',leave.signal,{fetcher:async()=>{calls++;leave.abort();return new Response(old);}}),{name:'AbortError'});
  assert.equal(calls,1);
});
test('a wrong map selection is asked for twice, then refused as before',async()=>{
  const s=server([old]);await assert.rejects(fetchRuntimeMapResponse(publicMapManifestPath('hunt-accepted'),'https://example.test/',{fetchImpl:s.fetcher}),/PUBLIC_MAP_RUNTIME_HASH/);
  assert.deepEqual(s.calls,['default','reload']);
});
