import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {validateCharacterAssetDelivery} from './characterAssetDelivery.mjs';
const hex=/^[a-f0-9]{40}$/;
const h64=/^[a-f0-9]{64}$/;
const scope='assets/production/characters/';
const host='https://orochi771127.github.io/cyber-partner-runtime-assets/';
const sha=b=>createHash('sha256').update(b).digest('hex');
const exact=(o,keys)=>o&&!Array.isArray(o)&&typeof o==='object'&&Object.keys(o).sort().join('\n')===[...keys].sort().join('\n');
function safe(p){return typeof p==='string'&&p.startsWith(scope)&&/\.(?:json|png|webp|jpe?g|gif|svg)$/.test(p)&&p.split('/').every(s=>s!=='.'&&s!=='..'&&/^[a-z0-9_.-]+$/i.test(s));}
export function parsePublicNeutralManifest(bytes,expectedDigest){
 assert.match(expectedDigest??'',h64,'Malformed expected release digest');
 assert.equal(sha(bytes),expectedDigest,'Neutral manifest digest mismatch');
 const data=JSON.parse(Buffer.from(bytes));
 assert.ok(exact(data,['schemaVersion','assetPrefix','baseRelease','neutralRelease','files'])&&data.schemaVersion===1&&data.assetPrefix===scope&&hex.test(data.baseRelease)&&hex.test(data.neutralRelease)&&Array.isArray(data.files)&&data.files.length,'Invalid neutral manifest');
 const seen=new Set();let total=0;
 for(const row of data.files){
  assert.ok(exact(row,['path','sha256','bytes','delivery'])&&safe(row.path)&&h64.test(row.sha256)&&Number.isSafeInteger(row.bytes)&&row.bytes>=0&&['base','neutral'].includes(row.delivery)&&!seen.has(row.path),'Invalid neutral row');
  seen.add(row.path);total+=row.bytes;
 }
 assert.ok(Number.isSafeInteger(total)&&total>0);
 assert.equal(sha(JSON.stringify(data.files)).slice(0,40),data.neutralRelease,'Neutral version does not identify exact selected bytes');
 return data;
}
export function makeNeutralDelivery({neutralManifestBytes,neutralManifestSha256,originalContract,originalManifest,expectedLogicalPaths}){
 const n=parsePublicNeutralManifest(neutralManifestBytes,neutralManifestSha256);
 assert.equal(n.baseRelease,originalManifest.sourceCommit);
 const old=new Map(originalManifest.files.map(r=>[r.path,r]));
 assert.equal(old.size,originalManifest.files.length);
 assert.ok(Array.isArray(expectedLogicalPaths)&&expectedLogicalPaths.length===n.files.length);
 assert.deepEqual([...expectedLogicalPaths].sort(),n.files.map(r=>r.path).sort(),'Logical asset selection drift');
 const overlay=[];
 for(const row of n.files){
  if(row.delivery==='base'){
   const x=old.get(row.path);assert.ok(x&&x.bytes===row.bytes&&x.sha256===row.sha256,'Retained base bytes changed');
  }else overlay.push(row.path);
 }
 return validateCharacterAssetDelivery({schemaVersion:1,assetPrefix:scope,assetBaseUrl:originalContract.assetBaseUrl,localPaths:originalContract.localPaths,overlayAssetBaseUrl:host+'neutral/'+n.neutralRelease+'/',overlayPaths:overlay});
}

