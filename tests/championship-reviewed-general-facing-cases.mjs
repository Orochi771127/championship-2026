// General-mode facing of the reviewed character art (in-game re-review 2026-10-29).
// The ranch draws a General frame as stored while a partner moves left and
// mirrored while it moves right, so every General frame must face left once
// selection generalMirror / generalMirrorFrames are applied.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {reviewedNumericClip} from '../src/championship/presentation/reviewedCharacterAnimation.js';
import {attachReviewedCharacterAnimation} from '../src/championship/presentation/reviewedCharacterLoader.js';
import {loadReviewedDomFrames,reviewedSelectionSource} from '../src/championship/presentation/reviewedSelection.js';
const root=path.resolve(import.meta.dirname,'..');
const selection=JSON.parse(fs.readFileSync(path.join(root,'src/data/championship/reviewed-animation-selection.v1.json'),'utf8'));
const read=code=>JSON.parse(fs.readFileSync(path.join(root,(e=>e.authoringPath??e.path)(selection.characters.find(c=>c.displayCode===code))),'utf8'));
// GR/MA/AW/UL play the chibi-pixel set; the high-detail set they replaced (with its mirror policy) is kept
// under `detail` for the cut-in, story stage and brag card, which read it through the DOM path only.
const detailOf=code=>reviewedSelectionSource(selection.characters.find(c=>c.displayCode===code),true);
const legacyRows=selection.characters.map(row=>({...row,...row.detail}));
const readDetail=code=>{const row=legacyRows.find(c=>c.displayCode===code);return JSON.parse(fs.readFileSync(path.join(root,row.authoringPath??row.path),'utf8'));};
function dimensions(bytes){
 if(bytes.subarray(1,4).toString()==='PNG')return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
 let offset=12;
 while(offset+8<bytes.length){const kind=bytes.toString('ascii',offset,offset+4),length=bytes.readUInt32LE(offset+4),p=offset+8;
  if(kind==='VP8X')return [1+bytes.readUIntLE(p+4,3),1+bytes.readUIntLE(p+7,3)];
  if(kind==='VP8L'){const bits=bytes.readUInt32LE(p+1);return [(bits&16383)+1,((bits>>>14)&16383)+1];}
  offset=p+length+(length%2);
 }
 throw Error('UNKNOWN_IMAGE_DIMENSIONS');
}
function mockPixi(){
 const cached=new Map(),loads=[],unloads=[];
 class Rectangle{constructor(x,y,width,height){Object.assign(this,{x,y,width,height});}}
 class Texture{constructor(options){Object.assign(this,options);}destroy(){this.destroyed=true;}}
 return {PIXI:{Rectangle,Texture,Assets:{async load(url){loads.push(url);const file=path.join(root,new URL(url).pathname);const [pixelWidth,pixelHeight]=dimensions(fs.readFileSync(file));
  const texture={source:{pixelWidth,pixelHeight,resolution:1}};cached.set(url,texture);return texture;},
  async unload(url){unloads.push(url);cached.get(url).source.destroyed=true;cached.delete(url);}}},loads,unloads};
}
const fileFetch=async url=>{const bytes=fs.readFileSync(path.join(root,new URL(url).pathname));return {ok:true,text:async()=>bytes.toString(),arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
function baseline(){let disposals=0;return {get disposals(){return disposals;},runtime:{sides:{main:{animations:[{id:0,frames:[{ticks:60}]}]},sub:{animations:[]}}},
 getDiagnostics:()=>({}),async dispose(){disposals++;},createActor(){return {sprite:{texture:{},anchor:{set(x,y){this.x=x;this.y=y;}}},controller:{setAnimation(){},getSnapshot:()=>null},nativeFramePresenter:{apply:()=>({fallback:true})}};}};}

test('generalMirrorFrames: retained detail mirrors its exceptional DOM frames; chibi Pixi and Arena use their own policy',async()=>{
 // In-game re-review 2026-10-29: these frames face the other way from the rest of their set.
 // Clip-by-clip re-check the same day: GR38 blink/exhale (MA_02/03) added; BD_06/07 and MB_10 already
 // faced like their clips; MA50/MA63 sleep cells were right as stored; MA53 pleased cells 12-13 added.
 assert.deepEqual(Object.fromEntries(legacyRows.filter(c=>c.generalMirrorFrames?.length).map(c=>[c.displayCode,c.generalMirrorFrames.length])),
  {GR05:2,GR38:8,MA03:1,MA20:2,MA43:1,MA53:2,MA54:1,MA64:4});
 assert.deepEqual(['GR05','GR38'].map(code=>detailOf(code).generalMirrorFrames.length),[2,8]);
 for(const entry of legacyRows.filter(c=>c.generalMirrorFrames?.length)){const d=readDetail(entry.displayCode);
  const frames=Array.isArray(d.frames)?Object.fromEntries(d.frames.map(f=>[f.id,f])):d.frames;
  for(const id of entry.generalMirrorFrames)assert.ok(frames[id],entry.displayCode+' '+id);}
 // [code, Main sequence whose first frame is listed, Main sequence whose first frame is not]
 for(const [code,listed,plain] of [['MA64',3,2],['MA20',15,2]]){
  const entry=selection.characters.find(c=>c.displayCode===code),d=read(code),frames=Object.fromEntries(d.frames.map(f=>[f.id,f]));
  assert.equal(entry.generalMirror,false,code);assert.deepEqual(entry.generalMirrorFrames??[],[],code);
  const mock=mockPixi(),bundle=await attachReviewedCharacterAnimation({bundle:baseline(),PIXI:mock.PIXI,speciesId:entry.speciesId,usage:'general',
   baseUrl:'http://127.0.0.1:8768/championship.html',fetchImpl:fileFetch});
  const actor=bundle.createActor({animation:0});
  for(const [seq,own] of [[listed,true],[plain,false]]){
   const s=actor.controller.setAnimation(seq),f=frames[s.assetId],off=(s.offset??[0,0])[0];
   assert.ok(f,code+' plays its selected chibi frame');
   assert.equal(actor.sprite.texture.rotate,undefined,code+' seq'+seq);
   assert.equal(actor.sprite.anchor.x,(f.origin[0]-off)/f.sourceSize[0],code+' seq'+seq);
  }
  await bundle.dispose();
  const arena=await attachReviewedCharacterAnimation({bundle:baseline(),PIXI:mockPixi().PIXI,speciesId:entry.speciesId,usage:'arena',
   baseUrl:'http://127.0.0.1:8768/championship.html',fetchImpl:fileFetch});
  assert.equal(arena.createActor({animation:0}).sprite.texture.rotate,undefined,code+' arena');await arena.dispose();
 }
 for(const [code,listed,plain] of [['GR05',7,2],['MA64',3,2],['MA20',15,2]]){
  const entry=detailOf(code),pub=JSON.parse(fs.readFileSync(path.join(root,entry.path),'utf8'));
  const dom=await loadReviewedDomFrames(entry.speciesId,{href:'http://127.0.0.1:8768/championship.html',fetchImpl:fileFetch,sequences:[listed,plain],detail:true});
  assert.equal(dom.facesRight,entry.generalMirror===true,code+' detail set facing');
  for(const [seq,frames] of dom.sequences)for(const [i,frame] of frames.entries()){
   const step=reviewedNumericClip(readDetail(code),'main',seq).clip.frames[i],f=pub.frames.find(x=>x.id===step.assetId),t=f.trim??[0,0,...f.sourceSize];
   const mirror=entry.generalMirrorFrames.includes(step.assetId);assert.equal(frame.mirror,mirror,step.assetId);
   assert.equal(frame.place[0],(mirror?f.origin[0]-t[0]-f.frame[2]:t[0]-f.origin[0])+(step.offset??[0,0])[0],step.assetId);
  }
  assert.ok(dom.sequences.get(listed).some(f=>f.mirror)&&dom.sequences.get(plain).every(f=>!f.mirror),code);
 }
});

test('every General set walks forward: sets drawn facing right carry generalMirror (2026-11-12 moonwalk fix)',()=>{
 // Their walk drawings face right (face on the right of the head, hair/flower/pompom on the left), so without
 // generalMirror the ranch drew them backwards: moving right while the face pointed left.
 // These high-detail sets keep their original right-facing policy; current chibi sets are drawn facing left.
 for(const code of ['GR26','GR28','GR29','MA57','MA64','AW16','AW18','AW43'])assert.equal(detailOf(code).generalMirror,true,code+' detail');
 for(const entry of selection.characters.filter(c=>c.artStyle==='chibi-pixel-v1'))assert.equal(entry.generalMirror,false,entry.displayCode);
 // AW19's walk is drawn facing left, so it must not be mirrored.
 assert.equal(selection.characters.find(c=>c.displayCode==='AW19')?.generalMirror,false,'AW19');
});

test('partial two-set deliveries keep the native body for the mode they lack; UL05, UL06 and UL07 are now complete',async()=>{
 for(const code of ['UL05','UL06','UL07']){
  const entry=selection.characters.find(c=>c.displayCode===code);assert.ok(entry,code);
  const d=JSON.parse(fs.readFileSync(path.join(root,entry.path),'utf8'));
  assert.ok(d.clips.some(c=>c.mode==='arena'),code+' has Arena clips');assert.ok(d.clips.some(c=>c.mode!=='arena'),code+' has General clips');
 }
 for(const entry of selection.characters.filter(c=>/two-set-20261112/.test(c.path))){
  const d=JSON.parse(fs.readFileSync(path.join(root,entry.path),'utf8'));
  const has={arena:d.clips.some(c=>c.mode==='arena'),general:d.clips.some(c=>c.mode!=='arena')};
  for(const usage of ['general','arena']){
   if(has[usage])continue;
   const base=baseline();
   const got=await attachReviewedCharacterAnimation({bundle:base,PIXI:mockPixi().PIXI,speciesId:entry.speciesId,usage,
    baseUrl:'http://127.0.0.1:8768/championship.html',fetchImpl:fileFetch});
   assert.equal(got,base,entry.displayCode+' '+usage+' falls back to the native bundle');
  }
 }
});

test('every Data Arena heading plays its own drawings (AW49 headings once collapsed onto the Down pictures)',()=>{
 for(const entry of selection.characters.filter(c=>/two-set-20261112/.test(c.path))){
  const d=JSON.parse(fs.readFileSync(path.join(root,entry.path),'utf8'));
  const walks=d.clips.filter(c=>c.mode==='arena'&&c.action==='move');
  if(walks.length<5)continue;
  const seqs=new Set(walks.map(c=>c.frames.map(f=>f.assetId).join(',')));
  assert.ok(seqs.size>1,entry.displayCode+' arena walk headings are distinct');
 }
 const aw49=selection.characters.find(c=>c.displayCode==='AW49');
 const d=JSON.parse(fs.readFileSync(path.join(root,aw49.path),'utf8'));
 const w=Object.fromEntries(d.clips.filter(c=>c.mode==='arena'&&c.action==='move').map(c=>[c.direction,c.frames.map(f=>f.assetId).join(',')]));
 assert.notEqual(w.R,w.D,'AW49 Right walk is not the Down walk');
 assert.ok(d.clips.some(c=>c.mode==='arena'&&c.action==='faint'),'AW49 faint is present');
});
