// Ranch partners touch the ground they stand on (batch 2 of the 2026-11-30 grounding plan):
// beach water, grass, sand and snow from the cage's own ground map and theme, and a
// contact shadow that stays on the ground through a jump or a tap hop.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {RANCH_GROUND_CONTACT,cageGroundGrid,createRanchGroundContact,ranchGroundKind,ranchWaterlinePx,sampleCageGround}
  from '../src/championship/presentation/ranchGroundContact.js';
import {attachRanchActorLight,createRanchActorLightState} from '../src/championship/presentation/ranchActorLight.js';
import {getRaisingFootprintShadow} from '../src/championship/presentation/intRh2/raisingFootprintShadow.js';
import {ranchViewProjection} from '../src/championship/presentation/ranchThreeCoordinates.js';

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
  assert.equal(contact.update('a',{...base,kind:'water'}),true,'wet');
  assert.equal(contact.update('b',{...base,kind:'grass',grass:[70,150,60,255]}),false);
  contact.update('c',{...base,kind:'sand'});
  contact.end(new Set(['a','b','c']));
  let d=contact.diagnostics();
  assert.deepEqual(d.kinds,{water:1,grass:1,sand:1,snow:0});
  assert.equal(d.ripples,2);assert.equal(d.tufts,1);
  // Walking on sand leaves a print every 9 native px, at most 18, each gone after 4.2 s.
  for(let step=1;step<=30;step+=1){contact.begin();contact.update('c',{...base,kind:'sand',foot:{x:100+step*RANCH_GROUND_CONTACT.printStepPx,y:80},now:step*100});contact.end();}
  assert.equal(contact.diagnostics().prints,RANCH_GROUND_CONTACT.printMax);
  contact.begin();contact.update('c',{...base,kind:'sand',foot:{x:100+30*RANCH_GROUND_CONTACT.printStepPx,y:80},now:30*100+RANCH_GROUND_CONTACT.printLifeMs+1});contact.end();
  assert.equal(contact.diagnostics().prints,0);
  // A hop lifts the partner off the water: no rings, and the body is dry.
  contact.begin();assert.equal(contact.update('a',{...base,kind:'water',airborne:true}),false);contact.end();
  assert.equal(contact.diagnostics().ripples,0);
  // A partner that left loses its layers; dispose leaves nothing in the scene.
  contact.begin();contact.update('a',{...base,kind:'water'});contact.end(new Set(['a']));
  assert.equal(contact.diagnostics().partners,1);
  contact.dispose();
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
  assert.match(material.customProgramCacheKey(),/ranch-actor-light-v3$/);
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
