// Acceptance tests for stage 4-6, the shield knight who will not turn round. Its string never stops, what stands in
// front of the shield hardly marks it, and only the shield driven into the ice leaves it open. Subaru's hints are the
// whole fight: "The shield is down. Back!" and "Two moves, no gap between. Don't get greedy."
import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignMechanic, campaignRivals } from '../src/championship/contracts/productCampaign.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { bossContains, bossWarning, bossFill, court, courtRatio, bossEntry, createBossFight } from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import { BOSS_FIELDS, OLD_GROWTH, LAME_FOOT, SHIELD_OATH } from '../src/championship/modes/dataArena/dataArenaBossData.js';
import { playBoss } from './support/bossPlayer.mjs';

const row = SHIELD_OATH, TAU = Math.PI*2;
const far = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const at = (p,angle,d) => ({x:p.x+d*Math.cos(angle),y:p.y+d*Math.sin(angle)});
const WALK = 183, REACT = .3, PAD = 8; // the slowest partner, seconds before the feet move, px past a line before it is trusted
const within = (part,p) => bossContains({areas:part.areas},p);
const clear = (part,p) => [0,1,2,3,4,5,6,7].every(i=>!within(part,at(p,i*TAU/8,PAD)));
const config = { seed:19, mode:'RELAY', relayRules:'pb', moveSystem:'v2', relayArenaId:'field_bm04_01', relayMechanic:row,
  relayRivals:campaignRivals(4,6), relayFieldControls:true, relayManualBurst:true, relayPlayerSide:'left',
  partnerId:'ember-lizard', relayReserveId:'frost-drake', relayThirdId:'corona-cub' };

function* stands() {
  for (let i=0;i<24;i++) for (const reach of [0,.5,1]) {
    const boss=at(court,i*Math.PI/12,row.leash*reach);
    for (let j=0;j<24;j++) for (const d of [.2,.45,.7,.94]) {
      const b=j*Math.PI/12+.1, target={x:court.x+court.rx*d*Math.cos(b),y:court.y+court.ry*d*Math.sin(b)};
      if (far(target,boss)>=129) yield {boss,target,where:JSON.stringify({boss,target})};
    }
  }
}
function walkTo(p,boss,good) {
  for (let d=0;d<=420;d+=6) for (let i=0;i<48;i++) {
    const q=at(p,i*TAU/48,d);
    if (courtRatio(q.x,q.y,20)<=1 && far(q,boss)>=129 && far(at(p,i*TAU/48,d/2),boss)>=124 && good(q)) return d;
  }
  return Infinity;
}

test('the shield lands, then the ice splits: one crack runs at the partner, and there is ground between any two',()=>{
  const m=row.moves.slam; let n=0;
  for (const {boss,target,where} of stands()) {
    const w=bossWarning(m,boss,target), [disc,cracks]=w.parts;
    assert.equal(w.parts.length,2); assert.ok(Math.abs(cracks.at-disc.at-m.gap)<1e-9);
    assert.ok(within(disc,target) || within(cracks,target),'it is aimed at the partner '+where);
    if (within(disc,target)) assert.ok(walkTo(target,boss,q=>clear(disc,q))<=WALK*(disc.at-REACT),'out of the disc in time '+where);
    const out=walkTo(target,boss,q=>clear(disc,q) && clear(cracks,q));
    assert.ok(out<=WALK*(cracks.at-REACT),'clear of both: '+out+' '+where);
    n++;
  }
  assert.ok(n>1500);
});

test('a charge runs down the line it drew, takes the knight with it, and never off its own ground',()=>{
  const sim=createDataArenaSimulation(config), s=sim.getState(), b=s.relay.boss, p=s.player, r=s.rivals[0];
  r.hp=r.maxHp*.6; let from=null, line=null, ran=0, most=0;
  for (let i=0;i<60*150;i++) {
    p.hp=p.maxHp; r.hp=Math.max(r.hp,r.maxHp*.5);
    sim.step({moveX:Math.cos(i/110),moveY:Math.sin(i/110)});
    for (const e of sim.drainEvents()) {
      if (e.beat==='WARN' && e.move==='rush') { from={x:r.x,y:r.y}; line=b.warning; }
    }
    if (from && b.action==='REST' || from && b.action==='WALK') {
      const moved=far(from,r); most=Math.max(most,moved); ran++;
      if (moved>2) assert.ok(Math.abs(Math.sin(Math.atan2(r.y-from.y,r.x-from.x)-line.aim))*moved<30,'along the line');
      from=null;
    }
    assert.ok(far(r,court)<=row.leash+1e-6,'on its own ground');
  }
  assert.ok(ran>=4 && most>150,JSON.stringify({ran,most}));
});

test('a row of shields crosses the court with one place open, one step away',()=>{
  const m=row.moves.wall; let n=0;
  for (const {boss,target,where} of stands()) {
    const w=bossWarning(m,boss,target);
    assert.ok(bossContains(w,target),'it starts on the partner '+where);
    const out=walkTo(target,boss,q=>clear(w,q));
    assert.ok(out<=WALK*(m.windup-REACT),out+' '+where);
    assert.ok(!bossContains(w,at(boss,w.aim+Math.PI,180)),'behind the knight is safe');
    n++;
  }
  assert.ok(n>1500);
});

test('every clock stays inside its outline and fills it at the end',()=>{
  for (const name of ['slam','bash','rush','wall']) for (let i=0;i<16;i++) {
    const boss=at(court,i,200), w=bossWarning(row.moves[name],boss,at(court,i*Math.PI/8,480));
    for (const t of [.15,.4,.7,.95]) {
      const all={areas:bossFill(w,t)}; let inked=0;
      for (let x=court.left+16;x<court.right;x+=40) for (let y=court.top+16;y<court.bottom;y+=40) {
        if (!bossContains(all,{x,y})) continue;
        inked++; assert.ok(bossContains(w,{x,y}),name+' '+t);
      }
      assert.ok(inked>0,name+' shows a clock at '+t);
    }
    assert.deepEqual(bossFill(w,1),w.areas);
  }
});

test('a replacement lands clear of every attack',()=>{
  for (let i=0;i<48;i++) {
    const a=i*Math.PI/24, boss=at(court,a,row.leash);
    for (const name of Object.keys(row.moves)) {
      const w=bossWarning(row.moves[name],boss,{x:court.x-900*Math.cos(a),y:court.y-560*Math.sin(a)}), p=bossEntry(boss,w);
      assert.ok(!bossContains(w,p) && far(p,boss)>=380,name);
    }
  }
});

test('the same blow: a third of it from the front, all of it from behind, the most while the shield is in the ice',()=>{
  const boss={x:court.x,y:court.y,hp:1000,maxHp:1000,radius:103,facing:1}, p={x:court.x,y:court.y+400,hp:100,maxHp:100,radius:24}, rung=[];
  const fight=createBossFight(row,boss,p,{emit:e=>{ if (e.beat==='BLOCK') rung.push(e); },damage:()=>false,perfectDodge(){},facing8:()=>0}), b=fight.state;
  const seen={WALK:0,WARN:0,REST:0};
  for (let i=0;i<60*60;i++) {
    fight.step(1/60);
    if (!(b.action in seen)) continue;
    seen[b.action]++;
    const before=rung.length, front=fight.taken(at(boss,b.face,300)), side=fight.taken(at(boss,b.face+Math.PI/2,300)), back=fight.taken(at(boss,b.face+Math.PI,300));
    if (b.action==='REST') { assert.ok(front>=row.vulnerability && front===back); assert.equal(rung.length,before); }
    else { assert.equal(front,row.shield.front); assert.equal(side,row.shield.back); assert.equal(back,row.shield.back); }
  }
  assert.ok(Object.values(seen).every(n=>n>100));
  assert.ok(row.shield.back>=row.shield.front*3 && row.vulnerability>row.shield.back*1.5);
  assert.ok(rung.length>=20 && rung.length<=60*60/17,'a turned blow rings, at most every third of a second: '+rung.length);
  assert.ok(rung.every(e=>Number.isFinite(e.angle)),'and says which way');
});

test('two moves with no gap between, and the opening comes only when the shield is in the ice',()=>{
  assert.ok(row.link<=.2);
  assert.ok(row.moves.slam.rest>=row.rest+1);
  assert.equal(row.phases[0].strings[0][0],'slam');
  for (const p of row.phases) {
    assert.ok(p.strings.some(s=>s.length===2 && s[1]!==undefined),'a pair in every phase');
    assert.ok(p.strings.filter(s=>s.at(-1)==='slam').length>=2,'the opening comes round often');
  }
  assert.equal(row.phases[2].strings[0][0],'whiteout');
});

test('greed loses it, patience wins it, and going round it is the quickest and cleanest way',()=>{
  // 24 fights: six were too few to tell (the same rules gave 1.5 to 1.9 depending on the six). With the PB power moves
  // the greedy lost 1.73 times as much health as the patient, with the partners' own specials 1.62 times.
  const many=(o,n=24)=>Array.from({length:n},(_,i)=>i+1).map(seed=>playBoss({zone:4,seed,react:.25,reads:.93,...o}));
  const sum=list=>({won:list.filter(r=>r.won).length,seconds:list.reduce((a,r)=>a+r.seconds,0)/list.length,bars:list.reduce((a,r)=>a+r.bars,0)/list.length});
  const greedy=sum(many({})), patient=sum(many({patient:true,gap:330})), round=sum(many({patient:true,flank:true,gap:200},6));
  console.log(JSON.stringify({greedy,patient,round}));
  assert.ok(patient.won>=22 && round.won>=5);
  assert.ok(greedy.bars>patient.bars*1.5);
  assert.ok(round.seconds<patient.seconds && round.bars<=patient.bars);
});

test('one notch harder than 3-6: shorter rests, a blow within the same bounds',()=>{
  assert.equal(row.speciesId,'species-153');
  assert.ok(row.rest<LAME_FOOT.rest);
  for (const m of Object.values(row.moves)) assert.ok(m.shape==='ALL' ? m.damage===.7 : m.damage>=.28 && m.damage<=.43);
});

test('stage 4-6 is this fight, on its own ground',()=>{
  assert.equal(campaignMechanic(4,6),SHIELD_OATH);
  assert.ok(BOSS_FIELDS[SHIELD_OATH.field],'the ground is painted');
  assert.notEqual(SHIELD_OATH.field,OLD_GROWTH.field);
});
