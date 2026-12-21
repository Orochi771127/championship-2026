import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { campaignMechanic } from '../src/championship/contracts/productCampaign.js';
import { bossArtPacks, bossArtSources } from '../src/championship/presentation/dataArena/dataArenaBossArt.js';
import { preloadPbMoveParts, missingPbMoveParts } from '../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js';
import { bossContains, bossWarning, court } from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import { drawBossFloor, bossSound } from '../src/championship/presentation/dataArena/dataArenaBossView.js';
import { farHit, spearLife, spearfall, spearMoves } from '../src/championship/presentation/dataArena/dataArenaBossSpear.js';
import { oathShield, shieldFront, whiteout } from '../src/championship/presentation/dataArena/dataArenaBossOath.js';
import { darkHit, lampAudioClock, lampGesture, lampWicks } from '../src/championship/presentation/dataArena/dataArenaBossLamp.js';
import { conquestPose } from '../src/championship/presentation/dataArena/dataArenaBossConquest.js';
import { createUltimate } from '../src/championship/presentation/dataArena/dataArenaBossUltimate.js';

test('the loading barrier decodes the Journey sheets before the first move, including a change of court', async t => {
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
  for(const [i,pack] of ['boss-grove','boss-tide','boss-caldera','boss-oath','boss-grove','boss-spear','boss-grove','boss-night','boss-grove'].entries()) {
    const {field}=campaignMechanic([1,2,3,4,1,5,1,6,1][i],6);
    const ids=bossArtSources(field);
    const expected=pack==='boss-night'?[pack,'boss-common','boss-rescue']:[pack,'boss-common'];
    assert.deepEqual(bossArtPacks(field),expected);
    assert.ok(missingPbMoveParts(ids).includes(pack));
    const loaded=await preloadPbMoveParts(ids);
    assert.ok(expected.every(name=>loaded.includes(name)));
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

test('the sand mask matches each warning, each closing band and its contact at all four speeds',()=>{
  const ink=[];
  const pen={poly(a){ink.push(a);return pen;},fill(){return pen;}};
  for(const tier of ['NORMAL','HARD','HELL','APEX']) {
    const spec=campaignMechanic(5,6,tier);
    for(const [name,move] of Object.entries(spec.moves)) for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      const body={x:court.x+202*Math.cos(a),y:court.y-165*Math.sin(a)};
      const target={x:body.x+585*Math.cos(a),y:body.y+585*Math.sin(a)};
      const w=bossWarning(move,body,target);
      w.windup=w.span??move.windup;
      const sample=(s,areas)=>{
        ink.length=0;
        drawBossFloor(pen,s,spec.field);
        assert.deepEqual(ink.slice(0,areas.length),areas);
        const painted={areas:ink};
        for(let y=13.5;y<1536;y+=87) for(let x=31.5;x<2368;x+=93) {
          const p={x,y};
          assert.equal(bossContains(painted,p),bossContains({areas},p),name+' '+tier+' at '+x+','+y);
        }
      };
      for(const part of w.parts??[{at:w.windup,areas:w.areas}]) {
        const areas=w.parts?w.parts.filter(p=>!p.done).flatMap(p=>p.areas):w.areas;
        for(const clock of [part.at-.22,part.at-.01]) {
          sample({warning:{...w,areas,clock},left:w.windup-clock},areas);
        }
        part.done=true;
        sample({impact:{...w,areas:part.areas,age:0}},part.areas);
      }
    }
  }
});

test('spear rain uses single parallel shadows, then an unbroken row of cels on the same landing beat',()=>{
  const spec=campaignMechanic(5,6), stamps=[],rows=[];
  const g={mat:{stamp:(...v)=>stamps.push(v)},wall:(...v)=>rows.push(v),stand(){}};
  const w=bossWarning(spec.moves.volley,court,{x:court.x-277,y:court.y});
  spearMoves.GAPS.draw(g,null,w,-.5);
  assert.ok(stamps.length>=w.count);
  for(const [pack,key,frame,x,y] of stamps) {
    assert.equal(pack,'boss-spear');
    assert.equal(key,'omen');
    assert.ok(bossContains(w,{x,y}));
  }
  const all=bossWarning(spec.moves.spearfall,court,court);
  for(const [time,cel] of [[0,2],[.25,2],[.38,3],[.47,4],[.57,5]]) {
    rows.length=0;
    spearfall({...g,part(){}},all,time,1);
    assert.equal(rows.length,27);
    assert.ok(rows.every(([,key,i])=>key==='wall' && i===cel));
  }
});

test('wind break includes its boundary and the spear loosens only in the final 600 ms',()=>{
  const s={action:'WARN',move:'dive',face:0,age:1,left:.61};
  const near={x:court.x+330,y:court.y},far={...near,x:near.x+.1};
  assert.equal(farHit(s,court,near),false);
  assert.equal(farHit(s,court,far),true);
  s.action='REST';
  assert.equal(farHit(s,court,far),false);
  const parts=[],g={state:s,part:key=>parts.push(key)};
  spearLife(g,court,2);
  assert.ok(parts.includes('boss-spear/stake'));
  s.left=.60;
  parts.length=0;
  spearLife(g,court,2);
  assert.deepEqual(parts,['boss-spear/lever']);
});

test('all six attacks announce themselves and make distinct contacts on the existing mixer',()=>{
  const spec=campaignMechanic(5,6),warn=[],hit=[];
  const audio={play(){},playWindup:v=>warn.push(v),playMove:v=>hit.push(v)};
  for(const [move,m] of Object.entries(spec.moves)) {
    for(const beat of ['WARN','LAND']) bossSound(audio,{move,beat,shape:m.shape,windup:m.windup},spec.field);
    assert.equal(warn.at(-1).duration,m.windup);
    assert.equal(hit.at(-1).phase,'hit');
    assert.equal(hit.at(-1).fieldSweep,m.shape==='ALL');
  }
  for(const list of [warn,hit]) assert.equal(new Set(list.map(v=>v.archetype)).size,6);
});

test('last lamp keeps the live danger polygons and subtracts exactly three dry pools on each difficulty',()=>{
  for(const tier of ['NORMAL','HARD','HELL','APEX']) {
    const spec=campaignMechanic(6,6,tier);
    for(const [name,move] of Object.entries(spec.moves)) for(let i=0;i<8;i++) {
      const a=i*Math.PI/4,body={x:court.x+145*Math.sin(a),y:court.y+179*Math.cos(a)};
      const w=bossWarning(move,body,{x:body.x+548*Math.cos(a),y:body.y+548*Math.sin(a)});
      w.windup=w.span??move.windup;
      if(name==='shield') {
        assert.equal(w.parts.length,5);
        assert.ok(Math.abs(w.parts[0].from-w.parts[4].from-2*Math.PI)<1e-8);
      }
      if(name==='feet') assert.equal(w.parts.length,2);
      if(name==='tide') assert.equal(w.dry.length,3);
      const sample=(state,areas)=>{
        const ink={areas:[]},cuts=[];
        const pen={
          poly(poly){ ink.areas.push(poly);return pen; },fill(){return pen;},
          circle(x,y,r){cuts.push({x,y,r});},cut(){ink.dry=cuts;}
        };
        drawBossFloor(pen,state,spec.field);
        for(const area of areas) assert.ok(ink.areas.includes(area));
        assert.deepEqual(ink.dry,w.dry?.map(({x,y,r})=>({x,y,r})));
        for(let y=10.5;y<1536;y+=69) for(let x=31.5;x<2368;x+=81) {
          const p={x,y};
          assert.equal(bossContains(ink,p),bossContains({areas,dry:w.dry},p),name+' '+tier+' '+x+','+y);
        }
      };
      for(const part of w.parts??[{at:w.windup,areas:w.areas}]) {
        const live=w.parts?w.parts.filter(p=>!p.done).flatMap(p=>p.areas):w.areas;
        for(const clock of [part.at-.23,part.at-.005])
          sample({warning:{...w,areas:live,clock},left:w.windup-clock},live);
        part.done=true;
        sample({impact:{...w,areas:part.areas,age:0}},part.areas);
      }
    }
  }
});

test('the light includes its boundary, turns the head and extinguishes to five synchronized clicks',()=>{
  const spec=campaignMechanic(6,6), w=bossWarning(spec.moves.goodnight,court,court);
  w.windup=spec.moves.goodnight.windup;
  for(let index=0;index<5;index++) {
    const a=Math.PI*.5+index*2*Math.PI/5;
    const lamp={x:court.x+court.rx*.35*Math.cos(a),y:court.y+court.ry*.35*Math.sin(a),r:215,index};
    const s={lamp,action:'WARN',serial:18,warning:w,move:'goodnight'};
    assert.equal(darkHit(s,{x:lamp.x+215,y:lamp.y}),false);
    assert.equal(darkHit(s,{x:lamp.x+215.1,y:lamp.y}),true);
    assert.equal(darkHit({...s,action:'REST'},{x:lamp.x+255,y:lamp.y}),false);
    const log=[],audio={quiet:(...v)=>log.push(v)};
    for(let i=0;i<=100;i++) {
      s.left=w.windup*(1-i/100);s.age=w.windup-s.left;
      const stamps=[];
      lampWicks((pack,key)=>stamps.push(key),s,s.age,false,{time:0});
      lampAudioClock(audio,s);
      assert.deepEqual(log.at(-1),[18,5-stamps.filter(k=>k==='flicker').length]);
      assert.equal(lampGesture(s,court,s.age,false).angle,Math.atan2(lamp.y-court.y,lamp.x-court.x));
    }
    assert.deepEqual([...new Set(log.map(v=>v[1]))],[0,1,2,3,4,5]);
    lampAudioClock(audio,null);
    assert.deepEqual(log.at(-1),[null,0]);
    const end=[];
    lampWicks((pack,key)=>end.push(key),{action:'DOWN',lamp},1,false,{time:0});
    assert.equal(end.filter(k=>k==='flicker').length,5);
  }
});

test('borrowed voices drop in pitch and the last warning leaves the music bus to the lanterns',()=>{
  const spec=campaignMechanic(6,6),tones=[],contacts=[];
  const audio={play(){},playWindup:v=>tones.push(v),playMove:v=>contacts.push(v)};
  for(const [move,m] of Object.entries(spec.moves)) {
    const before=tones.length;
    for(const beat of ['WARN','LAND']) bossSound(audio,{move,beat,windup:m.windup},spec.field);
    assert.equal(tones.length-before,move==='goodnight'?0:1);
    assert.equal(contacts.length,tones.length);
  }
  for(const v of [...tones,...contacts]) assert.ok(v.pitch>0 && v.pitch<1);
});
