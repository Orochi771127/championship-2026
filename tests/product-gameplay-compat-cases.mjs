import test from 'node:test';
import assert from 'node:assert/strict';
import {isKnownSpeciesIndex,productHuntSpecies,productLifecycleSpecies,productEvolutionOptions,requiresProductSaveVersion} from '../src/championship/contracts/productSpeciesData.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {constructNativeIndividualForm} from '../src/championship/raising/nativeIndividualEvolution.js';
import {normalizeNativeRaisingHome} from '../src/championship/raising/nativeRaisingHomeState.js';
import {createNativeRaisingActor,beginNativeRaisingEvolution,selectNativeRaisingEvolutionChoice} from '../src/championship/raising/nativeRaisingActor.js';
const rng=()=>({next:()=>50});
const profile=id=>nativeIndividualProfile(createNativeHuntIndividual({species:productHuntSpecies(id),rng:rng()}));
test('membership preserves native IDs and excludes sentinel and unknown',()=>{for(let i=0;i<228;i++)assert.ok(isKnownSpeciesIndex(i));assert.ok(!isKnownSpeciesIndex(228));assert.ok(isKnownSpeciesIndex(229));assert.ok(isKnownSpeciesIndex(230));
  // Owner 2026-11-03 & 2026-11-20 B215: playable originals are known; art-only ones and unknown ids are not.
  for(const id of [231,232,234,235,236,237,238,239,240])assert.ok(isKnownSpeciesIndex(id));for(const id of [233,241,242,243,244,245])assert.ok(!isKnownSpeciesIndex(id));});
test('new individual construction preserves identity with explicit parent numeric schema',()=>{for(const [id,base] of [[229,211],[230,222]]){const p=profile(id),b=profile(base);assert.equal(p.fields['000'],id);const f={...p.fields,'000':base};assert.deepEqual(f,b.fields);assert.deepEqual(productLifecycleSpecies(id),productLifecycleSpecies(base));}});
test('form merge keeps new identity, individual state and source ancestry',()=>{for(const [source,target] of [[139,229],[143,229],[144,230]]){const p=profile(source),next=constructNativeIndividualForm(p,target,rng());assert.equal(next.fields['000'],target);assert.equal(next.name,p.name);assert.equal(next.fields['018'],p.fields['018']);assert.ok(Object.entries(next.fields).some(([k,v])=>/^1[456][048c]$/.test(k)&&v===source));}});
test('production catalog exposes both original and new choices without changing identity',()=>{assert.deepEqual(productEvolutionOptions(211),[211,229]);assert.deepEqual(productEvolutionOptions(222),[222,230]);const a=createNativeRaisingActor(profile(139),0);beginNativeRaisingEvolution(a,{target:211,actor:{'1f4':2,'1f0':1}},rng());assert.equal(a.evolution.choicePending,true);assert.deepEqual(a.evolution.choices,[211,229]);assert.equal(selectNativeRaisingEvolutionChoice(a,229,rng()),true);assert.equal(a.evolution.target,229);});
test('product history roundtrips separately without changing legacy flags',()=>{const h={version:1,poolSlots:{},foods:[],evolutionBranches:[0,894],productEvolutionBranches:['143:211:229']};const n=normalizeNativeRaisingHome(h);assert.deepEqual(n.evolutionBranches,[0,894]);assert.deepEqual(n.productEvolutionBranches,h.productEvolutionBranches);assert.throws(()=>normalizeNativeRaisingHome({...h,productEvolutionBranches:['139:211:230']}));assert.ok(!Object.hasOwn(normalizeNativeRaisingHome({version:1,poolSlots:{},foods:[]}),'productEvolutionBranches'));});
test('save schema detection includes nested R2 JSON and ancestors, not ordinary stat numbers',()=>{assert.equal(requiresProductSaveVersion({raisingHome:JSON.stringify({payload:{residents:[{speciesId:'championship:creature:species-230'}]}})}),true);assert.equal(requiresProductSaveVersion({nativeProfile:{fields:{'000':20,'140':229}}}),true);assert.equal(requiresProductSaveVersion({nativeProfile:{fields:{'000':211,'058':229}}}),false);});
test('production ancestry and inherited-target entry retain the independent species',async()=>{const {assertPlayableProductSaveData}=await import('../src/championship/contracts/productSpeciesData.js');const p=structuredClone(profile(139));p.fields['154']=229;assert.doesNotThrow(()=>assertPlayableProductSaveData({creature:{nativeProfile:p}}));const a=createNativeRaisingActor(profile(139),0);beginNativeRaisingEvolution(a,{target:229,actor:{'464':1}},rng());assert.equal(a.evolution.target,229);assert.notEqual(a.evolution.target,211);});
test('new-form waste allocates, persists and retains distinct species identity',async()=>{const {allocateNativeRaisingWaste}=await import('../src/championship/raising/nativeRaisingWaste.js');for(const id of [229,230]){const w=allocateNativeRaisingWaste([],{speciesIndex:id,cageDefinitionIndex:0,positionQ12:[0,0,0]});assert.equal(w.speciesIndex,id);const n=normalizeNativeRaisingHome({version:1,poolSlots:{},foods:[],waste:[{...w,localPositionQ12:w.positionQ12}]});assert.equal(n.waste[0].speciesIndex,id);assert.equal(requiresProductSaveVersion(n),true);}});
test('schema4 cannot smuggle extension IDs through legacy migration',async()=>{const {readFileSync}=await import('node:fs');const {deserializeChampionshipModernSave}=await import('../src/championship/app/championshipStandaloneSave.js');const save=JSON.parse(readFileSync(new URL('../qa/alternate-form-save.json',import.meta.url)));save.schemaVersion=4;delete save.huntHistory;assert.throws(()=>deserializeChampionshipModernSave(JSON.stringify(save)),/PRODUCT_SPECIES_REQUIRES_SAVE_V6/);});
test('carried/released history uses explicit known IDs without widening wild tables',async()=>{const {generateNativeHuntIndividualPool}=await import('../src/championship/hunt/capture/nativeHuntIndividualPool.js');for(const id of [229,230]){const p=profile(id),pool=generateNativeHuntIndividualPool({baseCount:1,candidates:[211],speciesByIndex:productHuntSpecies,rng:rng(),carried:{individual:p,biomeIndex:0}});assert.equal(pool.records[0].fields['000'],id);const released=generateNativeHuntIndividualPool({baseCount:1,candidates:[],speciesByIndex:productHuntSpecies,rng:rng(),released:{speciesIndex:id,trait:2,name:'QA'}});assert.equal(released.records[0].fields['000'],id);}});

test('ranch saves round-trip playable growth history beyond the legacy table without opening unused slots',async()=>{
  const {projectDatabaseEvolutionRoutes}=await import('../src/championship/database/databaseEvolutionRoutes.js');
  const home={version:1,poolSlots:{},foods:[],evolutionBranches:[894,0]};
  for(const [source,target,offset] of [[231,232,1115],[237,94,1145],[237,88,1146],[238,239,1150],[239,240,1155]]){
    home.evolutionBranches.push(offset);
    const saved=normalizeNativeRaisingHome(home);
    const restored=normalizeNativeRaisingHome(JSON.parse(JSON.stringify(saved)));
    assert.deepEqual(restored.evolutionBranches,[...home.evolutionBranches].sort((a,b)=>a-b));
    const route=projectDatabaseEvolutionRoutes(source,{sourceRegistered:true,registeredSpecies:[source,target],
      evolutionBranches:restored.evolutionBranches}).find(r=>r.targetSpeciesIndex===target);
    assert.equal(route.legacyBranchOffset,offset);
    assert.equal(route.historyState,'RECORDED');
    assert.equal(route.revealed,true);
  }
  for(const offset of [-1,895,1116,1147,1150,1150.5,1156,9999,'1155']){
    assert.throws(()=>normalizeNativeRaisingHome({...home,evolutionBranches:[...home.evolutionBranches,offset]}),
      /INVALID_NATIVE_RAISING_HOME_SAVE/);
  }
});
