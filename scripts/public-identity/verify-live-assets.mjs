import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parsePublicNeutralManifest} from './neutral-delivery-contract.mjs';
import {decodeBuildManifest} from '../lib/build-manifest-codec.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const approved=read(path.join(here,'delivery-profile.json'));
const c=read(path.join(root,'docs/contracts/championship/EXTERNAL_CHARACTER_ASSETS.v1.json'));
const before=read(path.join(root,c.manifestPath));
const marker=decodeBuildManifest(read(path.join(root,'dist/github-playtest-neutral/pages-build.json')));
const prefix='https://orochi771127.github.io/cyber-partner-runtime-assets/';
const assetBase=prefix+'v/'+before.sourceCommit+'/';
const neutralBase=prefix+'neutral/'+approved.neutralRelease+'/';
const manifestUrl=neutralBase+'runtime-manifest.json';
assert.equal(c.assetBaseUrl,assetBase);assert.equal(marker.externalCharacterAssets.assetBaseUrl,assetBase);
assert.equal(marker.externalCharacterAssets.manifestUrl,manifestUrl);
assert.equal(marker.externalCharacterAssets.manifestSha256,approved.manifestSha256);
async function response(url,types,expectedLength){
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(25000),headers:{'cache-control':'no-cache'}});
 assert.equal(r.status,200,url);assert.equal(r.url,url);
 assert.ok(types.includes(r.headers.get('content-type')?.split(';')[0].trim()),'Unexpected content type '+url);
 const data=Buffer.from(await r.arrayBuffer());
 if(expectedLength!==undefined)assert.equal(data.length,expectedLength,url);
 return data;
}
const bytes=await response(manifestUrl,['application/json']);
const manifest=parsePublicNeutralManifest(bytes,approved.manifestSha256);assert.equal(manifest.neutralRelease,approved.neutralRelease);
assert.equal(manifest.baseRelease,before.sourceCommit);
const orig=new Map(before.files.map(r=>[r.path,r]));
const mime={'.json':['application/json'],'.webp':['image/webp'],'.png':['image/png'],'.jpg':['image/jpeg'],'.jpeg':['image/jpeg'],'.gif':['image/gif'],'.svg':['image/svg+xml']};
const examples=[
 manifest.files.find(r=>r.delivery==='base'&&r.path.endsWith('.webp')),
 manifest.files.find(r=>r.delivery==='neutral'&&!orig.has(r.path)&&r.path.endsWith('.webp')),
 manifest.files.find(r=>r.delivery==='neutral'&&orig.has(r.path)&&r.path.endsWith('.json')&&orig.get(r.path).sha256!==r.sha256),
];
assert.ok(examples.every(Boolean));
for(const r of examples){
 const url=(r.delivery==='base'?assetBase:neutralBase)+r.path;
 assert.equal(sha(await response(url,mime[path.extname(r.path)],r.bytes)),r.sha256,url);
}
console.log(JSON.stringify({status:'LIVE_ASSET_HOST_VERIFIED',manifestSha256:approved.manifestSha256,assetsChecked:examples.length,buildId:marker.buildId}));
