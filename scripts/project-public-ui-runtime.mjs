import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertPublicBytes} from './lib/public-runtime-boundary.mjs';
import {publicCleanMedia} from './lib/public-clean-media.mjs';

const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const pick=(row,fields)=>Object.fromEntries(fields.filter(key=>row[key]!==undefined).map(key=>[key,row[key]]));
const fields=value=>{const keys=new Set();function visit(v){if(Array.isArray(v))v.forEach(visit);else if(v&&typeof v==='object')for(const[k,x]of Object.entries(v)){keys.add(k);visit(x);}}visit(value);return [...keys];};
const write=(file,value)=>{const bytes=Buffer.from(JSON.stringify(value)+'\n');assertPublicBytes(file,bytes,{jsonFields:fields(value)});fs.writeFileSync(file,bytes);};

/**
 * Projects the minimal runtime public-site policy from public-playtest.r1.json.
 * Preserves `assetOrigin` (immutable external character asset host) and
 * `legacyOrigins` (dual-origin transition window) so changing `origin` never
 * breaks external character delivery or transition-period URLs.
 */
export function projectPublicPlaytestRuntime(policy){
 const runtime={
  schemaVersion:1,
  id:policy.id,
  status:policy.status,
  origin:policy.origin,
  basePath:policy.basePath,
  ...(typeof policy.assetOrigin==='string'&&policy.assetOrigin?{assetOrigin:policy.assetOrigin}:{}),
  ...(Array.isArray(policy.legacyOrigins)&&policy.legacyOrigins.length?{legacyOrigins:policy.legacyOrigins.map(row=>pick(row,['origin','basePath']))}:{}),
  acceptedOriginalRuntime:pick(policy.acceptedOriginalRuntime,['status','selectionId'])
 };
 return runtime;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const source=read('assets/production/original-ui-intake-20261007/manifest.json');
 const corrections=read('assets/production/medal-name-corrections-20261014/manifest.json');
 const toolbar=read('assets/production/original-ui-intake-20261007/toolbar-point64-r1-20261009/manifest.json');
 const clean=new Map(publicCleanMedia({root:process.cwd()}).map(row=>[row.sourcePath,row]));
 const renderFields=['src','sha256','bytes','rasterSize','width','height','nativeSize','origin','density','rasterAnchor'];
 const medals=new Map(source.medals.map(m=>[m.titleId,m]));for(const medal of corrections.medals)medals.set(medal.titleId,medal);
 write('src/data/championship/public-ui-selection.v1.json',{schemaVersion:1,
  medals:[...medals.values()].map(m=>pick(m,[...renderFields,'titleId','artIdentity','artName','detailSrc','detailSha256','detailBytes','detailRasterSize'])),
  database:source.database.filter(row=>row.bindingEvidence!=='UNKNOWN_REQUIRES_TRACE').map(row=>pick(row,[...renderFields,'cell','destination'])),
  items:source.items.map(row=>pick(row,[...renderFields,'assetId','frame','shopRecordIndex','itemIndex','productItemId','category','subcategory'])),
  toolbar:toolbar.assets.map(row=>{const value=pick(row,[...renderFields,'role','assetId','frameCount']),mapped=clean.get(value.src);return mapped?{...value,src:mapped.path,sha256:mapped.sha256,bytes:mapped.bytes}:value;})});
 const policy=read('src/data/championship/public-playtest.r1.json');
 write('src/data/championship/public-playtest-runtime.v1.json',projectPublicPlaytestRuntime(policy));
 console.log(JSON.stringify({medals:medals.size,items:source.items.length,toolbar:toolbar.assets.length,sourceAuthorityOrReviewFlagsCopied:false}));
}
