// Uses the existing Owner playtest authority; private review query routes stay local.
import policy from '../../data/championship/public-playtest-runtime.v1.json' with {type:'json'};
export const ACCEPTED_ORIGINAL_SELECTION_ID='ACCEPTED_ORIGINAL_RUNTIME_20261010';
function locationUrl(value){
 try{
  if(typeof value==='string'||value instanceof URL)return new URL(value);
  if(value?.href)return new URL(value.href);
  if(value?.protocol&&(value.host||value.hostname)&&typeof value.pathname==='string')
   return new URL(`${value.protocol}//${value.host??value.hostname}${value.pathname}${value.search??''}`);
 }catch{/* Invalid destinations cannot enter the public selection. */}
 return null;
}
export function isOriginalLoopbackLocation(value=globalThis.location){
 const url=locationUrl(value),protocol=url?.protocol??value?.protocol,hostname=url?.hostname??value?.hostname;
 return (protocol===undefined||['http:','https:'].includes(protocol))&&['localhost','127.0.0.1','[::1]','::1'].includes(hostname);
}
/** The query of the address on this computer; an empty one at every public or missing address (Owner 2026-12-20). */
export function loopbackSearchParams(value=globalThis.location){
 return new URLSearchParams(isOriginalLoopbackLocation(value)?locationUrl(value)?.search??value?.search??'':'');
}
/** What the 3v3 arena reads from its address: hidden modes, the earlier rules with weaker rivals, our side, the old moves. */
export const ARENA_RULE_SWITCHES=Object.freeze(['mode','relay3v3','relaySide','moveSystem']);
/** The address handed to the arena. A public one loses those switches and its hash, which the arena would also read. */
export function arenaAddress(value=globalThis.location){
 const url=locationUrl(value);
 if(!url||isOriginalLoopbackLocation(value))return url?.href;
 for(const key of ARENA_RULE_SWITCHES)url.searchParams.delete(key);
 url.hash='';
 return url.href;
}
function approvedPublicLocations(){
 const list=[{origin:policy.origin,basePath:policy.basePath}];
 if(Array.isArray(policy.legacyOrigins)){
  for(const row of policy.legacyOrigins){
   if(row?.origin&&typeof row.basePath==='string')list.push(row);
  }
 }
 return list;
}
export function isApprovedOriginalPublicLocation(value=globalThis.location){
 const url=locationUrl(value),selection=policy.acceptedOriginalRuntime;
 return Boolean(url&&!url.username&&!url.password&&policy.status==='OWNER_AUTHORIZED_PUBLIC_PLAYTEST'
  &&selection?.status==='OWNER_AUTHORIZED_PUBLIC_PLAYTEST'&&selection.selectionId===ACCEPTED_ORIGINAL_SELECTION_ID
  &&approvedPublicLocations().some(loc=>url.origin===loc.origin&&url.pathname.startsWith(loc.basePath)));
}
export function isDesktopOfflineLocation(value=globalThis.location){
 const url=locationUrl(value),protocol=url?.protocol??value?.protocol,hostname=url?.hostname??value?.hostname;
 if(!protocol||url?.username||url?.password)return false;
 if(protocol==='tauri:')return hostname==='localhost'||hostname==='';
 if(['http:','https:'].includes(protocol)&&hostname==='tauri.localhost')return true;
 return ['app:','championship:'].includes(protocol);
}
export function isOriginalRuntimeLocation(value=globalThis.location){
 return isOriginalLoopbackLocation(value)||isDesktopOfflineLocation(value)||isApprovedOriginalPublicLocation(value);
}
