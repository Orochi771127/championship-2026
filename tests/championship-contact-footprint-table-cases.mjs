// The contact-footprint table and the one rule every scene reads it through
// (grounding/actorFootprint.js). The table is measured from the artwork, so it must be
// rebuilt when a character set is added or replaced: the chibi-pixel sets of 2026-11-27/29
// left most rows pointing at the old artwork's feet until 2026-11-30.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {ACTOR_FOOTPRINT,actorFootprintEllipse,actorFootprintRow} from '../src/championship/presentation/grounding/actorFootprint.js';
import {getRaisingFootprintShadow,RAISING_FOOTPRINT} from '../src/championship/presentation/intRh2/raisingFootprintShadow.js';
import {huntActorFootprint,HUNT_FOOTPRINT_FRONT} from '../src/championship/presentation/vs2/huntThree/actorFootprint.mjs';
import {footprintSourceDigest} from '../scripts/qa/footprint/selection-digest.mjs';
import {FOOTPRINT_SEQUENCES} from '../scripts/qa/footprint/emit_frames.mjs';

const json=p=>JSON.parse(fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const source=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const table=json('src/data/championship/raising-contact-footprints.v1.json');

test('the table was measured from the artwork that is live now',()=>{
  const live=footprintSourceDigest(json('src/data/championship/reviewed-animation-selection.v1.json'),
    json('src/data/championship/public-character-catalog.v1.json'));
  assert.deepEqual(table.measuredFrom,live,
    'A character set was added or replaced, so the contact shadows point at the old drawing\'s feet. '
    +'Run `npm run art:footprints:build`, then refresh the table hash in WEB_BUILD_INPUTS and PUBLIC_RUNTIME_ALLOWLIST.');
  assert.deepEqual(table.sequences,[...FOOTPRINT_SEQUENCES]);
  assert.deepEqual([...ACTOR_FOOTPRINT.sequences],table.sequences);
});

test('a sequence that was never measured stands on the idle footprint',()=>{
  const idle=table.rows.find(([id,seq,offset])=>seq===0&&Math.abs(offset)>=.08);
  assert.ok(idle,'the table has an off-centre idle row');
  const [id,,offset,lower]=idle;
  assert.deepEqual([...actorFootprintRow(id,0)],[offset,lower]);
  assert.deepEqual([...actorFootprintRow(id,57)],[offset,lower],'an attack pose uses the idle row');
  assert.deepEqual([...actorFootprintRow(id,undefined)],[offset,lower],'so does a frame without a sequence');
  // A measured sequence with no row measured as the default; it must not borrow the idle row.
  const rowKeys=new Set(table.rows.map(([s,q])=>`${s}:${q}`));
  const centred=table.rows.map(([s])=>s).find(s=>rowKeys.has(`${s}:0`)&&table.sequences.some(q=>!rowKeys.has(`${s}:${q}`)));
  if(centred){
    const missing=table.sequences.find(q=>!rowKeys.has(`${centred}:${q}`));
    assert.deepEqual(actorFootprintRow(centred,missing),table.default);
  }
  assert.deepEqual(actorFootprintRow('species-999',57),table.default,'an unknown species uses the default');
});

test('ranch, hunt and battle read one rule at their own pitch',()=>{
  const bounds={left:-10,right:10,top:-30,bottom:0};
  const at=degrees=>actorFootprintEllipse({speciesId:'species-999',sequenceId:0,...bounds,depthRatio:Math.sin(degrees*Math.PI/180)*ACTOR_FOOTPRINT.depth});
  const ranch=at(40),battle=at(52);
  assert.ok(Math.abs(ranch.radiusY/ranch.radiusX-Math.sin(40*Math.PI/180)*.86)<1e-12);
  assert.ok(Math.abs(battle.radiusY/battle.radiusX-Math.sin(52*Math.PI/180)*.86)<1e-12,'a 52-degree floor is deeper: about 0.68');
  assert.ok(battle.radiusY>ranch.radiusY);
  // The ranch wrapper is this rule in native pixels at 40 degrees.
  const viaRanch=getRaisingFootprintShadow('species-999',0,{x:-10,y:-30,width:20,height:30});
  assert.deepEqual(viaRanch,{x:ranch.x,y:ranch.y,radiusX:ranch.radiusX,radiusY:ranch.radiusY,alpha:ranch.alpha});
  assert.equal(RAISING_FOOTPRINT.ratio,Math.sin(40*Math.PI/180)*ACTOR_FOOTPRINT.depth);
  // The hunt wrapper is this rule in world units (2 per native pixel) with 60 % ahead of the feet.
  const s=Math.sin(52*Math.PI/180),quad=[[-20,-60],[-20,0],[20,0],[20,-60]];
  const viaHunt=huntActorFootprint({speciesId:'species-999',sequenceId:0,quad,elevationSin:s});
  const direct=actorFootprintEllipse({speciesId:'species-999',sequenceId:0,left:-20,right:20,top:-60,bottom:0,
    depthRatio:s*ACTOR_FOOTPRINT.depth,front:HUNT_FOOTPRINT_FRONT,unitsPerNative:2});
  assert.deepEqual(viaHunt,direct);
  assert.equal(viaHunt.bodyWidth,40);
});

test('a lifted body keeps a smaller, lighter shadow on the ground; a mirrored one mirrors it',()=>{
  const off=table.rows.find(([,seq,offset])=>seq===0&&Math.abs(offset)>=.08),[id,,offset]=off;
  const base={speciesId:id,sequenceId:0,left:-10,right:10,top:-30,bottom:0,depthRatio:.5};
  const ground=actorFootprintEllipse(base),lifted=actorFootprintEllipse({...base,lift:30});
  assert.equal(ground.alpha,1);assert.equal(lifted.alpha,.5);
  assert.ok(Math.abs(lifted.radiusX-ground.radiusX/2)<1e-12);
  assert.ok(Math.abs(lifted.y+(1-ACTOR_FOOTPRINT.front)*lifted.radiusY)<1e-12,'anchored to the ground, not the body');
  assert.ok(Math.abs(ground.x-offset*20)<1e-12);
  assert.ok(Math.abs(actorFootprintEllipse({...base,facing:-1}).x+offset*20)<1e-12);
  assert.equal(actorFootprintEllipse({...base,right:-10}),null);
  assert.equal(actorFootprintEllipse({...base,depthRatio:0}),null);
});

test('no scene keeps a private copy of the rule',()=>{
  for(const file of ['src/championship/presentation/intRh2/raisingFootprintShadow.js','src/championship/presentation/vs2/huntThree/actorFootprint.mjs']){
    const text=source(file);
    assert.match(text,/grounding\/actorFootprint\.js/);
    assert.doesNotMatch(text,/raising-contact-footprints/,file+' reads the table through the shared module');
  }
});
