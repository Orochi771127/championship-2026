// Battle contact shadow (2026-11-30): the footprint rule of the ranch and the hunt at the
// arena's 52-degree pitch, replacing a hard ellipse that was flatter than the floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BATTLE_CONTACT_SHADOW,BATTLE_DEPTH_PER_HEIGHT,battleContactEllipse,createBattleContactShadows,drawBattleContactFallback}
  from '../src/championship/presentation/vs5/battleContactShadows.js';
import {ACTOR_FOOTPRINT,actorFootprintRow} from '../src/championship/presentation/grounding/actorFootprint.js';

const root=new URL('../',import.meta.url);
const source=p=>fs.readFileSync(new URL(p,root),'utf8');
const table=JSON.parse(source('src/data/championship/raising-contact-footprints.v1.json'));

test('every arena is drawn from the pitch the shadow assumes',()=>{
  const fields=new URL('assets/production/battle/original-opus-canvas-r1/fields/',root);
  const arenas=fs.readdirSync(fields).filter(name=>/^field_bm\d{2}_01$/.test(name));
  assert.equal(arenas.length,11);
  const pitches=new Set();
  const visit=value=>{if(Array.isArray(value))value.forEach(visit);else if(value&&typeof value==='object')
    for(const [key,v] of Object.entries(value)){if(key==='elevationDegrees')pitches.add(v);visit(v);}};
  for(const arena of arenas)visit(JSON.parse(fs.readFileSync(new URL(`${arena}/canvas.json`,fields),'utf8')));
  assert.deepEqual([...pitches],[BATTLE_CONTACT_SHADOW.elevationDegrees]);
});

test('a standing fighter: the footprint has the depth of a circle on a 52-degree floor',()=>{
  const e=battleContactEllipse({speciesId:'species-999',bodyWidth:120,bodyHeight:150,nativeScale:2});
  const ratio=e.radiusY/e.radiusX;
  assert.ok(Math.abs(ratio-Math.sin(52*Math.PI/180)*ACTOR_FOOTPRINT.depth)<1e-12);
  assert.ok(Math.abs(ratio-.68)<.068,'within 10 % of 0.68; the old ellipse was 0.31');
  assert.equal(e.radiusX,.46*120);
  assert.ok(e.y<0,'centre behind the stand point');
  assert.ok(Math.abs(e.y+(1-BATTLE_CONTACT_SHADOW.front)*e.radiusY)<1e-12);
  const ahead=(e.y+e.radiusY)/(2*e.radiusY);
  assert.ok(ahead>=.25&&ahead<=.35,'three tenths of the depth lies ahead of the nearest foot');
});

test('the footprint is the idle one in every pose and mirrors with the body',()=>{
  const [id,,offset]=table.rows.find(([,seq,o])=>seq===0&&Math.abs(o)>=.08);
  const body={speciesId:id,bodyWidth:100,bodyHeight:120,nativeScale:2};
  assert.ok(Math.abs(battleContactEllipse(body).x-offset*100)<1e-12);
  assert.ok(Math.abs(battleContactEllipse({...body,facing:-1}).x+offset*100)<1e-12);
  assert.deepEqual([...actorFootprintRow(id,0)].length,2);
  // A wide lying body is capped by its height, so it never becomes a slab behind the fighter.
  const lying=battleContactEllipse({speciesId:'species-999',bodyWidth:200,bodyHeight:40,nativeScale:2});
  assert.equal(lying.radiusY,40*BATTLE_DEPTH_PER_HEIGHT);
  // A squat standing body (a chibi as wide as it is tall) keeps the floor's full depth.
  const squat=battleContactEllipse({speciesId:'species-999',bodyWidth:100,bodyHeight:80,nativeScale:2});
  assert.ok(Math.abs(squat.radiusY/squat.radiusX-Math.sin(52*Math.PI/180)*ACTOR_FOOTPRINT.depth)<1e-12);
});

test('a fighter thrown 48 native px up leaves under half the darkness at its feet',()=>{
  const nativeScale=2,body={speciesId:'species-999',bodyWidth:100,bodyHeight:60*nativeScale,nativeScale};
  const peak=e=>BATTLE_CONTACT_SHADOW.opacity*e.alpha+BATTLE_CONTACT_SHADOW.coreOpacity*e.alpha*e.alpha;
  const ground=battleContactEllipse(body),air=battleContactEllipse({...body,lift:48*nativeScale});
  assert.equal(ground.alpha,1);
  assert.ok(air.radiusX<ground.radiusX);
  assert.ok(peak(air)<=peak(ground)/2,`${peak(air)} against ${peak(ground)}`);
  assert.ok(Math.abs(air.y+(1-BATTLE_CONTACT_SHADOW.front)*air.radiusY)<1e-12,'the shadow stays on the floor');
});

function fakePixi(){
  const live={sprites:0,textures:0};
  class Sprite{
    constructor(texture){this.texture=texture;this.anchor={set:()=>{}};this.position={set:(x,y)=>{this.x=x;this.y=y;}};this.parent=null;live.sprites+=1;}
    destroy(){live.sprites-=1;}
  }
  const Texture={from:()=>{live.textures+=1;return {destroy:()=>{live.textures-=1;}};}};
  return {PIXI:{Sprite,Texture},live};
}
function withCanvas(run){
  const before=globalThis.document;
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
  try{return run();}finally{if(before===undefined)delete globalThis.document;else globalThis.document=before;}
}

test('two pooled sprites a fighter, hidden when not placed, nothing left after dispose',()=>withCanvas(()=>{
  const {PIXI,live}=fakePixi(),children=[];
  const parent={addChild:c=>{c.parent=parent;children.push(c);},removeChild:c=>{children.splice(children.indexOf(c),1);c.parent=null;}};
  const shadows=createBattleContactShadows({PIXI,parent});
  const ellipse=battleContactEllipse({speciesId:'species-999',bodyWidth:100,bodyHeight:120,nativeScale:2});
  for(let frame=0;frame<3;frame+=1){
    shadows.begin();
    for(const slot of [0,1,2])assert.equal(shadows.place(slot,{x:100*slot,y:300,ellipse}),true);
    shadows.end();
  }
  assert.equal(live.sprites,6,'two a fighter, reused every frame');assert.equal(children.length,6);
  const shown=shadows.getDiagnostics().shown;
  assert.equal(shown.length,3);
  assert.ok(Math.abs(shown[0].radiusY/shown[0].radiusX-shadows.getDiagnostics().depthRatio)<1e-12);
  const rim=children[0];
  assert.equal(rim.width,ellipse.radiusX*2);assert.equal(rim.height,ellipse.radiusY*2);
  assert.ok(Math.abs(rim.alpha-BATTLE_CONTACT_SHADOW.opacity)<1e-12);
  // The next frame draws one fighter only: the other two go dark, their sprites stay pooled.
  shadows.begin();shadows.place(1,{x:0,y:0,ellipse,alpha:.5});shadows.end();
  assert.deepEqual(children.map(c=>c.visible),[false,false,true,true,false,false]);
  assert.ok(Math.abs(children[2].alpha-BATTLE_CONTACT_SHADOW.opacity*.5)<1e-12,'follows the body alpha');
  assert.equal(live.sprites,6);
  shadows.dispose();shadows.dispose();
  assert.deepEqual(live,{sprites:0,textures:0});assert.equal(children.length,0);
  assert.equal(shadows.place(0,{x:0,y:0,ellipse}),false,'a disposed pool draws nothing');
}));

test('without a canvas the same footprint is drawn as nested ellipses',()=>{
  assert.equal(createBattleContactShadows({PIXI:fakePixi().PIXI,parent:{}}),null);
  assert.equal(withCanvas(()=>createBattleContactShadows({PIXI:{},parent:{}})),null);
  const drawn=[];
  const graphic={ellipse:(x,y,rx,ry)=>{const row={x,y,rx,ry};drawn.push(row);return {fill:style=>{row.alpha=style.alpha;}};}};
  const ellipse=battleContactEllipse({speciesId:'species-999',bodyWidth:100,bodyHeight:120,nativeScale:2});
  drawBattleContactFallback(graphic,200,300,ellipse,1);
  assert.equal(drawn.length,3);
  assert.deepEqual([drawn[0].x,drawn[0].y,drawn[0].rx,drawn[0].ry],[200+ellipse.x,300+ellipse.y,ellipse.radiusX,ellipse.radiusY]);
  assert.ok(Math.abs(drawn.reduce((sum,row)=>sum+row.alpha,0)-BATTLE_CONTACT_SHADOW.opacity)<1e-12);
});

test('the battle field draws the footprint, not the flat ellipse',()=>{
  const field=source('src/championship/presentation/vs5/createBattleFieldPixiPresentation.js');
  assert.doesNotMatch(field,/trim\.width \* scale \* 0\.13/);
  assert.match(field,/battleContactEllipse\(\{speciesId:combatant\.speciesId,facing:mirror,nativeScale,lift,/);
  assert.match(field,/contactShadows\?\.place\(combatant\.slot,\{x:shadowX,y,ellipse,alpha:shadowAlpha\}\)/);
  assert.match(field,/world\.addChild\(productionArtLayer, graphic, fxBack, castShadowLayer, contactShadowLayer, shadowLayer, actorLayer, fxFront\)/,
    'over the ground marks, under the fighters');
  assert.match(field,/contactShadows\?\.dispose\(\);/);
});
