// RANCH_FOOD_GROUNDED_20261215 (Owner): the flat vector platter and cake were a different art style and
// are drawn again to match the Owner's own care pictures; food and droppings must look placed in the map,
// not like a sticker on it, so each one gets the partners' contact shadow on the 3D floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createNativeRaisingFood,findNativeRaisingFood} from '../src/championship/raising/nativeRaisingFood.js';
import {createNativeRaisingActor,initializeNativeRaisingActor,stepNativeRaisingActor} from '../src/championship/raising/nativeRaisingActor.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';

test('CX-H6: one product search skips full food while native keeps nearest first',t=>{
  const rng={next:()=>68},at=x=>[x*4096,50*4096,0];
  const profile=structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species:nativeHuntSpeciesByIndex(35),rng})));
  profile.fields['008']=0;
  const foods=[60,88].map((x,slot)=>createNativeRaisingFood({slot,cageDefinitionIndex:1,positionQ12:at(x),restored:true}));
  foods[0].occupants=[1,2,3,4];
  const native=findNativeRaisingFood(profile,at(42),foods,1,50);
  assert.deepEqual([native.food.slot,native.station],[0,-1]);
  const actor=createNativeRaisingActor(profile,0);
  initializeNativeRaisingActor(actor,profile,at(42),1,rng);
  actor.state=1;
  const ground={pixelWidth:672,readTerrain:()=>0,readClearance:()=>4};
  stepNativeRaisingActor(actor,profile,{ageDelta:0,rng,feeding:{ground,foods,actors:[actor],signals:new Map([[1,{search:true}]]),ranchAvoidance:true}});
  t.diagnostic(JSON.stringify([actor.foodSlot,actor.station,foods[1].occupants[0]]));
  assert.deepEqual([actor.foodSlot,actor.station,foods[1].occupants[0]],[1,0,0]);
  assert.deepEqual(foods[0].occupants,[1,2,3,4]);
});

const read=path=>readFileSync(new URL(`../${path}`,import.meta.url));
const json=path=>JSON.parse(read(path).toString('utf8'));
const FOOD='assets/production/items/ranch-food-r1/manifest.json';
const food=json(FOOD),care=json('assets/production/public-runtime/raising-care.v1.json');
const cells=json('src/data/championship/ranch-food-cells.v1.json');
const ground=json('src/data/championship/raising-care-ground.v1.json');
const allow=json('docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json');
const scene=read('src/championship/presentation/intRh2/createRaisingFieldPixiPresentation.js').toString('utf8');
const three=read('src/championship/presentation/ranchThreeScene.js').toString('utf8');

// A lossless WebP: RIFF....WEBPVP8L, signature byte 0x2f, then 14 bits of width-1 and 14 bits of height-1.
function losslessWebpSize(bytes){
  assert.equal(bytes.toString('latin1',0,4),'RIFF');assert.equal(bytes.toString('latin1',8,16),'WEBPVP8L');assert.equal(bytes[20],0x2f);
  const bits=bytes.readUInt32LE(21);
  return [(bits&0x3fff)+1,((bits>>>14)&0x3fff)+1];
}

test('all four foods have four fresh portions and two spoiled poses per portion',()=>{
  assert.equal(new Set(food.cells.map(v=>v.sha256)).size,48);
  const names=food.cells.map(cell=>`${cell.role}-${cell.pose}`);
  assert.deepEqual(names,['meat','protein','feast','cake'].flatMap(kind=>[
    ...[0,1,2,3].map(pose=>`${kind}-${pose}`),
    ...Array.from({length:8},(_,pose)=>`${kind}-rot-${pose}`)]));
  assert.equal(food.rightsStatus,'ORIGINAL_GENERATED');
  assert.match(food.provenance,/No ROM frame, research-library file/);
  // The scene reads a small published copy with the Owner's cells' fields; the manifest stays an authoring record.
  const publicFields=({role,pose,src,sha256,nativeWidth,nativeHeight,nativeAnchorX,nativeAnchorY})=>({src,sha256,role,pose,nativeWidth,nativeHeight,nativeAnchorX,nativeAnchorY});
  assert.deepEqual(cells,{schemaVersion:1,cells:food.cells.map(publicFields),scenery:food.scenery.map(publicFields)});
  assert.deepEqual(Object.keys(cells.cells[0]),Object.keys(care.cells[0]),'same fields, same order as raising-care.v1.json');
  assert.match(scene,/import ranchFood from '\.\.\/\.\.\/\.\.\/data\/championship\/ranch-food-cells\.v1\.json'/);
  assert.equal(allow.files.some(row=>row.path===FOOD),false,'the manifest with its provenance text is not published');
});

test('every picture is a published lossless file with one floor point',()=>{
  const listed=new Map(allow.files.map(row=>[row.path,row.sha256]));
  for(const cell of [...food.cells,...food.scenery]){
    const bytes=read(cell.src),hash=createHash('sha256').update(bytes).digest('hex');
    assert.equal(hash,cell.sha256,cell.src);assert.equal(listed.get(cell.src),hash,`${cell.src} is published with this hash`);
    assert.deepEqual(losslessWebpSize(bytes),[cell.nativeWidth*food.rasterScale,cell.nativeHeight*food.rasterScale],cell.src);
    // One floor point for all portions: a dish must not slide when it is eaten or goes bad.
    assert.deepEqual([cell.nativeWidth,cell.nativeHeight,cell.nativeAnchorX,cell.nativeAnchorY],cell.role==='waste'?[24,32,12,27]:[32,32,16,27],cell.src);
  }
  assert.deepEqual(food.scenery.map(cell=>[cell.role,cell.pose]),[['waste',0],['waste',1]]);
  const waste=ground.rows.filter(row=>row[0].startsWith('waste-'));
  assert.deepEqual(waste[0].slice(1),waste[1].slice(1),'no walking when the fly moves');
  for(const old of care.cells){
    assert.ok(!food.cells.some(c=>c.src===old.src));
    assert.ok(!food.scenery.some(c=>c.src===old.src));
    assert.equal(createHash('sha256').update(read(old.src)).digest('hex'),old.sha256,'original UI still intact');
  }
});

test('the rejected flat vector platter and cake are no longer drawn or published',()=>{
  assert.doesNotMatch(scene,/raising-care-r1|\.svg/);
  assert.doesNotMatch(scene,/sprite\.tint=spoiled/,'spoiled food is its own picture, not a green tint');
  for(const kind of ['feast','cake'])for(const pose of [0,1,2,3]){
    const path=`assets/production/raising-care-r1/${kind}-${pose}.svg`;
    assert.equal(existsSync(new URL(`../${path}`,import.meta.url)),false,path);
    assert.equal(allow.files.some(row=>row.path===path),false,`${path} is not published`);
  }
});

test('every food and dropping picture has a measured floor contact inside its own picture',()=>{
  const pictures=[...food.scenery,...food.cells],rows=new Map(ground.rows.map(([key,...row])=>[key,row]));
  assert.deepEqual([...rows.keys()].sort(),pictures.map(cell=>`${cell.role}-${cell.pose}`).sort());
  assert.deepEqual(Object.keys(ground),['schemaVersion','rows']);
  for(const cell of pictures){
    const [x,base,half]=rows.get(`${cell.role}-${cell.pose}`);
    assert.ok(half>=2&&half<=cell.nativeWidth/2,`${cell.role}-${cell.pose} base half width ${half}`);
    assert.ok(cell.nativeAnchorX+x-half>=0&&cell.nativeAnchorX+x+half<=cell.nativeWidth,`${cell.role}-${cell.pose} base lies inside the picture`);
    assert.ok(base>=0&&cell.nativeAnchorY+base<=cell.nativeHeight,`${cell.role}-${cell.pose} base row ${base}`);
  }
});

test('the contact shadow is a shallow ellipse that shows under the base once the 3D floor raises it',async()=>{
  const {careGroundEllipse,careGroundRow,CARE_GROUND}=await import('../src/championship/presentation/intRh2/raisingCareGround.js');
  const {RANCH_CONTACT_SHADOW_RAISE,RANCH_CONTACT_SHADOW_SOFT_CORE}=await import('../src/championship/presentation/ranchGroundShadows.js');
  assert.equal(CARE_GROUND.raise,RANCH_CONTACT_SHADOW_RAISE,'the module assumes the raise of the 3D floor');
  // The picture covers its own footprint: only what lies ahead of the base row can be seen, so the
  // dark core (the shader's soft core) has to clear that row or the shadow is invisible (found in the browser).
  assert.ok(CARE_GROUND.front>1-RANCH_CONTACT_SHADOW_SOFT_CORE,'the dark core reaches past the base row');
  for(const [key] of ground.rows){
    const [x,base,half]=careGroundRow(key),ellipse=careGroundEllipse(key);
    assert.equal(ellipse.x,x,key);assert.ok(Math.abs(ellipse.radiusX-half*CARE_GROUND.widen)<1e-9,key);
    assert.ok(ellipse.radiusY>=CARE_GROUND.minDepth&&ellipse.radiusY<=CARE_GROUND.maxDepth,`${key} depth ${ellipse.radiusY}`);
    const nearEdgeOn3dFloor=ellipse.y-ellipse.radiusY*RANCH_CONTACT_SHADOW_RAISE+ellipse.radiusY;
    assert.ok(Math.abs(nearEdgeOn3dFloor-(base+ellipse.radiusY*CARE_GROUND.front))<1e-9,key);
  }
  assert.equal(careGroundEllipse('broom-0'),null,'the broom is held, it has no floor contact');
});

test('food and droppings use the same 3D ground and sun shadows as the partners',()=>{
  // Flat scene: the food's first child and the dropping's sibling are drawn from the measured contact.
  assert.match(scene,/g\.groundShadowEllipses=ellipse\?\[ellipse\]:null;drawCareGroundShadow\(g\.children\[0\],ellipse\)/);
  assert.match(scene,/g\.careShadow=new PIXI\.Graphics\(\)/);
  assert.match(scene,/g\.careShadow\.position\.copyFrom\(g\.position\);g\.careShadow\.scale\.set\(scale\*0\.6\);g\.careShadow\.zIndex=g\.zIndex-\.5/);
  assert.doesNotMatch(scene,/ellipse\(0,2,10,3\)/,'the one thin fixed oval is gone');
  // 3D scene: both get the partners' contact shadow and the sun's silhouette shadow, on the visible floor and in the depth buffer.
  assert.match(three,/syncCareGround\(key,\{shadow:root\.children\?\.\[0\],root,groundShadowEllipses:root\.groundShadowEllipses\}/);
  assert.match(three,/syncCareGround\(key,\{shadow:sprite\.careShadow,root:sprite,groundShadowEllipses:sprite\.groundShadowEllipses\}/);
  assert.match(three,/function syncCareGround\(key,entry,bounds,pixelScale,castEnabled\)\{[\s\S]*?syncDecalHeight\(entry,bounds,pixelScale\)[\s\S]*?groundShadows\.sync\(key,entry,[\s\S]*?castShadows\.sync\(key,\{enabled:castEnabled,spriteItem:item,entry,/);
});

test('freshness changes the picture but preserves every remaining amount and floor contact', async()=>{
  const {foodPicture,foodContact}=await import('../src/championship/presentation/intRh2/ranchCareMotion.js');
  const {foodVisualQuarter,spoilNativeRaisingFoods}=await import('../src/championship/raising/nativeRaisingFood.js');
  const contact=new Map(ground.rows.map(([key,...v])=>[key,v]));
  const sprites=new Set(cells.cells.map(c=>c.role+'-'+c.pose));
  const names=['meat','protein','feast','cake'];
  for(const [kind,name] of names.entries()){
    const total=kind===2?32:16;
    for(let remaining=1;remaining<=total;remaining++){
      const item={kind,remaining,freshness:1,present:true};
      const q=foodVisualQuarter(item);
      assert.equal(q,Math.floor((total-remaining)*4/total));
      const fresh=foodPicture(kind,q,false,1),key=foodContact(kind,q);
      assert.equal(fresh,name+'-'+q);
      assert.ok(sprites.has(fresh));
      assert.deepEqual(spoilNativeRaisingFoods([item],1),[item]);
      assert.equal(item.remaining,remaining);
      for(const phase of [0,1]){
        const gone=foodPicture(kind,foodVisualQuarter(item),item.freshness===0,phase);
        assert.equal(gone,name+'-rot-'+(2*q+phase));
        assert.ok(sprites.has(gone));
        assert.deepEqual(contact.get(gone),contact.get(key));
      }
    }
  }
});

test('fly motion is deterministic, local and crumbs end without allocating a ticker',async()=>{
  const {drawPantryFly,drawBite}=await import('../src/championship/presentation/intRh2/ranchCareMotion.js');
  const root={x:100,y:100};
  const pixels=[];
  const g={rect(...args){pixels.push(args);return this;},fill(){return this;}};
  for(const ms of [0,850,2420])drawPantryFly(g,root,1,3,0,ms,2);
  const n=pixels.length/3;
  assert.ok(n>0);
  assert.deepEqual(pixels.slice(0,n),pixels.slice(2*n));
  assert.notDeepEqual(pixels.slice(0,n),pixels.slice(n,2*n));
  pixels.length=0;
  drawBite(g,root,3,2,310,2);
  assert.equal(pixels.length,0);
  drawBite(g,root,3,2,80,2);
  assert.equal(pixels.length,3);
});

test('the broom follows the exact removed waste slot even when adjacent slots overlap',async()=>{
  const {removedWaste}=await import('../src/championship/presentation/intRh2/ranchCareMotion.js');
  const a={slot:0,positionQ12:[12*4096,13*4096,0]};
  const b={slot:3,positionQ12:[13*4096,13.5*4096,0]};
  const c={slot:15,positionQ12:[80*4096,30*4096,0]};
  const before=Object.freeze([a,b,c]);
  assert.deepEqual(removedWaste(before,[c,a]),{x:13,y:13.5});
  assert.deepEqual(removedWaste(before,[c,b]),{x:12,y:13});
  assert.equal(removedWaste(before,[c,a,b]),null,'no waste removed');
  assert.equal(removedWaste(before,[c]),null,'ambiguous removal');
  assert.equal(removedWaste(before,[a,{...b,slot:8}]),null,'unrelated change');
});

test('a sweep has one brief handoff and the landing returns to the original dimensions',async()=>{
  const {sweepIntoPan,dropScale}=await import('../src/championship/presentation/intRh2/ranchCareMotion.js');
  assert.equal(sweepIntoPan(-1),null);
  assert.equal(sweepIntoPan(0).size,1);
  let size=1,x=0;
  for(let i=0;i<68;i++){
    const step=sweepIntoPan(i/100);
    assert.ok(step.size>0&&step.size<=size&&step.x<=x&&step.y<=0);
    size=step.size;x=step.x;
  }
  assert.ok(size<.01&&x<-7.9);
  for(const t of [.68,1,2])assert.equal(sweepIntoPan(t),null);
  assert.ok(dropScale(0).y<.5);
  assert.ok(dropScale(135).y>1);
  for(const age of [260,900])assert.deepEqual(dropScale(age),{x:1,y:1});
});
