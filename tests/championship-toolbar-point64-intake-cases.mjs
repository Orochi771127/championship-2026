import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {originalToolbarArt} from '../src/championship/presentation/completedOriginalUi20261007.js';
import {stripPngMetadata} from '../scripts/lib/public-clean-media.mjs';
import {isShippingArtEntry} from '../scripts/lib/public-art-boundary.mjs';
const folder='assets/production/original-ui-intake-20261007/toolbar-point64-r1-20261009';
const manifest=JSON.parse(readFileSync(new URL('../'+folder+'/manifest.json',import.meta.url)));
const local='http://127.0.0.1:8766/championship.html';
const sha=data=>createHash('sha256').update(data).digest('hex');

test('three local toolbar candidates retain delivered bytes, full raster and origin',()=>{
 const delivered={
  hand:'1adcd5b6d3acfe9599ad702bd1a2959c772ce5d8a271baacbdc7f5175fc6717a',
  manage:'5d58bcbe356bba4cdeddd663deb3e97b861273d105c4fa0a010397567855d686',
  system:'a11dd5c9b8b5ddee9c81e4c7f1ecbcc83d6dd9a3b74f14957cf9e74d1b0a6030'
 };
 assert.deepEqual(manifest.assets.map(a=>a.role).sort(),Object.keys(delivered).sort());
 for(const [role,expected] of Object.entries(delivered)){
  const art=originalToolbarArt(role,local);
  const source=folder+'/'+role+'-rest.png';assert.equal(art.src,source.replace('assets/production/','assets/production/public-media-clean-20261017/'));
  assert.equal(sha(readFileSync(new URL('../'+source,import.meta.url))),expected);
  const bytes=readFileSync(new URL('../'+art.src,import.meta.url));
  assert.deepEqual(bytes,stripPngMetadata(readFileSync(new URL('../'+source,import.meta.url))));assert.equal(art.sha256,sha(bytes));
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[64,64]);
  assert.deepEqual(art.nativeSize,[16,16]);assert.deepEqual(art.origin,[8,8]);
  assert.equal(art.density,4);assert.deepEqual(art.rasterAnchor,[32,32]);
 }
});

test('all eight original toolbar roles remain loopback only and unknown roles stay null',()=>{
 const roles=['hand','feed','protein','clean','woundMedicine','medicine','manage','system'];
 for(const origin of ['http://localhost:8766','http://127.0.0.1:8766','https://[::1]:8766']){
  for(const role of roles)assert.ok(originalToolbarArt(role,origin),role);
 }
 for(const origin of ['https://example.com','https://localhost.example.com','https://127.0.0.1.example.com','file:///R:/championship.html','not a url']){
  for(const role of roles)assert.equal(originalToolbarArt(role,origin),null,role+' '+origin);
 }
 assert.equal(originalToolbarArt('unknown',local),null);
});

test('five care and medicine toolbar roles select the registered native-grid item art',()=>{
 const pixelItems={
  feed:['care19','d6d0771504d67bab70f925904b043c5e0a92fd28cde920f52a14435e05fc8d4f'],
  protein:['care19','94babb1e702d6195cd0d1829c395625e9a2aa8b6b7142604c5e8feacf6e0e55d'],
  clean:['care19','0bb43ebc7e6d3439ebc78404018e954a40e6f40ecfbe6e09d4944d78a202c5ba'],
  woundMedicine:['shop2','4ddbdb82548f57da0ceb308b82e421156b2b59f746c2182b95b4435d1209d91f'],
  medicine:['shop2','d45334b7543d99625f620f163d5eb956a92079c21c125bca03cbec57db84f93c']
 };
 for(const [role,[group,expected]] of Object.entries(pixelItems)){
  const art=originalToolbarArt(role,local);
  assert.equal(art.src,'assets/production/items-pixel-original-20261210/'+group+'/'+role+'-rest.png');
  assert.equal(sha(readFileSync(new URL('../'+art.src,import.meta.url))),expected);
 }
});

test('scoped Owner visual approval does not promote local art to full runtime acceptance or public shipping',()=>{
 assert.equal(manifest.humanApproved,true);
 assert.equal(manifest.humanApprovalScope,'HAND_MANAGE_SYSTEM_VISUAL_ONLY');
 assert.equal(manifest.ownerVisualApproval.approved,true);
 assert.equal(manifest.ownerVisualApproval.ownerMessageId,'Sentinel_751ba88b201c8191ab2994fbbbb84eed');
 assert.equal(manifest.ownerVisualApproval.approvedAt,'2026-10-09T13:47:00Z');
 assert.equal(manifest.ownerVisualApproval.previewLibraryId,'libfile_73041eca66b081919f5ec831b0dc1e49');
 assert.deepEqual(manifest.ownerVisualApproval.assetSha256,Object.fromEntries(manifest.assets.map(a=>[a.role,a.sha256])));
 assert.equal(manifest.runtimeAccepted,false);
 assert.equal(manifest.publicReleasePermitted,false);assert.equal(manifest.shippingReady,false);
 assert.equal(manifest.runtimeScope,'LOOPBACK_ONLY');
 assert.equal(isShippingArtEntry({...manifest,manifestPath:folder+'/manifest.json'}),false);
});
