import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import http from 'node:http';
import {auditWebBuild,auditReleaseRights,sha256,BUILD_INPUT_PATH,ART_INDEX_PATH,RIGHTS_PATH,PLAYTEST_PATH} from '../scripts/lib/web-build-plan.mjs';
import {buildWebArtifact,validateWebArtifact,INTERNAL_TARGET,PUBLIC_TARGET,PLAYTEST_TARGET} from '../scripts/lib/web-build-artifact.mjs';
import {isShippingArtEntry,publicArtIndex} from '../scripts/lib/public-art-boundary.mjs';
import {isLocalBattleEffectPreview} from '../src/championship/presentation/battleEffectArt.js';
import {PUBLIC_PLAYTEST_ORIGIN,PUBLIC_PLAYTEST_BASE_PATH,PUBLIC_PLAYTEST_BASE,PUBLIC_PLAYTEST_HTML,PUBLIC_LEGACY_ORIGINS} from './lib/publicPlaytestUrl.mjs';
import {PUBLIC_RUNTIME_INDEX_PATH,PUBLIC_RUNTIME_ALLOWLIST_PATH} from '../scripts/lib/public-runtime-boundary.mjs';
import {compileBrowserBundle,compiledPublicArtifactPlan,bundledBrowserHtml} from '../scripts/lib/browser-bundle.mjs';
import {openingFilmPublicationFiles} from '../scripts/lib/opening-film-publication.mjs';
import * as esbuild from 'esbuild';

const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

test('public packaging omits only hash-approved compiled scripts and keeps runtime resources',t=>{
 const {root,write}=fixture(t),main='src/championship/app/main.js',helper='src/championship/app/helper.js',resource='src/championship/app/runtime.json',standalone='src/championship/app/standalone.js';
 write(main,"import {answer} from './helper.js'; console.log(answer,new URL('./runtime.json',import.meta.url).href);");
 write(helper,'export const answer=42;');write(resource,{version:1});write(standalone,'export const standalone=true;');
 const files=[main,helper,resource,standalone];
 const bundle=compileBrowserBundle(root,{files,importMap:{},browserBundle:{version:1,entry:main,outputDirectory:'src/championship/app/_bundled',toolVersion:esbuild.version}});
 const source={files,moduleEntries:[main,helper,standalone],importMap:{helper:'./'+helper},allowlist:{files:files.map(file=>({path:file,sha256:sha256(fs.readFileSync(path.join(root,file)))}))}};
 const published=compiledPublicArtifactPlan(source,bundle);
 assert.deepEqual(published.files,[resource,standalone]);assert.deepEqual(published.omittedCompiledScripts,[helper,main].sort());
 assert.ok(published.moduleEntries.includes(standalone));assert.ok(published.moduleEntries.includes(bundle.metadata.entry));assert.ok(!published.moduleEntries.includes(main));assert.deepEqual(published.importMap,{});
 const forged=structuredClone(source);forged.allowlist.files[0].sha256='0'.repeat(64);
 assert.throws(()=>compiledPublicArtifactPlan(forged,bundle),/PUBLIC_COMPILED_SOURCE_HASH/);
 const html='<script type="importmap">{"imports":{"helper":"./'+helper+'"}}</script>\n    <!-- modulepreload: fixture -->\n    <!-- /modulepreload -->\n<script src="./src/championship/app/main.js?v=settings-2"></script>';
 const output=bundledBrowserHtml(html,bundle.metadata,published.importMap);
 assert.ok(output.includes('"imports":{}'));assert.ok(output.includes(bundle.metadata.entry));assert.ok(!output.includes('main.js?v=settings-2'));
});

test('a script also addressed by URL retains its complete original module closure',t=>{
 const {root,write}=fixture(t),main='src/championship/app/main.js',worker='src/championship/app/worker.js',helper='src/championship/app/helper.js';
 write(main,"import './worker.js'; console.log(new URL('./worker.js',import.meta.url).href);");
 write(worker,"import {answer} from './helper.js'; console.log(answer);");write(helper,'export const answer=42;');
 const files=[main,worker,helper],bundle=compileBrowserBundle(root,{files,importMap:{},browserBundle:{version:1,entry:main,outputDirectory:'src/championship/app/_bundled',toolVersion:esbuild.version}});
 const source={files,moduleEntries:files,importMap:{},allowlist:{files:files.map(file=>({path:file,sha256:sha256(fs.readFileSync(path.join(root,file)))}))}};
 const published=compiledPublicArtifactPlan(source,bundle);
 assert.ok(!published.files.includes(main));assert.ok(published.files.includes(worker));assert.ok(published.files.includes(helper));
 assert.ok(published.moduleEntries.includes(worker));assert.ok(published.moduleEntries.includes(helper));
});

test('compiled catalog data ships once, while a JSON URL keeps the original resource',async t=>{
 for(const resourceMode of ['compiled','url','fetch']){
  const addressedByUrl=resourceMode!=='compiled';
  const {root,write}=fixture(t),main='src/championship/app/main.js',data='src/data/championship/catalogs/hunt-scene.r1.json';
  write(data,{answer:42,label:'COMPLETE_STATIC_DATA'});
  write(main,"import data from '../../data/championship/catalogs/hunt-scene.r1.json' with {type:'json'}; export const answer=data.answer; export const label=data.label;"+(resourceMode==='url'?"console.log(new URL('../../data/championship/catalogs/hunt-scene.r1.json',import.meta.url).href);":resourceMode==='fetch'?"export const read=()=>fetch('src/data/championship/catalogs/hunt-scene.r1.json');":""));
  const files=[main,data],bundle=compileBrowserBundle(root,{files,importMap:{},browserBundle:{version:1,entry:main,outputDirectory:'src/championship/app/_bundled',toolVersion:esbuild.version}});
  const source={files,moduleEntries:[main],allowlist:{files:files.map(file=>({path:file,sha256:sha256(fs.readFileSync(path.join(root,file)))}))}};
  const published=compiledPublicArtifactPlan(source,bundle);
  assert.equal(published.files.includes(data),addressedByUrl);
  assert.deepEqual(published.omittedCompiledData,addressedByUrl?[]:[data]);
  if(!addressedByUrl){
   const output=bundle.files.find(f=>f.path===bundle.metadata.entry);
   const result=await import('data:text/javascript;base64,'+output.bytes.toString('base64'));
   assert.equal(result.answer,42);assert.equal(result.label,'COMPLETE_STATIC_DATA');
  }
 }
});
function fixture(t){
  const base=path.join(repo,'.tmp');fs.mkdirSync(base,{recursive:true});
  const root=fs.mkdtempSync(path.join(base,'web-build-test-'));
  t.after(()=>{
    const rel=path.relative(fs.realpathSync(base),fs.realpathSync(root));
    assert.ok(rel.startsWith('web-build-test-')&&!rel.includes(path.sep));
    fs.rmSync(root,{recursive:true});
  });
  const writeRaw=(f,v)=>{fs.mkdirSync(path.dirname(path.join(root,f)),{recursive:true});fs.writeFileSync(path.join(root,f),typeof v==='string'?v:JSON.stringify(v)+'\n');};
  const write=(f,v)=>{
    if(f===BUILD_INPUT_PATH){
      // Exercise the enabled film policy with its real, exact selected bytes.
      for(const row of openingFilmPublicationFiles()){
        const dest=path.join(root,row.path);fs.mkdirSync(path.dirname(dest),{recursive:true});
        if(!fs.existsSync(dest))fs.copyFileSync(path.join(repo,row.path),dest);
        if(!v.files.includes(row.path))v.files.push(row.path);
      }
      v.schemaVersion=2;v.authoring={indexPath:ART_INDEX_PATH,policyPath:PLAYTEST_PATH};
      v.files=v.files.filter(file=>![ART_INDEX_PATH,PLAYTEST_PATH].includes(file));
      if(!v.files.includes(PUBLIC_RUNTIME_INDEX_PATH))v.files.push(PUBLIC_RUNTIME_INDEX_PATH);
      const manifestPath='assets/production/test/manifest.json';
      const runtime={schemaVersion:1,assets:[{id:'TEST_ONLY',src:manifestPath,sha256:sha256(fs.readFileSync(path.join(root,manifestPath)))}]};
      writeRaw(PUBLIC_RUNTIME_INDEX_PATH,JSON.stringify(runtime,null,2)+'\n');
      const fields=value=>Array.isArray(value)?value.flatMap(fields):value&&typeof value==='object'?Object.entries(value).flatMap(([key,item])=>[key,...fields(item)]):[];
      writeRaw(PUBLIC_RUNTIME_ALLOWLIST_PATH,{schemaVersion:1,assets:runtime.assets,
        files:v.files.filter(file=>file!==ART_INDEX_PATH&&fs.existsSync(path.join(root,file))).map(file=>({path:file,sha256:sha256(fs.readFileSync(path.join(root,file))),
          ...(file.endsWith('.json')&&file!==PUBLIC_RUNTIME_INDEX_PATH?{jsonFields:[...new Set(fields(JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))))]}:{})}))});
    }
    if(f===BUILD_INPUT_PATH&&v.publicPlaytest)v.publicPlaytest.files=v.files.map(file=>({path:file,sha256:fs.existsSync(path.join(root,file))?sha256(fs.readFileSync(path.join(root,file))):'0'.repeat(64)}));
    writeRaw(f,v);
  };
  const asset='assets/production/test/manifest.json';write(asset,{fixture:true});
  const art={assetId:'TEST_ONLY',manifestPath:asset,rightsStatus:'OWNER_OWNED',runtimeEligible:true,humanApproved:true,
    runtimeQaPassed:true,shippingReady:true,publicReleasePermitted:true,rightsEvidenceIds:['TEST_ONLY'],
    releaseFiles:[{path:asset,sha256:sha256(fs.readFileSync(path.join(root,asset)))},...openingFilmPublicationFiles()]};
  const evidence={evidenceId:'TEST_ONLY',authorizationRecordedOn:'2026-01-01',expiresOn:'2099-01-01',
    scope:{platforms:['WEB'],territories:['TW']},document:{status:'VERIFIED',sha256:'a'.repeat(64),privateVaultReference:'fixture-only',verifiedBy:'test',verifiedOn:'2026-01-02'},decisions:{shippingPermitted:true}};
  write(ART_INDEX_PATH,{entries:[art],summary:{registeredRuntimeBundles:1,shippingReadyBundles:1}});
  write(RIGHTS_PATH,{entries:[evidence]});write('championship.html','<script type="module" src="./src/championship/app/main.js"></script>');
  write('src/championship/app/main.js','export const game=1;');
  const input={schemaVersion:1,moduleEntries:['src/championship/app/main.js'],importMap:{},
    release:{evidenceIds:['TEST_ONLY'],platform:'WEB',territories:['TW']},files:['championship.html','src/championship/app/main.js',asset,ART_INDEX_PATH]};
  write(BUILD_INPUT_PATH,input);
  return {root,write,asset,art,evidence,input};
}

test('Owner public playtest validates exact reviewed files without claiming verified rights or commercial release',t=>{
  const f=fixture(t),output=path.join(f.root,'dist/playtest');
  f.evidence.document.status='PENDING_PRIVATE_DOCUMENT_LINK';f.write(RIGHTS_PATH,{entries:[f.evidence]});
  assert.throws(()=>buildWebArtifact({root:f.root,output,target:PLAYTEST_TARGET}),/PUBLIC_PLAYTEST_NOT_APPROVED/);
  const policy={id:'TEST_OWNER_PREVIEW',status:'OWNER_AUTHORIZED_PUBLIC_PLAYTEST',origin:PUBLIC_PLAYTEST_ORIGIN,basePath:PUBLIC_PLAYTEST_BASE_PATH,rightsDocumentVerified:false,commercialReleaseAccepted:false};
  f.write(PLAYTEST_PATH,policy);f.input.files.push(PLAYTEST_PATH);
  f.input.publicPlaytest={policyId:policy.id,files:f.input.files.map(file=>({path:file,sha256:sha256(fs.readFileSync(path.join(f.root,file)))}))};
  f.write(BUILD_INPUT_PATH,f.input);
  buildWebArtifact({root:f.root,output,target:PLAYTEST_TARGET});
  const m=validateWebArtifact({root:f.root,output,target:PLAYTEST_TARGET});
  assert.equal(fs.existsSync(path.join(output,ART_INDEX_PATH)),false,'Playtest never uploads the authority index');
  assert.equal(m.files.some(row=>row.path===ART_INDEX_PATH),false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(output,PUBLIC_RUNTIME_INDEX_PATH),'utf8')).assets[0].id,'TEST_ONLY');
  assert.equal(m.publicReleasePermitted,true);assert.equal(m.release.approved,false);
  assert.equal(m.publicPlaytest.ownerApproved,true);assert.equal(m.publicPlaytest.rightsDocumentVerified,false);
  assert.throws(()=>buildWebArtifact({root:f.root,output:path.join(f.root,'dist/release'),target:PUBLIC_TARGET}),/PUBLIC_RELEASE_NOT_APPROVED/);
  f.write(f.asset,{unreviewed:true});
  assert.throws(()=>buildWebArtifact({root:f.root,output,target:PLAYTEST_TARGET}),/PLAYTEST_APPROVED_BYTES_CHANGED/);
  f.write(BUILD_INPUT_PATH,{...f.input,files:[...f.input.files,'docs/legal/private/licence.json']});
  assert.throws(()=>buildWebArtifact({root:f.root,output,target:PLAYTEST_TARGET}),/INVALID_WEB_BUILD_INPUTS/);
});

test('reference presentation adds the configured Owner playtest origin plus transition legacy origin only',()=>{
  assert.equal(isLocalBattleEffectPreview(PUBLIC_PLAYTEST_BASE),true);
  assert.equal(isLocalBattleEffectPreview(PUBLIC_PLAYTEST_HTML),true);
  for(const legacy of PUBLIC_LEGACY_ORIGINS){
    assert.equal(isLocalBattleEffectPreview(legacy.base),true);
    assert.equal(isLocalBattleEffectPreview(legacy.html),true);
  }
  for(const url of ['http://cyberpartnergame.com/',
    'https://cyberpartnergame.com.evil.example/',
    'http://orochi771127.github.io/championship-2026/',
    'https://orochi771127.github.io/championship-2026-fake/',
    'https://orochi771127.github.io/other-project/',
    'https://orochi771127.github.io.evil.example/championship-2026/'])assert.equal(isLocalBattleEffectPreview(url),false);
});

test('unverified rights allow a closed internal build and refuse public output before replacing anything',t=>{
  const f=fixture(t);f.evidence.document.status='PENDING_PRIVATE_DOCUMENT_LINK';f.write(RIGHTS_PATH,{entries:[f.evidence]});
  f.write('src/championship/app/main.js','import "../battle/battleCatalogs.js";');
  f.write('src/championship/battle/battleCatalogs.js','export const data=1;');
  f.input.files.push('src/championship/battle/battleCatalogs.js');f.write(BUILD_INPUT_PATH,f.input);
  const a=auditWebBuild(f.root);assert.equal(a.technical.ok,true);assert.equal(a.release.ok,false);
  const output=path.join(f.root,'dist/internal');buildWebArtifact({root:f.root,output,target:INTERNAL_TARGET});
  const m=validateWebArtifact({root:f.root,output,target:INTERNAL_TARGET});assert.equal(m.publicReleasePermitted,false);
  const publicOutput=path.join(f.root,'dist/public');f.write('dist/public/keep.txt','preserve');
  assert.throws(()=>buildWebArtifact({root:f.root,output:publicOutput,target:PUBLIC_TARGET}),/PUBLIC_RELEASE_NOT_APPROVED/);
  assert.equal(fs.readFileSync(path.join(publicOutput,'keep.txt'),'utf8'),'preserve');
});

test('public candidate validates actual file bytes and rejects added or stale assets',t=>{
  const f=fixture(t),output=path.join(f.root,'dist/public');
  buildWebArtifact({root:f.root,output,target:PUBLIC_TARGET});
  assert.equal(validateWebArtifact({root:f.root,output,target:PUBLIC_TARGET}).release.approved,true);
  const receiptPath=path.join(output,'pages-build.json'),receiptBytes=fs.readFileSync(receiptPath);
  const compressed=JSON.parse(receiptBytes);assert.equal(compressed.schemaVersion,3);
  compressed.fileTable.rows[0][2]='0'.repeat(64);fs.writeFileSync(receiptPath,JSON.stringify(compressed));
  assert.throws(()=>validateWebArtifact({root:f.root,output,target:PUBLIC_TARGET}),/BUILD_HASH_MISMATCH/);
  fs.writeFileSync(receiptPath,receiptBytes);
  assert.equal(fs.existsSync(path.join(output,ART_INDEX_PATH)),false,'Release uses the same private-data boundary as playtest');
  fs.writeFileSync(path.join(output,'extra.png'),'extra');
  assert.throws(()=>validateWebArtifact({root:f.root,output,target:PUBLIC_TARGET}),/BUILD_FILE_LIST_MISMATCH/);
  fs.unlinkSync(path.join(output,'extra.png'));
  fs.appendFileSync(path.join(output,f.asset),' ');
  assert.throws(()=>validateWebArtifact({root:f.root,output,target:PUBLIC_TARGET}),/BUILD_HASH_MISMATCH/);
  f.write(f.asset,{changed:true});
  assert.ok(auditWebBuild(f.root).release.issues.some(r=>r.kind==='ASSET_APPROVAL_HASH_MISMATCH'));
});

test('a real built runtime resolves the selected public asset while a private-index import fails before replacing output',async t=>{
  const f=fixture(t),output=path.join(f.root,'dist/public');
  f.write('src/championship/app/main.js',`import catalog from '../../../${PUBLIC_RUNTIME_INDEX_PATH}' with {type:'json'}; export const selected=catalog.assets[0];`);
  f.write(BUILD_INPUT_PATH,f.input);
  buildWebArtifact({root:f.root,output,target:PUBLIC_TARGET});validateWebArtifact({root:f.root,output,target:PUBLIC_TARGET});
  const {pathToFileURL}=await import('node:url');
  const loaded=await import(pathToFileURL(path.join(output,'src/championship/app/main.js')).href);
  assert.equal(loaded.selected.id,'TEST_ONLY');assert.equal(loaded.selected.src,f.asset);
  const previous=fs.readFileSync(path.join(output,'pages-build.json'));
  f.write('src/championship/app/main.js',`import catalog from '../../../${ART_INDEX_PATH}' with {type:'json'}; export const selected=catalog.entries[0];`);
  f.write(BUILD_INPUT_PATH,f.input);
  assert.throws(()=>buildWebArtifact({root:f.root,output,target:PUBLIC_TARGET}),/PUBLIC_MODULE_CLOSURE_BLOCKED/);
  assert.deepEqual(fs.readFileSync(path.join(output,'pages-build.json')),previous);
});

test('missing imports, source payloads and private legal documents cannot enter build inputs',t=>{
  const f=fixture(t);f.write('src/championship/app/main.js','import "./missing.js";');
  assert.equal(auditWebBuild(f.root).technical.ok,false);
  for(const file of ['assets/production/source.nds','docs/legal/private/contract.json','../escape.json']){
    f.write(BUILD_INPUT_PATH,{...f.input,files:[...f.input.files,file]});
    assert.throws(()=>auditWebBuild(f.root),/INVALID_WEB_BUILD_INPUTS/);
  }
});

test('shipping requires every approval and matching release scope; deferred metadata never grants permission',t=>{
  const f=fixture(t),args={registry:{entries:[f.evidence]},evidenceIds:['TEST_ONLY'],platform:'WEB',territories:['TW'],asOf:'2026-09-09'};
  assert.deepEqual(auditReleaseRights(args),[]);
  for(const patch of [{platform:'IOS'},{territories:['US']},{evidenceIds:[]},{asOf:'2026-02-30'},{asOf:'2100-01-01'}])assert.ok(auditReleaseRights({...args,...patch}).length);
  for(const key of ['runtimeEligible','humanApproved','runtimeQaPassed','shippingReady','publicReleasePermitted'])assert.equal(isShippingArtEntry({...f.art,[key]:false}),false);
  assert.equal(isShippingArtEntry({...f.art,localOnly:true}),false);
  assert.equal(publicArtIndex({entries:[{...f.art,shippingReady:false}],summary:{}}).entries.length,0);
  f.write(ART_INDEX_PATH,{entries:[{...f.art,shippingReady:false}],summary:{}});
  assert.ok(auditWebBuild(f.root).release.issues.some(r=>r.kind==='ASSET_FILE_NOT_APPROVED'));
});

test('the internal server serves only its snapshot on loopback with the current SVG MIME',async t=>{
  const f=fixture(t);f.write('assets/production/test/icon.svg','<svg xmlns="http://www.w3.org/2000/svg"/>');
  f.input.files.push('assets/production/test/icon.svg');f.write(BUILD_INPUT_PATH,f.input);
  const output=path.join(f.root,'dist/internal');const {manifest}=buildWebArtifact({root:f.root,output,target:INTERNAL_TARGET});
  const server=spawn(process.execPath,['scripts/serve.mjs','--root',output],{cwd:repo,windowsHide:true,env:{...process.env,CHAMPIONSHIP_HOST:'127.0.0.1',CHAMPIONSHIP_PORT:'0'},stdio:['ignore','pipe','pipe']});
  t.after(()=>server.kill());
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('SERVER_START_TIMEOUT')),10000);
    server.once('error',e=>{clearTimeout(timer);reject(e);});
    server.once('exit',code=>{clearTimeout(timer);reject(Error('SERVER_EXIT_'+code));});
    server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});
  });
  const svg=await fetch(url+'/assets/production/test/icon.svg');assert.equal(svg.status,200);assert.equal(svg.headers.get('content-type'),'image/svg+xml');
  assert.equal(svg.headers.get('x-championship-build'),manifest.buildId);
  const foreignStatus=await new Promise((resolve,reject)=>{
    http.get(url+'/championship.html',{headers:{Host:'unapproved.example'}},res=>{
      res.resume();res.on('end',()=>resolve(res.statusCode));
    }).on('error',reject);
  });
  assert.equal(foreignStatus,403);
  assert.equal((await fetch(url+'/docs/legal/RIGHTS_EVIDENCE_REGISTRY.json')).status,404);
  server.kill();await once(server,'exit');
});
