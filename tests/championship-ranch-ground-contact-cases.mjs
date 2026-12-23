// Ranch partners touch the ground they stand on (batch 2 of the 2026-11-30 grounding plan):
// beach water, grass, sand and snow from the cage's own ground map and theme, and a
// contact shadow that stays on the ground through a jump or a tap hop.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {RANCH_GROUND_CONTACT,cageGroundGrid,createRanchEquipmentCutaway,stepSceneryReveal,createRanchGroundContact,ranchGroundKind,ranchWaterlinePx,sampleCageGround,RANCH_WADING,RANCH_LAVA_GROUND}
  from '../src/championship/presentation/ranchGroundContact.js';
import {attachRanchActorLight,createRanchActorLightState} from '../src/championship/presentation/ranchActorLight.js';
import {getRaisingFootprintShadow} from '../src/championship/presentation/intRh2/raisingFootprintShadow.js';
import {ranchNativeToWorld,ranchViewProjection,ranchWorldToNative} from '../src/championship/presentation/ranchThreeCoordinates.js';

const source=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

function withCanvas(run,{pixels=null}={}){
  const before=globalThis.document;
  const ctx={fillRect(){},beginPath(){},arc(){},stroke(){},ellipse(){},fill(){},drawImage(){},
    getImageData:(x,y,w,h)=>({data:pixels??new Uint8ClampedArray(w*h*4)})};
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
  try{return run();}finally{if(before===undefined)delete globalThis.document;else globalThis.document=before;}
}

test('what a partner stands on comes from the cage map and theme',()=>{
  const grass=[70,150,60,255],sand=[220,190,140,255],sea=[60,170,200,40],stone=[120,120,120,255];
  assert.equal(ranchGroundKind({themes:['water'],sample:sea,beach:true}),'water');
  assert.equal(ranchGroundKind({themes:['water'],sample:sand,beach:true}),'sand');
  assert.equal(ranchGroundKind({themes:['foliage'],sample:grass}),'grass');
  assert.equal(ranchGroundKind({themes:['sports'],sample:grass}),null,'a green pitch outside a foliage cage is not grass');
  assert.equal(ranchGroundKind({themes:['foliage'],sample:stone}),null,'a path in a garden stays bare');
  assert.equal(ranchGroundKind({themes:['snow'],sample:null}),'snow');
  assert.equal(ranchGroundKind({themes:['foliage'],sample:sea,beach:false}),null,'a coast field only counts on a beach map');
  assert.equal(ranchGroundKind({}),null);
});

test('lava is told by its own alpha, on any theme',()=>{
  assert.equal(ranchGroundKind({themes:['volcanic'],sample:[240,110,30,RANCH_LAVA_GROUND],beach:false}),'lava');
  assert.equal(ranchGroundKind({themes:['volcanic'],sample:[240,110,30,255],beach:false}),null);
});

test('the coarse ground grid is read once and sampled in model space',()=>{
  const size=4,pixels=new Uint8ClampedArray(size*size*4);
  pixels.set([10,20,30,40],((2*size)+1)*4);
  const grid=withCanvas(()=>cageGroundGrid({},[-2,-2,2,2],size),{pixels});
  assert.equal(grid.size,4);
  assert.deepEqual(sampleCageGround(grid,-0.5,0.5),[10,20,30,40],'row = z, column = x');
  assert.equal(sampleCageGround(grid,3,0),null,'outside the map');
  assert.equal(cageGroundGrid(null,[0,0,1,1]),null);
});

test('the waterline is 28 % of a body, between 3 and 7 native px',()=>{
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} against ${b}`);
  near(ranchWaterlinePx(10),3);near(ranchWaterlinePx(20),5.6);near(ranchWaterlinePx(80),7);near(ranchWaterlinePx(undefined),6.72);
});

test('water rings, grass blades and prints; nothing off the ground; all released',()=>withCanvas(()=>{
  const scene=new THREE.Scene(),right=new THREE.Vector3(Math.SQRT1_2,0,-Math.SQRT1_2);
  const contact=createRanchGroundContact({THREE,scene,right,facing:new THREE.Quaternion(),view:ranchViewProjection(40)});
  const base={foot:{x:100,y:80},groundHeight:0,bodyWidth:24,now:0};
  contact.begin();
  assert.equal(contact.update('a',{...base,kind:'water'}),RANCH_WADING.water,'wet');
  assert.equal(contact.update('b',{...base,kind:'grass',grass:[70,150,60,255]}),null);
  contact.update('c',{...base,kind:'sand'});
  contact.end(new Set(['a','b','c']));
  let d=contact.diagnostics();
  assert.deepEqual(d.kinds,{water:1,lava:0,grass:1,sand:1,snow:0});
  assert.equal(d.ripples,2);assert.equal(d.tufts,1);
  // Walking on sand leaves a print every 9 native px, at most 18, each gone after 4.2 s.
  for(let step=1;step<=30;step+=1){contact.begin();contact.update('c',{...base,kind:'sand',foot:{x:100+step*RANCH_GROUND_CONTACT.printStepPx,y:80},now:step*100});contact.end();}
  assert.equal(contact.diagnostics().prints,RANCH_GROUND_CONTACT.printMax);
  contact.begin();contact.update('c',{...base,kind:'sand',foot:{x:100+30*RANCH_GROUND_CONTACT.printStepPx,y:80},now:30*100+RANCH_GROUND_CONTACT.printLifeMs+1});contact.end();
  assert.equal(contact.diagnostics().prints,0);
  // A hop lifts the partner off the water: no rings, and the body is dry.
  contact.begin();assert.equal(contact.update('a',{...base,kind:'water',airborne:true}),null);contact.end();
  assert.equal(contact.diagnostics().ripples,0);
  // Lava is waded in like water, with glowing rings.
  contact.begin();assert.equal(contact.update('a',{...base,kind:'lava'}),RANCH_WADING.lava);contact.end();
  assert.equal(contact.diagnostics().ripples,2);assert.ok(scene.children.some(o=>o.visible&&o.material.color.getHex()===RANCH_WADING.lava.ring));
  // The rings stand round the body on its waterline, over the measured lower body, not round the feet under it.
  contact.begin();contact.update('a',{...base,kind:'water',bodyHeight:30,lowerX:3});contact.end();
  const rings=scene.children.filter(o=>o.visible&&o.renderOrder===2);assert.equal(rings.length,2);
  const view=ranchViewProjection(40),rise=p=>16*(p.x*view.up[0]+p.y*view.up[1]+p.z*view.up[2]),feet=rise(ranchNativeToWorld(100,80,0));
  for(const ring of rings){
    const p=ring.geometry.attributes.position,at=axis=>[0,1,2,3].reduce((n,i)=>n+p.getComponent(i,axis),0)/4,middle={x:at(0),y:at(1),z:at(2)};
    // Drawn on the line in the ranch's own view (0.1 px is the hair the ring lies over the water) ...
    assert.ok(Math.abs(rise(middle)-feet-ranchWaterlinePx(30))<0.15,`ring ${rise(middle)-feet} px over the feet`);
    // ... and not further back than the feet, or the opaque body hides the ring's near half.
    const ground=ranchWorldToNative({...middle,y:0});assert.ok(Math.abs(ground.x-103)<0.01&&Math.abs(ground.y-80)<0.01,`ring at ${ground.x}, ${ground.y}`);
  }
  // A partner that left loses its layers; dispose leaves nothing in the scene.
  contact.begin();contact.update('a',{...base,kind:'water'});contact.end(new Set(['a']));
  assert.equal(contact.diagnostics().partners,1);
  contact.dispose();
  assert.equal(scene.children.length,0);
}));

test('each partner alternates sand and snow prints after fading and at the live limit',()=>withCanvas(()=>{
  const scene=new THREE.Scene(),right=new THREE.Vector3(Math.SQRT1_2,0,-Math.SQRT1_2);
  const contact=createRanchGroundContact({THREE,scene,right,facing:new THREE.Quaternion(),view:ranchViewProjection(40)});
  const {printStepPx,printLifeMs,printMax}=RANCH_GROUND_CONTACT;
  const step=(id,kind,index,now)=>{
    contact.begin();
    contact.update(id,{kind,foot:{x:100+index*printStepPx,y:80},groundHeight:0,bodyWidth:24,now});
    contact.end();
  };
  const side=()=>{
    const mesh=scene.children.at(-1);
    const {x,y,z}=mesh.geometry.boundingSphere.center;
    return Math.sign(ranchWorldToNative({x,y,z}).y-80);
  };
  try{
    step('a','sand',0,0);
    step('a','sand',1,100);
    const first=side();
    assert.notEqual(first,0);
    step('a','sand',1,100+printLifeMs);
    assert.equal(contact.diagnostics().prints,0);
    step('a','sand',2,200+printLifeMs);
    assert.equal(side(),-first);
    step('b','snow',0,200+printLifeMs);
    for(let i=1;i<=printMax+4;i++){
      step('b','snow',i,200+printLifeMs+100*i);
      assert.equal(side(),i%2?first:-first,'snow step '+i);
    }
    assert.equal(contact.diagnostics().prints,printMax+1);
    step('a','sand',3,300+printLifeMs+100*(printMax+4));
    assert.equal(side(),first);
  }finally{contact.dispose();}
  assert.equal(scene.children.length,0);
}));

test('below the waterline the body takes the sea colour, with a foam edge',()=>{
  const state=createRanchActorLightState(THREE);
  assert.deepEqual([state.uRanchWater.value.x,state.uRanchWater.value.y],[0,0],'dry by default');
  const material=new THREE.MeshBasicMaterial({map:new THREE.Texture()});
  attachRanchActorLight(material,state,{value:new THREE.Vector2(1,0)});
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>'};
  material.onBeforeCompile(shader,null);
  assert.equal(shader.uniforms.uRanchWater,state.uRanchWater);
  assert.match(shader.fragmentShader,/if \(uRanchWater\.x > 0\.0 && vRanchSpriteHeight < uRanchWater\.x\)/);
  assert.match(material.customProgramCacheKey(),/ranch-actor-light-v4$/);
});

test('a jump or a tap hop leaves a smaller, lighter shadow on the ground',()=>{
  const visible={x:-10,y:-30,width:20,height:30};
  const ground=getRaisingFootprintShadow('species-999',0,visible),hop=getRaisingFootprintShadow('species-999',0,visible,false,10);
  assert.equal(ground.alpha,1);assert.equal(hop.alpha,.75);
  assert.ok(hop.radiusX<ground.radiusX);
  const pixi=source('src/championship/presentation/intRh2/createRaisingFieldPixiPresentation.js');
  assert.match(pixi,/entry\.hopLift=Math\.sin\(Math\.min\(1,t\*1\.25\)\*Math\.PI\)\*10;\n\s*entry\.sprite\.y-=entry\.hopLift;/);
});

test('the ranch scene reads the ground under every partner',()=>{
  const scene=source('src/championship/presentation/ranchThreeScene.js');
  assert.match(scene,/groundGridsByField\.set\(id,\[\.\.\.ownGroundMaps\.values\(\)\]\.map\(entry=>\(\{grid:cageGroundGrid\(entry\.texture\.image,entry\.bounds\)/);
  assert.match(scene,/syncGroundContact\(id,entry,spriteItem,pixelScale,effectiveDeltaMS\);/);
  assert.match(scene,/groundTouch\.end\(new Set\(actors\.keys\(\)\)\);/);
  assert.match(scene,/groundTouch\.dispose\(\);/);
});

test('ranch equipment cutaway shares one material and clears after partners leave the frame',()=>{
  const view=ranchViewProjection(40),cutaway=createRanchEquipmentCutaway(THREE,view);
  const material=new THREE.MeshBasicMaterial(),mesh=new THREE.Mesh(new THREE.BoxGeometry(),material);
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,600);
  camera.position.z=10;camera.updateMatrixWorld();
  mesh.position.set(1,2,3);
  const item={seen:true,screenQuad:{x:4,y:5,width:44,height:52},foot:{groundHeight:.32},mesh};
  let prior=0;
  material.onBeforeCompile=()=>{prior++;};
  try{
    cutaway.install(mesh);
    const hook=material.onBeforeCompile;
    cutaway.install(mesh);
    assert.equal(material.onBeforeCompile,hook);
    const shader={...THREE.ShaderLib.basic,uniforms:{}};
    material.onBeforeCompile(shader,null);
    assert.equal(prior,1);
    assert.match(shader.vertexShader,/vEquipmentPoint =/);
    assert.match(shader.fragmentShader,/delta.z <= delta.y/);
    assert.match(material.customProgramCacheKey(),/equipment-foreground-v1/);
    const {uEquipmentCount,uEquipmentCentre,uEquipmentRadius}=shader.uniforms;
    cutaway.begin();
    cutaway.include(item,camera,375,812,0);
    cutaway.include({...item,seen:false},camera,375,812);
    cutaway.include({...item,screenQuad:{...item.screenQuad,x:400}},camera,375,812);
    assert.equal(uEquipmentCount.value,0);
    cutaway.include(item,camera,375,812);
    assert.equal(uEquipmentCount.value,1);
    assert.deepEqual(uEquipmentCentre.value[0].toArray(),[1,2,-7,.32]);
    assert.ok(uEquipmentRadius.value[0].toArray().every(n=>n>0&&Number.isFinite(n)));
    cutaway.include(item,camera,375,812,.5);
    assert.ok(Math.abs(uEquipmentRadius.value[1].y-2*uEquipmentRadius.value[0].y)<1e-6);
    for(let i=0;i<40;i++)cutaway.include(item,camera,375,812);
    assert.equal(uEquipmentCount.value,uEquipmentCentre.value.length);
    cutaway.begin();
    assert.equal(uEquipmentCount.value,0);
    assert.deepEqual(mesh.position.toArray(),[1,2,3]);
  }finally{mesh.geometry.dispose();material.dispose();}
});

test('ranch foliage only yields after a pause, stays open through camera motion and closes on leaving',()=>{
  const foot={x:120,y:34},item={foot:{native:foot},screenQuad:{x:30,y:20}};
  for(let i=0;i<18;i++){
    foot.x+=1;
    assert.equal(stepSceneryReveal(item,17),0);
  }
  assert.equal(stepSceneryReveal(item,1400),0);
  for(let i=0;i<24;i++)stepSceneryReveal(item,16);
  item.screenQuad.x+=55;
  assert.equal(stepSceneryReveal(item,16),1);
  const next={foot:{native:{...foot}}};
  assert.equal(stepSceneryReveal(next,16),0);
  foot.y+=4;
  const fading=stepSceneryReveal(item,16);
  assert.ok(fading>0&&fading<1);
  for(let i=0;i<8;i++){foot.y+=2;stepSceneryReveal(item,16);}
  assert.equal(stepSceneryReveal(item,16),0);
});
