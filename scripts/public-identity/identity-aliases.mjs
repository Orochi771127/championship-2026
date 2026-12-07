import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export function makeSpeciesAliases(list){
 const p={};
 for(const {recordIndex,lookupKey} of list){
  if(!lookupKey)continue;
  assert.ok(typeof lookupKey==='string'&&/^[a-z0-9_]+$/i.test(lookupKey)&&Number.isSafeInteger(recordIndex)&&recordIndex>=0);
  const key=lookupKey.toLowerCase();
  p[key]=Object.hasOwn(p,key)?'shared-actor-'+sha(key).slice(0,12):'species-'+String(recordIndex).padStart(3,'0');
 }
 return p;
}
export function makeVfxAliases(list,index){
 const p={};
 for(const {lookupKey} of list)if(typeof lookupKey==='string'){
  const words=lookupKey.toLowerCase().split('_').slice(1);
  for(const word of words){
   const hash=sha(word);
   if(Object.hasOwn(index,hash))p[word]=index[hash];
  }
 }
 assert.equal(Object.keys(p).length,Object.keys(index).length,'VFX_PROFILE_MISMATCH');
 return p;
}
