// Acceptance tests for stage 5-6, the hawk that aims at whoever is farthest away and flies off when anybody comes
// near. Where the four before it are beaten by keeping clear, this one is beaten by going in: far off the spears fall
// and a blow loses its weight, and the opening is the dive that leaves its spear in the sand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignMechanic, campaignRivals } from '../src/championship/contracts/productCampaign.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { bossContains, bossWarning, bossFill, court, courtRatio, bossEntry, createBossFight } from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import { BOSS_FIELDS, BOSS_TIERS, SHIELD_OATH, FAR_SIGHT, bossAtTier } from '../src/championship/modes/dataArena/dataArenaBossData.js';
import { playBoss } from './support/bossPlayer.mjs';

const row = FAR_SIGHT, TAU = Math.PI*2;
const far = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const at = (p,angle,d) => ({x:p.x+d*Math.cos(angle),y:p.y+d*Math.sin(angle)});
const WALK = 183, REACT = .3, PAD = 8; // the slowest partner, seconds before the feet move, px past a line before it is trusted
const clear = (areas,p) => [0,1,2,3,4,5,6,7].every(i=>!bossContains({areas},at(p,i*TAU/8,PAD)));
const config = { seed:23, mode:'RELAY', relayRules:'pb', moveSystem:'v2', relayArenaId:'field_bm06_01', relayMechanic:row,
  relayRivals:campaignRivals(5,6), relayFieldControls:true, relayManualBurst:true, relayPlayerSide:'left',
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
    if (courtRatio(q.x,q.y,20)<=1 && far(q,boss)>=129 && far(at(p,i*TAU/48,d/2),boss)>=124 && good(q)) return {d,q};
  }
  return {d:Infinity};
}

test('a thrown spear and a fan of them cross the whole court, start on the partner, and one step aside is enough',()=>{
  let n=0;
  for (const {boss,target,where} of stands()) for (const name of ['volley','javelin']) {
    const m=row.moves[name], w=bossWarning(m,boss,target);
    if (far(target,boss)>m[name==='volley' ? 'inner' : 'from']+4) assert.ok(bossContains(w,target),name+' starts on the partner '+where);
    const out=walkTo(target,boss,q=>clear(w.areas,q));
    assert.ok(out.d<=WALK*(m.windup-REACT),name+' '+out.d+' '+where);
    n++;
  }
  assert.ok(n>3000);
});

test('under its wings no spear falls',()=>{
  for (const {boss,target} of stands()) for (const name of ['volley','javelin','storm']) {
    const w=bossWarning(row.moves[name],boss,target);
    for (let i=0;i<24;i++) for (const d of [130,165,195]) assert.ok(!bossContains(w,at(boss,i*TAU/24,d)),name);
  }
});

test('the rings close in from the rim: step in over the first edge, then back out behind it',()=>{
  const m=row.moves.storm;
  for (const {boss,target,where} of stands()) {
    const w=bossWarning(m,boss,target), {parts}=w;
    assert.ok(parts.every((p,i)=>!i || p.at>parts[i-1].at && p.r1===parts[i-1].r0 && p.r0<p.r1),'outside first '+where);
    assert.ok(Math.abs(parts.at(-1).r0-m.inner)<1e-6);
    // Walked ring by ring: where the partner stands when the next one falls is always clear of it. The first step can
    // be taken as soon as the rings are seen; after that there is one beat for each.
    let p=target, clock=REACT;
    for (const part of parts) {
      const step=walkTo(p,boss,q=>clear(part.areas,q));
      assert.ok(step.d<=WALK*(part.at-clock),`${step.d} in ${part.at-clock} `+where);
      if (step.d) { p=step.q; clock=part.at; } else if (clock!==REACT) clock=part.at;
    }
  }
});

test('the dive lands on the spot it showed, aloft nothing reaches it, and the spear sticks',()=>{
  const sim=createDataArenaSimulation(config), s=sim.getState(), b=s.relay.boss, p=s.player, r=s.rivals[0];
  let mark=null, dives=0, aloft=0;
  for (let i=0;i<60*120;i++) {
    p.hp=p.maxHp; r.hp=Math.max(r.hp,r.maxHp*.7);
    const before=r.hp;
    sim.step({moveX:Math.cos(i/140),moveY:Math.sin(i/140),autoAim:true,fire:true});
    if (b.action==='WARN' && b.move==='dive') { mark=b.warning.centres[0]; if (b.age>.2) { aloft++; assert.ok(r.hp>=before-1e-6,'out of reach'); } }
    for (const e of sim.drainEvents()) if (e.beat==='LAND' && e.move==='dive') {
      dives++; assert.ok(far(r,mark)<30,'on the mark: '+far(r,mark));
      assert.ok(courtRatio(r.x,r.y,100)<=1.001,'its body fits on the court');
    }
    if (b.action==='WARN' && b.move!=='dive') assert.ok(far(r,court)<=row.leash+1,'back on its own ground before the next attack: '+far(r,court));
  }
  assert.ok(dives>=6 && aloft>200,JSON.stringify({dives,aloft}));
  const w=bossWarning(row.moves.dive,{x:court.x,y:court.y},{x:court.x+700,y:court.y});
  assert.ok(row.moves.dive.radius+PAD<=WALK*(row.moves.dive.windup-REACT)+2,'walked out of');
  assert.equal(w.centres.length,1);
  assert.ok(row.moves.dive.rest>=row.rest+1);
});

test('come near and it flies over your head to the other side',()=>{
  const sim=createDataArenaSimulation(config), s=sim.getState(), b=s.relay.boss, p=s.player, r=s.rivals[0];
  let flew=0, stayed=0, from=null;
  for (let i=0;i<60*120;i++) {
    p.hp=p.maxHp; r.hp=Math.max(r.hp,r.maxHp*.7);
    const dx=r.x-p.x, dy=r.y-p.y, d=Math.hypot(dx,dy)||1;
    sim.step(d>150 ? {moveX:dx/d,moveY:dy/d} : {}); sim.drainEvents();
    if (b.action==='WALK' && b.flit && !from) from={x:r.x,y:r.y,p:{x:p.x,y:p.y}};
    if (b.action==='WARN' && from) { if (far(r,from.p)>far(from,from.p)+90) flew++; else stayed++; from=null; }
  }
  assert.ok(flew>=6 && flew>stayed*2,JSON.stringify({flew,stayed}));
});

test('every clock stays inside its outline and fills it at the end',()=>{
  for (const name of ['volley','javelin','storm','downdraft','dive']) for (let i=0;i<16;i++) {
    const boss=at(court,i,200), w=bossWarning(row.moves[name],boss,at(court,i*Math.PI/8,480));
    for (const t of [.2,.4,.7,.95]) {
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

test('the same blow is worth less than half from afar, all of it close up, the most while the spear is stuck',()=>{
  const boss={x:court.x,y:court.y,hp:1000,maxHp:1000,radius:103,facing:1}, p={x:court.x,y:court.y+500,hp:100,maxHp:100,radius:24}, rung=[];
  const fight=createBossFight(row,boss,p,{emit:e=>{ if (e.beat==='BLOCK') rung.push(e); },damage:()=>false,perfectDodge(){},facing8:()=>0}), b=fight.state;
  const seen={WALK:0,WARN:0,REST:0};
  for (let i=0;i<60*60;i++) {
    fight.step(1/60);
    if (!(b.action in seen) || b.submerged) continue;
    seen[b.action]++;
    const near=fight.taken(at(boss,1,200)), away=fight.taken(at(boss,1,600));
    if (b.action==='REST') assert.ok(near===away && near>=row.vulnerability);
    else { assert.equal(near,row.wind.near); assert.equal(away,row.wind.far); }
  }
  assert.ok(Object.values(seen).every(n=>n>100));
  assert.ok(rung.length>=20 && rung.length<=60*60/17);
});

test('going in wins it faster than hanging back',()=>{
  const many=o=>[1,2,3,4,5,6].map(seed=>playBoss({zone:5,seed,react:.25,reads:.93,...o}));
  const sum=list=>({won:list.filter(r=>r.won).length,seconds:list.reduce((a,r)=>a+r.seconds,0)/list.length,bars:list.reduce((a,r)=>a+r.bars,0)/list.length});
  const bold=sum(many({})), shy=sum(many({patient:true,gap:500}));
  console.log(JSON.stringify({bold,shy}));
  assert.ok(bold.won>=5 && shy.won>=4);
  assert.ok(bold.seconds<shy.seconds*.92);
});

test('one notch harder than 4-6',()=>{
  assert.equal(row.speciesId,'species-180');
  assert.ok(row.rest<SHIELD_OATH.rest && row.hp>SHIELD_OATH.hp);
  for (const m of Object.values(row.moves)) assert.ok(m.shape==='ALL' ? m.damage===.7 : m.damage>=.28 && m.damage<=.43);
});

test('stage 5-6 is this fight, on its own ground',()=>{
  assert.equal(campaignMechanic(5,6),FAR_SIGHT);
  assert.ok(BOSS_FIELDS[FAR_SIGHT.field],'the ground is painted');
  assert.notEqual(FAR_SIGHT.field,SHIELD_OATH.field);
});
