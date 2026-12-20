// Acceptance tests for stage 2-6, the sea dragon. Written before its field and pictures exist (Owner 2026-12-19:
// boss work starts with written tests). The tree asks the player to leave broken ground; the tide asks where the
// ground still is. Rules that every gatekeeper shares stay in championship-boss-fight-cases.
import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignMechanic, campaignRivals } from '../src/championship/contracts/productCampaign.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { createRelayReplayRecorder, createRelayReplayPlayer } from '../src/championship/modes/dataArena/dataArenaReplay.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { relaySpeciesStats } from '../src/championship/modes/dataArena/dataArenaSpeciesStats.js';
import { bossContains, bossWarning, bossFill, bossWet, court, courtRatio, bossEntry } from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import { BOSS_FIELDS, OLD_GROWTH, RISING_TIDE } from '../src/championship/modes/dataArena/dataArenaBossData.js';

// The rules can be tried before the field is painted; the last test asks for the real one.
const row = { ...RISING_TIDE, field: BOSS_FIELDS[RISING_TIDE.field] ? RISING_TIDE.field : OLD_GROWTH.field };
const team = ['ember-lizard','frost-drake','corona-cub'];
const config = {
  seed:19, mode:'RELAY', relayRules:'pb', moveSystem:'v2', relayArenaId:'field_bm04_01',
  relayMechanic:row, relayRivals:campaignRivals(2,6), relayFieldControls:true, relayManualBurst:true,
  partnerId:team[0], relayReserveId:team[1], relayThirdId:team[2], relayPlayerSide:'left',
  partnerPower:Object.fromEntries(team.map(id=>[id,.85]))
};
const far = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const speed = p => p.speed*relaySpeciesStats(p.speciesId).spd;
const slow = [...RELAY_ROSTER].sort((a,b)=>speed(a)-speed(b))[0];
const WALK = 183; // world px a second of the slowest partner on a boss field, measured
const REACT = .3; // seconds before the feet move

// Every place the boss can stand, against partners all over the court, three waves in a row.
function* tides() {
  const m=row.moves.undertow;
  for (let i=0;i<24;i++) for (const reach of [0,.5,1]) {
    const a=i*Math.PI/12, boss={x:court.x+row.leash*reach*Math.cos(a),y:court.y+row.leash*reach*Math.sin(a)};
    for (let j=0;j<24;j++) for (const d of [.2,.45,.7,.96]) {
      const b=j*Math.PI/12+.1;
      let target={x:court.x+court.rx*d*Math.cos(b),y:court.y+court.ry*d*Math.sin(b)};
      if (far(target,boss)<129) continue;
      let old=[];
      for (let wave=0;wave<3;wave++) {
        const w=bossWarning(m,boss,target,old);
        yield {w,boss,target,old,wave,m};
        old=w.dry;
        if (!old.length) break;
        target=w.dry[0];
      }
    }
  }
}

test('undertow: the ground always moves, and a patch is always within the slowest walk, round no boss',()=>{
  let n=0, least=9;
  for (const {w,boss,target,old,wave} of tides()) {
    const where=JSON.stringify({boss,target,wave});
    least=Math.min(least,w.dry.length);
    assert.ok(w.dry.length>=2,where);
    assert.ok(bossContains(w,target),'standing still is never enough '+where);
    const near=w.dry[0], walk=far(near,target)-(near.r-24);
    assert.ok(walk<=WALK*(row.moves.undertow.windup-REACT),'a walk of '+walk+' '+where);
    for (let k=0;k<=1;k+=.1) {
      const p={x:target.x+(near.x-target.x)*k,y:target.y+(near.y-target.y)*k};
      assert.ok(far(p,boss)>=128,'the way is free '+where);
    }
    for (const q of w.dry) {
      assert.ok(courtRatio(q.x,q.y,q.r)<=1 && !bossContains(w,q),where);
      assert.ok(far(q,boss)>=q.r+row.radius+20,'not under the boss '+where);
      for (const o of old) assert.ok(far(q,o)>=q.r+o.r,'the old patch is gone '+where);
    }
    n++;
  }
  console.log(JSON.stringify({waves:n,least}));
  assert.ok(n>15000);
});

// The film of 2026-12-20 showed a patch under the attack buttons. The partner stands near the middle of the
// screen, so the nearest patch is clear of both thumbs unless it lies well below the feet.
test('undertow: the nearest patch lies beside or above the partner whenever one that close fits there',()=>{
  let n=0, below=0;
  for (const {w,target} of tides()) { n++; if (w.dry[0].y-target.y>w.dry[0].r*.4) below++; }
  console.log(JSON.stringify({waves:n,below}));
  assert.ok(below/n<.08,below+' of '+n);
});

test('undertow: old patches go under first, the new ones never get a drop, and the rest is sea',()=>{
  const under=(wet,p)=>wet.flooded.some(f=>far(p,f)<f.r) || !wet.holes.some(h=>far(p,h)<h.r);
  let n=0;
  for (const {w,old,wave} of tides()) {
    if (n++%37) continue;
    if (wave) {
      const soon=bossWet(w,.3);
      for (const o of old) for (let a=0;a<6;a++) assert.ok(under(soon,{x:o.x+(o.r-3)*Math.cos(a),y:o.y+(o.r-3)*Math.sin(a)}));
    }
    let last=0;
    for (const t of [.1,.3,.5,.8,1]) {
      const wet=bossWet(w,t);
      for (const q of w.dry) assert.ok(!under(wet,q) && !under(wet,{x:q.x+q.r-3,y:q.y}));
      let sea=0, all=0;
      for (let x=court.left+20;x<court.right;x+=64) for (let y=court.top+20;y<court.bottom;y+=64) {
        if (courtRatio(x,y,4)>1) continue;
        all++; if (under(wet,{x,y})) sea++;
        if (t===1) assert.equal(under(wet,{x,y}),bossContains(w,{x,y}));
      }
      assert.ok(sea>=last); last=sea;
      if (t===1) assert.ok(sea/all>.8);
    }
  }
});

test('tail sweep: in by the body or out beyond the tail is safe, its length is not',()=>{
  const boss={x:court.x,y:court.y}, m=row.moves.sweep;
  for (let i=0;i<32;i++) {
    const a=i*Math.PI/16, at=d=>({x:boss.x+d*Math.cos(a),y:boss.y+d*Math.sin(a)});
    const w=bossWarning(m,boss,at(300));
    assert.ok(!bossContains(w,at(row.radius+27)) && bossContains(w,at(300)) && bossContains(w,at(520)));
    assert.ok(!bossContains(w,at(m.outer+20)) && !bossContains(w,at(-300)));
  }
  // From any place in its length the slowest partner gets in or out on foot.
  assert.ok((m.outer-m.inner)/2<=WALK*(m.windup-REACT)+175);
});

// The films of 2026-12-20: a straight chain of eight ran off the screen, so its second half could not be read.
test('chain: it goes one pool past the partner, then round the boss, joined up and always on the court',()=>{
  const m=row.moves.chain; let n=0, short=0;
  for (let i=0;i<24;i++) for (const reach of [0,.5,1]) for (let j=0;j<24;j++) for (const d of [.2,.45,.7,.96]) {
    const a=i*Math.PI/12, b=j*Math.PI/12+.1;
    const boss={x:court.x+row.leash*reach*Math.cos(a),y:court.y+row.leash*reach*Math.sin(a)};
    const target={x:court.x+court.rx*d*Math.cos(b),y:court.y+court.ry*d*Math.sin(b)};
    if (far(target,boss)<129) continue;
    const w=bossWarning(m,boss,target), where=JSON.stringify({boss,target}), reachOut=Math.max(m.first+m.step,far(target,boss)+m.step)+m.sway;
    assert.ok(w.parts.length>=2,where);
    for (const [k,p] of w.parts.entries()) {
      assert.ok(far(p,boss)<=reachOut+1,'never farther than one pool past the partner '+where);
      assert.ok(p.areas.length,where);
      if (k>1) assert.ok(far(p,boss)>=m.first+m.step-1,'past the bend the ground beside the boss stays open '+where);
      if (k) assert.ok(far(p,w.parts[k-1])<2*m.radius,'the next pool touches the last one '+where);
    }
    n++; if (w.parts.length<m.count) short++;
  }
  console.log(JSON.stringify({chains:n,short}));
  assert.ok(short/n<.25,short+' of '+n);
});

test('chain and column land part by part on the drawn rings, and one attack costs one blow',()=>{
  const sim=createDataArenaSimulation(config), s=sim.getState(), b=s.relay.boss, p=s.player;
  const lands={chain:[],column:[]}, seen=new Map();
  let hits=new Map(), warned=0;
  for (let i=0;i<60*55;i++) {
    p.hp=p.maxHp; s.rivals[0].hp=s.rivals[0].maxHp;
    sim.step({moveX:Math.cos(i/90),moveY:Math.sin(i/90)});
    const w=b.warning;
    if (w?.parts) for (const part of w.parts) if (!seen.has(part)) {
      seen.set(part,{t:s.time,x:part.x,y:part.y,serial:w.serial});
      if (w.shape==='TRAIL') assert.ok(far(part,p)<8,'each ring drops where the partner stands');
    }
    for (const e of sim.drainEvents()) {
      if (e.beat==='WARN') { warned=s.time; }
      if (e.beat==='LAND' && lands[e.move]) {
        lands[e.move].push({part:e.part,t:s.time-warned,serial:b.serial});
        assert.equal(b.impact.part,e.part);
        assert.equal(b.impact.areas.length,1);
      }
      if (e.type==='PLAYER_HIT' && e.source==='BOSS_AREA') {
        hits.set(b.serial,(hits.get(b.serial)??0)+1);
        assert.ok(bossContains(b.impact,p));
      }
    }
  }
  for (const [name,list] of Object.entries(lands)) {
    const m=row.moves[name];
    // A chain that meets the rim of the court stops there.
    assert.ok(list.length>=8,name);
    for (const l of list) assert.ok(Math.abs(l.t-(m.windup+l.part*m.gap))<.03,JSON.stringify(l));
    assert.ok(new Set(list.map(l=>l.part)).size>=3);
  }
  assert.ok([...hits.values()].every(n=>n===1),'one blow per attack');
  // A ring is read for at least .9 s before it lands.
  for (const m of [row.moves.chain,row.moves.column]) assert.ok(m.windup>=.9);
});

test('the clock of every part stays inside its ring and fills it at the end',()=>{
  const boss={x:court.x,y:court.y};
  for (const name of ['chain','column','sweep','breach']) for (let i=0;i<16;i++) {
    const target={x:court.x+600*Math.cos(i*Math.PI/8),y:court.y+450*Math.sin(i*Math.PI/8)};
    const w=bossWarning(row.moves[name],boss,target);
    for (const t of [.2,.6,.95]) for (const poly of bossFill(w,t)) for (let k=0;k<poly.length;k++) {
      const c={x:poly.reduce((v,p)=>v+p.x,0)/poly.length,y:poly.reduce((v,p)=>v+p.y,0)/poly.length};
      const q={x:poly[k].x+(c.x-poly[k].x)*.01,y:poly[k].y+(c.y-poly[k].y)*.01};
      if (name!=='sweep') assert.ok(bossContains(w,q),name+' '+t);
    }
  }
});

test('breach: under water it cannot be struck or bumped into, then it lies open for 2.5 seconds',()=>{
  const sim=createDataArenaSimulation(config), s=sim.getState(), b=s.relay.boss, p=s.player, r=s.rivals[0];
  r.hp=r.maxHp*.32;
  let under=0, rested=0, close=999, after=false;
  for (let i=0;i<60*70 && rested<2.3;i++) {
    p.hp=p.maxHp;
    const before=r.hp, wet=b.submerged;
    const dx=r.x-p.x, dy=r.y-p.y, d=Math.hypot(dx,dy)||1;
    sim.step({moveX:dx/d,moveY:dy/d,autoAim:true,fire:true,cast:i%30===0?(i/30)%4:undefined});
    if (wet && b.submerged) { under++; assert.equal(r.hp,before); close=Math.min(close,far(p,r)); }
    if (b.action==='LAND' && b.move==='breach') after=true;
    if (after && b.action==='REST') { rested=b.age; assert.equal(b.multiplier,1.25); }
    else if (after && b.action==='WALK') after=false;
    if (r.hp<r.maxHp*.1) r.hp=r.maxHp*.3;
    sim.drainEvents();
  }
  assert.ok(under>60,'it dives'); assert.ok(close<110,'a partner can stand over the shadow'); assert.ok(rested>=2.3);
});

test('a replacement lands on dry ground under a wave, and clear of every other attack',()=>{
  for (const {w} of tides()) assert.ok(!bossContains(w,bossEntry({x:w.x,y:w.y},w)));
  for (let i=0;i<48;i++) {
    const a=i*Math.PI/24, boss={x:court.x+row.leash*Math.cos(a),y:court.y+row.leash*Math.sin(a)};
    for (const name of ['chain','column','sweep','breach']) {
      const w=bossWarning(row.moves[name],boss,{x:court.x-900*Math.cos(a),y:court.y-560*Math.sin(a)}), p=bossEntry(boss,w);
      assert.ok(!bossContains(w,p) && far(p,boss)>=380);
    }
  }
});

// The player sees only the picture: the nearest dry sand, or the first clear step on a short spoke.
function escape(w,p,r) {
  if (w.dry) { const q=[...w.dry].sort((a,b)=>far(a,p)-far(b,p))[0], d=far(q,p); return {moveX:(q.x-p.x)/d,moveY:(q.y-p.y)/d}; }
  for (let d=36;d<=260;d+=12) for (let i=0;i<24;i++) {
    const x=Math.cos(i*Math.PI/12),y=Math.sin(i*Math.PI/12), q={x:p.x+d*x,y:p.y+d*y};
    if (courtRatio(q.x,q.y,25)>1 || far(q,r)<130 || bossContains(w,q)) continue;
    return {moveX:x,moveY:y};
  }
  return {};
}
test('slowest base partner, 160 ms reaction, no attack: avoid at least 95%',()=>{
  let hits=0,total=0; const count={}, hit={};
  for (const side of ['left','right']) for (const share of [1,.61,.30]) {
    const sim=createDataArenaSimulation({...config,partnerId:slow.id,relayPlayerSide:side});
    const s=sim.getState(),p=s.player,r=s.rivals[0],b=s.relay.boss;
    r.hp=r.maxHp*share;
    let last=null;
    for (let i=0;i<60*140;i++) {
      const w=b.warning; let input={};
      if (w && w.windup-b.left>.16 && bossContains(w,p)) {
        input=escape(w,p,r);
        const next=w.parts?.find(q=>!q.done);
        const due=next ? next.at-w.clock : b.left;
        if (due<.13 && p.dashCharges && (!next || bossContains({areas:next.areas},p))) input.dash=true;
        if (w.shape==='ALL') input={guard:b.left<.2}; // only a guard or the rim answers it (championship-boss-tier-cases.mjs)
      }
      sim.step(input);
      for (const e of sim.drainEvents()) {
        if (e.beat==='WARN') { total++; count[e.move]=(count[e.move]??0)+1; last=e.move; }
        if (e.type==='PLAYER_HIT') { hits++; hit[last]=(hit[last]??0)+1; }
      }
      assert.equal(s.relay.active,0);
      assert.ok(far(r,court)<=row.leash+1e-6);
    }
  }
  console.log(JSON.stringify({id:slow.id,total,hits,count,hit}));
  assert.ok(total>=200 && hits/total<=.05);
  assert.deepEqual(Object.keys(count).sort(),Object.keys(row.moves).sort());
});

function run(style,cfg=config,playback=null,cadence=16) {
  const sim=createDataArenaSimulation({...cfg,controlMode:style==='auto'?'AUTO':'MANUAL'});
  const s=sim.getState(), r=s.rivals[0], p=s.player, b=s.relay.boss;
  const tape=createRelayReplayRecorder(cfg), phases=[], moves=new Set();
  let tells=0,hits=0,steps=0; const by={};
  for (;steps<13000 && s.mode!=='ENDED';steps++) {
    const dx=r.x-p.x,dy=r.y-p.y,d=Math.hypot(dx,dy)||1, w=b.warning;
    let input={};
    if (playback) input=playback.nextInput();
    else if (style==='half'||style==='alert') {
      const duck=w && w.windup-b.left>.2 && bossContains(w,p) && (style==='alert'||b.serial%2===1);
      input=duck ? escape(w,p,r) : {moveX:d>155?dx/d:0,moveY:d>155?dy/d:0,autoAim:true,fire:true};
      // Out of the rings, wait for the last one to land. Nobody walks back to the boss across pools still drawn.
      if (!duck && w && !w.dry && (style==='alert'||b.serial%2===1) && bossContains(w,{x:p.x+48*dx/d,y:p.y+48*dy/d})) {
        input={autoAim:true,fire:true}; if (steps%cadence===0) input.cast=Math.floor(steps/cadence)%4;
      }
      // Having reached dry sand, stay on it and shoot.
      if (!duck && w?.dry && !bossContains(w,p)) input={autoAim:true,fire:true};
      if (!duck && steps%cadence===0) input.cast=Math.floor(steps/cadence)%4;
      if (duck && b.left<=.1) input.dash=true;
      // Moves play to their end (Owner 2026-12-20): who watches begins none under a tell or just before one.
      if (style==='alert' && (w || b.action==='WALK' && b.left<.5)) input={moveX:input.moveX,moveY:input.moveY,dash:input.dash,guard:input.guard};
      if (duck && w.shape==='ALL') input=b.left>.7 ? {autoAim:true,fire:true} : {guard:b.left<.2};
    }
    tape.record(input); sim.step(input);
    for (const e of sim.drainEvents()) {
      if (e.beat==='PHASE') phases.push(e.phase);
      if (e.beat==='WARN') { tells++; moves.add(e.move); }
      if (e.type==='PLAYER_HIT' && e.source==='BOSS_AREA') { hits++; by[b.move]=(by[b.move]??0)+1; assert.ok(e.amount/p.maxHp>=.09 && e.amount/p.maxHp<=(b.move==='maelstrom' ? .56 : .3)); }
    }
  }
  assert.equal(s.mode,'ENDED');
  return {tape:tape.finalize(),summary:{style,result:s.result.outcome,seconds:s.result.timeSeconds,steps,phases,moves:[...moves],hits,by,tells,damage:s.stats.damageTaken}};
}

test('standing still loses, dodging half the tells wins in 70 to 125 s, dodging all of them is safer than AUTO',()=>{
  const runs=['still','half','alert','auto'].map(style=>run(style).summary);
  console.log(JSON.stringify(runs));
  const [still,half,alert,auto]=runs;
  assert.equal(still.result,'DEFEAT');
  assert.equal(half.result,'VICTORY');
  assert.ok(half.seconds>=70 && half.seconds<=125);
  assert.deepEqual(half.phases,[2,3]);
  assert.deepEqual(half.moves.sort(),Object.keys(row.moves).sort());
  assert.equal(alert.result,'VICTORY');
  assert.ok(alert.hits<=alert.tells*.2);
  assert.ok(auto.damage>alert.damage);
  // One seed is luck. AUTO wins most fights, but not every one: dodging by hand is the better way.
  const wins=Array.from({length:12},(_,i)=>run('auto',{...config,seed:i+1}).summary.result).filter(r=>r==='VICTORY').length;
  console.log(JSON.stringify({autoWins:wins+'/12'}));
  assert.ok(wins>=8);
});

test('the same seed and a saved replay give the same fight',()=>{
  const first=run('half');
  const tape=JSON.parse(JSON.stringify(first.tape));
  assert.deepEqual(first.summary,run('half',tape.config,createRelayReplayPlayer(tape)).summary);
});

test('one notch harder than 1-6: shorter rests, never shorter warnings, the same blow at most',()=>{
  assert.ok(row.rest<OLD_GROWTH.rest);
  const quick=spec=>Math.min(...Object.values(spec.moves).filter(m=>m.shape!=='ALL').map(m=>m.windup));
  assert.ok(quick(row)>=.95);
  for (const m of Object.values(row.moves)) assert.ok(m.shape==='ALL' ? m.damage===.55 : m.damage>=.18 && m.damage<=.3);
  assert.equal(row.phases[0].strings[0][0],'undertow');
});

test('stage 2-6 is this fight, on its own shore',()=>{
  assert.equal(campaignMechanic(2,6),RISING_TIDE);
  assert.equal(campaignMechanic(2,6).field,'field_zb02_01');
  assert.ok(BOSS_FIELDS.field_zb02_01,'the shore is painted');
  assert.notEqual(BOSS_FIELDS.field_zb02_01.sha256,BOSS_FIELDS.field_zb01_01.sha256);
});
