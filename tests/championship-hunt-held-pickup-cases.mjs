// HUNT_HELD_PICKUP_20261214 / HUNT_PLACED_DEPTH_20261214: a partner held by a trap can be seen and collected.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {HUNT_EQUIPMENT_ITEMS,HUNT_MEMORY_CARDS} from '../src/championship/hunt/loadout/huntEquipmentCatalog.js';
import {createNativeHuntFieldControls} from '../src/championship/hunt/capture/nativeHuntFieldControls.js';
import {queryNativeHuntActors} from '../src/championship/hunt/capture/nativeWildSpatial.js';
import {huntPlacedDepth,huntTrapLayers} from '../src/championship/presentation/huntFeedbackArt.js';
const catalog=JSON.parse(fs.readFileSync('src/data/championship/catalogs/creature-species.r1.json','utf8'));
const cages=JSON.parse(fs.readFileSync('docs/contracts/championship/raising-home-presentation.v1.json','utf8')).cages;
const frame=1000*560190/33513982,Q=4096,point=(x,y)=>[x*Q,y*Q,0];
const traps=HUNT_EQUIPMENT_ITEMS.filter(i=>i.nativeSubcategory==='CAPTURE_TRAP');

function crowd(){
  const pool=JSON.parse(fs.readFileSync('docs/research/HUNT_INDIVIDUAL_POOL_CPU_CHECK_2026-09-06.json','utf8'));
  const individual=structuredClone(pool.poolVectors[0].records[0]);
  const record=(x,y)=>({speciesIndex:individual.fields['000'],individual:structuredClone(individual),positionQ12:point(x,y),facing:1,
    ai:{state:1,speedQ12:4096,field054:1,field1e0:0,field1d8:600}});
  const controls=createNativeHuntFieldControls({records:[record(80,80),record(82,86)],wildIds:['held','mate'],
    environment:{width:128,height:128,readTerrain:()=>0,readDirectionCell:()=>({blendQ12:205,unknownDirection:0,escapeBoundary:false})},
    rng:{next:()=>51},loadout:{getSelectedEquipment:()=>[{...HUNT_EQUIPMENT_ITEMS.find(i=>i.equipmentClass==='ROPE'),quantity:1}]},
    consumeItem:()=>assert.fail('picking up cannot consume inventory'),maxCardG:32});
  const [held,mate]=controls.actors;
  return {controls,held,mate,tap:[held.positionQ12[0]/2048,held.positionQ12[1]/2048-8]};
}

test('the hand takes the held partner under a tap even when a herd-mate stands in front of it',()=>{
  for(const hold of [a=>{a.aiState=16;a.trapReady=true;},a=>{a.aiState=11;}]){
    const {controls,held,mate,tap}=crowd();hold(held);
    const under=queryNativeHuntActors(controls.actors,[Math.floor(tap[0]/2)*Q,Math.floor(tap[1]/2)*Q,0],[0,0,0,0]);
    assert.equal(under.at(-1),mate,'fixture: the herd-mate is the frontmost body under the tap');
    assert.equal(controls.selectTool('HAND'),true);
    assert.equal(controls.pointerDown(...tap),true);
    assert.equal(controls.getAvailability().targetWildId,'held');
    assert.ok(held.events.some(e=>e.code===0x16),'the held partner receives the collect event');
    assert.equal(mate.events.some(e=>e.code===0x16),false);
  }
});

test('with nothing to collect the hand still picks the frontmost partner, and other tools are unchanged',()=>{
  const {controls,held,tap}=crowd();
  controls.selectTool('HAND');assert.equal(controls.pointerDown(...tap),false);
  assert.equal(controls.getAvailability().targetWildId,'mate');
  controls.pointerUp?.(...tap);
  held.aiState=16;held.trapReady=true;
  assert.equal(controls.selectAt(...tap),true);assert.equal(controls.getAvailability().targetWildId,'mate','selectAt keeps the frontmost rule');
});

test('trap pictures sort with the partners so the one held inside can be seen',()=>{
  const strong={kind:'CAPTURE_TRAP',itemIndex:1,x:100,y:200,triggered:true,visualTicks:20};
  const [pad,...cage]=huntTrapLayers(strong);
  assert.equal(huntPlacedDepth(pad),-30,'the pad lies under whoever stands on it');
  assert.equal(cage.length,3);cage.forEach(layer=>assert.equal(huntPlacedDepth(layer),36,'cage parts stand in front of the held partner'));
  assert.equal(huntPlacedDepth({...strong,triggered:false}),-30);
  const plain={kind:'CAPTURE_TRAP',itemIndex:0,x:100,y:200,triggered:false,visualTicks:0};
  assert.equal(huntPlacedDepth(plain),-41,'ground marks lie under the partners');
  for(const visualTicks of [0,20,30,31,95]){
    const layers=huntTrapLayers({...plain,triggered:true,visualTicks});
    assert.deepEqual(layers.map(huntPlacedDepth),[-41,-40],'posts and arc leave the captive visible');
    assert.equal(layers[1].visualBinding.sequence,visualTicks<31?2:4);
  }
  for(const itemIndex of [0,1,2,3])assert.equal(huntPlacedDepth({kind:'MEAT',itemIndex}),0);
  assert.equal(huntPlacedDepth({kind:'MEAT'}),0);
  for(const kind of ['BOMB','MINE','DECOY','LIGHT','SHOT_IMPACT','TOOL_BURST'])assert.equal(huntPlacedDepth({kind}),null,kind);
});

// Normal application path: generated actors, real inventory, real ticks. Nothing is injected.
test('both capture traps hold the partner they are laid on and the hand puts it on the memory card',async()=>{
  assert.equal(traps.length,2);
  for(const item of traps){
    const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
    const app=createChampionshipStandaloneApp({storage,catalog,cages,rngClock:()=>({hour:13,minute:20,second:50}),
      huntStartingInventory:[{itemId:item.itemId,quantity:2},{itemId:HUNT_MEMORY_CARDS.at(-1).itemId,quantity:1}]});
    try{
      await app.newGame();app.openGate();app.selectGate(app.getGates().find(g=>g.biomeId==='Grass').gateId);app.confirmGate();
      app.selectHuntEquipment(item.equipmentClass,item.itemId);await app.beginHunt();
      const runtime=app.getHuntRuntime();assert.equal(runtime.selectTool(item.equipmentClass),true,item.itemId);runtime.tick(frame);
      const target=runtime.getWildCreatures()[0];
      runtime.toolPointerDown(target.worldX,target.worldY);runtime.tick(frame);runtime.toolPointerUp(target.worldX,target.worldY);
      const trap=()=>runtime.getToolState().objects?.find(o=>o.kind==='CAPTURE_TRAP')??runtime.getHuntObjects?.().find(o=>o.kind==='CAPTURE_TRAP');
      let held=null,ticks=0;
      for(;ticks<240&&!held;ticks++){runtime.tick(frame);held=runtime.getWildCreatures().find(w=>w.state==='HAND_READY')??null;}
      assert.ok(held,`${item.itemId}: a partner is held within four seconds`);
      assert.ok(ticks<=90,`${item.itemId}: held after ${ticks} ticks`);
      const before=runtime.getToolState().usedG;
      assert.equal(runtime.selectTool('HAND'),true);
      runtime.toolPointerDown(held.worldX,held.worldY-8);runtime.tick(frame);runtime.toolPointerUp(held.worldX,held.worldY-8);
      let gone=false;for(let i=0;i<600&&!gone;i++){runtime.tick(frame);gone=runtime.getWildCreatures().every(w=>w.wildId!==held.wildId||w.state!=='HAND_READY');}
      assert.ok(gone,`${item.itemId}: the held partner leaves the trap`);
      for(let i=0;i<300;i++)runtime.tick(frame);
      assert.ok(runtime.getToolState().usedG>before,`${item.itemId}: the memory card holds it (${before} -> ${runtime.getToolState().usedG} G)`);
      void trap;
    }finally{app.exitHunt?.();}
  }
});

test('accepted bait and the cage floor stay visible through scenery but below wild partners',()=>{
  const source=fs.readFileSync(new URL('../src/championship/presentation/vs2/huntThree/createHuntThreeMap.mjs',import.meta.url),'utf8');
  const layer=source.slice(source.indexOf('function syncFloorProps('),source.indexOf('function hideActor('));
  assert.match(layer,/transparent:true,depthTest:false,depthWrite:false/,'a canopy must not erase a placed object');
  assert.match(layer,/mesh\.renderOrder=-3/,'the held partner and its shadow render after the floor');
  assert.match(layer,/hide\(sprite\)/,'hide the duplicate overlay while Three is active');
});
