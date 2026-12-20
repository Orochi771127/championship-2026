import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campaignMechanic } from '../src/championship/contracts/productCampaign.js';
import { bossArtPacks, bossArtSources } from '../src/championship/presentation/dataArena/dataArenaBossArt.js';
import { preloadPbMoveParts, missingPbMoveParts } from '../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js';
import { bossContains, bossWarning, court } from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import { drawBossFloor, bossSound } from '../src/championship/presentation/dataArena/dataArenaBossView.js';
import { oathShield, shieldFront, whiteout } from '../src/championship/presentation/dataArena/dataArenaBossOath.js';
import { conquestPose } from '../src/championship/presentation/dataArena/dataArenaBossConquest.js';
import { createUltimate } from '../src/championship/presentation/dataArena/dataArenaBossUltimate.js';

test('the loading barrier decodes both Journey sheets before the first move, including a change of court', async t => {
  const before = { Image:globalThis.Image, document:globalThis.document, fetch:globalThis.fetch };
  t.after(async () => {
    await preloadPbMoveParts([]);
    for (const [key,value] of Object.entries(before)) {
      if (value===undefined) delete globalThis[key];
      else globalThis[key]=value;
    }
  });
  const requests=[];
  globalThis.document={baseURI:new URL('../',import.meta.url).href};
  globalThis.fetch=async url=>({ok:true,json:()=>JSON.parse(readFileSync(url))});
  globalThis.Image=class {
    async decode() {
      const url=new URL(this.src);
      assert.equal(readFileSync(url).toString('ascii',8,12),'WEBP');
      requests.push(url.pathname.split('/').at(-1));
    }
  };
  for(const [i,pack] of ['boss-grove','boss-tide','boss-caldera','boss-oath','boss-grove'].entries()) {
    const {field}=campaignMechanic(i%4+1,6);
    const ids=bossArtSources(field);
    assert.deepEqual(bossArtPacks(field),[pack,'boss-common']);
    assert.ok(missingPbMoveParts(ids).includes(pack));
    const loaded=await preloadPbMoveParts(ids);
    assert.ok(loaded.includes(pack) && loaded.includes('boss-common'));
    assert.deepEqual(missingPbMoveParts(ids),[]);
    const count=requests.length;
    await preloadPbMoveParts(ids);
    assert.equal(requests.length,count);
  }
  assert.equal(requests.filter(name=>name==='boss-common.webp').length,1);
});

test('Journey atlases retain the original grove and contain distinct addressable six-cel clips',()=>{
  for(const name of ['grove','tide','caldera','common']) {
    const root=new URL('../assets/production/data-arena/pb-pixel-parts/boss-'+name,import.meta.url);
    const png=readFileSync(new URL(root.href+'.png'));
    const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
    assert.ok(width<=2048 && height<=2048);
    const {clips,frames}=JSON.parse(readFileSync(new URL(root.href+'.json')));
    const required=name==='common'?['ward0','ward1','ward2']:['bed0','bed1','bed2','edge','wall0','wall1','shard'];
    for(const key of required) {
      assert.equal(clips[key].length,6);
      if(key.startsWith('bed') || key==='edge') for(const id of clips[key]) {
        const [,,width,height]=frames[id];
        assert.ok(width>=64 && height>=64);
      }
    }
    const first=name==='grove'?13:0;
    if(first) assert.deepEqual(Object.values(clips).flat().slice(0,13),Array.from({length:13},(_,i)=>i));
    for(const [key,ids] of Object.entries(clips)) {
      if(ids[0]<first) continue;
      assert.ok(new Set(ids).size>=6,key);
      for(const id of ids) {
        const [x,y,w,h,px,py]=frames[id];
        assert.ok(x>=0 && y>=0 && w>0 && h>0 && x+w<=width && y+h<=height);
        assert.ok(Number.isInteger(px) && Number.isInteger(py));
      }
    }
  }
});

test('three waves reach full height by 300ms and fold together, with lightning only at the collision',()=>{
  const signatures=new Set();
  for(const name of ['grove','tide','caldera']) {
    const pack='boss-'+name, ultimate=createUltimate();
    const at=age=>{
      const walls=[],impact={shape:'ALL',serial:1,reach:.87,age,windup:3.2};
      ultimate.draw({state:{impact},player:{},mat:{stamp(){}},wall:(...args)=>walls.push(args)}, {packs:[pack]},impact,age);
      return walls;
    };
    const crest=age=>at(age).filter(([,k,f])=>k.startsWith('wall') && f===2);
    const counts=[0,.05,.14,.25].map(t=>crest(t).length);
    assert.deepEqual(counts,{grove:[2,2,9,17],tide:[6,6,12,20],caldera:[0,2,9,18]}[name]);
    assert.equal(crest(.25).length,at(.25).filter(([,k])=>k.startsWith('wall')).length);
    assert.equal(at(.2).filter(([,k])=>k==='thunder').length,name==='tide'?2:0);
    assert.equal(crest(.3).length,0);
    assert.deepEqual(at(.66),[]);
    signatures.add(JSON.stringify(crest(.25).map(row=>row.slice(3,5))));
    ultimate.dispose();
  }
  assert.equal(signatures.size,3);
});

test('the fallen gatekeeper holds its terminal cel until results even with reduced motion',()=>{
  for(const still of [true,false]) for(const age of [1.09,1.19,1.3]) {
    const sprite={x:0,y:0,alpha:1,texture:{orig:{y:0,height:64}},anchor:{y:1},scale:{y:3}};
    assert.ok(conquestPose(sprite,{action:'DOWN',age},still));
    assert.equal(sprite.alpha,1);
    assert.equal(sprite.y,70);
  }
});

test('the polar tell follows the live polygons through both contacts and the missing shield lane',()=>{
  const spec=campaignMechanic(4,6);
  const marks=[];
  const pen={poly(points){marks.push(points);return pen;},fill(){return pen;}};
  for(const name of ['slam','rush','wall','bash','whiteout']) for(let i=0;i<8;i++) {
    const move=spec.moves[name],a=i*Math.PI/4;
    const body={x:court.x+155*Math.sin(a),y:court.y+180*Math.cos(a)};
    const target={x:body.x+335*Math.cos(a),y:body.y+335*Math.sin(a)};
    const w=bossWarning(move,body,target);
    w.windup=w.span??move.windup;
    function sample(s,areas) {
      marks.length=0;
      drawBossFloor(pen,s,spec.field);
      assert.deepEqual(marks.slice(0,areas.length),areas);
      const painted={areas:marks};
      for(let y=13.5;y<1536;y+=81) for(let x=19.5;x<2368;x+=87) {
        const p={x,y};
        assert.equal(bossContains(painted,p),bossContains({areas},p),name+' '+i+' at '+x+','+y);
      }
    }
    for(const clock of [0,.36,move.windup-.04]) {
      w.clock=clock;
      sample({warning:w,left:w.windup-clock},w.areas);
    }
    if(name==='slam') {
      const [disc,rays]=w.parts;
      assert.equal(rays.areas.length,7);
      for(const [j,p] of w.parts.entries()) {
        w.clock=p.at;
        p.done=true;
        const impact={...w,areas:p.areas,age:0,part:j};
        sample({impact},p.areas);
        if(p===disc) {
          w.areas=rays.areas;
          for(const time of [disc.at,disc.at+.35,rays.at-.01]) {
            w.clock=time;
            sample({warning:w,impact,left:rays.at-time},rays.areas);
          }
        }
      }
    } else sample({impact:{...w,age:0}},w.areas);
  }
});

test('whiteout samples isolated cracks throughout the tell, including the first frame',()=>{
  const move=campaignMechanic(4,6).moves.whiteout;
  const warning=bossWarning(move,court,{x:court.x+200,y:court.y});
  const cracks=new Set();
  const mat={stamp(pack,key,frame) {
    if(!key.startsWith('seam')) return;
    assert.equal(pack,'boss-oath');
    assert.ok(frame===1 || frame===3, 'solid tile in the whiteout tell');
    cracks.add(key);
  }};
  for(const t of [0,.1,.25,.65,.95]) {
    cracks.clear();
    whiteout({mat},warning,(t-1)*move.windup,t);
    assert.equal(cracks.size,3);
  }
});

test('the shield prop, hit feedback and recovery use the locked facing in all eight directions',()=>{
  const body={x:1000,y:750};
  for(let i=0;i<8;i++) {
    const face=i*Math.PI/4,dx=Math.cos(face),dy=Math.sin(face);
    const s={face,action:'WALK',age:.2,left:.8,move:'slam'};
    const player={x:body.x+dx*360,y:body.y+dy*360};
    const parts=[],g={state:s,player,part:(...p)=>parts.push(p)};
    const draw=()=>{parts.length=0;oathShield(g,body,0,false);return parts.find(([key])=>key.includes('/hand')||key.endsWith('/held'));};
    const [key,,x,y]=draw();
    assert.equal(key,'boss-oath/held');
    assert.ok((x-body.x)*dx+(y-body.y)*dy>90);
    assert.equal(shieldFront(s,body,player),true);
    assert.equal(shieldFront(s,body,{x:body.x-dx*360,y:body.y-dy*360}),false);
    s.action='REST';
    assert.equal(shieldFront(s,body,player),false);
    assert.equal(draw()[0],'boss-oath/handPlanted');
    s.left=.59;
    assert.equal(draw()[0],'boss-oath/handLoose');
    s.action='DOWN';s.age=1.1;
    assert.equal(Math.abs(draw()[7]),Math.PI/2);
  }
});

test('the knight uses five distinct warning and impact voices, with no roar on the phase break',()=>{
  const spec=campaignMechanic(4,6);
  const warnings=new Set(),hits=new Set(),played=[];
  const audio={play:key=>played.push(key),playWindup:v=>warnings.add(v.archetype),playMove:v=>hits.add(v.archetype)};
  for(const [move,m] of Object.entries(spec.moves)) {
    for(const beat of ['WARN','LAND']) bossSound(audio,{move,beat,shape:m.shape,windup:m.windup},spec.field);
  }
  for(const beat of ['PHASE','BLOCK']) bossSound(audio,{beat},spec.field);
  assert.equal(warnings.size,5);
  assert.equal(hits.size,5);
  assert.deepEqual(played.slice(-2),['shatter','block']);
  assert.ok(!played.includes('roar'));
});
