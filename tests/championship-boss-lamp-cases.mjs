// Acceptance tests for stage 6-6, the sky dragon with the Lord inside it. He fights with what the five before him did,
// so nothing here is new to whoever beat them; what is his own is the dark. One lamp of five is lit, and a blow struck
// from outside its light hardly finds him.
import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignMechanic, campaignRivals } from '../src/championship/contracts/productCampaign.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { bossContains, bossWarning, bossFill, court, courtRatio, bossEntry, createBossFight } from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import { BOSS_FIELDS, BOSS_TIERS, OLD_GROWTH, RISING_TIDE, LAME_FOOT, SHIELD_OATH, FAR_SIGHT, LAST_LAMP, bossAtTier } from '../src/championship/modes/dataArena/dataArenaBossData.js';
import { lampLife } from '../src/championship/presentation/dataArena/dataArenaBossLamp.js';
import { playBoss } from './support/bossPlayer.mjs';

const row = LAST_LAMP, TAU = Math.PI*2;
const far = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const at = (p,angle,d) => ({x:p.x+d*Math.cos(angle),y:p.y+d*Math.sin(angle)});
const WALK = 183, REACT = .3, PAD = 8; // the slowest partner, seconds before the feet move, px past a line before it is trusted
const clear = (areas,p) => [0,1,2,3,4,5,6,7].every(i=>!bossContains({areas},at(p,i*TAU/8,PAD)));
const config = { seed:29, mode:'RELAY', relayRules:'pb', moveSystem:'v2', relayArenaId:'field_bm01_01', relayMechanic:row,
  relayRivals:campaignRivals(6,6), relayFieldControls:true, relayManualBurst:true, relayPlayerSide:'left',
  partnerId:'ember-lizard', relayReserveId:'frost-drake', relayThirdId:'corona-cub' };

function* stands(every=1) {
  let n=0;
  for (let i=0;i<24;i++) for (const reach of [0,.5,1]) {
    const boss=at(court,i*Math.PI/12,row.leash*reach);
    for (let j=0;j<24;j++) for (const d of [.2,.45,.7,.94]) {
      const b=j*Math.PI/12+.1, target={x:court.x+court.rx*d*Math.cos(b),y:court.y+court.ry*d*Math.sin(b)};
      if (far(target,boss)>=129 && n++%every===0) yield {boss,target,where:JSON.stringify({boss,target})};
    }
  }
}
function walkTo(p,boss,good,most=240) {
  for (let d=0;d<=most;d+=6) for (let i=0;i<48;i++) {
    const q=at(p,i*TAU/48,d);
    if (courtRatio(q.x,q.y,20)<=1 && far(q,boss)>=129 && far(at(p,i*TAU/48,d/2),boss)>=124 && good(q)) return {d,q};
  }
  return {d:Infinity};
}

test('every move but the last word was taught by one of the five before him',()=>{
  const taught=[OLD_GROWTH,RISING_TIDE,LAME_FOOT,SHIELD_OATH,FAR_SIGHT].map(b=>new Set(Object.values(b.moves).map(m=>m.shape)));
  const from={ root:[0], tide:[1], feet:[2], shield:[2,3], spears:[0,4], goodnight:[0,1,2,3,4] };
  assert.deepEqual(Object.keys(from).sort(),Object.keys(row.moves).sort());
  for (const [name,zones] of Object.entries(from)) assert.ok(zones.some(z=>taught[z].has(row.moves[name].shape)),name);
  for (const name of ['root','feet','shield']) assert.ok(row.phases[0].strings.some(s=>s.length===1 && s[0]===name),name+' is met alone first');
  assert.equal(row.phases[2].strings[0][0],'goodnight');
});

test('the root, the spears and both feet can be walked out of from anywhere',()=>{
  for (const {boss,target,where} of stands(7)) {
    for (const name of ['root','spears']) {
      const m=row.moves[name], {areas}=bossWarning(m,boss,target), out=walkTo(target,boss,q=>clear(areas,q));
      assert.ok(out.d<=WALK*(m.windup-REACT),name+' '+out.d+' '+where);
    }
    for (const name of ['feet','shield']) {
      const w=bossWarning(row.moves[name],boss,target);
      let p=target, clock=REACT;
      for (const part of w.parts) {
        // Clear of this one, and as near as that allows to ground that is clear of the next as well.
        const next=w.parts[w.parts.indexOf(part)+1], most=WALK*(part.at-clock), both=next && walkTo(p,boss,q=>clear(part.areas,q) && clear(next.areas,q),most);
        const step=both && both.d<=most ? both : walkTo(p,boss,q=>clear(part.areas,q));
        assert.ok(step.d<=WALK*(part.at-clock)+1,`${name} ${step.d} in ${(part.at-clock).toFixed(2)} `+where);
        if (step.d) { p=step.q; clock=part.at; } else if (clock!==REACT) clock=part.at;
      }
    }
  }
});

test('the shield goes all the way round and comes back once more over the first quarter',()=>{
  const {parts}=bossWarning(row.moves.shield,{x:court.x,y:court.y},{x:court.x,y:court.y+300});
  const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
  assert.equal(parts.length,5);
  assert.ok(Math.abs(turn(parts[4].from-parts[0].from))<1e-9,'the last is the first again');
  assert.ok(Math.abs(parts.slice(0,4).reduce((a,p)=>a+p.arc,0)-TAU)<1e-9,'a full circle');
  assert.ok(parts.every((p,i)=>!i || p.at>parts[i-1].at));
});

test('five lamps, one lit, the first under the partner; it moves to a neighbour every other string and says so',()=>{
  const sim=createDataArenaSimulation(config), s=sim.getState(), b=s.relay.boss, p=s.player, r=s.rivals[0];
  assert.equal(b.lamp.index,0); assert.ok(b.lamp.y>court.y+150,'below the middle, where the partner comes in');
  const lit=[]; let strings=0, last=b.lamp.index;
  for (let i=0;i<60*150;i++) {
    p.hp=p.maxHp; r.hp=Math.max(r.hp,r.maxHp*.8); sim.step({moveX:Math.cos(i/150),moveY:Math.sin(i/150)});
    for (const e of sim.drainEvents()) {
      if (e.beat==='REST' || e.beat==='KNEEL') strings++;
      if (e.beat==='LAMP') { lit.push(b.lamp.index); const d=Math.abs(b.lamp.index-last); assert.ok(d===1 || d===4,'a neighbour'); last=b.lamp.index; }
    }
    assert.equal(b.lamp.index,last,'never without a word');
    assert.ok(courtRatio(b.lamp.x,b.lamp.y,b.lamp.r*.6)<=1,'on the court');
  }
  assert.ok(new Set(lit).size>=3 && Math.abs(lit.length-strings/row.lamps.every)<=1,JSON.stringify({lit,strings}));
});

test('a lamp can be reached in the time of the next string, and he can be fought from inside its light',()=>{
  const lamps=Array.from({length:5},(_,i)=>({x:court.x+court.rx*row.lamps.ring*Math.cos(Math.PI/2+i*TAU/5),y:court.y+court.ry*row.lamps.ring*Math.sin(Math.PI/2+i*TAU/5)}));
  for (let i=0;i<5;i++) assert.ok(far(lamps[i],lamps[(i+1)%5])-row.lamps.radius<WALK*2.4,'from the middle of one to the edge of the next');
  for (const l of lamps) for (let i=0;i<12;i++) {
    const boss=at(court,i*TAU/12,row.leash), near=Math.max(130,far(l,boss)-row.lamps.radius);
    assert.ok(near<=440,'in reach of him from inside: '+near);
  }
});

test('the same blow: less than half out of the dark, more in the light, the most while he catches his breath',()=>{
  const boss={x:court.x,y:court.y,hp:1000,maxHp:1000,radius:103,facing:1}, p={x:court.x,y:court.y+400,hp:100,maxHp:100,radius:24}, rung=[];
  const fight=createBossFight(row,boss,p,{emit:e=>{ if (e.beat==='BLOCK') rung.push(e); },damage:()=>false,perfectDodge(){},facing8:()=>0}), b=fight.state;
  const seen={WALK:0,WARN:0,REST:0};
  for (let i=0;i<60*60;i++) {
    fight.step(1/60);
    if (!(b.action in seen)) continue;
    seen[b.action]++;
    const inside=fight.taken({x:b.lamp.x+60,y:b.lamp.y}), out=fight.taken({x:b.lamp.x+b.lamp.r+20,y:b.lamp.y});
    if (b.action==='REST') assert.ok(inside===out && inside>=row.vulnerability);
    else { assert.equal(inside,row.lamps.lit); assert.equal(out,row.lamps.dark); }
  }
  assert.ok(Object.values(seen).every(n=>n>100));
  assert.ok(rung.length>=20 && rung.length<=60*60/17);
});

test('every clock stays inside its outline and fills it at the end',()=>{
  for (const name of ['root','feet','shield','spears']) for (let i=0;i<16;i++) {
    const boss=at(court,i,200), w=bossWarning(row.moves[name],boss,at(court,i*Math.PI/8,480));
    for (const t of [.25,.5,.75,.95]) {
      const all={areas:bossFill(w,t)}; let inked=0;
      for (let x=court.left+16;x<court.right;x+=32) for (let y=court.top+16;y<court.bottom;y+=32) {
        if (!bossContains(all,{x,y})) continue;
        inked++; assert.ok(bossContains(w,{x,y}),name+' '+t);
      }
      assert.ok(inked>0,name+' shows a clock at '+t);
    }
    assert.deepEqual(bossFill(w,1),w.areas);
  }
});

test('a replacement lands clear of every attack, at every tier',()=>{
  for (const tier of Object.keys(BOSS_TIERS)) for (let i=0;i<48;i++) {
    const a=i*Math.PI/24, hard=bossAtTier(row,tier), boss=at(court,a,row.leash);
    for (const name of Object.keys(hard.moves)) {
      const w=bossWarning(hard.moves[name],boss,{x:court.x-900*Math.cos(a),y:court.y-560*Math.sin(a)}), p=bossEntry(boss,w);
      assert.ok(!bossContains(w,p) && far(p,boss)>=149,name+' '+tier);
    }
  }
});

// The lamp rule per blow, in real fights with the real kits. A bot's total time cannot show it: it rested through more than
// half the boss's HP, where the lamp does nothing, and moves queued before a dodge pinned it (2026-12-22, 8 cast-clock
// offsets: the old "faster and with less lost" passed at 1 of 8 on the old kits too).
test('a blow from the light weighs about four from the dark, in a real fight with the real kits',()=>{
  const runs=[1,2,3].map(seed=>playBoss({zone:6,seed,react:.2,reads:.95,lamp:true}));
  assert.ok(runs.every(r=>r.won));
  const by={}, med=x=>[...x].sort((a,b)=>a-b)[x.length>>1];
  for (const r of runs) for (const [id,o] of Object.entries(r.blows)) { const a=by[id]??={lit:[],dark:[]}; a.lit.push(...o.lit); a.dark.push(...o.dark); }
  const both=Object.entries(by).filter(([,o])=>o.lit.length>=4&&o.dark.length>=4);
  console.log(JSON.stringify(Object.fromEntries(both.map(([id,o])=>[id,[med(o.lit).toFixed(1),med(o.dark).toFixed(1),o.lit.length,o.dark.length]]))));
  assert.ok(both.length>=2);
  for (const [id,o] of both) assert.ok(med(o.lit)>2.5*med(o.dark),id);
});

test('the hardest of the six',()=>{
  assert.equal(row.speciesId,'species-222');
  for (const m of Object.values(row.moves)) assert.ok(m.shape==='ALL' ? m.damage===.7 : m.damage>=.28 && m.damage<=.43);
  // One fight ends anywhere between 0 and .6, so six of them said little. Thirty of each on 2026-12-24: .37 here, .30 in zone 3.
  const first=zone=>Array.from({length:12},(_,i)=>playBoss({zone,seed:i+1,power:.85,react:.35,reads:.6})).reduce((a,r)=>a+r.left,0)/12;
  const early=[1,2,3].map(first), last=first(6); console.log('health left after a first try: '+[...early,last].map(n=>n.toFixed(2)));
  assert.ok(last>=Math.max(...early)-.05);
});

test('stage 6-6 is this fight, on its own ground',()=>{
  assert.equal(campaignMechanic(6,6),LAST_LAMP);
  assert.ok(BOSS_FIELDS[LAST_LAMP.field],'the ground is painted');
  assert.notEqual(LAST_LAMP.field,FAR_SIGHT.field);
});

// Exercise the presentation at simulation tick boundaries, including the
// no-answer path. Supplying only part() also catches a return to vector ink.
test('6-6 rescue releases on EXPEL, recoils and vanishes in the encounter pool', () => {
  const draw = (tick, still = false, release = 480) => {
    const rescue = { tick, release:tick < release ? null : release, echo:479,
      fromX:court.x, fromY:court.y, bossX:court.x, bossY:court.y };
    const state = { rescue, age:tick/60 };
    const parts = [];
    lampLife({ state, still, part:(key, phase, x, y) => parts.push({key, phase, x, y}) });
    assert.ok(parts.length < 32, 'leave room for the tier edge');
    return parts;
  };
  const lord = parts => parts.find(p => p.key === 'boss-rescue/lord');
  const bound = draw(360).map(p => p.key);
  for (const clip of ['cord', 'bindFront', 'bindBack', 'knock'])
    assert.ok(bound.includes('boss-rescue/'+clip));
  for (const release of [480, 714]) {
    const frames = new Set();
    for (let elapsed = 0; elapsed <= 327; elapsed++) {
      const parts = draw(release + elapsed, false, release);
      const body = lord(parts);
      assert.equal(!!body, elapsed >= 165 && elapsed < 237);
      if (body) frames.add(Math.floor(body.phase * 6));
      if (elapsed >= 271) assert.ok(parts.every(p => !p.key.startsWith('boss-rescue/')));
    }
    assert.deepEqual([...frames], [0,1,2,3,4,5]);
  }
  assert.ok(lord(draw(663)).x - lord(draw(645)).x > 250);
  assert.ok(lord(draw(665)).x > lord(draw(685)).x);
  assert.ok(draw(723).some(p => p.key === 'boss-rescue/void'));
  assert.deepEqual(draw(360,true), draw(383,true));
  assert.deepEqual(draw(645,true), draw(708,true));
  assert.ok(lord(draw(645,true)));
  assert.ok(!lord(draw(730,true)));
});
