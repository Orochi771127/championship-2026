import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createChampionshipStandaloneApp } from '../src/championship/app/championshipStandaloneApp.js';
import { MAIN_LINE_LAST_REWARD } from '../src/championship/data/storyMainLine.js';
import assert from 'node:assert/strict';
import { campaignMechanic, campaignRivals } from '../src/championship/contracts/productCampaign.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { createBossFight, bossContains, bossWarning, court, courtRatio } from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import { playBoss } from './support/bossPlayer.mjs';

function battle(zone=6,tier='HARD',partnerId='ember-lizard') {
  const sim=createDataArenaSimulation({seed:1,mode:'RELAY',relayRules:'pb',moveSystem:'v2',relayArenaId:'field_bm01_01',
    relayMechanic:campaignMechanic(zone,6,tier),relayRivals:campaignRivals(zone,6),relayFieldControls:true,relayManualBurst:true,
    relayPlayerSide:'left',partnerId,relayReserveId:'frost-drake',relayThirdId:'corona-cub'});
  sim.step({dash:true});
  const s=sim.getState();
  return {sim,s,b:s.relay.boss,p:s.player,r:s.rivals[0]};
}
function fixture(tier='HARD') {
  const spec=campaignMechanic(6,6,tier), events=[];
  const body={x:court.x,y:court.y,maxHp:spec.hp,hp:spec.hp,radius:103};
  const p={x:court.x-825,y:court.y,hp:200,maxHp:200,radius:26};
  const f=createBossFight(spec,body,p,{emit:e=>events.push(e),damage:()=>false,perfectDodge(){},facing8:()=>0});
  const b=f.state;
  f.step(1/60);
  f.relight();
  b.left=100;
  const tick=n=>{for(let i=0;i<n;i++)f.step(1/60);};
  return {f,p,b,tick,events,body,spec};
}

test('the grace period starts on leaving, not at the next whole second, cannot KO, returns without healing',()=>{
  for(const [tier,loss] of [['NORMAL',0],['HARD',2],['HELL',3],['APEX',3]]) {
    const {p,b,tick}=fixture(tier);
    p.x=b.lamp.x;p.y=b.lamp.y; tick(1);
    p.x+=230; tick(179);assert.equal(p.hp,200);
    tick(1);assert.equal(p.hp,200-loss);
    tick(120);assert.equal(p.hp,200-3*loss);
    p.x-=230;tick(2);assert.equal(b.sparks,3);assert.equal(p.hp,200-3*loss);
    p.x+=230;p.hp=1.2;tick(300);assert.equal(p.hp,loss?1:1.2);
    assert.equal(p.hitstun,undefined);
  }
});

test('locked cast share survives a change of position, open and kneeling override',()=>{
  const {f,p,b,tick}=fixture();
  const light=f.release(b.lamp),dark=f.release(p);
  assert.equal(f.taken(p,light),1.35);
  assert.equal(f.taken(b.lamp,dark),.35);
  b.warning={shape:'ALL'};
  assert.equal(f.release(p),1);
  assert.equal(f.release(b.lamp),1);
  b.action='REST'; b.multiplier=1.8;
  assert.equal(f.taken(p,dark),1.8);
  b.kneel=true;b.multiplier=2.4;
  assert.equal(f.taken(p,light),2.4);
  tick(280);assert.equal(p.hp,200);
});

test('recall, entry, changes of lamp, forced exits, tide, goodnight, kneel and rest',()=>{
  const {p,b,tick,body,events}=fixture();
  p.recall={};tick(250);assert.equal(p.hp,200);
  p.recall=null;
  b.left=1/60;
  body.hp=body.maxHp*.65;
  const seen=new Set();
  for(let i=0;i<4500;i++) {
    if(i===1700) body.hp=body.maxHp*.31;
    if(b.action==='WALK') {p.x=b.lamp.x;p.y=b.lamp.y;}
    if(b.action==='WARN') {p.x=court.x-880;p.y=court.y;seen.add(b.move);}
    tick(1);
    if(b.action==='REST' && b.age>.1) {
      seen.add(b.kneel?'kneel':'rest');assert.equal(b.sparks,3);
    }
    if(b.changeAge===0){seen.add('switch');assert.ok(b.grace>=3);}
    if(['tide','goodnight'].includes(b.move)&&b.action==='WARN') assert.equal(b.sparks,3);
  }
  for(const key of ['switch','tide','goodnight','rest','kneel']) assert.ok(seen.has(key),key);
  assert.ok(events.some(e=>e.beat==='WICK'));
});

test('one transition, fixed clock, no victory at the first zero and one result on retry or skip',()=>{
  for(const [tier,first,second] of [['HARD',2916,972],['HELL',3402,1134],['APEX',3888,1296]]) {
    for(const skip of [true,false]){
      const {sim,s,r,p,b}=battle(6,tier);
      assert.equal(r.hp,first);
      r.hitFlash=.12;r.hurtTimer=.23;
      r.hp=0;sim.step({});
      assert.equal(b.action,'TRANSFORM');
      assert.equal(r.hitFlash,0);
      assert.equal(r.hurtTimer,0);
      const at=s.tournament.roundTime,hp=p.hp;
      for(let i=0;i<(skip?16:336);i++){
        sim.step({fire:true,ult:true,cast:1,dash:i===0&&skip});
        assert.equal(p.hp,hp);assert.equal(s.tournament.roundTime,at);
        assert.ok(r.hp===0 || r.hp===second);
      }
      assert.equal(b.rage,true);assert.equal(b.left,1);assert.equal(r.hp,second);
      assert.equal(r.radius,103);assert.equal(s.kills,0);
      assert.equal(sim.drainEvents().filter(e=>e.type==='RESULT').length,0);
      r.hp=0;sim.step({});sim.step({dash:true});
      assert.equal(s.result.outcome,'VICTORY');
    }
  }
});

test('rise, five lights, accelerating pulses and panel precede control, even on a late skip',()=>{
  for(const skipAt of [-1,1,95,180,230,270]){
    const {sim,s,b,r,p}=battle();
    r.hp=0;
    sim.step({});
    const beats=[], ticks=[];
    let skipPart;
    const hp=p.hp, clock=s.tournament.roundTime;
    for(let i=0;i<=336;i++){
      if(i) sim.step({fire:true,cast:1,moveX:1,dash:i===skipAt});
      for(const e of sim.drainEvents()) if(e.type==='BOSS_BEAT'){
        beats.push(e.beat);
        if(e.beat==='PULSE') ticks.push(i);
        if(e.beat==='SKIP') skipPart=e.part;
      }
      assert.equal(p.hp,hp);
      assert.equal(s.tournament.roundTime,clock);
      if(b.rage) break;
      assert.equal(b.action,'TRANSFORM');
      assert.ok(!b.warning && !b.impact && !b.move && !p.cast);
      assert.equal(!!b.upright, i>=251 || (skipAt>0 && i>=skipAt));
    }
    assert.ok(b.rage);
    assert.equal(r.hp,972);
    assert.equal(beats.filter(k=>k==='STAND').length,1);
    assert.equal(beats.at(-1),'READY');
    if(skipAt<0){
      assert.deepEqual(beats.slice(beats.indexOf('BREAK')),['BREAK','RISE','DRAW','CLOSE','PULSE','PULSE','PULSE','UNFOLD','DUCK','STAND','HIGH','LOW','READY']);
      assert.deepEqual(ticks,[156,183,203]);
    } else {
      assert.deepEqual(beats.slice(beats.indexOf('SKIP')),skipAt<251?['SKIP','STAND','READY']:['SKIP','READY']);
      // A skip after the burst must not ask the music for its hit a second time.
      assert.equal(skipPart,skipAt<251?undefined:'late');
    }
    sim.step({moveX:1});
    assert.ok(s.tournament.roundTime>clock);
  }
});

test('each guardian plays DOWN again, a skip or a full finish resolves exactly once',()=>{
  for(let zone=1;zone<=6;zone++) for(let i=0;i<10;i++){
    const {r,b,s,sim}=battle(zone,'NORMAL');
    if(zone===6)assert.equal(r.hp,2700);
    r.hp=0;sim.step({});assert.equal(b.action,'DOWN');
    assert.equal(b.warning,null);
    for(let j=0;j<130;j++)sim.step({dash:i%2===1});
    assert.equal(s.result.outcome,'VICTORY');
    assert.equal(sim.drainEvents().filter(e=>e.type==='RESULT').length,1);
  }
});

test('183 px/s, 300 ms response from every wick, clear body and court on every step',()=>{
  const moves=campaignMechanic(6,6,'HARD').rage;
  for(let i=0;i<5;i++)for(let j=0;j<24;j++){
    const a=i*Math.PI*2/5+Math.PI/2;
    const p={x:court.x+court.rx*.35*Math.cos(a),y:court.y+court.ry*.35*Math.sin(a)};
    const boss={x:court.x+248*Math.cos(j*Math.PI/12),y:court.y+248*Math.sin(j*Math.PI/12)};
    if(Math.hypot(p.x-boss.x,p.y-boss.y)<135) continue;
    for(const move of Object.values(moves)){
      const w=bossWarning({...move,lamp:p},boss,p);
      const free=(q,area)=>courtRatio(q.x,q.y,26)<1 && Math.hypot(q.x-boss.x,q.y-boss.y)>=135 && !bossContains(area,q);
      let start=p,clock=.3;
      for(const part of w.parts??[{...w,at:move.windup}]){
        let goal=free(start,part)?start:null;
        for(let k=0;k<48&&!goal;k++)for(let d=8;d<=183*(part.at-clock);d+=8){
          const q={x:start.x+d*Math.cos(k*Math.PI/24),y:start.y+d*Math.sin(k*Math.PI/24)};
          if(courtRatio(q.x,q.y,26)>=1||Math.hypot(q.x-boss.x,q.y-boss.y)<135)break;
          if(free(q,part)){goal=q;break;}
        }
        assert.ok(goal,move.shape+' '+i+' '+j);
        start=goal;clock=part.at;
      }
    }
  }
});

test('all three moon partners can clear hard',()=>{
  const team=[55,132,204].map(n=>RELAY_ROSTER.find(p=>p.speciesIndex===n).id);
  const result=playBoss({zone:6,team,tier:'HARD',power:1.5,react:.2,reads:1,lamp:true,guards:true});
  console.log(team,result);
  assert.ok(result.won);
});

test('both actual shots of a lit spread retain the release share in flight',()=>{
  const {p,b,sim}=battle(6,'HARD','relay-species-055');
  p.x=b.lamp.x;p.y=b.lamp.y;
  let release;
  const impacts=[];
  for(let i=0;i<40;i++){
    sim.step({autoAim:true,fire:i===0});
    for(const e of sim.drainEvents()){
      if(e.type==='CAST_RELEASE') {release=e;p.x-=380;}
      if(e.type==='RIVAL_HIT'){
        assert.ok(Math.hypot(p.x-b.lamp.x,p.y-b.lamp.y)>215);
        assert.ok(e.t>release.t);
        assert.equal(e.actionId,release.actionId);
        assert.equal(e.dark,false);
        impacts.push(e.amount);
      }
    }
  }
  assert.equal(release.moveType,'SPREAD');
  assert.equal(impacts.length,2);
  assert.equal(impacts[0],impacts[1]);
});

test('losing the last partner at first zero cannot win or refill the team',()=>{
  const {sim,s,p,r}=battle();
  for (const mate of s.relay.team) mate.hp=0;
  p.hp=r.hp=0;
  for(let i=0;i<240;i++)sim.step({});
  assert.equal(s.result.outcome,'DEFEAT');
  assert.ok(!sim.drainEvents().some(e=>e.beat==='BREAK'));
});

test('rage release and contact ticks, including the new lamp on impact',()=>{
  const {sim,r}=battle();
  r.hp=0;
  const stamps={},ticks=[];
  for(let i=0;i<1200;i++){
    sim.step({});
    for(const {beat,move} of sim.drainEvents()){
      if(!['wings','cannons','snuff'].includes(move))continue;
      if(beat==='WARN')stamps[move]=i;
      if(['LAND','RELEASE'].includes(beat)||move==='snuff'&&beat==='LAMP')ticks.push([move,beat,i-stamps[move]]);
    }
    if(ticks.length>=9)break;
  }
  assert.deepEqual(ticks,[
    ['wings','RELEASE',51],['wings','LAND',69],['wings','RELEASE',99],['wings','LAND',117],
    ['cannons','RELEASE',54],['cannons','LAND',72],
    ['snuff','RELEASE',81],['snuff','LAND',102],['snuff','LAMP',102]
  ]);
});

test('a pad dash skips a boss beat as a key or tap does, and the upright track keeps the player\'s battle choice',async()=>{
  const fs=await import('node:fs');
  const screen=fs.readFileSync(new URL('../src/championship/app/dataArenaScreen.js',import.meta.url),'utf8');
  // The interlude used to overwrite the pad's dash, so a pad could skip no intro, transformation or fall.
  assert.match(screen,/if \(inp\.dash && !padDashWas\) skipInterlude\(\);/);
  assert.match(screen,/\} else padDashWas=Boolean\(inp\.dash\);/);
  // Only a transformation already seen on this page can be skipped, on the first match or after any retry.
  assert.match(screen,/if \(action==='TRANSFORM' && !LAMP_SEEN\.rise\) return;/);
  assert.doesNotMatch(screen,/matchId<2/);
  const {resolveSceneMusic}=await import('../src/championship/presentation/sceneMusicCatalog.js');
  assert.equal(resolveSceneMusic('last_breath_of_heaven','arena-rage',{}),'last_breath_of_heaven');
  assert.equal(resolveSceneMusic('last_breath_of_heaven','arena-rage',{battleMusic:'federation_siege'}),'federation_siege');
  assert.equal(resolveSceneMusic('the_emperors_final_blade',null,{battleMusic:'federation_siege'}),'federation_siege');
});

test('a partner underground when the first bar empties comes up for phase two',()=>{
  const {sim,r,p,b}=battle(6,'HARD');
  p.burrow={phase:'DIVE',t:0,duration:.6,startX:p.x,startY:p.y,destX:p.x+120,destY:p.y,radius:80};p.burrowed=true;
  r.hp=0;sim.step({});
  assert.equal(b.action,'TRANSFORM');
  for(let i=0;i<180;i++)sim.step({});
  assert.equal(p.burrow,null);assert.equal(p.burrowed,false);
});

test('6-6 from Hard: the second track creeps in at 30% of the first bar, its hit lands on the burst, a skip still opens on it', async () => {
  const { readFileSync } = await import('node:fs');
  const screen = readFileSync(new URL('../src/championship/app/dataArenaScreen.js', import.meta.url), 'utf8');
  const audio = readFileSync(new URL('../src/championship/presentation/dataArena/dataArenaAudio.js', import.meta.url), 'utf8');
  // Owner 2026-12-21: 「快要進第二階段的時候就要開始切歌了」. Only a stage with a second bar (Hard and up) has a reserve.
  assert.match(screen, /const RAGE_MUSIC_AT = \.3;/);
  assert.match(screen, /if \(st\.relay\?\.boss\?\.reserve>0 && rival && rival\.hp<=rival\.maxHp\*RAGE_MUSIC_AT\) \{\s*rageCued=true;\s*music\?\.setScene\(campaign\.mechanic\.rageMusic,`arena:\$\{matchId\}`,'arena-rage'\);/);
  assert.match(screen, /bossLandingPlayed=skipBeat=sweepTold=rageCued=voiceHeld=lockSettled=false;/);
  assert.match(screen, /event\.beat==='BREAK'[\s\S]{0,260}music\?\.setScene\(campaign\.mechanic\.rageMusic,`arena:\$\{matchId\}`,'arena-rise',riseMusicFrom\(campaign\.mechanic\)\)/);
  assert.match(screen, /event\.beat==='SKIP' && event\.part!=='late' && campaign\.mechanic\.rageMusic\) music\?\.setScene\(campaign\.mechanic\.rageMusic,`arena:\$\{matchId\}`,'arena-rise',riseMusicFrom\(campaign\.mechanic,\.5\)\)/);
  // Review of PR 583: a hidden page lets the ending and a saved lock wait; a tap under the reply prompt answers it on a
  // repeat view too; a pause keeps the Lord's hold on the music; the victory jingle waits for the ending; one settle.
  assert.match(screen, /if \(endingDirector\) \{ if \(!hidden\) endingDirector\.stop\(\); return; \}/);
  assert.match(screen, /if \(hidden && rescueWin && sim\?\.getState\(\)\.relay\?\.boss\?\.action==='LOCK'\) return;/);
  assert.match(screen, /if\(film\.tick>=390 && film\.release===null\) \{ replies=Math\.min\(2,replies\+1\); return; \}\s*if\(!LAMP_SEEN\.rescue\) return;/);
  assert.match(screen, /if \(voiceHeld\) audio\?\.cue\?\.\('HOLD'\);/);
  assert.match(audio, /name==='HOLD'\) release\?\?=output\.holdMusicLow\?\.\(\);/);
  assert.match(screen, /if \(!rescueAhead\) music\?\.setScene\(result\.outcome === "VICTORY"/);
  assert.match(screen, /rescueWin \?\? \(lockSettled \? null : onCampaignResult\(/);
  // The true ending brings the held music back on the same hit as the Lord is forced out.
  assert.match(screen, /event\.beat==='CHARGE' && campaign\.mechanic\.rageMusic\) music\?\.setScene\(campaign\.mechanic\.rageMusic,`arena:\$\{matchId\}`,'arena-rise',riseMusicFrom\(campaign\.mechanic,EXPEL_MUSIC_LEAD\)\)/);
  assert.match(audio, /if \(name==='EXPEL'\) \{ release\?\.\(\); release=null; \}/);
  // The dip before the burst is back whole as the hit lands.
  assert.match(audio, /duckMusic\?\.\(\{seconds:\.1,db:6,recovery:\.06\}\)/);
  // Normal has no second bar, so the creep never starts there.
  const { b } = battle(6, 'NORMAL');
  assert.ok(!(b.reserve > 0));
  assert.ok(battle(6, 'HARD').b.reserve > 0);
});

function upright(tier='HARD') {
  const run=battle(6,tier,'relay-species-055');
  run.r.hp=0;
  run.sim.step({});
  for(let i=0;i<336;i++) run.sim.step({});
  assert.equal(run.b.rage,true);
  run.sim.drainEvents();
  return run;
}

test('phase two clamps a real finishing hit at one, freezes combat and stops drain',()=>{
  for(const tier of ['HARD','HELL','APEX']){
    const {sim,s,r,p,b}=upright(tier);
    r.hp=2;
    Object.assign(p,{x:r.x-160,y:r.y});
    for(let i=0;i<160 && !b.rescue;i++) sim.step({fire:true,autoAim:true});
    assert.equal(b.action,'LOCK');
    assert.equal(r.hp,1);
    assert.ok(sim.drainEvents().some(e=>e.type==='RIVAL_HIT' && e.dark));
    const hp=p.hp,clock=s.time;
    for(let i=0;i<1080;i++) sim.step({fire:true,moveX:1,switchPartner:2});
    assert.deepEqual([r.hp,p.hp,s.time,s.kills,s.result.outcome],[1,hp,clock,0,'VICTORY']);
  }
});

test('the spiral takes the active relay partner even after a voluntary switch',()=>{
  const {sim,s,r,p,b}=upright();
  sim.step({switchPartner:2});
  for(let i=0;i<90 && !s.relay.active;i++) sim.step({});
  assert.equal(s.relay.active,1);
  while(s.relay.performance) sim.step({});
  r.hp=1;
  // The switch is shown in slow motion: the fight's own step comes a few steps of the clock later.
  for(let i=0;i<40 && !b.rescue;i++) sim.step({});
  assert.equal(b.rescue.slot,1);
  assert.equal(b.rescue.partnerId,'frost-drake');
  for(let i=0;i<240;i++) sim.step({switchPartner:3});
  assert.equal(p.partnerId,b.rescue.partnerId);
});

test('lock, seizure, dialogue, two taps, expulsion and ending in order, with bounded idle fallback',()=>{
  for(const answer of [false,true]){
    const {sim,s,b,r}=upright();
    r.hp=1;
    for(let i=0;i<1200;i++) sim.step({fire:i===44 || (answer && (i===410 || i===430))});
    const beats=sim.drainEvents().map(e=>e.beat??e.type);
    assert.deepEqual(beats.filter(e=>['LOCK','SEIZE','VOICE','KNOCK','ANSWER','WILL','EXPEL','RESULT'].includes(e)),
      ['LOCK','SEIZE','VOICE','KNOCK','KNOCK',...(answer?['ANSWER','ANSWER']:[]),'WILL','EXPEL','RESULT']);
    assert.equal(b.rescue.tick,answer?757:1041);
    assert.equal(s.result.outcome,'VICTORY');
  }
});

test('normal 6-6 goes directly down and never seizes a partner',()=>{
  const {sim,b,r,s}=battle(6,'NORMAL');
  assert.equal(r.hp,2700);
  r.hp=0;sim.step({});
  assert.equal(b.action,'DOWN');
  sim.step({dash:true});
  assert.equal(s.result.outcome,'VICTORY');
  assert.equal(b.rescue,undefined);
});

test('reload after lock, before RESULT: hard clearance is already durable and only paid once',async()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
  const make=()=>createChampionshipStandaloneApp({storage,now:()=>Date.parse('2026-12-21T04:00:00Z'),
    catalog:json('src/data/championship/catalogs/creature-species.r1.json'),
    cages:json('docs/contracts/championship/raising-home-presentation.v1.json').cages});
  const app=make();
  await app.newGame();app.save();
  for(let zone=1;zone<=6;zone++) for(let stage=1;stage<=6;stage++){
    assert.ok(app.beginCampaignStage(zone,stage).ok);
    app.settleCampaignStage({outcome:'VICTORY',timeSeconds:60,fainted:0});
  }
  app.claimGachaReward(MAIN_LINE_LAST_REWARD,0);
  assert.ok(app.beginCampaignStage(6,6,'HARD').ok);
  const {sim,s,r}=upright();
  r.hp=1;
  for(let i=0;i<240;i++) sim.step({});
  assert.equal(s.result,null);
  const locks=sim.drainEvents().filter(e=>e.beat==='LOCK');
  assert.equal(locks.length,1);
  assert.ok(app.settleCampaignStage(locks[0].victory).firstTier);
  const next=make();
  await next.continueGame();
  assert.ok(next.beginCampaignStage(6,6,'HELL').ok);
  assert.ok(next.beginCampaignStage(6,6,'HARD').ok);
  assert.equal(next.settleCampaignStage(locks[0].victory).firstTier,false);
});
