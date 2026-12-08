import path from 'node:path';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import {validateWebArtifact,manifestName,PUBLIC_TARGET,PLAYTEST_TARGET} from './lib/web-build-artifact.mjs';
import {playtestBuildSize} from './lib/pages-payload-size.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2),playtest=args.includes('--playtest'),externalCharacters=args.includes('--external-characters')?true:null;
const localTest=args.includes('--local-test'),ci=process.env.CI==='true';
const positional=args.filter(arg=>!['--playtest','--external-characters','--local-test'].includes(arg));
if(positional.length>1||positional.some(arg=>arg.startsWith('--')))throw Error('INVALID_VALIDATE_ARGUMENTS');
const output=path.resolve(positional[0]??path.join(root,playtest?'dist/github-playtest':'dist/github-pages'));
const target=playtest?PLAYTEST_TARGET:PUBLIC_TARGET,result=validateWebArtifact({root,output,target,externalCharacters});
// PL-007: the folder as built, manifest included. CI test jobs build without --external-characters and never deploy;
// the Pages workflow builds with it, where an over-limit build is always an error.
const manifest=manifestName(target),rows=[...result.files,{path:manifest,bytes:fs.statSync(path.join(output,manifest)).size}];
const size=playtestBuildSize(rows,{external:Boolean(result.externalCharacterAssets),testOnly:localTest||ci});
if(size.warning)console.warn((ci?'::warning::':'WARNING ')+size.warning);
console.log(JSON.stringify({fileCount:result.fileCount,buildId:result.buildId,target:result.target,externalCharacterAssets:result.externalCharacterAssets??null,bytes:size.bytes,deployable:size.deployable}));
