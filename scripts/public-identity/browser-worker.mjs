import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import * as esbuild from 'esbuild';
import {projectRomHeader} from './rom-header-projection.mjs';
import {projectNativeText} from './native-text-projection.mjs';
import {validateCharacterAssetDelivery} from './characterAssetDelivery.mjs';

import {LEGACY_SPECIES_CATALOG,projectPublicSpeciesCatalog} from './public-species-projection.mjs';

// Build-only packaging of the existing application. Every source read must be
// present in the already audited public input set; no new runtime authority.
import {makeSpeciesAliases,makeVfxAliases} from './identity-aliases.mjs';
const profile=JSON.parse(fs.readFileSync(new URL('./publish-profile.json',import.meta.url),'utf8'));
let raw='';for await(const chunk of process.stdin)raw+=chunk;
const {root,files,recipe,importMap={},characterAssetDelivery=null,publicSpeciesProjection=false}=JSON.parse(raw),allowed=new Set(files);
const delivery=validateCharacterAssetDelivery(characterAssetDelivery);
if(!delivery?.overlayAssetBaseUrl)throw Error('NEUTRAL_ASSET_RELEASE_REQUIRED');
const speciesRows=JSON.parse(fs.readFileSync(path.join(root,LEGACY_SPECIES_CATALOG),'utf8')).records;
if(recipe.version!==1||recipe.entry!=='src/championship/app/main.js'
  ||recipe.outputDirectory!=='src/championship/app/_bundled'||recipe.toolVersion!==esbuild.version)
  throw Error('BROWSER_BUNDLE_RECIPE_MISMATCH');
const outdir=path.join(root,recipe.outputDirectory),sources=new Map(),runtimeScripts=new Set();

const qaHuntNames=profile.huntNames;
const projectQaHunt=contents=>{
 const data=JSON.parse(contents);
 return JSON.stringify({...data,species:data.species.map(r=>({...r,baseName:qaHuntNames[r.speciesIndex]}))});
};
const qaVfxAliases=makeVfxAliases(speciesRows,profile.vfxNameHashes);
const qaVfxNameRegex=new RegExp(Object.keys(qaVfxAliases).join('|'),'gi');
const qaRenameVfx=value=>value.replace(qaVfxNameRegex,k=>qaVfxAliases[k.toLowerCase()]);
const qaRenderHashes=profile.renderHashes;
const qaProjectCharacterRenderHashes=contents=>{
 const x=JSON.parse(contents);
 return JSON.stringify({...x,characters:x.characters.map(c=>{
   const d=qaRenderHashes[qaAliases[c.entityId]??c.entityId];return d?{...c,motionSha256:d[0],geometrySha256:d[1]}:c;
 })});
};
const qaAliases=makeSpeciesAliases(speciesRows);
const qaHashes=profile.digestRemap;
const qaKeyMatcher = new RegExp('(?<![a-z0-9])(?:'+Object.keys(qaAliases).sort((a,b)=>b.length-a.length).join('|')+')(?![a-z0-9])','gi');
const rewriteQaText=value=>value.replace(qaKeyMatcher,k=>qaAliases[k.toLowerCase()])
  .replace(/(['"])([a-f0-9]{64})\1/g,(whole,q,h)=>Object.hasOwn(qaHashes,h)?q+qaHashes[h]+q:whole);

const result=await esbuild.build({absWorkingDir:root,entryPoints:[recipe.entry],outdir,
  entryNames:'main-[hash]',chunkNames:'chunk-[hash]',bundle:true,splitting:true,
  format:'esm',platform:'browser',target:'es2022',metafile:true,write:false,
  define:{__CM_CHARACTER_DELIVERY__:JSON.stringify(delivery)},
  // DRACOLoader serializes decoder functions into a Worker blob. esbuild's
  // keepNames helper is otherwise inserted into those functions but omitted
  // from their toString() source, leaving a ReferenceError inside the Worker.
  // Public export identifiers remain stable through ESM exports.
  minifyWhitespace:true,minifySyntax:true,minifyIdentifiers:true,keepNames:false,charset:'utf8',
  external:['node:*'],logLevel:'silent',plugins:[{name:'approved-source-and-module-urls',setup(build){
    build.onResolve({filter:/^pixi\.js$/},args=>importMap[args.path]?{path:path.resolve(root,importMap[args.path])}:undefined);
    build.onLoad({filter:/\.(?:m?js|json)$/},async args=>{
      const file=path.relative(root,args.path).replaceAll('\\','/');
      if(!allowed.has(file))throw Error(`BROWSER_BUNDLE_UNAPPROVED_INPUT: ${file}`);
      const bytes=fs.readFileSync(args.path);sources.set(file,createHash('sha256').update(bytes).digest('hex'));
      let contents=bytes.toString('utf8');const loader=file.endsWith('.json')?'json':'js';
      if(loader==='json')contents=projectRomHeader(contents); // PL-002: no ROM header strings ship
      if(loader==='json')contents=projectNativeText(file,contents); // no native sentence or place name ships
      if(file==='src/championship/presentation/characterAssetDelivery.js' && delivery?.overlayAssetBaseUrl){
        if(createHash('sha256').update(bytes).digest('hex')!=='7829a26ae22875c8f6865c56bb1b89f12e0c999edd3d20b33dc50b87beab4472')throw Error('NEUTRAL_ROUTING_SOURCE_MISMATCH');
        contents=fs.readFileSync(new URL('./characterAssetDelivery.mjs',import.meta.url),'utf8')
          .replace('../../src/data/championship/public-playtest-runtime.v1.json','../../data/championship/public-playtest-runtime.v1.json');
      }
      if(loader==='js')for(const match of [
        ...contents.matchAll(/new\s+URL\s*\(\s*(['"])([^'"\r\n]+\.(?:m?js|json))(?:[?#][^'"\r\n]*)?\1/g),
        ...contents.matchAll(/\b(?:fetch|fetchImpl)\s*\(\s*(['"])([^'"\r\n]+\.json)(?:[?#][^'"\r\n]*)?\1/g)
      ]){
        // A script URL is a runtime resource even when that script is also bundled.
        for(const base of [path.dirname(args.path),root]){
          const target=path.relative(root,path.resolve(base,match[2])).replaceAll('\\','/');
          if(allowed.has(target))runtimeScripts.add(target);
        }
      }
      if(loader==='js'&&contents.includes('import.meta.url')){
        // Parse the replacement instead of changing occurrences inside strings.
        // All emitted chunks share this directory, so original relative asset
        // URLs keep exactly their source-module base after code splitting.
        const original=path.relative(outdir,args.path).replaceAll('\\','/');
        contents=(await esbuild.transform(contents,{loader:'js',format:'esm',target:'esnext',
          sourcefile:file,define:{'import.meta.url':'__cmOriginalModuleURL'},
          banner:`const __cmOriginalModuleURL=new URL(${JSON.stringify(original)},import.meta.url).href;`
        })).code;
      }
      if(publicSpeciesProjection&&file===LEGACY_SPECIES_CATALOG)contents=JSON.stringify(projectPublicSpeciesCatalog(JSON.parse(contents),delivery?.overlayAssetBaseUrl?qaAliases:null));

      if(delivery?.overlayAssetBaseUrl && !file.includes('/vendor/')){
        if(file.endsWith('/raisingNativeSizing.js'))contents=contents.replace(/^(\s+)([a-z]\d{3}_[a-z0-9_]+)(?=:)/gim,(m,pre,key)=>Object.hasOwn(qaAliases,key.toLowerCase())?pre+JSON.stringify(key):m);
        if(file==='src/data/championship/catalogs/hunt-entry.r1.json')contents=projectQaHunt(contents);
        if(file==='src/data/championship/battleEffectProfiles.json'||/\/(?:battleFxRecipes|moveVfxRecipes|remadeEffectBriefs)\.js$/.test(file))contents=qaRenameVfx(contents);
        if(file==='src/data/championship/public-character-catalog.v1.json')contents=qaProjectCharacterRenderHashes(contents);
        contents=rewriteQaText(contents);
      }
      return {contents,loader};
    });
  }}]});
for(const file of Object.keys(result.metafile.inputs)){
  // esbuild represents an object-valued define as a virtual input. Its only
  // content is the schema-checked delivery constant above, pinned by the build receipt.
  if(delivery&&file==='<define:__CM_CHARACTER_DELIVERY__>')continue;
  if(!allowed.has(file))throw Error(`BROWSER_BUNDLE_UNAPPROVED_INPUT: ${file}`);
}
const runtimeQueue=[...runtimeScripts];
while(runtimeQueue.length){const file=runtimeQueue.pop();for(const item of result.metafile.inputs[file]?.imports??[])
  if(!item.external&&!runtimeScripts.has(item.path)){runtimeScripts.add(item.path);runtimeQueue.push(item.path);}}
const outputs=result.metafile.outputs,entry=Object.keys(outputs).find(file=>outputs[file].entryPoint===recipe.entry);
if(!entry)throw Error('BROWSER_BUNDLE_ENTRY_MISSING');
const startup=new Set();
function visit(file){if(startup.has(file))return;startup.add(file);for(const item of outputs[file].imports)
  if(item.kind==='import-statement'&&!item.external)visit(item.path);}
visit(entry);
const generated=result.outputFiles.map(file=>({path:path.relative(root,file.path).replaceAll('\\','/'),base64:Buffer.from(file.contents).toString('base64')}));
if(generated.some(file=>!file.path.startsWith(recipe.outputDirectory+'/')||!file.path.endsWith('.js')))
  throw Error('BROWSER_BUNDLE_OUTPUT_BOUNDARY');
process.stdout.write(JSON.stringify({files:generated,metadata:{version:1,tool:'esbuild',toolVersion:esbuild.version,
  entry,startupModules:[...startup].sort(),generatedFiles:generated.map(f=>f.path).sort(),
  inputFiles:[...sources].sort(([a],[b])=>a.localeCompare(b,'en')).map(([file,sha256])=>({path:file,sha256})),runtimeScriptFiles:[...runtimeScripts].sort()},
  warnings:result.warnings.map(w=>({id:w.id,text:w.text,file:w.location?.file}))}));


