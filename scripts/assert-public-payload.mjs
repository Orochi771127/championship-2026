import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validateWebArtifact,PLAYTEST_TARGET,PUBLIC_TARGET} from './lib/web-build-artifact.mjs';
import {decodeBuildManifest} from './lib/build-manifest-codec.mjs';
import {auditReleasePayload} from './lib/release-gate.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2),release=args.includes('--release');
const reportArg=args.find(arg=>arg.startsWith('--report='));
const positional=args.filter(arg=>!arg.startsWith('--'));
if(positional.length>1)throw Error('INVALID_PAYLOAD_ARGUMENTS');
const output=path.resolve(positional[0]??path.join(root,release?'dist/github-pages':'dist/github-playtest'));
if(!release){
  // Unchanged: the owner playtest payload (CI and the Pages workflow run this).
  const result=validateWebArtifact({root,output,target:PLAYTEST_TARGET});
  console.log(JSON.stringify({status:'PUBLIC_PAYLOAD_VALIDATED',buildId:result.buildId,fileCount:result.fileCount,authorityIndexIncluded:false}));
}else{
  // PL-001 formal-release gate: validate the artifact as the target it was built
  // for, then refuse it while any published file still needs replacing.
  const receipt=decodeBuildManifest(JSON.parse(fs.readFileSync(path.join(output,'pages-build.json'),'utf8')));
  const target=receipt.target===PUBLIC_TARGET?PUBLIC_TARGET:PLAYTEST_TARGET;
  const result=validateWebArtifact({root,output,target});
  const index=JSON.parse(fs.readFileSync(path.join(root,'assets/production/ART_PRODUCTION_INDEX.json'),'utf8'));
  const audit=auditReleasePayload({files:receipt.files,index});
  const summary={status:audit.ok?'RELEASE_GATE_PASSED':'RELEASE_BLOCKED',target,buildId:result.buildId,fileCount:result.fileCount,
    blockers:{total:audit.total,bytes:audit.bytes,visual:audit.visual,audio:audit.audio,byReason:audit.byReason,byDirectory:audit.byDirectory}};
  if(reportArg)fs.writeFileSync(path.resolve(reportArg.slice('--report='.length)),JSON.stringify({...summary,files:audit.files},null,2)+'\n');
  console.log(JSON.stringify(summary,null,1));
  if(!audit.ok)process.exitCode=1;
}
