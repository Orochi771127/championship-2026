import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readBuildInputs,ART_INDEX_PATH,BUILD_INPUT_PATH} from '../lib/web-build-plan.mjs';
import {publicArtifactPlan,assertPublicBytes,assertPublicArtifact,PUBLIC_RUNTIME_INDEX_PATH,publicRuntimeIndex} from '../lib/public-runtime-boundary.mjs';
import {readExternalCharacterRelease,externalCharacterPublicationPlan} from '../lib/external-character-assets.mjs';
import {bundledBrowserHtml,compiledPublicArtifactPlan} from '../lib/browser-bundle.mjs';
import {assertPagesModuleClosure} from '../lib/pages-module-closure.mjs';
import {encodePublicBuildManifest,decodeBuildManifest} from '../lib/build-manifest-codec.mjs';
import {validateWebArtifact,checkedOutput,collectArtifactFiles,PLAYTEST_TARGET} from '../lib/web-build-artifact.mjs';
import {deriveHostContract} from './derive-neutral-host.mjs';
import {makeNeutralDelivery} from './neutral-delivery-contract.mjs';
import {makeSpeciesAliases,makeVfxAliases} from './identity-aliases.mjs';
import {assertNoTrademark} from './trademark-guard.mjs';
import {nativeTextTokens,nativeTextHits} from './native-text-projection.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const here=path.dirname(fileURLToPath(import.meta.url));
const oldRoot=path.join(root,'dist/github-playtest');
const out=checkedOutput(root,path.join(root,'dist/github-playtest-neutral'),PLAYTEST_TARGET);
assert.ok(!fs.existsSync(out),'NEUTRAL_ARTIFACT_OUTPUT_MUST_BE_FRESH');
const prior=validateWebArtifact({root,output:oldRoot,target:PLAYTEST_TARGET,externalCharacters:true});
const liveSource=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
assert.equal(prior.commit,liveSource,'PRECEDING_BUILD_SOURCE_MISMATCH');
const input=readBuildInputs(root), internalIndex=read(path.join(root,ART_INDEX_PATH));
const plan=publicArtifactPlan({root,input,index:internalIndex});
const approved=new Map(plan.allowlist.files.map(r=>[r.path,r]));
const external=readExternalCharacterRelease(root,plan);
const data=read(path.join(root,'src/data/championship/catalogs/creature-species.r1.json')).records;
const localPlan=read(path.join(here,'delivery-profile.json'));
const cleanNames=read(path.join(here,'publish-profile.json'));
const originalContract=read(path.join(root,'docs/contracts/championship/EXTERNAL_CHARACTER_ASSETS.v1.json'));
const hostPlan=deriveHostContract({sourceManifestBytes:external.manifestBytes,sourceManifestSha:originalContract.manifestSha256,gameCatalog:data,approvalRows:plan.allowlist.files,readSource:p=>fs.readFileSync(path.join(root,p)),assertBytes:assertPublicBytes});
assert.equal(hostPlan.manifest.neutralRelease,localPlan.neutralRelease);assert.equal(hostPlan.manifestSha256,localPlan.manifestSha256);
const delivery=makeNeutralDelivery({neutralManifestBytes:hostPlan.manifestBytes,neutralManifestSha256:localPlan.manifestSha256,originalContract,originalManifest:JSON.parse(external.manifestBytes),expectedLogicalPaths:hostPlan.manifest.files.map(r=>r.path)});
const result=JSON.parse(execFileSync(process.execPath,[path.join(here,'browser-worker.mjs')],{cwd:root,maxBuffer:512*1024*1024,encoding:'utf8',input:JSON.stringify({root,files:plan.files,recipe:input.browserBundle,importMap:input.importMap,characterAssetDelivery:delivery,publicSpeciesProjection:true})}));
const bundle={...result,files:result.files.map(f=>({path:f.path,bytes:Buffer.from(f.base64,'base64')}))};
const publication=externalCharacterPublicationPlan(compiledPublicArtifactPlan(plan,bundle),external);
const replace=new Map();
const mapSpecies=makeSpeciesAliases(data),mapFx=makeVfxAliases(data,cleanNames.vfxNameHashes);
const rxKeys=nameMap=>new RegExp(Object.keys(nameMap).sort((a,b)=>b.length-a.length).join('|'),'gi');
for(const r of localPlan.assets){
 assert.ok(r.path.startsWith('assets/production/')&&r.path.endsWith('.json')&&/^[1-4]\.json$/.test(r.file)&&!replace.has(r.path)&&publication.files.includes(r.path));
 const original=approved.get(r.path);assert.equal(original.sha256,r.oldSha256);
 const bytes=fs.readFileSync(path.join(here,'assets',r.file));assert.equal(sha(bytes),r.sha256);assert.equal(bytes.length,r.bytes);
 const dict=r.scope==='character'?mapSpecies:mapFx;
 const project=k=>k.replace(rxKeys(dict),v=>dict[v.toLowerCase()]);
 const allowed=original.jsonFields?.map(project);
 assertPublicBytes(r.path,bytes,{jsonFields:allowed});
 replace.set(r.path,{...r,bytes,jsonFields:allowed});
}
assert.equal(replace.size,4);
const selected=plan.allowlist.files.map(r=>replace.has(r.path)?{...r,sha256:replace.get(r.path).sha256,jsonFields:replace.get(r.path).jsonFields}:r);
const assets=plan.allowlist.assets.map(r=>replace.has(r.src)?{...r,sha256:replace.get(r.src).sha256}:r);
const newIndex=publicRuntimeIndex({...plan.allowlist,files:selected,assets},internalIndex,plan.renderedMedia);
const indexBytes=Buffer.from(JSON.stringify(newIndex,null,2)+'\n');
selected.find(r=>r.path===PUBLIC_RUNTIME_INDEX_PATH).sha256=sha(indexBytes);
publication.allowlist={...plan.allowlist,assets,files:selected};
publication.indexBytes=indexBytes;
const html=Buffer.from(bundledBrowserHtml(fs.readFileSync(path.join(root,'championship.html'),'utf8'),bundle.metadata,publication.importMap));
const priorBytes=new Map(prior.files.map(r=>[r.path,r]));
const files=[];
fs.mkdirSync(out,{recursive:true});
function put(file,bytes){
 const target=path.join(out,file);
 assert.ok(target.startsWith(out+path.sep));fs.mkdirSync(path.dirname(target),{recursive:true});
 fs.writeFileSync(target,bytes,{flag:'wx'});
 files.push({path:file,sha256:sha(bytes),bytes:Buffer.byteLength(bytes)});
}
for(const f of publication.files){
 const bytes=f==='championship.html'?html:f===PUBLIC_RUNTIME_INDEX_PATH?indexBytes:replace.has(f)?replace.get(f).bytes:fs.readFileSync(path.join(oldRoot,f));
 if(!['championship.html',PUBLIC_RUNTIME_INDEX_PATH].includes(f)&&!replace.has(f))assert.equal(sha(bytes),priorBytes.get(f).sha256,'PRECEDING_RUNTIME_BYTE_DRIFT '+f);
 put(f,bytes);
}
for(const {path:p,bytes} of bundle.files)put(p,bytes);
put('index.html',html);put('.nojekyll',Buffer.alloc(0));
files.sort((a,b)=>a.path.localeCompare(b.path,'en'));
const closure=assertPagesModuleClosure({root:out,files:files.map(r=>r.path),entries:publication.moduleEntries,importMap:publication.importMap});
const externalReceipt={...prior.externalCharacterAssets,manifestUrl:delivery.overlayAssetBaseUrl+'runtime-manifest.json',manifestSha256:hostPlan.manifestSha256,totalBytes:hostPlan.manifest.files.reduce((n,r)=>n+r.bytes,0)};
const inputSha256=sha(fs.readFileSync(path.join(root,BUILD_INPUT_PATH)));
const buildId=sha(JSON.stringify({target:prior.target,inputSha256,files,externalCharacterAssets:externalReceipt}));
const browserBundle=Object.fromEntries(['version','tool','toolVersion','entry','startupModules','generatedFiles'].map(k=>[k,bundle.metadata[k]]));
const marker={...prior,buildId,inputSha256,files,fileCount:files.length+1,moduleEntries:publication.moduleEntries,importMap:publication.importMap,browserBundle,staticModuleClosure:{checked:true,moduleCount:closure.visited.length},externalCharacterAssets:externalReceipt};
const output=JSON.stringify(encodePublicBuildManifest(marker))+'\n';
fs.writeFileSync(path.join(out,'pages-build.json'),output,{flag:'wx'});
assert.deepEqual(decodeBuildManifest(JSON.parse(output)).files,files);
const report=assertPublicArtifact({root:out,files:collectArtifactFiles(out),plan:publication});
const words=new Set(data.flatMap(r=>[r.lookupKey,r.identifier]).filter(s=>typeof s==='string'&&s.length>=5).map(s=>s.toLowerCase()));
const pattern=new RegExp('(?<![a-z0-9])(?:'+[...words].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')(?![a-z0-9])','i');
assert.ok(!pattern.test(JSON.stringify(marker))&&!pattern.test(hostPlan.manifestBytes.toString('utf8')),'LEGACY_NAME_IN_PUBLIC_RECEIPT');
// Other companies' brand names are refused in every published path and text file (PL-002).
assertNoTrademark('RECEIPT',JSON.stringify(marker));assertNoTrademark('RECEIPT',hostPlan.manifestBytes.toString('utf8'));
// The cartridge's own sentences and creature names are refused as well.
const nativeTokens=nativeTextTokens(p=>read(path.join(root,p)));
for(const r of files){
 assert.ok(!pattern.test(r.path),'LEGACY_NAME_IN_PUBLIC_PATH');
 assertNoTrademark('PATH',r.path);
 if(/\.(?:m?js|json|html|css|svg|txt|webmanifest)$/i.test(r.path)){
  const text=fs.readFileSync(path.join(out,r.path),'utf8');
  assert.ok(!pattern.test(text),'LEGACY_NAME_IN_PUBLIC_FILE '+r.path);
  assertNoTrademark('FILE '+r.path,text);
  assert.deepEqual(nativeTextHits(text,nativeTokens),[],'NATIVE_TEXT_IN_PUBLIC_FILE '+r.path);
 }
}
console.log(JSON.stringify({status:'NEUTRAL_CANDIDATE_PASSED',files:report.checkedFiles,buildId,identityContractSha256:hostPlan.manifestSha256,commit:liveSource}));

