// The arena's light on battle fighters (2026-11-30): a cast shadow along the arenas' shared
// sun, a slight floor-colour tint, and breathing about the feet.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Container, Sprite, Texture} from 'pixi.js';
import {BATTLE_SUN,BATTLE_AMBIENT,BATTLE_ARENA_FIELDS,BATTLE_CAST_SHADOW,battleArenaTint,battleArenaBrightness,
  battleCastTransform,battleIdleBreath,createBattleCastShadows} from '../src/championship/presentation/vs5/battleArenaLight.js';

const root=new URL('../',import.meta.url);
const source=p=>fs.readFileSync(new URL(p,root),'utf8');

test('the sun is the one the arena canvases were rendered with',()=>{
  const lib=source('scripts/battle-canvas/canvaslib.py');
  const [,sx,sy]=lib.match(/SHADOW_PER_UNIT = \(([\d.]+), ([\d.]+)\)/);
  const lift=Math.cos(52*Math.PI/180)*16*4;
  assert.match(lib,/LIFT = COS_E \* UNIT \* SCALE/);assert.match(lib,/SCALE = 4\b/);
  assert.ok(Math.abs(BATTLE_SUN.x-Number(sx)/lift)<2e-3);
  assert.ok(Math.abs(BATTLE_SUN.y-Number(sy)/lift)<2e-3);
  const live=JSON.parse(source('assets/production/public-runtime/metadata/battle-original.v1.json'));
  assert.deepEqual([...BATTLE_ARENA_FIELDS].sort(),live.fields.map(f=>f.fieldId).sort(),'every live arena has a floor colour');
});

test('Pixi lays an upright frame on the floor along the sun',()=>{
  const t=battleCastTransform(),holder=new Container();
  holder.scale.set(t.scaleX,t.scaleY);holder.skew.set(t.skewX,t.skewY);holder.updateLocalTransform();
  const m=holder.localTransform,at=(x,y)=>[m.a*x+m.c*y,m.b*x+m.d*y];
  const [hx,hy]=at(0,-100);
  assert.ok(Math.abs(hx-100*BATTLE_SUN.x)<1e-9&&Math.abs(hy-100*BATTLE_SUN.y)<1e-9,'the head lands right and below the feet');
  assert.deepEqual(at(10,0).map(v=>Math.round(v*1e9)/1e9),[10,0],'the feet line stays where it is');
  assert.ok(hy>0,'the shadow falls toward the viewer, as painted');
});

test('the ambient tint shifts colour 10 % at most and keeps fighters bright',()=>{
  for(const field of BATTLE_ARENA_FIELDS){
    const tint=battleArenaTint(field),c=[tint>>16&255,tint>>8&255,tint&255];
    const top=Math.max(...c),bottom=Math.min(...c);
    assert.ok(top>=Math.round(255*BATTLE_AMBIENT.minBrightness)-1&&top<=255,`${field} brightness`);
    assert.ok((top-bottom)/top<=BATTLE_AMBIENT.share+.005,`${field} colour shift ${(top-bottom)/top}`);
  }
  assert.equal(battleArenaTint('field_bm99_01'),0xffffff);assert.equal(battleArenaTint(undefined),0xffffff);
  assert.equal(battleArenaBrightness(1),1);assert.equal(battleArenaBrightness(0),.9);
  const snow=battleArenaTint('field_bm05_01'),lava=battleArenaTint('field_bm03_01');
  assert.ok((snow>>16&255)>(lava>>16&255),'the snow field is brighter than the volcano');
});

test('a standing fighter breathes about its feet, gently',()=>{
  const samples=Array.from({length:33},(_,i)=>battleIdleBreath(i*50));
  assert.ok(Math.max(...samples.map(s=>s.y))<=1.014+1e-12&&Math.min(...samples.map(s=>s.y))>=.986-1e-12);
  assert.ok(samples.every(s=>Math.abs((s.x-1)/(s.y-1||1))<=.51),'narrower as it grows taller');
  assert.deepEqual(battleIdleBreath(1600),battleIdleBreath(0));
  assert.notDeepEqual(battleIdleBreath(400,0),battleIdleBreath(400,1.9),'slots breathe out of step');
});

test('one pooled cast shadow a fighter copies the drawn frame and goes on dispose',()=>{
  const parent=new Container();
  const shadows=createBattleCastShadows({PIXI:{Sprite,Container},parent});
  const body=new Sprite(Texture.WHITE);body.anchor.set(.5,1);body.scale.set(-2,3);body.position.set(110,280);body.rotation=.1;body.alpha=.5;
  for(let frame=0;frame<3;frame+=1){shadows.begin();shadows.place(0,{x:100,y:300,sprite:body});shadows.place(1,{x:300,y:300,sprite:body});shadows.end();}
  assert.equal(parent.children.length,2);
  const [holder]=parent.children,[copy]=holder.children;
  assert.deepEqual([holder.x,holder.y],[100,300]);
  assert.deepEqual([copy.x,copy.y],[10,-20],'drawn where the body is, relative to its stand');
  assert.deepEqual([copy.scale.x,copy.scale.y,copy.anchor.y,copy.rotation],[-2,3,1,.1]);
  assert.equal(copy.texture,Texture.WHITE);assert.equal(copy.tint,BATTLE_CAST_SHADOW.colour);
  assert.ok(Math.abs(holder.alpha-BATTLE_CAST_SHADOW.opacity*.5)<1e-12,'follows the body alpha');
  shadows.begin();shadows.place(1,{x:0,y:0,sprite:body});shadows.end();
  assert.deepEqual(parent.children.map(c=>c.visible),[false,true]);
  assert.equal(shadows.place(2,{x:0,y:0,sprite:{}}),false,'no frame, no shadow');
  shadows.dispose();shadows.dispose();
  assert.equal(parent.children.length,0);assert.equal(copy.destroyed,true);
  assert.equal(Texture.WHITE.destroyed,false,'the fighter keeps its texture');
  assert.equal(createBattleCastShadows({PIXI:{},parent}),null);
});

test('the battle field casts, tints and breathes in the dynamic presentation only',()=>{
  const field=source('src/championship/presentation/vs5/createBattleFieldPixiPresentation.js');
  assert.match(field,/const castShadows = fxLayer \? createBattleCastShadows\(/);
  assert.match(field,/const arenaTint = fxLayer \? battleArenaTint\(fieldArt\?\.field\?\.fieldId\) : 0xffffff;/);
  assert.match(field,/if \(arenaTint !== 0xffffff\) sprite\.tint = multiplyTint\(sprite\.tint, arenaTint\);/);
  assert.match(field,/castShadows\?\.place\(combatant\.slot,\{x:shadowX,y,sprite\}\)/);
  assert.match(field,/const standingStill = fxLayer && !reducedMotion && !combatant\.down/);
  assert.match(field,/sprite\.position\.set\(x - center \* scale \* mirror \* squashX/,'breathing keeps the feet in place');
  assert.match(field,/world\.addChild\(productionArtLayer, graphic, fxBack, castShadowLayer, contactShadowLayer, shadowLayer, actorLayer, fxFront\)/);
  assert.match(field,/castShadows\?\.dispose\(\);/);
});
