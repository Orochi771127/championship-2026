// Acceptance tests for stage 3-6, the lava dragon with the old wound in its left foot. Written before its rules,
// field and pictures. Rin's hint is the whole fight: "Never mind the right foot. Wait for the left one to land."
// The tree breaks the ground, the tide takes it away; here the ground that was just struck is the safe one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignMechanic, campaignRivals } from '../src/championship/contracts/productCampaign.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { createRelayReplayRecorder, createRelayReplayPlayer } from '../src/championship/modes/dataArena/dataArenaReplay.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { relaySpeciesStats } from '../src/championship/modes/dataArena/dataArenaSpeciesStats.js';
import { bossContains, bossWarning, bossFill, court, courtRatio, bossEntry } from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import { BOSS_FIELDS, OLD_GROWTH, RISING_TIDE, LAME_FOOT } from '../src/championship/modes/dataArena/dataArenaBossData.js';

// The rules can be tried before the field is painted; the last test asks for the real one.
const row = { ...LAME_FOOT, field: BOSS_FIELDS[LAME_FOOT.field] ? LAME_FOOT.field : OLD_GROWTH.field };
const team = ['ember-lizard','frost-drake','corona-cub'];
const config = {
  seed:19, mode:'RELAY', relayRules:'pb', moveSystem:'v2', relayArenaId:'field_bm04_01',
  relayMechanic:row, relayRivals:campaignRivals(3,6), relayFieldControls:true, relayManualBurst:true,
  partnerId:team[0], relayReserveId:team[1], relayThirdId:team[2], relayPlayerSide:'left',
  partnerPower:Object.fromEntries(team.map(id=>[id,.85]))
};
const TAU = Math.PI*2;
const far = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const at = (p,angle,d) => ({x:p.x+d*Math.cos(angle),y:p.y+d*Math.sin(angle)});
const speed = p => p.speed*relaySpeciesStats(p.speciesId).spd;
const slow = [...RELAY_ROSTER].sort((a,b)=>speed(a)-speed(b))[0];
const WALK = 183; // world px a second of the slowest partner on a boss field, measured
const REACT = .3; // seconds before the feet move
const PAD = 8;    // px past the line before a player trusts it
const within = (part,p) => bossContains({areas:part.areas},p);

// Every place the boss can stand, against partners all over the court.
function* stands() {
  for (let i=0;i<24;i++) for (const reach of [0,.5,1]) {
    const boss=at(court,i*Math.PI/12,row.leash*reach);
    for (let j=0;j<24;j++) for (const d of [.2,.45,.7,.94]) {
      const b=j*Math.PI/12+.1, target={x:court.x+court.rx*d*Math.cos(b),y:court.y+court.ry*d*Math.sin(b)};
      if (far(target,boss)>=129) yield {boss,target,where:JSON.stringify({boss,target})};
    }
  }
}
// The shortest walk from p to ground the test accepts, never through the boss.
function walkTo(p,boss,good) {
  for (let d=0;d<=420;d+=6) for (let i=0;i<48;i++) {
    const q=at(p,i*TAU/48,d);
    if (courtRatio(q.x,q.y,20)<=1 && far(q,boss)>=129 && far(at(p,i*TAU/48,d/2),boss)>=124 && good(q)) return {q,d};
  }
  return {d:Infinity};
}
const clear = (part,p) => [0,1,2,3,4,5,6,7].every(i=>!within(part,at(p,i*TAU/8,PAD)));

test('two feet: its own right one first, then the left; one half each, and nothing of the disc is left out',()=>{
  const m=row.moves.stomp, boss={x:court.x,y:court.y};
  for (let i=0;i<32;i++) {
    const aim=i*TAU/32, w=bossWarning(m,boss,at(boss,aim,300));
    assert.equal(w.parts.length,2);
    const [right,left]=w.parts;
    assert.ok(within(right,at(boss,aim+Math.PI/2,200)) && !within(left,at(boss,aim+Math.PI/2,200)),'the right foot strikes its right side');
    assert.ok(within(left,at(boss,aim-Math.PI/2,200)) && !within(right,at(boss,aim-Math.PI/2,200)));
    for (let k=0;k<40;k++) for (const r of [40,200,m.radius-12]) {
      const p=at(boss,k*TAU/40+.01,r);
      assert.equal(within(right,p)!==within(left,p),true,'exactly one foot strikes every place');
    }
    assert.ok(!bossContains(w,at(boss,aim,m.radius+10)));
    assert.ok(Math.abs(left.at-right.at-m.gap)<1e-9);
  }
  assert.ok(m.gap>=.7,'the lame foot is half a beat late');
});

test('two feet: whoever faces it stands under the right foot, one step from the line, and steps back over it in time',()=>{
  const m=row.moves.stomp; let n=0, worst=0;
  for (const {boss,target,where} of stands()) {
    if (far(boss,target)>m.radius-PAD) continue;
    const w=bossWarning(m,boss,target), [right,left]=w.parts;
    assert.ok(within(right,target),'the first foot aims at the partner '+where);
    const out=walkTo(target,boss,q=>clear(right,q));
    assert.ok(out.d<=WALK*(m.windup-REACT),'out of the right foot: '+out.d+' '+where);
    const back=walkTo(out.q,boss,q=>clear(left,q));
    assert.ok(back.d<=WALK*(m.gap-REACT),'back over the line: '+back.d+' '+where);
    worst=Math.max(worst,out.d); n++;
  }
  console.log(JSON.stringify({stomps:n,worst}));
  assert.ok(n>1500);
});

test('rings of fire roll outwards: step over the first, then back onto ground that has burnt out',()=>{
  const m=row.moves.wave; let n=0;
  for (const {boss,target,where} of stands()) {
    const w=bossWarning(m,boss,target);
    assert.equal(w.parts.length,m.count);
    w.parts.forEach((p,i)=>{ if (i) assert.ok(p.at>w.parts[i-1].at && p.r0>=w.parts[i-1].r1-1e-9,'outwards '+where); });
    assert.ok(w.parts[0].r0<=row.radius+20,'nobody hides against the body '+where);
    const k=w.parts.findIndex(p=>within(p,target));
    if (k<0) continue;
    const here=w.parts[k], next=w.parts[k+1], time=here.at-REACT;
    // Out ahead of it, or in behind the ring before it once that one has landed.
    const ahead=walkTo(target,boss,q=>clear(here,q));
    assert.ok(ahead.d<=WALK*time,'out of ring '+k+': '+ahead.d+' '+where);
    if (next && within(next,ahead.q)) {
      const back=walkTo(ahead.q,boss,q=>clear(next,q));
      assert.ok(back.d<=WALK*(m.gap-REACT+.16),'back in: '+back.d+' '+where);
    }
    n++;
  }
  assert.ok(n>1500);
});

test('the breath sweeps from its right to its left, slice by slice, through the partner',()=>{
  const m=row.moves.breath, boss={x:court.x,y:court.y};
  for (let i=0;i<32;i++) {
    const aim=i*TAU/32, target=at(boss,aim,320), w=bossWarning(m,boss,target);
    assert.equal(w.parts.length,m.count);
    assert.ok(within(w.parts[0],at(boss,aim+m.arc*(m.count-1)/2,300)),'it starts on the right');
    assert.ok(within(w.parts.at(-1),at(boss,aim-m.arc*(m.count-1)/2,300)));
    assert.ok(within(w.parts[(m.count-1)/2],target),'the middle slice is the partner');
    assert.ok(!bossContains(w,at(boss,aim+Math.PI,200)),'behind it is safe');
    w.parts.forEach((p,k)=>{ if (k) assert.ok(Math.abs(p.at-w.parts[k-1].at-m.gap)<1e-9); });
  }
});

test('every part lands on its beat, and one attack costs one blow',()=>{
  const sim=createDataArenaSimulation(config), s=sim.getState(), b=s.relay.boss, p=s.player;
  const lands={stomp:[],wave:[],breath:[]}, hits=new Map(); let warned=0;
  for (let i=0;i<60*120;i++) {
    p.hp=p.maxHp; s.rivals[0].hp=s.rivals[0].maxHp*(i<60*40 ? 1 : i<60*80 ? .6 : .3);
    sim.step({moveX:Math.cos(i/90),moveY:Math.sin(i/90)});
    for (const e of sim.drainEvents()) {
      if (e.beat==='WARN') warned=s.time;
      if (e.beat==='LAND' && lands[e.move]) {
        lands[e.move].push({part:e.part,t:s.time-warned});
        assert.equal(b.impact.part,e.part); assert.ok(b.impact.areas.length);
      }
      if (e.type==='PLAYER_HIT' && e.source==='BOSS_AREA') { hits.set(b.serial,(hits.get(b.serial)??0)+1); assert.ok(bossContains(b.impact,p)); }
    }
  }
  for (const [name,list] of Object.entries(lands)) {
    const m=row.moves[name];
    assert.ok(list.length>=6,name);
    for (const l of list) assert.ok(Math.abs(l.t-(m.windup+l.part*m.gap))<.03,name+JSON.stringify(l));
  }
  assert.ok(hits.size>3 && [...hits.values()].every(n=>n===1));
});

test('the clock of every part stays inside its own outline and fills it at the end',()=>{
  for (const name of ['stomp','wave','breath']) for (let i=0;i<16;i++) {
    const boss=at(court,i,200), w=bossWarning(row.moves[name],boss,at(court,i*Math.PI/8,480));
    for (const t of [.15,.4,.7,.95]) {
      const fill=bossFill(w,t), all={areas:fill};
      let inked=0;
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

// The player sees only the picture: which part lands next on me, and where is the nearest ground that does not.
function escape(w,p,r) {
  const due=w.parts?.filter(q=>!q.done && within(q,p)).sort((a,b)=>a.at-b.at)[0];
  if (w.parts && !due) return null;
  const bad=w.parts ? w.parts.filter(q=>!q.done && q.at<due.at+.3) : [{areas:w.areas}];
  for (let d=12;d<=330;d+=12) for (let i=0;i<24;i++) {
    const q=at(p,i*TAU/24,d);
    if (courtRatio(q.x,q.y,25)>1 || far(q,r)<130 || bad.some(b=>!clear(b,q))) continue;
    return {moveX:(q.x-p.x)/d,moveY:(q.y-p.y)/d,left:due ? due.at-w.clock : null};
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
        const go=escape(w,p,r);
        if (go) { const {left,...move}=go; input=move; if ((left??b.left)<.13 && p.dashCharges) input.dash=true; }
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
    // Moves play to their end (Owner 2026-12-20): who watches begins none under a tell or just before one.
    const held=style==='alert' && (w || b.action==='WALK' && b.left<.5);
    const shoot=held ? {} : {autoAim:true,fire:true,...(steps%cadence===0 ? {cast:Math.floor(steps/cadence)%4} : {})};
    let input={};
    if (playback) input=playback.nextInput();
    else if (style==='half'||style==='alert') {
      const awake=w && w.windup-b.left>.2 && (style==='alert'||b.serial%2===1);
      const go=awake && bossContains(w,p) ? escape(w,p,r) : null;
      input=go ? {moveX:go.moveX,moveY:go.moveY,...((go.left??b.left)<=.1 ? {dash:true} : {})}
        // Nobody walks back to the boss across ground that is still drawn.
        : awake && bossContains(w,{x:p.x+48*dx/d,y:p.y+48*dy/d}) ? shoot
        : {moveX:d>155?dx/d:0,moveY:d>155?dy/d:0,...shoot};
      if (awake && w.shape==='ALL' && bossContains(w,p)) input=b.left>.7 ? shoot : {guard:b.left<.2};
    }
    tape.record(input); sim.step(input);
    for (const e of sim.drainEvents()) {
      if (e.beat==='PHASE') phases.push(e.phase);
      if (e.beat==='WARN') { tells++; moves.add(e.move); }
      if (e.type==='PLAYER_HIT' && e.source==='BOSS_AREA') { hits++; by[b.move]=(by[b.move]??0)+1; assert.ok(e.amount/p.maxHp>=.09 && e.amount/p.maxHp<=(b.move==='eruption' ? .56 : .3)); }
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
  const wins=Array.from({length:12},(_,i)=>run('auto',{...config,seed:i+1}).summary.result).filter(r=>r==='VICTORY').length;
  console.log(JSON.stringify({autoWins:wins+'/12'}));
  assert.ok(wins>=8);
});

test('the same seed and a saved replay give the same fight',()=>{
  const first=run('half');
  const tape=JSON.parse(JSON.stringify(first.tape));
  assert.deepEqual(first.summary,run('half',tape.config,createRelayReplayPlayer(tape)).summary);
});

test('the opening comes after the left foot: every string that ends on it rests longer than any other',()=>{
  assert.ok(row.moves.stomp.rest>=row.rest+.4);
  for (const p of row.phases) assert.ok(p.strings.some(s=>s.at(-1)==='stomp'),'each phase shows it');
  assert.equal(row.phases[0].strings[0][0],'stomp');
});

test('one notch harder than 2-6: shorter rests, never shorter warnings, the same blow at most',()=>{
  assert.equal(row.speciesId,'species-096');
  assert.ok(row.hp>=RISING_TIDE.hp && row.rest<RISING_TIDE.rest);
  const quick=spec=>Math.min(...Object.values(spec.moves).filter(m=>m.shape!=='ALL').map(m=>m.windup));
  assert.ok(quick(row)>=quick(RISING_TIDE));
  for (const m of Object.values(row.moves)) assert.ok(m.shape==='ALL' ? m.damage===.55 : m.damage>=.18 && m.damage<=.3);
});

test('stage 3-6 is this fight, on its own ground',()=>{
  assert.equal(campaignMechanic(3,6),LAME_FOOT);
  assert.ok(BOSS_FIELDS[LAME_FOOT.field],'the ground is painted');
});
