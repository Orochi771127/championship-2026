// Owner 2026-12-20: 「每隻王的第三階段，都要用一個幾乎全地圖的範圍大招，玩家只能靠盾來擋下，或是跑到最邊緣」
// and 困難 / 地獄 / 巔峰: faster attacks, a little more ground, and at 巔峰 one hit is the end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignMechanic, campaignRivals } from '../src/championship/contracts/productCampaign.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { relaySpeciesStats } from '../src/championship/modes/dataArena/dataArenaSpeciesStats.js';
import { bossContains, bossWarning, bossFill, bossEntry, court, courtRatio } from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import { BOSS_TIERS } from '../src/championship/modes/dataArena/dataArenaBossData.js';

const TIERS = Object.keys(BOSS_TIERS);
const ZONES = [1,2,3,4,5,6].filter(zone => campaignMechanic(zone,6)?.kind === 'BOSS');
const team = ['ember-lizard','frost-drake','corona-cub'];
const bigOf = row => Object.keys(row.moves).find(id => row.moves[id].shape === 'ALL');
const speed = p => p.speed*relaySpeciesStats(p.speciesId).spd;
const slow = [...RELAY_ROSTER].sort((a,b) => speed(a)-speed(b))[0];
const fight = (zone, tier, extra={}) => createDataArenaSimulation({
  seed:19, mode:'RELAY', relayRules:'pb', moveSystem:'v2', relayArenaId:'field_bm02_01', relayMechanic:campaignMechanic(zone,6,tier),
  relayRivals:campaignRivals(zone,6), relayFieldControls:true, relayManualBurst:true, partnerId:team[0], relayReserveId:team[1],
  relayThirdId:team[2], relayPlayerSide:'left', partnerPower:Object.fromEntries(team.map(id=>[id,.85])), ...extra });

// A fight that stands in the last phase, stopped on the first frame of the big one.
function toBig(zone, tier, extra) {
  const sim = fight(zone,tier,extra), s = sim.getState(), b = s.relay.boss, r = s.rivals[0], id = bigOf(campaignMechanic(zone,6,tier));
  r.hp = r.maxHp*.3;
  for (let i=0; i<60*90; i++) {
    s.player.hp = s.player.maxHp;
    if (b.action === 'WARN' && b.move === id) { sim.drainEvents(); return { sim, s, b, r, p:s.player, w:b.warning }; }
    sim.step({});
  }
  throw new Error(`${zone} ${tier}: the big one never came`);
}
// Out of reach of everything: on the rim for the big one, untouchable for the rest.
const safe = p => { p.hp = p.maxHp; p.x = court.x; p.y = court.y+court.ry*.96; p.invulnerable = 1; };
// Every warning drawn around one spot, as a share of the court.
const share = (move, boss, target) => {
  const w = bossWarning(move,boss,target);
  let inside = 0, all = 0;
  for (let x=court.left; x<court.right; x+=18) for (let y=court.top; y<court.bottom; y+=18) {
    if (courtRatio(x,y) > 1) continue;
    all++; if (bossContains(w,{x,y})) inside++;
  }
  return inside/all;
};

test('the last phase opens with the big one and brings it back every round; the first two never have it',()=>{
  for (const zone of ZONES) for (const tier of TIERS) {
    const row = campaignMechanic(zone,6,tier), id = bigOf(row);
    assert.ok(id,`${zone}-6 has no big one`);
    assert.deepEqual(row.phases[2].strings[0],[id]);
    assert.ok(row.phases.slice(0,2).every(phase => !phase.strings.flat().includes(id)));
    const sim = fight(zone,tier), s = sim.getState(), r = s.rivals[0], seen = [];
    r.hp = r.maxHp*.3;
    for (let i=0; i<60*80 && seen.filter(m=>m===id).length<2; i++) {
      safe(s.player); r.hp = Math.max(r.hp,r.maxHp*.2);
      sim.step({});
      for (const e of sim.drainEvents()) if (e.beat === 'WARN' && e.phase === 3) seen.push(e.move);
    }
    assert.equal(seen[0],id);
    assert.equal(seen.filter(m=>m===id).length,2);
  }
});

test('the big one covers nearly the whole field; only the outermost ring is safe, at every bearing',()=>{
  for (const zone of ZONES) for (const tier of TIERS) {
    const { b, r, w } = toBig(zone,tier), move = campaignMechanic(zone,6,tier).moves[b.move];
    assert.ok(Math.hypot(r.x-court.x,r.y-court.y)<1,'called from the middle');
    assert.ok(share(move,r,{x:court.x,y:court.y+400})>=.74);
    for (let i=0; i<72; i++) {
      const a = i*Math.PI/36, at = k => ({ x:court.x+court.rx*k*Math.cos(a), y:court.y+court.ry*k*Math.sin(a) });
      assert.ok(!bossContains(w,at(.955)),'the rim is safe');
      for (const k of [.2,.5,.8,.86]) assert.ok(bossContains(w,at(k)));
    }
    for (const t of [.1,.5,.9]) for (const poly of bossFill(w,t)) for (const p of poly) assert.ok(courtRatio(p.x,p.y)<=move.reach+1e-9);
    assert.deepEqual(bossFill(w,1),w.areas);
  }
});

test('a raised guard stops all of it, a dash stops none, the rim is safe',()=>{
  for (const zone of ZONES) for (const tier of TIERS) for (const way of ['stand','dash','guard','rim']) {
    const { sim, s, b, p, w } = toBig(zone,tier), full = p.hp;
    let hit = null, block = null, perfect = 0;
    for (let i=0; i<60*5 && b.action === 'WARN'; i++) {
      if (way === 'rim') { p.x = court.x; p.y = court.y+court.ry; }
      sim.step(way === 'guard' ? { guard:b.left<.25 } : way === 'dash' && b.left<.1 ? { dash:true, moveX:1 } : {});
      for (const e of sim.drainEvents()) {
        if (e.type === 'PLAYER_HIT') hit = e;
        if (e.type === 'GUARD_BLOCK') block = e;
        if (/PERFECT/.test(e.type)) perfect++;
      }
    }
    const note = `${zone}-6 ${tier} ${way}`;
    assert.ok(w.areas.length,note);
    if (way === 'guard') { assert.ok(block && !hit,note); assert.equal(p.hp,full,note); }
    else if (way === 'rim') { assert.ok(!hit,note); assert.equal(p.hp,full,note); }
    else {
      assert.ok(hit && !perfect,note);
      if (tier === 'APEX') assert.ok(p.hp<=0 || s.relay.active!==0,note);
      else assert.ok(Math.abs(hit.amount/p.maxHp-campaignMechanic(zone,6,tier).moves[b.move].damage)<.02,note);
    }
  }
});

test('the slowest partner, 160 ms late and standing beside the gatekeeper, still reaches the rim',()=>{
  for (const tier of TIERS) for (const bearing of [0,.4,Math.PI/2,Math.PI*.8,-Math.PI/2]) {
    const { sim, b, p, r, w } = toBig(ZONES[0],tier,{ partnerId:slow.id });
    p.x = r.x+145*Math.cos(bearing); p.y = r.y+145*Math.sin(bearing);
    const up = p.y<court.y ? -1 : 1;
    let walked = null;
    while (b.action === 'WARN') {
      sim.step(w.windup-b.left>.16 ? { moveX:0, moveY:up, dash:p.dashCharges>0 } : {});
      if (walked == null && !bossContains(w,p)) walked = b.left;
    }
    assert.ok(sim.drainEvents().every(e => e.type !== 'PLAYER_HIT'),`${tier} ${bearing.toFixed(1)}`);
    assert.ok(walked>.05,`${tier} ${bearing.toFixed(1)} arrives with ${walked}`);
  }
});

test('whoever steps in during the big one lands on safe ground',()=>{
  for (const zone of ZONES) for (const tier of TIERS) {
    const { r, w } = toBig(zone,tier), p = bossEntry(r,w);
    assert.ok(!bossContains(w,p) && courtRatio(p.x,p.y,25)<=1.001);
  }
});

test('each tier attacks more often, covers more ground, has more health and hits harder than the one below',()=>{
  for (const zone of ZONES) {
    assert.deepEqual(campaignMechanic(zone,6,'NORMAL'),campaignMechanic(zone,6));
    const beats = [], cover = [];
    for (const tier of TIERS) {
      const row = campaignMechanic(zone,6,tier), sim = fight(zone,tier), s = sim.getState(), r = s.rivals[0];
      const below = TIERS[TIERS.indexOf(tier)-1];
      if (below) {
        const easier = campaignMechanic(zone,6,below);
        assert.ok(row.hp>easier.hp);
        for (const id of Object.keys(row.moves)) assert.ok(row.moves[id].damage>easier.moves[id].damage && row.moves[id].damage<1);
      }
      let n = 0;
      for (let i=0; i<60*60; i++) {
        safe(s.player);
        r.hp = r.maxHp*.5; sim.step({});
        for (const e of sim.drainEvents()) if (e.beat === 'WARN') n++;
      }
      beats.push(n);
      cover.push(Object.fromEntries(Object.entries(row.moves).map(([id,m]) => [id,share(m,{x:court.x,y:court.y},{x:court.x+90,y:court.y+260})])));
    }
    for (let i=1; i<TIERS.length; i++) {
      assert.ok(beats[i]>beats[i-1],`${zone}-6 ${beats}`);
      for (const id of Object.keys(cover[0])) assert.ok(cover[i][id]>cover[i-1][id] && cover[i][id]<1,`${zone}-6 ${TIERS[i]} ${id} ${cover.map(c=>c[id].toFixed(3))}`);
    }
    console.log(zone+'-6 attacks a minute '+beats.join(' / '));
  }
});

test('巔峰: one clean hit ends a partner at full health, whatever it is; a guarded one does not',()=>{
  for (const zone of ZONES) for (const guard of [false,true]) {
    const sim = fight(zone,'APEX'), s = sim.getState(), b = s.relay.boss;
    let hit = null, down = false;
    for (let i=0; i<60*60 && !hit; i++) {
      const w = b.warning, due = w?.parts?.find(q=>!q.done && bossContains(q,s.player));
      sim.step({ guard:guard && !!w && (due ? due.at-w.clock<.2 : b.left<.2) });
      for (const e of sim.drainEvents()) if (e.type === 'PLAYER_HIT') { hit = e; down = s.player.hp<=0; }
    }
    assert.ok(hit);
    assert.equal(hit.guarded,guard);
    assert.equal(down,!guard,`${zone}-6 guard ${guard}`);
  }
});

// One pair of eyes: sees the painted ground 160 ms late, walks off it, rolls or raises the guard at the last moment.
function watch(zone, tier, side, part) {
  const sim = fight(zone,tier,{ partnerId:slow.id, relayPlayerSide:side }), s = sim.getState(), b = s.relay.boss, r = s.rivals[0];
  r.hp = r.maxHp*part;
  let landed = 0, hits = 0; const by = {};
  for (let i=0; i<60*100; i++) {
    const p = s.player, w = b.warning;
    p.hp = p.maxHp; r.hp = Math.max(r.hp,r.maxHp*(part-.02));
    let input = {};
    if (w && w.windup-b.left>.16) {
      const due = w.parts?.filter(q=>!q.done && bossContains(q,p)).sort((a,c)=>a.at-c.at)[0];
      const left = due ? due.at-w.clock : b.left;
      if (bossContains(w,p)) {
        let best = null;
        for (let d=30; d<=260 && !best; d+=14) for (let k=0; k<24; k++) {
          const q = { x:p.x+d*Math.cos(k*Math.PI/12), y:p.y+d*Math.sin(k*Math.PI/12) };
          if (courtRatio(q.x,q.y,25)>1 || Math.hypot(q.x-r.x,q.y-r.y)<128 || bossContains(w,q)) continue;
          best = { moveX:Math.cos(k*Math.PI/12), moveY:Math.sin(k*Math.PI/12), d }; break;
        }
        const late = !best || best.d/(p.speed ?? 170)>left-.05;
        if (best) input = { moveX:best.moveX, moveY:best.moveY };
        if (late && left<.22 && p.guardCooldown<=0) input = { guard:true };
        else if (late && left<.12 && p.dashCharges && w.shape !== 'ALL') input.dash = true;
      }
    }
    sim.step(input);
    for (const e of sim.drainEvents()) {
      if (e.beat === 'LAND') landed++;
      if (e.type === 'PLAYER_HIT' && e.source === 'BOSS_AREA' && !e.guarded) { hits++; by[b.move] = (by[b.move] ?? 0)+1; }
    }
  }
  return { landed, hits, by };
}
test('every tier can be read and survived: the slowest partner takes almost no clean hit',()=>{
  for (const zone of ZONES) {
    const line = [];
    for (const tier of TIERS) {
      const runs = ['left','right'].flatMap(side => [1,.6,.3].map(part => watch(zone,tier,side,part)));
      const landed = runs.reduce((n,x)=>n+x.landed,0), hits = runs.reduce((n,x)=>n+x.hits,0);
      const by = {}; for (const x of runs) for (const [k,v] of Object.entries(x.by)) by[k] = (by[k] ?? 0)+v;
      line.push(`${tier} ${hits}/${landed} ${JSON.stringify(by)}`);
      assert.ok(landed>150);
      assert.ok(hits/landed<=.03,`${zone}-6 ${line.at(-1)}`);
    }
    console.log(`${zone}-6 ${line.join(' · ')}`);
  }
});

test('AUTO answers the big one with its guard or by running for the rim',()=>{
  for (const zone of ZONES) for (const spent of [false,true]) {
    const { sim, b, p } = toBig(zone,'NORMAL',{ controlMode:'AUTO' });
    if (spent) p.guardCooldown = 9;
    p.x = court.x; p.y = court.y+300;
    let hit = 0;
    while (b.action === 'WARN') { sim.step({}); hit += sim.drainEvents().filter(e=>e.type === 'PLAYER_HIT').length; }
    assert.equal(hit,0,`${zone}-6 guard ${spent ? 'spent' : 'ready'}`);
  }
});
