import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignMechanic, campaignRivals } from '../src/championship/contracts/productCampaign.js';
import { burstFormsFor } from '../src/championship/contracts/productBurstEvolution.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { createRelayReplayRecorder, createRelayReplayPlayer } from '../src/championship/modes/dataArena/dataArenaReplay.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { relaySpeciesStats } from '../src/championship/modes/dataArena/dataArenaSpeciesStats.js';
import { createBossFight, bossContains, bossWarning, bossFill, court, courtRatio, bossEntry } from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import { bossSound, drawBossFloor, bossHiddenEdge } from '../src/championship/presentation/dataArena/dataArenaBossView.js';
import { BOSS_FIELDS, BOSS_TIERS } from '../src/championship/modes/dataArena/dataArenaBossData.js';
import { guardCue } from '../src/championship/presentation/dataArena/dataArenaBossUltimate.js';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

import { createDataArenaCamera, GATEKEEPER_HEIGHT } from '../src/championship/presentation/dataArena/dataArenaCamera.js';
import { bossArtSources, prepareBossPacks, createBossArt } from '../src/championship/presentation/dataArena/dataArenaBossArt.js';
import { preloadPbMoveParts } from '../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js';

const row = campaignMechanic(1,6);
const team = ['ember-lizard','frost-drake','corona-cub'];
const config = {
  seed:19, mode:'RELAY', relayRules:'pb', moveSystem:'v2', relayArenaId:'field_bm02_01',
  relayMechanic:row, relayRivals:campaignRivals(1,6), relayFieldControls:true, relayManualBurst:true,
  partnerId:team[0], relayReserveId:team[1], relayThirdId:team[2], relayPlayerSide:'left',
  partnerPower:Object.fromEntries(team.map(id=>[id,.85]))
};
const origin = { x:court.x,y:court.y };
// The last phase's whole-field attack has its own rules and its own file (championship-boss-tier-cases.mjs).
const strikes = r => Object.values(r.moves).filter(m=>m.shape!=='ALL');
const big = w => w?.shape==='ALL';

test('boss CSS has no overrides on 3v3 controls, including the left-handed arc and mouse deck',()=>{
  const css=readFileSync(new URL('../src/championship/app/dataArena.css',import.meta.url),'utf8')
    .replace(/\/\*[\s\S]*?\*\//g,'');
  // Follow nested selectors through media queries, including overrides on a parent
  // that would move the whole arc without mentioning an individual skill.
  const scope=[];
  const controls=/\.da-(?:tbtn|touch|stick|move-hint|slot|chip|hud__(?:bottom|mode|pause)|relay-(?:team|switch)|mini)(?:\b|__)/;
  const geometry=/--(?:across|up|diameter|unit|size|da-control-(?:bottom|left|right)|deck-key)\s*:/;
  assert.match(css,/\.da-gatekeeper\b/);
  for(const [,part,delimiter] of css.matchAll(/([^{};]*)([{};])/g)){
    if(delimiter==='{') scope.push(part.trim());
    const selector=scope.join(' ');
    if(/\.da-gatekeeper\b/.test(selector)){
      assert.doesNotMatch(selector,controls,selector);
      if(delimiter!=='{') assert.doesNotMatch(part,geometry,selector);
    }
    if(delimiter==='}') scope.pop();
  }
});

test('the gatekeeper HP meter prepares its moving layers before the first hit',()=>{
  const css=readFileSync(new URL('../src/championship/app/dataArena.css',import.meta.url),'utf8');
  const gate=css.slice(css.indexOf('.da-root.da-standalone.da-gatekeeper['));
  for(const [layer,property] of [['fill','transform'],['ghost','transform'],['flash','opacity']]) {
    assert.ok(gate.split('}').some(block=>block.includes('.da-bar--boss') &&
      block.includes('.da-bar__'+layer) && block.includes('will-change: '+property)),layer);
  }
});

test('1-6 loads one centred gatekeeper on a flat court outside the random map draw',()=>{
  const sim=createDataArenaSimulation(config), s=sim.getState();
  assert.equal(s.controlMode,'MANUAL');
  assert.deepEqual(s.relay.rivals.map(r=>[r.speciesId,r.x,r.y]),[['species-145',1184,768]]);
  assert.deepEqual(s.relay.team.map(t=>t.partnerId),team);
  assert.equal(sim.grid.map.battleFieldId,'field_zb01_01');
  const art=BOSS_FIELDS[row.field];
  const bytes=readFileSync(new URL('../'+art.src,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),art.sha256);
  assert.ok(bytes.length<=700000);
  assert.equal(s.player.x,court.x);
  assert.equal(s.player.y-court.y,400);
  assert.equal(s.player.facing8,4);
  for(let x=court.left+16;x<court.right;x+=32) for(let y=court.top+16;y<court.bottom;y+=32)
    assert.equal(sim.grid.surfaceAt(x,y),'GROUND');
  assert.equal(sim.grid.map.cover.length,0);
  for(let i=0;i<142;i++)sim.step({});
  assert.equal(s.tournament.status,'FIGHT');
  assert.ok(s.rivals[0].active);
  assert.notEqual(s.rivals[0].x,court.x);
});

test('a guard mitigates the first root, the bench can take over and a learned burst still charges',()=>{
  const sim=createDataArenaSimulation({...config,relayFilms:true});
  const s=sim.getState(), b=s.relay.boss;
  let block,swapped=false;
  for(let i=0;i<600;i++){
    sim.step({guard:b.serial===1 && b.warning!=null && b.left<.18,
      switchPartner:!swapped&&b.action==='REST'?2:false});
    for(const e of sim.drainEvents())if(e.type==='GUARD_BLOCK')block=e;
    if(s.relay.active===1)swapped=true;
    assert.equal(s.relay.rivals.length,1);
  }
  assert.ok(block && block.amount<s.relay.team[0].maxHp*row.moves.roots.damage);
  assert.ok(swapped);
  assert.equal(s.player.partnerId,team[1]);
  const id='relay-species-087',form=burstFormsFor(87).find(f=>f.tier===1).form;
  const runner=createDataArenaSimulation({...config,partnerId:id,relayFilms:true,relayBurstPlans:{[id]:{form,tier:1}}});
  const st=runner.getState();
  let ready=false,started=false;
  for(let i=0;i<1800&&!started;i++){
    runner.step({burst:ready});
    for(const e of runner.drainEvents()){
      if(e.type==='BURST_READY' && e.side==='player')ready=true;
      if(e.type==='BURST' && e.side==='player')started=true;
    }
  }
  assert.ok(ready && started);
  assert.equal(st.player.formPartnerId,'relay-species-'+String(form).padStart(3,'0'));
  assert.equal(st.rivals[0].burst,null);
});

// Independent winding-number check against the actual polygons sent to Graphics.
function winding(poly,x,y) {
  let n=0;
  for (let i=0;i<poly.length;i++) {
    const a=poly[i], b=poly[(i+1)%poly.length];
    const cross=(b.x-a.x)*(y-a.y)-(x-a.x)*(b.y-a.y);
    if(a.y<=y && b.y>y && cross>0)n++;
    if(a.y>y && b.y<=y && cross<0)n--;
  }
  return n!==0;
}
test('every tell and landing draws the damaging polygons, including clipped corners and safe gaps',()=>{
  for(const move of Object.values(row.moves)){
    assert.ok(move.shape==='ALL' ? move.windup>=2.5 : move.windup>=.9 && move.windup<=1.6);
    assert.ok(move.shape==='ALL' ? move.damage<=.7 : move.damage>=.28 && move.damage<=.43);
    const sounds=[];
    const audio={play(){},playMove:o=>sounds.push(o),playWindup:o=>sounds.push(o)};
    for(const beat of ['WARN','LAND'])bossSound(audio,{beat,...move});
    assert.equal(sounds.length,2);
    assert.ok(sounds[0].archetype && sounds[0].archetype===sounds[1].archetype);
    for(const target of [{x:1184,y:1440},{x:216,y:431},{x:2190,y:1020}]) {
      const w={...bossWarning(move,origin,target),windup:move.windup};
      for(const hit of [false,true]){
        const polys=[];
        const pen=new Proxy({}, {get:(_,k)=>(...args)=>{
          if(k==='poly' && typeof args[0][0]==='object' && !polys.includes(args[0]))polys.push(args[0]);
          return pen;
        }});
        drawBossFloor(pen,hit?{impact:{...w,age:0}}:{warning:w,left:.3},origin,{rich:true,reducedMotion:false});
        assert.deepEqual(polys,w.areas);
        let safe=0, danger=0;
        for(let x=42;x<2330;x+=23)for(let y=42;y<1490;y+=19){
          const drawn=polys.some(p=>winding(p,x,y));
          assert.equal(bossContains(w,{x,y}),drawn);
          if(drawn)danger++;else safe++;
        }
        assert.ok(safe && danger);
      }
    }
  }
});

function run(style, cfg=config, playback=null, cadence=16) {
  const sim=createDataArenaSimulation({...cfg,controlMode:style==='auto'?'AUTO':'MANUAL'});
  const s=sim.getState(), r=s.rivals[0], p=s.player, b=s.relay.boss;
  const tape=createRelayReplayRecorder(cfg), phases=[], moves=new Set();
  let tells=0,hits=0,steps=0,announced,at;
  for(;steps<13000 && s.mode!=='ENDED';steps++){
    const dx=r.x-p.x,dy=r.y-p.y,d=Math.hypot(dx,dy)||1;
    let input={};
    if(playback) input=playback.nextInput();
    else if(style==='half'||style==='alert'){
      const duck=b.warning&&b.left<.9&&(style==='alert'||b.serial%2===1);
      input={moveX:d>155?dx/d:0,moveY:d>155?dy/d:0,autoAim:true,fire:!duck,dash:!!duck&&!big(b.warning)&&b.left<=.1,guard:!!duck&&big(b.warning)&&b.left<=.2};
      if(!duck&&(!b.warning||b.left>.78)&&steps%cadence===0)input.cast=Math.floor(steps/cadence)%4;
    }
    tape.record(input);
    sim.step(input);
    assert.ok(Math.hypot(r.x-origin.x,r.y-origin.y)<=row.leash+1e-6);
    assert.equal(s.suddenDeath.multiplier,1);
    assert.equal(b.multiplier,b.action==='REST'?(b.kneel?row.kneel.vulnerability:row.vulnerability):row.armor);
    if(b.warning)assert.deepEqual([b.warning.x,b.warning.y],[r.x,r.y]);
    for(const e of sim.drainEvents()){
      if(e.beat==='PHASE')phases.push(e.phase);
      if(e.beat==='WARN'){announced=b.warning;at=s.time;}
      if(e.beat==='LAND'){
        assert.equal(b.impact.age,0);
        assert.equal(b.impact.areas,announced.areas);
        assert.ok(Math.abs(s.time-at-announced.windup)<.017);
        moves.add(e.move); tells++;
      }
      if(e.type==='PLAYER_HIT'&&e.source==='BOSS_AREA'){
        assert.ok(bossContains(b.impact,p));
        assert.ok(big(b.impact)?Math.abs(e.amount/p.maxHp-.7)<.01:e.amount/p.maxHp>=.18&&e.amount/p.maxHp<=.43);
        hits++;
      }
    }
  }
  assert.equal(s.mode,'ENDED');
  return {tape:tape.finalize(),summary:{style,result:s.result.outcome,seconds:s.result.timeSeconds,steps,
    phases,moves:[...moves],hits,tells,perfect:s.stats.perfectDodges,damage:s.stats.damageTaken}};
}

test('loan team: standing still and half-dodging lose, reading every tell wins',()=>{
  const runs=['still','half','alert','auto'].map(style=>run(style).summary);
  console.log(JSON.stringify(runs));
  const [still,half,alert,auto]=runs;
  // Owner 2026-12-20: the boss is stronger than the team in front of it, so beating it feels like a conquest.
  // Standing still or looking away every other time loses; reading it wins; AUTO is no way round it.
  assert.equal(still.result,'DEFEAT');
  assert.equal(half.result,'DEFEAT');
  assert.equal(alert.result,'VICTORY');
  assert.deepEqual(alert.phases,[2,3]);
  assert.deepEqual(alert.moves.sort(),Object.keys(row.moves).sort());
});
test('same seed and saved replay reproduce the entire result and move sequence',()=>{
  const first=run('half');
  assert.deepEqual(first.summary,run('half').summary);
  const tape=JSON.parse(JSON.stringify(first.tape));
  const replay=createRelayReplayPlayer(tape);
  assert.deepEqual(first.summary,run('half',tape.config,replay).summary);
  assert.ok(replay.isDone());
});

// See only the pictured attack and the two feet. Walk to the first safe
// point on a short spoke. Roll at the last moment if walking fell short.
function escape(w,p,r) {
  for(let d=36;d<=225;d+=12)for(let i=0;i<24;i++){
    const x=Math.cos(i*Math.PI/12),y=Math.sin(i*Math.PI/12);
    const q={x:p.x+d*x,y:p.y+d*y};
    if(courtRatio(q.x,q.y,25)>1||
       Math.hypot(q.x-r.x,q.y-r.y)<120||bossContains(w,q))continue;
    if(Math.hypot((q.x+p.x)/2-r.x,(q.y+p.y)/2-r.y)<111)continue;
    return {moveX:x,moveY:y};
  }
  return {};
}
test('slowest base partner, no attack or invulnerability cheats, 160 ms reaction: avoid at least 95%',()=>{
  const speed=p=>p.speed*relaySpeciesStats(p.speciesId).spd;
  const slow=[...RELAY_ROSTER].sort((a,b)=>speed(a)-speed(b))[0];
  let hits=0,total=0;
  const count={};
  for(const side of ['left','right'])for(const share of [1,.61,.30]){
    const sim=createDataArenaSimulation({...config,partnerId:slow.id,relayPlayerSide:side});
    const s=sim.getState(),p=s.player,r=s.rivals[0],b=s.relay.boss;
    r.hp=r.maxHp*share;
    for(let i=0;i<60*140;i++){
      const w=b.warning;
      let input={};
      if(w&&w.windup-b.left>.16&&bossContains(w,p)){
        input=big(w)?{guard:b.left<.2}:escape(w,p,r);
        if(b.left<.13&&p.dashCharges&&!big(w))input.dash=true;
      }
      sim.step(input);
      for(const e of sim.drainEvents()){
        if(e.beat==='LAND'){total++;count[e.move]=(count[e.move]??0)+1;}
        if(e.type==='PLAYER_HIT')hits++;
      }
      assert.equal(s.relay.active,0);
      assert.ok(Math.hypot(r.x-origin.x,r.y-origin.y)<=row.leash+1e-6);
    }
  }
  console.log(JSON.stringify({id:slow.id,total,hits,count}));
  assert.ok(total>=200&&hits/total<=.05);
  assert.deepEqual(Object.keys(count).sort(),Object.keys(row.moves).sort());
});

test('approach, first hit, every rim bearing, replacement and five manual runs',()=>{
  const sim=createDataArenaSimulation(config), s=sim.getState();
  let contact,first;
  for(let i=0;i<320;i++) {
    sim.step({moveY:-1});
    const b=s.rivals[0];
    if(Math.hypot(s.player.x-b.x,s.player.y-b.y)<b.radius+s.player.radius+18) contact??=s.tournament.roundTime;
    if(s.relay.boss.impact) first??=s.tournament.roundTime;
  }
  console.log({contact,first});
  assert.ok(first>=2 && contact<=2.5);
  for(let i=0;i<96;i++) {
    const a=i*Math.PI/48;
    const b={x:court.x+row.leash*Math.cos(a),y:court.y+row.leash*Math.sin(a)};
    const t={x:court.x-1130*Math.cos(a),y:court.y-714*Math.sin(a)};
    for(const move of strikes(row)){
      const w=bossWarning(move,b,t);
      if(move.shape==='LANE'||move.shape==='FALL') assert.ok(bossContains(w,t));
      const p=bossEntry(b,w);
      assert.ok(!bossContains(w,p)&&p.y>court.y+300&&courtRatio(p.x,p.y,22)<1);
      assert.ok(Math.hypot(p.x-b.x,p.y-b.y)>=380);
    }
  }
  const times=[19,41,63,97,107].map((seed,i)=>run('alert',{...config,seed},null,14+i).summary);
  console.log('manual',JSON.stringify(times));
  assert.ok(times.every(r=>r.result==='VICTORY'&&r.seconds>=60&&r.seconds<=150));
});

test('a press skips only the two-second boss opening, with no dash spent, including replay',()=>{
  const sim=createDataArenaSimulation(config), tape=createRelayReplayRecorder(config);
  const s=sim.getState(), charges=s.player.dashCharges;
  const timeline=[];
  for(let i=0;i<180;i++) {
    const input={dash:i===20};
    tape.record(input);
    sim.step(input);
    timeline.push([s.tournament.status,s.player.dashCharges,s.relay.boss.action,s.rivals[0].x]);
  }
  assert.deepEqual(timeline[19].slice(0,2),['INTRO',charges]);
  assert.deepEqual(timeline[20].slice(0,2),['FIGHT',charges]);
  const saved=tape.finalize(), playback=createRelayReplayPlayer(saved), replay=createDataArenaSimulation(config);
  const r=replay.getState();
  for (const step of timeline) {
    replay.step(playback.nextInput());
    assert.deepEqual([r.tournament.status,r.player.dashCharges,r.relay.boss.action,r.rivals[0].x],step);
  }
  const normal=createDataArenaSimulation(config);
  let n=0;
  while(normal.getState().tournament.status==='INTRO' && n<152) {normal.step({});n++;}
  assert.ok(n>=120&&n<=121);
});

test('the clock stays inside each clipped footprint and finishes on LAND, including six safe gaps',()=>{
  const area=polys=>polys.reduce((total,poly)=>total+Math.abs(poly.reduce((sum,p,i)=>{
    const q=poly[(i+1)%poly.length];
    return sum+p.x*q.y-p.y*q.x;
  },0))/2,0);
  let cases=0;
  for(const move of strikes(row)) for(let i=0;i<16;i++){
    const a=i*Math.PI/8, b={x:court.x+row.leash*Math.cos(a),y:court.y+row.leash*Math.sin(a)};
    for(const target of [{x:115,y:575},{x:2210,y:1002},{x:1410,y:90},{x:1160,y:1475}]) {
      const w=bossWarning(move,b,target), full=area(w.areas);
      let prior=0;
      assert.deepEqual(bossFill(w,0),[]);
      for(const t of [.1,.4,.73,.99,1]) {
        const fill=bossFill(w,t), now=area(fill);
        assert.ok(now>prior && now<=full+.001);
        if(t<1) assert.ok(now<full);
        else assert.equal(fill,w.areas);
        for(const poly of fill) {
          for (let n=0;n<poly.length;n++){
            const p=poly[n],q=poly[(n+1)%poly.length];
            const x=(p.x+q.x)*.5, y=(p.y+q.y)*.5;
            // Include points exactly on a shared edge.
            assert.ok([[0,0],[0,.001],[0,-.001],[.001,0],[-.001,0]].some(([dx,dy])=>
              w.areas.some(r=>winding(r,x+dx,y+dy))),w.shape);
          }
        }
        prior=now; cases++;
      }
    }
  }
  assert.equal(cases,1600);
  const w={...bossWarning(row.moves.roots,origin,{x:1130,y:532}),windup:1.15};
  for (const left of [.201,.2,0]) {
    const strokes=[];
    const pen=new Proxy({}, {get:(_,k)=>arg=>{if(k==='stroke')strokes.push(arg);return pen;}});
    drawBossFloor(pen,{warning:w,left});
    assert.equal(strokes.some(s=>s.color===0xfff6bf),left<=.2);
  }
});


// Record actual staggered rings, including the two TRAIL drops born
// after WARN, before sampling the individual clocks in the renderer.
function tideTell(tide,move,target,old=[]) {
  if(move.shape!=='TRAIL') {
    const w=bossWarning(move,origin,target,old);
    return {...w,windup:w.span??move.windup};
  }
  const body={...origin,hp:tide.hp,maxHp:tide.hp};
  const player={...target,hp:100,maxHp:100};
  const fight=createBossFight({...tide,phases:[{strings:[['column']]}]},body,player,
    {emit(){},damage(){},perfectDodge(){},facing8:()=>0});
  for(let i=0;i<240 && !fight.state.impact;i++) {
    if(fight.state.warning) player.x+=.45;
    fight.step(1/60);
  }
  const w=fight.state.warning;
  assert.equal(w.parts.length,move.count);
  return w;
}

test('TIDE draws the damaging polygons and holes throughout each tell and on every LAND',()=>{
  const tide=campaignMechanic(2,6), art=BOSS_FIELDS[tide.field];
  const bytes=readFileSync(new URL('../'+art.src,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),art.sha256);
  assert.ok(bytes.length<=700000);
  const voices=new Set(), hits=new Set();
  for(const move of Object.values(tide.moves)) {
    const audio={play(){},playWindup:o=>voices.add(o.archetype),playMove:o=>hits.add(o.archetype)};
    for(const beat of ['WARN','LAND']) bossSound(audio,{...move,beat});
    for(const target of [{x:1184,y:1440},{x:216,y:431},{x:2190,y:1020}]) {
      const old=bossWarning(tide.moves.undertow,origin,target).dry;
      const w=tideTell(tide,move,target,old);
      const check=(warning,left,hit)=>{
        const polys=new Set(),holes=[];
        const pending=[];
        const pen=new Proxy({}, {get:(_,key)=>(...args)=>{
          if(key==='poly' && typeof args[0][0]==='object') polys.add(args[0]);
          if(key==='circle') pending.push(args);
          if(key==='cut') {
            assert.equal(pending.length,warning.dry.length);
            holes.push(...pending);
          }
          if(key==='cut'||key==='fill'||key==='stroke') pending.length=0;
          return pen;
        }});
        drawBossFloor(pen,hit?{impact:{...warning,age:0}}:{warning,left});
        assert.deepEqual([...polys],warning.areas);
        for(const p of warning.dry??[]) assert.ok(holes.some(([x,y,r])=>x===p.x && y===p.y && r===p.r));
        for(let x=42;x<2330;x+=37) for(let y=41;y<1490;y+=31) {
          const drawn=[...polys].some(poly=>winding(poly,x,y)) && !holes.some(([u,v,r])=>Math.hypot(x-u,y-v)<r);
          assert.equal(drawn,bossContains(warning,{x,y}),move.shape+' '+left+' '+x+','+y);
        }
      };
      for(const t of [0,.15,.3,.5,.84,.99]) {
        if(w.parts) {
          w.clock=t*w.span;
          for(const p of w.parts) p.done=p.at<=w.clock;
          w.areas=w.parts.filter(p=>!p.done && p.born<=w.clock).flatMap(p=>p.areas);
        }
        check(w,(1-t)*w.windup,false);
      }
      if(w.parts) for(const [part,p] of w.parts.entries()) check({...w,part,areas:p.areas},0,true);
      else check(w,0,true);
    }
  }
  assert.equal(voices.size,5);
  assert.equal(hits.size,5);
  const dry=[{x:court.x,y:court.y-262,r:tide.moves.undertow.radius}];
  const edges=bossHiddenEdge({warning:{dry,areas:[]}},court,GATEKEEPER_HEIGHT);
  assert.ok(edges.length);
  for(const p of edges.flat()) assert.ok(Math.abs(Math.hypot(p.x-dry[0].x,p.y-dry[0].y)-dry[0].r)<1);
});


function lavaFrame(move,body,target,elapsed) {
  const w=bossWarning(move,body,target);
  w.windup=w.span??move.windup;
  const clock=Math.min(elapsed,w.windup);
  const state={move:move.shape==='CHASE'?'leap':move.shape==='FALL'?'rocks':null,phase:3,left:w.windup-clock};
  if(w.parts) {
    w.clock=clock;
    for(const [part,p] of w.parts.entries()) {
      p.done=p.at<=clock;
      if(p.done) state.impact={...w,part,areas:p.areas,age:elapsed-p.at};
    }
    w.areas=w.parts.filter(p=>!p.done).flatMap(p=>p.areas);
  } else if(!state.left) state.impact={...w,age:elapsed-clock};
  if(state.left) state.warning=w;
  return state;
}

test('FOOT paints only the remaining danger at every beat, with no radial seam or spent glow',()=>{
  const foot=campaignMechanic(3,6), art=BOSS_FIELDS[foot.field];
  const bytes=readFileSync(new URL('../'+art.src,import.meta.url));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),art.sha256);
  assert.ok(bytes.length<=700000);
  const voices=new Set(),hits=new Set();
  for(const [name,move] of Object.entries(foot.moves)) {
    for(const beat of ['WARN','LAND']) bossSound({play(){},playWindup:o=>voices.add(o.archetype),playMove:o=>hits.add(o.archetype)},
      {...move,move:name,beat,part:0});
    for(const [body,target] of [[origin,{x:1370,y:1034}],[{x:1184,y:520},{x:1211,y:76}],[origin,{x:65,y:740}]]) {
      const w=bossWarning(move,body,target);
      const beats=w.parts?.map(p=>p.at)??[move.windup];
      for(const elapsed of [0,.13,.54,...beats.flatMap(t=>[t-.01,t,t+.12])]) {
        const state=lavaFrame(move,body,target,elapsed);
        const paint=tidePaint(state),danger=state.warning??{areas:[]};
        const hot=paint.filter(c=>c.op==='fill' && (c.color>>16)>(c.color&255));
        const polys=hot.flatMap(c=>c.path.filter(([op,a])=>op==='poly' && a[0]?.x!=null).map(([,a])=>a));
        const fill=hot.flatMap(c=>c.path.filter(([op,a])=>op==='poly' && typeof a[0]==='number')
          .map(([,a])=>Array.from({length:a.length/2},(_,i)=>({x:a[2*i],y:a[2*i+1]}))));
        if(state.warning) assert.deepEqual(fill,bossFill(danger,Math.max(0,1-state.left/danger.windup)));
        assert.deepEqual(polys,danger.areas,name+' '+elapsed);
        if(!state.warning) assert.equal(hot.length,0,'cold on the final beat');
        for(let x=50;x<2330;x+=53) for(let y=45;y<1490;y+=47) {
          const drawn=polys.some(poly=>winding(poly,x,y));
          assert.equal(drawn,bossContains(danger,{x,y}),name+' '+elapsed);
          if(!drawn) assert.ok(!fill.some(poly=>winding(poly,x,y)),name+' spent fill '+elapsed);
          if(state.impact && bossContains(state.impact,{x,y})) assert.ok(!drawn);
        }
        if(state.warning && name==='wave') {
          const strokes=paint.filter(c=>c.op==='stroke');
          assert.ok(strokes.some(c=>c.path.some(([op])=>op==='circle')));
          assert.ok(!strokes.some(c=>c.path.some(([op,a])=>op==='poly' && a[0]?.x!=null)));
        }
        if(state.warning && name==='stomp') assert.ok(bossHiddenEdge(state,body,256).length);
      }
    }
  }
  assert.equal(voices.size,5);
  assert.equal(hits.size,5);
});

// Record the floor pass, independently of the PB sprites and actor overlays.
function tidePaint(state,field) {
  const paint=[], path=[];
  const pen=new Proxy({}, {get:(_,op)=>(...args)=>{
    if(op==='fill'||op==='stroke') paint.push({op,...args[0],path:path.splice(0)});
    else if(op==='cut') path.length=0;
    else path.push([op,...args]);
    return pen;
  }});
  drawBossFloor(pen,state,field);
  return paint;
}

for(const name of ['rocks','leap']) {
  test('FOOT: '+name+' stays cold when WALK already names the next stomp',()=>{
    const lava=campaignMechanic(3,6),move=lava.moves[name];
    const state=lavaFrame(move,origin,{x:1170,y:930},move.windup+.38);
    const expected=tidePaint(state);
    assert.ok(expected.some(p=>p.op==='fill' && p.color===0x27344a));
    assert.deepEqual(tidePaint({...state,action:'WALK',move:'stomp'},lava.field),expected);
  });
}

test('sandbars keep exact rims, distinct relief and an advancing wash after contact',()=>{
  const tide=campaignMechanic(2,6);
  const w=tideTell(tide,tide.moves.undertow,{x:1200,y:1080});
  const live=tidePaint({warning:w,left:.06});
  const patterns=new Set();
  for(const {x,y,r} of w.dry) {
    assert.ok(live.some(s=>s.op==='stroke' && s.color===0xfff6ca &&
      s.path.some(([op,u,v,d])=>op==='circle' && x===u && y===v && r===d)));
    const rows=live.flatMap(s=>s.path.filter(([op,u,v])=>op==='rect' && Math.hypot(u-x,v-y)<r*.84)
      .map(([,u,v,width])=>[s.color,Math.round(u-x),Math.round(v-y),width]));
    assert.ok(new Set(rows.map(a=>a[0])).size>=6,'wet shelf, sun, wind and shell detail');
    patterns.add(JSON.stringify(rows));
  }
  assert.equal(patterns.size,3);
  const extent=age=>{
    const {x,y,r}=w.dry[0];
    const sand=tidePaint({impact:{...w,age}}).filter(s=>s.op==='fill' && (s.color>>16)>220 && (s.color&255)<180);
    return Math.max(0,...sand.flatMap(s=>s.path.filter(([op,u,v])=>op==='rect' && Math.hypot(u-x,v-y)<r)
      .map(([,u,v])=>Math.hypot(u-x,v-y))));
  };
  assert.ok(extent(.05)>extent(.32) && extent(.32)>0);
  assert.equal(extent(.62),0);
});

test('sweep and breach have a translucent wake and separate moving foam within the tell',()=>{
  const tide=campaignMechanic(2,6);
  for(const move of [tide.moves.sweep,tide.moves.breach]) {
    const w=tideTell(tide,move,{x:1200,y:1080});
    const paint=tidePaint({warning:w,left:w.windup*.32});
    const layers=paint.filter(s=>s.op==='fill');
    assert.ok(new Set(layers.map(s=>s.color)).size>=5,move.shape);
    assert.ok(layers.some(s=>s.alpha<.4));
    assert.ok(layers.some(s=>(s.color>>16)>190 && (s.color&255)>220));
  }
});

test('chain emphasises only the next puddle, then drops the spent glow',()=>{
  const tide=campaignMechanic(2,6);
  const w=tideTell(tide,tide.moves.chain,{x:1800,y:840});
  for(const [index,p] of w.parts.entries()) {
    w.clock=p.at-.08;
    w.areas=w.parts.slice(index).flatMap(q=>q.areas);
    const paint=tidePaint({warning:w,left:w.span-w.clock});
    const rims=paint.filter(s=>s.op==='stroke' && s.color===0xfff6ca);
    assert.equal(rims.length,1);
    assert.equal(rims[0].path[0][1],p.areas[0]);
    p.done=true;
    assert.equal(tidePaint({impact:{...w,areas:p.areas,part:index,age:.18}}).length,0);
  }
});

test('the graded shoal, centre crop and source receipt agree with the loader',()=>{
  const art=BOSS_FIELDS[campaignMechanic(2,6).field];
  const frame=new URL('../'+art.src,import.meta.url);
  const meta=JSON.parse(readFileSync(new URL('canvas.json',frame)));
  const sha=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
  assert.deepEqual(meta.canvasWorldPx,[3456,2240]);
  assert.equal(meta.frame.sha256,art.sha256);
  assert.equal(meta.frame.bytes,readFileSync(frame).length);
  assert.equal(meta.centreCropSha256,sha(new URL(frame.href.replace('original-opus-canvas-r1','original-opus-v1'))));
  assert.equal(meta.sourceBlendSha256,sha(new URL('../'+meta.sourceBlend,import.meta.url)));
  assert.match(meta.grade.inputSha256,/^[0-9a-f]{64}$/);
});

test('actual PB manifests: six standing roots on saver, hand-off at landing, bounded pooling and release', async t=>{
  const original={Image:globalThis.Image,document:globalThis.document,fetch:globalThis.fetch};
  t.after(()=>{for(const [name,value] of Object.entries(original)) {
    if(value===undefined) delete globalThis[name]; else globalThis[name]=value;
  }});
  globalThis.document={baseURI:new URL('../',import.meta.url).href};
  globalThis.Image=class {async decode(){ assert.ok(readFileSync(new URL(this.src)).length>0); }};
  globalThis.fetch=async url=>({ok:true,json:()=>JSON.parse(readFileSync(url))});
  const textures=new Set(), nodes=new Set();
  class Rectangle {
    constructor(x,y,width,height){Object.assign(this,{x,y,width,height});}
    clone(){return new Rectangle().copyFrom(this);}
    copyFrom(r){return Object.assign(this,r);}
  }
  class Texture {
    static from(){return new Texture({source:{}});}
    constructor(opts){Object.assign(this,opts);textures.add(this);}
    update(){}
    get height(){return this.frame.height;}
    get width(){return this.frame.width;}
    destroy(){assert.ok(textures.delete(this));}
  }
  let probe;
  class Graphics {
    constructor(){nodes.add(this);}
    scale={set:(x,y)=>{this.scaleX=x;this.scaleY=y;}};
    rect(x,y){probe?.push([x,y]);return this;}
    fill(){return this;}
    clear(){}
    destroy(){assert.ok(nodes.delete(this));}
  }
  class Sprite extends Graphics {
    pivot={set(){}};
    scaleY=1;
    position={set(){}};
    scale={set:(x,y)=>{assert.ok(Number.isInteger(x)&&Number.isInteger(y));this.scaleY=y;}};
  }
  const PIXI={Texture,Rectangle,Graphics,Sprite};
  const layer={addChild(){}};
  const packs=await preloadPbMoveParts(bossArtSources(row.field));
  assert.ok(!packs.includes(null));
  await prepareBossPacks(PIXI,row.field);
  assert.equal(textures.size,0);
  const player={x:1120,y:608};
  for(const [rich,reducedMotion] of [[false,false],[true,false],[true,true]]) {
    const art=createBossArt({PIXI,field:row.field,ground:layer,front:layer,objects:layer,rich,reducedMotion});
    const start=art.diagnostics();
    assert.equal(start.ambient,0);
    const texture=new Texture({frame:new Rectangle(0,0,120,110),orig:new Rectangle(0,0,120,110),source:{}});
    const view={sprite:{texture},container:{visible:true}};
    for (const time of [.1,.65,1.13,1.48,1.99]) {
      art.deploy(view,{zoneBoss:true},time);
      if(!reducedMotion && time===1.13) assert.ok(view.sprite.texture.frame.height<110);
      art.draw({phase:1},origin,player,time,null,true);
      assert.equal(art.diagnostics().ambient===0,reducedMotion);
      art.restore(view.sprite);
      assert.equal(view.sprite.texture,texture);
      assert.equal(texture.frame.height,110);
    }
    texture.destroy();
    art.observe({type:'BOSS_BEAT',beat:'STEP',...origin},.1);
    art.draw({phase:3},origin,player,.24);
    assert.ok(art.diagnostics().ambient<=22);
    assert.equal(art.diagnostics().ambient===0,reducedMotion);
    let ceiling;
    for(let repeat=0;repeat<10;repeat++) {
      for(const move of Object.values(row.moves)) {
        const w={...bossWarning(move,origin,player),windup:move.windup,serial:repeat+1};
        for(const age of [-.5,-.18,-.05,0,.15,.4,.59,.66]) {
          const state=age<0?{warning:w,left:-age}:{impact:{...w,age}};
          art.draw(state,origin,player,1+age);
          const d=art.diagnostics();
          assert.deepEqual(d.misses,[]);
          assert.ok(d.live<=d.limit);
          if(age===0 || age===.15) {
            if(w.shape==='GAPS') assert.equal(d.stands,6);
            if(w.shape==='LANE') assert.ok(d.stands>=2);
          }
          if(age===.66) assert.equal(d.live,0);
        }
      }
      if (!repeat) ceiling=[textures.size,nodes.size];
      assert.deepEqual([textures.size,nodes.size],ceiling);
    }
    art.draw({action:'DOWN',age:1.28},origin,player,10);
    assert.equal(art.diagnostics().live,0);
    art.dispose();art.dispose();
    assert.deepEqual([textures.size,nodes.size],[0,0]);
  }
  const tide=campaignMechanic(2,6);
  const lava=campaignMechanic(3,6);
  assert.ok(!(await preloadPbMoveParts(bossArtSources(lava.field))).includes(null));
  for(const reducedMotion of [true,false]) {
    const upright=[];
    const art=createBossArt({PIXI,field:lava.field,ground:layer,front:layer,objects:{addChild:s=>upright.push(s)},rich:true,reducedMotion});
    art.warmPages();
    const stomp=lava.moves.stomp;
    const mode=reducedMotion?'reduced':'normal';
    await t.test('FOOT '+mode+': stagger, height, depth, occlusion and half-second cutoff',()=>{
      const columns=()=>upright.filter(s=>s.label==='heaved basalt' && s.visible);
      const peaks=[];
      for(const beat of bossWarning(stomp,origin,player).parts) {
        let fixed;
        for(const [age,count] of [[0,6],[.05,6],[.06,15],[.1,15],[.12,27],[.2,27],[.33,27],[.5,0],[.51,0]]) {
          const elapsed=beat.at+age;
          art.draw(lavaFrame(stomp,origin,player,elapsed),origin,player,elapsed);
          const active=columns();
          assert.equal(active.length,count,'stomp at '+beat.at+' + '+age);
          assert.equal(art.diagnostics().columns,count);
          assert.ok(art.diagnostics().live<=art.diagnostics().limit);
          for(const node of active) {
            assert.ok(Math.abs(node.y-node.zIndex)<=1.5);
            assert.ok(node.scaleY>0 && node.alpha>0);
          }
          if(age===.1) peaks.push(active[0].scaleY);
          if(reducedMotion && count) assert.equal(active[0].scaleY,fixed??=active[0].scaleY);
          if(age===.2) {
            const {x,y}=active[0];
            art.draw(lavaFrame(stomp,origin,player,elapsed),origin,{x,y:y-3},elapsed);
            assert.ok(active[0].alpha<=.25);
          }
        }
      }
      assert.ok(Math.abs(peaks[1]/peaks[0]-1.25)<.02);
    });
    await t.test('FOOT '+mode+': the ground print grows only in motion and disappears after the second step',()=>{
      const print=[...nodes].find(node=>node.label==='three talons');
      const {span}=bossWarning(stomp,origin,player);
      const tell=t=>{
        art.draw(lavaFrame(stomp,origin,player,t),origin,player,t);
        return [print.visible,print.scaleX,print.alpha];
      };
      const early=tell(.17),late=tell(1);
      assert.ok(early[0] && late[0] && late[1]>.95);
      if(reducedMotion) assert.deepEqual(early,late);
      else assert.ok(early[1]<late[1] && early[2]<late[2]);
      assert.ok(tell(span-.05)[1]<0);
      assert.equal(tell(span)[0],false);
    });
    await t.test('FOOT '+mode+': two bombs split into six fragments each and return to the pool',()=>{
      const move=lava.moves.rocks;
      const chunks=age=>{
        const t=move.windup+age;
        art.draw(lavaFrame(move,origin,player,t),origin,player,t);
        return upright.filter(s=>s.label==='bomb fragment' && s.visible).map(s=>[s.x,s.y,s.rotation]);
      };
      assert.equal(chunks(-.08).length,0);
      const start=chunks(0),bounce=chunks(.18);
      assert.equal(start.length,12);
      assert.equal(new Set(bounce.map(p=>p.slice(0,2).join())).size,12);
      if(reducedMotion) assert.deepEqual(bounce,start);
      else assert.notDeepEqual(bounce,start);
      assert.equal(chunks(.6).length,0);
    });
    let ceiling;
    for(let repeat=0;repeat<4;repeat++) {
      for(const move of Object.values(lava.moves)) {
        const w=bossWarning(move,origin,player);
        for(const t of [.15,.85,...(w.parts??[]).map(p=>p.at),w.span??move.windup]) {
          art.draw(lavaFrame(move,origin,player,t),origin,player,t);
          const d=art.diagnostics();
          assert.deepEqual(d.misses,[]);
          assert.ok(d.live>0 && d.live<=d.limit && d.ambient<=22,move.shape+' '+t);
        }
      }
      if(!repeat) ceiling=[textures.size,nodes.size];
      assert.deepEqual([textures.size,nodes.size],ceiling);
    }
    art.draw({action:'DOWN',age:2,phase:3},origin,player,10);
    assert.equal(art.diagnostics().live,0);
    art.dispose();art.dispose();
    assert.deepEqual([textures.size,nodes.size],[0,0]);
  }
  const shore=await preloadPbMoveParts(bossArtSources(tide.field));
  assert.ok(!shore.includes(null));
  await prepareBossPacks(PIXI,tide.field);
  for(const [rich,reducedMotion] of [[false,false],[true,false],[true,true]]) {
    const upright=[];
    const art=createBossArt({PIXI,field:tide.field,ground:layer,front:layer,objects:{addChild:s=>upright.push(s)},rich,reducedMotion});
    art.warmPages();
    const w0=tideTell(tide,tide.moves.chain,{x:1700,y:origin.y});
    w0.clock=.7;
    probe=[];
    art.draw({warning:w0,left:w0.span-w0.clock,phase:1},origin,player,1);
    const [a,b]=w0.parts;
    assert.ok(probe.some(([x,y])=>Math.hypot(x-(a.x+b.x)/2,y-(a.y+b.y)/2)<24),'lead between puddles before first strike');
    probe=null;
    const foot={x:origin.x,y:origin.y+225,done:true,at:1};
    art.draw({phase:1,impact:{shape:'TRAIL',clock:1,age:.12,parts:[foot]}},origin,player,1);
    const jet=upright.find(s=>s.visible && s.zIndex===foot.y-12);
    assert.ok(jet && jet.texture.height*jet.scaleY<=200,'jet clears the dragon');
    let ceiling;
    for(let repeat=0;repeat<10;repeat++) {
      for(const move of Object.values(tide.moves)) {
        const w=tideTell(tide,move,player);
        for(const elapsed of [.1,w.windup*.5,w.windup-.12,...(w.parts??[]).map(p=>p.at),w.windup,w.windup+.15]) {
          if(w.parts) {
            w.clock=Math.min(elapsed,w.windup);
            for(const p of w.parts) p.done=p.at<=w.clock;
          }
          const state=elapsed<w.windup?{warning:w,left:w.windup-elapsed,submerged:w.shape==='BREACH'}:
            {impact:{...w,age:elapsed-w.windup}};
          art.draw({...state,phase:3},origin,player,elapsed);
          const d=art.diagnostics();
          assert.deepEqual(d.misses,[]);
          assert.ok(d.live>0 && d.live<=d.limit && d.ambient<=22);
          if(reducedMotion) assert.equal(d.ambient,0);
          if(w.shape==='TRAIL' && elapsed===w.windup) assert.ok(d.stands>0);
        }
      }
      if(!repeat) ceiling=[textures.size,nodes.size];
      assert.deepEqual([textures.size,nodes.size],ceiling);
    }
    art.draw({action:'DOWN',age:2,phase:3},origin,player,10);
    assert.equal(art.diagnostics().live,0);
    art.dispose();art.dispose();
    assert.deepEqual([textures.size,nodes.size],[0,0]);
  }
  await t.test('the first damaging frame reserves a drawn core and two fragments, then retires them',async()=>{
    for (const zone of [1,2,3,4,5,6]) {
      const {field}=campaignMechanic(zone,6);
      await preloadPbMoveParts(bossArtSources(field));
      await prepareBossPacks(PIXI,field);
      const art=createBossArt({PIXI,field,ground:layer,front:layer,objects:layer,rich:false,reducedMotion:false});
      const stamps=()=>[...nodes].filter(s=>s.visible && (s.zIndex===3100 || s.zIndex===3101));
      for (const tier of ['NORMAL','APEX']) {
        const spec=campaignMechanic(zone,6,tier);
        for (const name of Object.keys(spec.moves)) {
          const body={...origin,hp:spec.hp,maxHp:spec.hp};
          const partner={x:body.x+298,y:body.y+181,hp:50};
          const fight=createBossFight({...spec,phases:[{strings:[[name]]}]},body,partner,
            {emit(){},damage(){},perfectDodge(){},facing8:()=>0});
          let frame=0;
          while (!fight.state.impact && frame++<400) fight.step(1/60);
          const b=fight.state,now=frame/60;
          assert.equal(b.impact.age,0);
          const e={type:'PLAYER_HIT',source:'BOSS_AREA',amount:18,fromX:body.x,...partner};
          art.observe({...e,guarded:true},now,b);
          art.draw(b,body,partner,now);
          assert.equal(stamps().length,0);
          art.observe(e,now,b);
          for (let hold=0;hold<4;hold++) {
            art.draw(b,body,partner,now);
            assert.deepEqual(stamps().map(s=>s.zIndex).sort(),[3100,3101,3101],name+' '+tier);
            assert.ok(art.diagnostics().live<=32);
            assert.deepEqual(art.diagnostics().misses,[]);
          }
          art.draw(b,body,partner,now+.31);
          assert.equal(stamps().length,0);
        }
      }
      art.dispose();
      assert.deepEqual([textures.size,nodes.size],[0,0]);
    }
  });
  await t.test('each tier plays the real PB parts and clears ALL, guard and relief by 900 ms',async()=>{
    for(const zone of [1,2,3]) {
      const {field}=campaignMechanic(zone,6);
      await preloadPbMoveParts(bossArtSources(field));
      await prepareBossPacks(PIXI,field);
      const art=createBossArt({PIXI,field,ground:layer,front:layer,objects:layer,rich:false,reducedMotion:false});
      for(const tier of Object.keys(BOSS_TIERS)) {
        const spec=campaignMechanic(zone,6,tier);
        for(const name of Object.keys(spec.moves)) {
          const body={...origin,hp:spec.hp,maxHp:spec.hp};
          const partner={x:origin.x+298,y:origin.y+181,hp:50};
          const fight=createBossFight({...spec,phases:[{strings:[[name]]}]},body,partner,
            {emit(){},damage(){},perfectDodge(){},facing8:()=>0});
          let landed=0;
          for(let i=0;i<400;i++) {
            fight.step(1/60);
            const b=fight.state;
            if(b.action==='REST') break;
            const hit=b.impact?.age===0;
            if(hit) landed++;
            if(!hit && !(b.warning && (i%8===0 || b.left<.05))) continue;
            art.draw(b,body,partner,i/60);
            const d=art.diagnostics();
            assert.ok(d.live<=32);
            assert.deepEqual(d.misses,[]);
            if(big(b.warning) && b.left<=.45) assert.ok(d.guardCue>0);
            if(big(b.impact) && hit) {
              assert.ok(d.stands>0);
              art.observe({type:'GUARD_BLOCK',side:'player',...partner},i/60,b);
              art.draw(b,body,partner,i/60);
              assert.equal(art.diagnostics().guardCue,null);
              art.draw({...b,impact:{...b.impact,age:.9}},body,partner,i/60+.9);
              assert.equal(art.diagnostics().stands,0);
              for(const node of nodes) if(['court relief','court fissures'].includes(node.label)) assert.equal(node.visible,false);
            }
          }
          assert.ok(landed>0,name+' '+tier);
        }
      }
      art.dispose();
      assert.deepEqual([textures.size,nodes.size],[0,0]);
    }
  });
});

const phones=[[667,375],[844,390],[932,430],[1024,768],[1920,1080]];
function controls(w,h,hand) {
  const k=Math.min(1.3,Math.min(w/844,h/390)), near=154*k, far=284*k, bar={bar:true,bottom:54};
  if(hand==='mouse') return [{deck:true,left:0,right:w,top:h-76*k,bottom:h},bar];
  return [{left:0,right:hand==='right'?near:far},{left:w-(hand==='right'?far:near),right:w},bar];
}

test('a gatekeeper fight stands at the 3v3 distance and no body ever changes size on screen',()=>{
  assert.deepEqual([court.right-court.left,court.bottom-court.top],[2304,1472]);
  for(const [w,h] of phones) {
    const viewport={width:w,height:h};
    const usual=createDataArenaCamera({worldWidth:1664,worldHeight:1088,landscapeRelay:true,relayWide:true})
      .update({dtMs:16,viewport,target:{x:1488,y:624},opponent:{x:1100,y:624}}).zoom;
    for(const reducedMotion of [false,true]) for(const hand of ['right','left','mouse']) {
      const camera=createDataArenaCamera({worldWidth:2368,worldHeight:1536,reducedMotion,landscapeRelay:true});
      for(let i=0;i<16;i++) for(let j=0;j<12;j++) {
        const a=i*Math.PI/8, c=j*Math.PI/6;
        const opponent={x:court.x+row.leash*Math.cos(a),y:court.y+row.leash*Math.sin(a)};
        const target={x:court.x+1128*Math.cos(c),y:court.y+712*Math.sin(c)};
        for(const move of [null,...Object.values(row.moves),...Object.values(campaignMechanic(2,6).moves)]) {
          const v=camera.update({bossCourt:true,boxes:controls(w,h,hand),dtMs:16,viewport,target,opponent,
            encounter:{warning:move&&bossWarning(move,opponent,target)}});
          assert.ok(Math.abs(v.zoom-usual)<1e-9,JSON.stringify({w,h,zoom:v.zoom,usual}));
          const x=v.x+target.x*v.zoom, feet=v.y+target.y*v.zoom;
          assert.ok(x-40*v.zoom>=v.safe.l&&x+40*v.zoom<=v.safe.r&&feet-90*v.zoom>=v.safe.t&&feet<=v.safe.floor,
            JSON.stringify({w,h,hand,x,feet,safe:v.safe}));
        }
      }
    }
  }
});

test('a played fight keeps the field under the view and the gatekeeper in it',()=>{
  const left=court.x-1728*1.25, top=court.y-1205*1.25, right=left+3456*1.25, bottom=top+2240*1.25;
  for(const [w,h] of phones) for(const hand of ['right','mouse']) {
    const sim=createDataArenaSimulation(config), s=sim.getState(), b=s.relay.boss;
    const camera=createDataArenaCamera({worldWidth:2368,worldHeight:1536,landscapeRelay:true});
    let frames=0,feet=0,half=0,start;
    for(let i=0;i<60*70&&s.mode!=='ENDED';i++) {
      const p=s.player,r=s.rivals[0],dx=r.x-p.x,dy=r.y-p.y,d=Math.hypot(dx,dy)||1;
      const duck=b.warning&&b.left<.9;
      sim.step({moveX:d>155?dx/d:0,moveY:d>155?dy/d:0,autoAim:true,fire:!duck,dash:!!duck&&b.left<=.1,
        ...(!duck&&i%16===0?{cast:i/16%4}:{})});
      sim.drainEvents();
      const overview=s.tournament.status==='INTRO';
      const v=camera.update({bossCourt:true,boxes:controls(w,h,hand),elapsed:s.time,dtMs:1000/60,viewport:{width:w,height:h},
        encounter:b,target:s.player,opponent:r,overview});
      assert.ok(-v.x/v.zoom>=left&&-v.y/v.zoom>=top&&(w-v.x)/v.zoom<=right&&(h-v.y)/v.zoom<=bottom,JSON.stringify({w,h,hand,t:s.time}));
      if(overview) continue;
      const x=v.x+r.x*v.zoom, y=v.y+r.y*v.zoom;
      start??=y-GATEKEEPER_HEIGHT*v.zoom;
      frames++; if(x>0&&x<w&&y>54&&y<h) { feet++; if(y-GATEKEEPER_HEIGHT*.6*v.zoom>0) half++; }
    }
    console.log('boss in view',w,hand,{feet:+(feet/frames).toFixed(3),most:+(half/frames).toFixed(3),crownAtStart:Math.round(start)});
    // A fallen partner's replacement lands low on the court. With the mouse deck under it the gatekeeper is cut off for that moment.
    assert.ok(feet/frames>(hand==='mouse' ? .93 : .97));
  }
});

test('the border of a warning behind the gatekeeper is drawn over its body, and only there',()=>{
  const boss={x:court.x,y:court.y};
  const w=bossWarning(row.moves.roots,boss,{x:court.x,y:court.y-400});
  const edge=bossHiddenEdge({warning:w,left:.5},boss,GATEKEEPER_HEIGHT);
  assert.ok(edge.length>10);
  for(const p of edge.flat()) assert.ok(Math.abs(p.x-boss.x)<GATEKEEPER_HEIGHT*.41 && p.y<boss.y && p.y>boss.y-GATEKEEPER_HEIGHT);
  const below=bossWarning(row.moves.roots,boss,{x:court.x,y:court.y+400});
  assert.equal(bossHiddenEdge({warning:below,left:.5},boss,GATEKEEPER_HEIGHT).length,0);
  assert.equal(bossHiddenEdge({warning:null},boss,GATEKEEPER_HEIGHT).length,0);
});

test('ALL uses the court polygon at every tier, never drawing danger in the safe ring',()=>{
  for(const zone of [1,2,3]) for(const tier of Object.keys(BOSS_TIERS)) {
    const spec=campaignMechanic(zone,6,tier),move=Object.values(spec.moves).find(big);
    const w={...bossWarning(move,{x:origin.x-100,y:origin.y+70},origin),windup:move.windup};
    const outside={x:court.x,y:court.bottom-27};
    for(const left of [w.windup,2,.45,.01,0]) {
      const state=left?{warning:w,left}:{impact:{...w,age:0}};
      const calls=tidePaint(state,spec.field);
      assert.ok(calls.some(c=>c.op==='fill' && c.path[0][1]===w.areas[0]));
      for(const c of calls) for(const [op,path] of c.path) {
        if(op==='ellipse') {
          assert.ok([0x899dbe,0xefd39e,0xb7f8bf,0x202332,0xcaa484,0x77b47a,0x5a637b,0xffefd4,0xcbffd8].includes(c.color));
          continue;
        }
        assert.equal(op,'poly');
        if(path===w.areas[0]) continue;
        const pad=c.op==='stroke'?c.width/2:0;
        for(let i=0;i<path.length;i+=2) {
          assert.ok(courtRatio(path[i],path[i+1])+pad/court.ry<=w.reach+1e-9);
        }
      }
      assert.equal(guardCue(state,outside),null);
      assert.equal(guardCue(state,origin),left===0 || left>.45?null:left/.45);
    }
    assert.equal(guardCue({warning:w,left:.45001},origin),null);
    assert.equal(guardCue({warning:w,left:.45},origin),1);
    assert.equal(guardCue({warning:{...w,shape:'CHASE'},left:.1},origin),null);
    assert.deepEqual(tidePaint({impact:{...w,age:.9}},spec.field),[]);
    const sound=[];
    for(const beat of ['WARN','LAND']) bossSound({playMove:o=>sound.push(o),playWindup:o=>sound.push(o)},
      {beat,move:spec.phases[2].strings[0][0],...move});
    assert.equal(sound[0].duration,move.windup);
    assert.ok(sound.every(o=>o.fieldSweep && o.element===sound[0].element && o.archetype===sound[0].archetype));
    assert.ok(sound[1].ultimate);
  }
});

// Drive the actual fight through each LAND, including the dynamically born
// trail spots. Sample the floor fill sent to Graphics, not the published radius.
// Earlier spent ground can coexist with the current footprint on split attacks.
test('all 72 move/tier combinations cover the struck ground to within five percentage points',()=>{
  const coverage=[];
  for(const zone of [1,2,3]) for(const name of Object.keys(campaignMechanic(zone,6).moves)) {
    const ratios=[];
    for(const tier of Object.keys(BOSS_TIERS)) {
      const spec=campaignMechanic(zone,6,tier);
      const body={...origin,hp:spec.hp,maxHp:spec.hp},player={x:origin.x+284,y:origin.y+202,hp:99};
      const fight=createBossFight({...spec,phases:[{strings:[[name]]}]},body,player,
        {emit(){},damage(){},perfectDodge(){},facing8:()=>0});
      let samples=0,covered=0,beats=0;
      for(let tick=0;tick<420;tick++) {
        fight.step(1/60);
        const state=fight.state,w=state.impact;
        if(state.action==='REST') break;
        if(!w || w.age!==0) continue;
        beats++;
        const painted=tidePaint(state,spec.field);
        const polys=painted.filter(c=>c.op==='fill' && c.alpha>.01)
          .flatMap(c=>c.path.filter(([op,p])=>op==='poly' && p[0]?.x!=null).map(([,p])=>p));
        const holes=[];
        if(w.dry) {
          const pending=[];
          const pen=new Proxy({},{get:(_,method)=>(...args)=>{
            if(method==='circle') pending.push(args);
            if(method==='cut') holes.push(...pending);
            if(['cut','fill','stroke'].includes(method)) pending.length=0;
            return pen;
          }});
          drawBossFloor(pen,state,spec.field);
          assert.equal(holes.length,w.dry.length*2);
        }
        let local=0;
        for(let y=court.top+5;y<court.bottom;y+=12) for(let x=court.left+7;x<court.right;x+=12) {
          if(!bossContains(w,{x,y})) continue;
          samples++;local++;
          if(polys.some(p=>winding(p,x,y)) && !holes.some(([a,b,r])=>Math.hypot(x-a,y-b)<r)) covered++;
        }
        assert.ok(local>0,name+' '+tier+' beat '+beats);
      }
      assert.ok(beats && samples && covered/samples>=.95,name+' '+tier);
      ratios.push(covered/samples);
      coverage.push({zone,name,tier,beats,covered,samples});
    }
    assert.ok(Math.max(...ratios)-Math.min(...ratios)<=.05);
  }
  assert.equal(coverage.length,72);
  console.log('boss floor coverage',JSON.stringify(coverage));
});

test('a partner held against the oval edge of a boss court stands still: no slide against the stick, no trembling', () => {
  for (const zone of [1, 4]) {
    const sim = createDataArenaSimulation({ ...config, relayMechanic: campaignMechanic(zone, 6), relayRivals: campaignRivals(zone, 6), controlMode: 'MANUAL' });
    const s = sim.getState(), p = s.player; for (let i = 0; i < 260; i++) sim.step({});
    for (const deg of [68, 112, 248, 292, 20, 200]) {
      const mx = Math.cos(deg / 57.29578), my = Math.sin(deg / 57.29578); let against = 0, turns = 0, ux = 0, uy = 0;
      p.x = court.x; p.y = court.y; p.vx = p.vy = 0;
      for (let i = 0; i < 480; i++) {
        p.hp = p.maxHp; for (const r of s.rivals) r.hp = r.maxHp; p.kbx = p.kby = p.hitstun = p.root = 0;
        const x = p.x, y = p.y; sim.step({ moveX: mx, moveY: my }); sim.drainEvents();
        const vx = p.x - x, vy = p.y - y; if (vx * mx + vy * my < -.05) against += Math.hypot(vx, vy);
        if (i > 360 && vx * ux + vy * uy < -1e-4) turns++; ux = vx; uy = vy;
      }
      assert.ok(against < 64, `zone ${zone}, stick ${deg}: ${Math.round(against)} px against the stick`);
      assert.ok(turns <= 10, `zone ${zone}, stick ${deg}: turned round ${turns} times in 2 s`);
    }
  }
});
