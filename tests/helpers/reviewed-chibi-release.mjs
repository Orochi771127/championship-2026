// Current-action counterpart to the exact retained-detail release fixtures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {reviewedNumericClip,reviewedArenaClip,sampleReviewedClip,createReviewedArenaPlayback} from '../../src/championship/presentation/reviewedCharacterAnimation.js';
import {reviewedReleasePoint} from '../../src/championship/presentation/dataArena/dataArenaReviewedMotion.js';

const root=path.resolve(import.meta.dirname,'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const sha=p=>createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');
const releases={AW02:{melee:3,ranged:3},AW12:{melee:3,ranged:4},AW14:{melee:5,ranged:2},AW32:{melee:2,ranged:1}};

export function assertChibiRelease(entry){
 const code=entry.displayCode,doc=read(entry.path),frames=new Map(doc.frames.map(f=>[f.id,f]));
 assert.equal(entry.artStyle,'chibi-pixel-v1');assert.equal(entry.generalMirror,false,code);
 assert.equal(sha(entry.path),entry.sha256,code+' selected manifest');
 const images=new Map();
 for(const f of frames.values()){
  assert.ok(new RegExp(`^${code.toLowerCase()}-(cp|rd)-`).test(f.id),code+' owns its drawing'); // rd: redrawn 3v3 action (2026-12)
  assert.ok(f.density>0&&f.sourceSize.every(v=>v>0)&&f.origin.every(Number.isFinite),f.id);
  images.set(f.image,f.sha256);
 }
 assert.ok(images.size>0);
 for(const [image,hash] of images)assert.equal(sha(path.join(path.dirname(entry.path),image)),hash,image);
 assert.equal(new Set(doc.frames.map(f=>f.density)).size,1,code+' one world scale');

 // Compare timing to native data, independently of either art set's drawing IDs.
 const config=read('src/data/championship/public-character-catalog.v1.json').characters.find(c=>c.speciesId===entry.speciesId);
 const native=read(config.runtimePath);let callers=0,events=0;
 for(const side of ['main','sub'])for(const source of native.sides[side].animations){
  const clip=reviewedNumericClip(doc,side,source.id)?.clip;assert.ok(clip,`${code} ${side}:${source.id}`);
  assert.deepEqual(clip.frames.map(f=>Math.round(f.durationMs*60/1000)),source.frames.map(f=>f.ticks),clip.id);
  assert.equal(clip.loop===true,source.playbackMode===2,clip.id);
  let time=0;
  for(const [i,f] of clip.frames.entries()){
   assert.ok(frames.has(f.assetId),f.assetId);
   assert.equal(sampleReviewedClip(clip,time).frameIndex,i,clip.id);
   assert.equal(sampleReviewedClip(clip,time+f.durationMs-1e-5).frameIndex,i,clip.id);
   time+=f.durationMs;events++;
  }
  callers++;
 }
 assert.equal(callers,53);assert.equal(events,83);

 for(const [i,direction] of ['R','DR','D','DL','L','UL','U','UR'].entries()){
  const angle=i*Math.PI/4,vx=Math.cos(angle),vy=Math.sin(angle);
  for(const [moveType,action] of [['MELEE','melee'],['BOLT','ranged']]){
   const index=releases[code][action],clip=reviewedArenaClip(doc,action,direction);
   assert.ok(clip,code+' '+direction+' '+action);assert.equal(clip.release.frameIndex,index,clip.id);
   const p=createReviewedArenaPlayback(doc),state={hp:100,sourceCastId:17};
   p.observe({type:'CAST',actionId:17,t:0,angle,moveType});
   assert.equal(p.sample({...state,time:.3}).frameIndex,index-1,clip.id+' windup');
   p.observe({type:'CAST_RELEASE',actionId:17,t:.4,angle,moveType});
   const release=p.sample({...state,time:.4});
   assert.equal(release.direction,direction);assert.equal(release.phase,'RELEASE');
   assert.equal(release.frameIndex,index);assert.equal(release.assetId,clip.frames[index].assetId);
   // Chibi clips bind the release event, while the existing scene supplies its chest socket when no point was authored.
   const socket=reviewedReleasePoint({x:0,y:0,angle,roleHeight:100,release:release.release});
   assert.ok(Number.isFinite(socket.x)&&Number.isFinite(socket.y));
   assert.ok(socket.y<0,clip.id+' releases above its feet');
   assert.ok(frames.has(p.sample({...state,time:.7}).assetId),clip.id+' recovery');
  }
  const p=createReviewedArenaPlayback(doc);
  assert.equal(p.sample({time:0,hp:100,vx,vy}).direction,direction);
  for(const state of [{time:1,hp:100,vx:0,vy:0},{time:2,hp:100,vx,vy,hit:true},{time:3,hp:0,vx,vy}])
   assert.ok(frames.has(p.sample(state).assetId),code+' '+direction+' state');
  const faint=reviewedArenaClip(doc,'faint',direction);assert.equal(faint.loop,false);
  const held=p.sample({time:20,hp:0,vx,vy});
  assert.equal(held.phase,'KO_SOURCE_HOLD');assert.equal(held.assetId,faint.frames.at(-1).assetId);
 }
 const victory=createReviewedArenaPlayback(doc).sample({time:0,hp:100,victory:true,vx:0,vy:0});
 assert.ok(frames.has(victory.assetId),code+' victory');
}
