// RANCH_REACHABLE_20261221 (Owner 2026-12-21 「照這個修，修完上線」): two ranch movement faults from the AI audit.
// RM-1: a partner chose a food station on a wall or on floor it could not walk to, then hit the wall and chose
//       again for ever without eating.
// RM-2: some cages' floors are split into pieces by their own rocks and walls; a new partner could start in a
//       closed pocket with no way to the joined neighbour cage.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {listCageDefinitions} from '../src/championship/cage/cageCatalog.js';
import {listGachaCageDefinitions} from '../src/championship/cage/productCageCatalog.js';
import {PRODUCT_RANCH_GRID,PRODUCT_WAITING_ROOM_SLOT,productGridSlot} from '../src/championship/cage/productRanchGrid.js';
import {composeProductRanchGround,ranchRaisingEntryPosition} from '../src/championship/raising/nativeRaisingRanchRing.js';
import {applyRaisingGroundReview} from '../src/championship/raising/raisingGroundReview.js';
import {createNativeRaisingFood,nativeFoodStation,selectNativeFoodStation,reconcileNativeFoodReservations} from '../src/championship/raising/nativeRaisingFood.js';
import {createNativeRaisingActor,initializeNativeRaisingActor,stepNativeRaisingActor} from '../src/championship/raising/nativeRaisingActor.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';

applyRaisingGroundReview(JSON.parse(readFileSync(new URL('../src/data/championship/catalogs/raising-ground.review-20261019.json',import.meta.url),'utf8')));
const defs=[...listCageDefinitions(),...listGachaCageDefinitions()],Q=4096,anchor=productGridSlot(12,11);
const point=p=>[Math.round(p[0]*Q),Math.round(p[1]*Q),0];
function ground(...cages){
  const placements=[[35,PRODUCT_WAITING_ROOM_SLOT],...cages].map(([n,slotIndex],i)=>({moduleId:defs[n].moduleId,slotIndex,instanceId:'cage:'+i}));
  return composeProductRanchGround({layoutVersion:PRODUCT_RANCH_GRID,placements});
}
const pieceAt=(g,p)=>g.navigation.component[Math.floor(p[1]/8)*g.width+Math.floor(p[0]/8)];

test('RM-1: a partner never walks at food it cannot reach, and still eats food it can', () => {
  // Two alpine cages that do not touch: the partner stands on one floor and its food lies on the other. (Until the remake
  // of 2026-12-23 the alpine cage's own floor was in pieces and showed the fault by itself; it is one piece now.)
  const g=ground([9,anchor],[9,productGridSlot(18,11)]),pos=[1084,1100],rng={next:()=>40};
  const individual=createNativeHuntIndividual({species:nativeHuntSpeciesByIndex(8),rng});
  Object.assign(individual.fields,{'008':0,'00c':0,'014':9,'01c':0});
  const profile=nativeIndividualProfile(individual);
  const run=foodAt=>{
    const food=createNativeRaisingFood({slot:0,cageDefinitionIndex:9,cageInstanceId:'cage:1',positionQ12:point(foodAt),restored:true});
    const a=createNativeRaisingActor(profile,0);a.cageInstanceId='cage:1';initializeNativeRaisingActor(a,profile,point(pos),9,rng);
    const foods=[food],actors=[a],signals=new Map([['cage:1',{search:true}]]);let wallHits=0,ate=null;
    for(let t=1;t<=1800&&ate===null;t++){
      const mode=a.mode;
      stepNativeRaisingActor(a,profile,{ageDelta:0,rng,feeding:{ground:g,actors,foods,signals,ranchAvoidance:true}});
      signals.clear();reconcileNativeFoodReservations(actors,foods);
      if(!mode&&a.mode===1)wallHits++;
      if(a.sequenceId===14)ate=t;
    }
    return {wallHits,ate,food};
  };
  const across=[];
  for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++)if(g.owners[y*g.width+x]===2&&g.readClearance(x,y)>1)across.push([x*8+4,y*8+4]);
  across.sort((a,b)=>Math.hypot(a[0]-pos[0],a[1]-pos[1])-Math.hypot(b[0]-pos[0],b[1]-pos[1])).splice(1);
  assert.notEqual(pieceAt(g,across[0]),pieceAt(g,pos),'fixture: the far food is on another floor piece');
  const far=run(across[0]);
  assert.equal(far.wallHits,0,'the partner walked into a wall towards food it cannot reach');
  assert.equal(far.ate,null);
  assert.deepEqual(far.food.occupants,[null,null,null,null],'an unreachable food keeps no reservation');
  const near=run([1108,1100]);
  assert.ok(near.ate!==null&&near.ate<120,'food on the same floor is still eaten promptly');
});

test('RM-1: the station choice keeps the original rule unless a station cannot be reached', () => {
  const food=createNativeRaisingFood({slot:0,cageDefinitionIndex:0,positionQ12:[100*Q,100*Q,0],restored:true});
  const from=[60*Q,90*Q,0];
  assert.equal(selectNativeFoodStation(food,from),0,'original near-side choice');
  assert.equal(selectNativeFoodStation(food,from,()=>true),0,'every station reachable: same choice');
  assert.equal(selectNativeFoodStation(food,from,i=>i!==0),3,'the other near-side station next');
  assert.equal(selectNativeFoodStation(food,from,i=>i===1||i===2),1,'then a reachable far-side station');
  assert.equal(selectNativeFoodStation(food,from,()=>false),-1,'none reachable: no station');
  assert.ok(nativeFoodStation(food,1));
});

test('RM-2: a new partner starts on floor that reaches the joined cage', () => {
  // The cages the audit found (9, 18, 28), each joined to a second copy as the audit placed them.
  for(const [d,slot] of [[9,302],[18,323],[28,301]]){
    const g=ground([d,anchor],[d,slot]);
    assert.ok(g.navigation.connectedOwners(1).includes(2),`fixture: cage ${d} pair is joined`);
    const neighbour=new Set();
    for(let i=0;i<g.terrain.length;i++)if(g.owners[i]===2&&g.terrain[i]!==1&&g.clearance[i]>1)neighbour.add(g.navigation.component[i]);
    for(let k=0;k<12;k++){
      const at=ranchRaisingEntryPosition(g,'cage:1',{next:()=>4+8*k},0).slice(0,2).map(v=>v/Q);
      assert.equal(g.navigation.ownerAt(at)?.ownerIndex,1,`cage ${d}: spawn stays in its own cage`);
      assert.ok(neighbour.has(pieceAt(g,at)),`cage ${d}, draw ${k}: spawned in a pocket at ${at}`);
    }
  }
});

test('RM-2: a cage whose floor is one piece spawns exactly where it did before', () => {
  const g=ground([1,anchor]);
  const all=new Set();for(let i=0;i<g.terrain.length;i++)if(g.owners[i]===1&&g.terrain[i]!==1&&g.clearance[i]>1)all.add(g.navigation.component[i]);
  assert.equal(all.size,1,'fixture: cage 1 has one floor piece');
  const spots=[];
  for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++)if(g.readClearance(x,y)>1&&g.readTerrain(x,y)!==1&&g.cageAt(x*8,y*8)?.ownerIndex===1)spots.push([(x*8+4)*Q,(y*8+4)*Q,0]);
  for(const draw of [0,17,51,101])assert.deepEqual(ranchRaisingEntryPosition(g,'cage:1',{next:()=>draw},0),spots[Math.min(spots.length-1,Math.trunc(spots.length*draw/102))]);
});
