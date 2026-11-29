// Shade under props for ranch and hunt partners (batch 3 of the 2026-11-30 grounding plan):
// the scenery is drawn once from the sun into a depth image; a partner whose feet lie behind
// something toward the sun darkens, eased in and out.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {SUN_SHADE,sunShadeAt,easeShade,createSunShade} from '../src/championship/presentation/grounding/sunShade.js';

const source=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('a point is shaded where the stored depth lies nearer the sun than it does',()=>{
  const size=4,grid=new Uint8Array(size*size);           // 0 = nothing drawn = farthest
  // A prop occupies the upper-left texels at depth 0.3 (red = 255 x 0.7).
  for(const [x,y] of [[0,0],[1,0],[0,1],[1,1]])grid[y*size+x]=Math.round(255*0.7);
  assert.equal(sunShadeAt(grid,size,0,0,0.8,0.01),1,'every neighbour is the prop');
  assert.equal(sunShadeAt(grid,size,3,3,0.8,0.01),0,'open ground');
  const edge=sunShadeAt(grid,size,2,2,0.8,0.01);
  assert.ok(edge>0&&edge<1,'a soft edge where the 3 x 3 look-up straddles the prop');
  assert.equal(sunShadeAt(grid,size,0,0,0.305,0.01),0,'the prop\'s own top is not in its own shade');
});

test('the darkening eases over 150 ms',()=>{
  assert.equal(easeShade(0,1,SUN_SHADE.easeMs),1);
  assert.equal(easeShade(0,1,SUN_SHADE.easeMs/2),.5);
  assert.equal(easeShade(.4,0,0),.4);assert.equal(easeShade(.4,0,-5),.4);
  assert.equal(SUN_SHADE.darken,.25);
});

function fakeRenderer(fill){
  const log=[];
  const state={target:null,clear:new THREE.Color(0x123456),alpha:.5,scissor:true};
  return {log,state,shadowMap:{autoUpdate:true},
    getRenderTarget:()=>state.target,setRenderTarget:t=>{state.target=t;log.push(['target',t?'rt':null]);},
    getClearColor:c=>c.copy(state.clear),getClearAlpha:()=>state.alpha,
    setClearColor:(c,a)=>{state.clear=new THREE.Color(c);state.alpha=a;},
    getScissorTest:()=>state.scissor,setScissorTest:v=>{state.scissor=v;log.push(['scissor',v]);},
    clear:()=>log.push(['clear']),
    render:(scene,camera)=>log.push(['render',scene.overrideMaterial?.type,camera.layers.mask,state.scissor]),
    readRenderTargetPixels:(t,x,y,w,h,buffer)=>fill(buffer,w,h)};
}

test('one offscreen render of the scenery; every renderer and scene setting comes back',()=>{
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x336699);
  const ground=new THREE.Mesh(new THREE.BoxGeometry(20,0.2,20));scene.add(ground);
  const partner=new THREE.Mesh(new THREE.PlaneGeometry(1,1));scene.add(partner);
  const size=8,renderer=fakeRenderer((buffer,w,h)=>{for(let i=0;i<w*h;i+=1)buffer[i*4]=200;});
  const shade=createSunShade({THREE,renderer,scene,objects:[ground],toSun:{x:-15,y:35,z:8},size});
  assert.equal(shade.ready,false);assert.equal(shade.shadeAt({x:0,y:0,z:0}),0,'nothing before it is built');
  assert.equal(shade.build(),true);assert.equal(shade.build(),false,'built once');
  const renders=renderer.log.filter(e=>e[0]==='render');
  assert.equal(renders.length,1);
  assert.deepEqual(renders[0],['render','MeshDepthMaterial',1<<SUN_SHADE.layer,false],'depth only, scenery layer, no scissor');
  assert.ok(ground.layers.isEnabled(SUN_SHADE.layer));assert.equal(partner.layers.isEnabled(SUN_SHADE.layer),false,'partners never cast here');
  assert.equal(renderer.state.target,null);assert.equal(renderer.state.scissor,true);
  assert.equal(renderer.state.clear.getHex(),0x123456);assert.equal(renderer.state.alpha,.5);
  assert.equal(renderer.shadowMap.autoUpdate,true);
  assert.equal(scene.overrideMaterial,null);assert.equal(scene.background.getHex(),0x336699);
  assert.equal(shade.ready,true);assert.equal(shade.diagnostics().size,size);
  // Every stored texel is nearer the sun (depth 0.22) than a point at the far end of the box.
  assert.ok(shade.shadeAt({x:10,y:-0.1,z:10})>0||shade.shadeAt({x:-10,y:-0.1,z:-10})>0);
  shade.dispose();assert.equal(shade.ready,false);assert.equal(shade.shadeAt({x:0,y:0,z:0}),0);
});

test('a failed read still restores the renderer',()=>{
  const scene=new THREE.Scene(),ground=new THREE.Mesh(new THREE.BoxGeometry(4,1,4));scene.add(ground);
  const renderer=fakeRenderer(()=>{throw new Error('lost context');});
  const shade=createSunShade({THREE,renderer,scene,objects:[ground],toSun:{x:0,y:1,z:0},size:4});
  assert.throws(()=>shade.build(),/lost context/);
  assert.equal(renderer.state.target,null);assert.equal(renderer.state.scissor,true);assert.equal(scene.overrideMaterial,null);
});

test('ranch and hunt partners read the shade at their feet',()=>{
  const ranch=source('src/championship/presentation/ranchThreeScene.js');
  assert.match(ranch,/if\(castEnabled&&!sunShadeTried\)buildSunShade\(\);/,'only where shadows are drawn');
  assert.match(ranch,/item\.lightState\.uRanchShade\.value=item\.shade\*SUN_SHADE\.darken;/);
  assert.match(ranch,/sunShade\?\.dispose\(\);/);
  const light=source('src/championship/presentation/ranchActorLight.js');
  assert.match(light,/diffuseColor\.rgb \*= 1\.0 - uRanchShade;/);
  const hunt=source('src/championship/presentation/vs2/huntThree/createHuntThreeMap.mjs');
  assert.match(hunt,/if\(authored\)sunShade=createSunShade\(/,'authored maps only: they cast live shadows');
  assert.match(hunt,/actor\.material\.userData\.hmShade\.value=actor\.userData\.shade\*SUN_SHADE\.darken;/);
  assert.match(hunt,/cleanup\('sun shade',\(\)=>sunShade\?\.dispose\(\)\);/);
  assert.match(source('src/championship/presentation/vs2/huntThree/actorLight.mjs'),/diffuseColor\.rgb \*= 1\.0 - hmActorShade;/);
});
