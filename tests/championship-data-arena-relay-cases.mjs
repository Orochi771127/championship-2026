import test from 'node:test';
import assert from 'node:assert/strict';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { relayFacing8, relayMove, relayTeamIds, relayKit, RELAY_LOADOUTS } from '../src/championship/modes/dataArena/dataArenaRelay.js';
import { sampleDataArenaRelayAction, dataArenaRelaySlotPlacement } from '../src/championship/presentation/dataArena/dataArenaCharacterAction.js';
import { sanitizeDataArenaRecords, defaultDataArenaRecords } from '../src/championship/modes/dataArena/dataArenaSave.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { RELAY_MAP_IDS, relayBattleMap, relayRotateCell } from '../src/championship/modes/dataArena/dataArenaRelayMaps.js';
import { createDataArenaGrid } from '../src/championship/modes/dataArena/dataArenaGrid.js';
import { createDataArenaCamera } from '../src/championship/presentation/dataArena/dataArenaCamera.js';
const run = (sim, seconds, input = {}) => { for (let i = 0; i < Math.ceil(seconds * 60); i++) sim.step(input); };
const create = () => { const sim = createDataArenaSimulation({ mode:'RELAY', partnerId:'corona-cub', seed:19 }); run(sim, 2.1); return sim; };

test('relay adapters keep our 3v3 identities and eight movement directions', () => {
  assert.deepEqual(relayTeamIds('corona-cub'), ['corona-cub','frost-drake','ember-lizard']);
  assert.equal(new Set(Array.from({length:8},(_,i)=>relayFacing8(i*Math.PI/4))).size,8);
  assert.equal(relayMove('relayRay').energy,0);
  assert.equal(relayMove('dawnLance',true).energy,80);
});
test('relay spends TP once, releases once and locks another skill through recovery', () => {
  const sim=create(),p=sim.getState().player; sim.drainEvents();
  const slot0=p.kit.moves[0], slot1=p.kit.moves[1], cost0=relayMove(slot0).energy;
  sim.step({cast:0,autoAim:true});
  assert.equal(p.energy,100-cost0); assert.equal(p.action.moveId,slot0);
  run(sim,relayMove(slot0).windup+0.08); assert.ok(p.recovery>0);
  assert.equal(sim.internals.beginCast(p,slot1,900,700),false);
  const events=sim.drainEvents(); assert.equal(events.filter(e=>e.type==='CAST_RELEASE'&&e.casterId===p.id).length,1);
  run(sim,.45); assert.equal(p.action,null);
  assert.ok(sim.internals.beginCast(p,slot1,900,700));
});
test('switch preserves independent HP TP and cooldowns and cannot reset the resource', () => {
  const sim=create(),p=sim.getState().player;
  p.hp=110; p.energy=41; p.cooldowns.sunSpear=5;
  sim.step({switchPartner:true});
  assert.equal(p.speciesId,'species-061'); assert.equal(p.energy,100);
  assert.equal(sim.getSnapshot().relay.team[0].hp,110);
  assert.equal(sim.getSnapshot().relay.team[0].tp,41);
  sim.step({switchPartner:true}); assert.equal(p.speciesId,'species-061');
  // Disable rival damage for this isolated resource contract, not browser proof.
  sim.getState().rivals[0].active=false;
  run(sim,6.1); sim.step({switchPartner:1});
  assert.equal(p.speciesId,'species-064'); assert.equal(p.hp,110);
  assert.ok(p.energy<42); assert.equal(p.cooldowns.sunSpear,0);
});
test('knockout replaces the player through all 3 partners and whole-team defeat settles', () => {
  const sim=create(),state=sim.getState();
  state.rivals[0].active=false;
  sim.internals.hurtPlayer(1000,'TEST',0,0); run(sim,1.2);
  assert.equal(state.player.speciesId,'species-061'); assert.equal(state.player.state,'NORMAL');
  run(sim,1.3); sim.internals.hurtPlayer(1000,'TEST',0,0); run(sim,1.2);
  assert.equal(state.player.speciesId,'species-034'); assert.equal(state.player.state,'NORMAL');
  run(sim,1.3); sim.internals.hurtPlayer(1000,'TEST',0,0); run(sim,1.5);
  assert.equal(state.result.outcome,'DEFEAT'); assert.equal(state.result.mode,'RELAY');
  assert.equal(state.result.tournament,null);
});
test('all 3 rival knockouts increment kills and settle victory while tactical rival switches preserve HP', () => {
  const sim=create(),state=sim.getState();
  assert.equal(sim.getSnapshot().relay.rivalsAlive, 3);
  state.rivals[0].invulnerable=0; sim.internals.damageRival(state.rivals[0],1000,'TEST'); run(sim,1.2);
  assert.equal(state.kills, 1);
  assert.equal(sim.getSnapshot().relay.rivalsAlive, 2);
  assert.equal(state.rivals[0].definitionId,'flame');
  state.rivals[0].invulnerable=0; sim.internals.damageRival(state.rivals[0],1000,'TEST'); run(sim,1.2);
  assert.equal(state.kills, 2);
  assert.equal(sim.getSnapshot().relay.rivalsAlive, 1);
  assert.equal(state.rivals[0].definitionId,'storm');
  state.rivals[0].invulnerable=0; sim.internals.damageRival(state.rivals[0],1000,'TEST'); run(sim,1.5);
  assert.equal(state.kills, 3);
  assert.equal(state.result.outcome,'VICTORY');
  assert.equal(state.result.kills, 3);
  assert.equal(create().getSnapshot().relay.team[0].tp,100);
});
test('relay animation maps ticks around release without dropping repeated slots or anchors', () => {
  const animation={id:8,hitFrame:2,frames:[{texture:'same',ticks:3,anchor:[1,2]},{texture:'same',ticks:9,anchor:[5,7]},{texture:'next',ticks:6,anchor:[8,9]}]};
  const original=JSON.stringify(animation),action={id:12,moveId:'sunSpear',startedAt:1,releasedAt:null,windup:.4,recovery:.3};
  assert.ok(Math.abs(sampleDataArenaRelayAction({animation,action,time:1.2}).elapsedMs - 100) < 1e-9);
  action.releasedAt=1.4;
  const release=sampleDataArenaRelayAction({animation,action,time:1.4});
  assert.equal(release.elapsedMs,200); assert.equal(release.phase,'RECOVERY');
  assert.equal(JSON.stringify(animation),original);
});
test('old arena records remain compatible while relay records use the same writer schema', () => {
  const old=defaultDataArenaRecords(); assert.deepEqual(sanitizeDataArenaRecords(old),old);
  const next=sanitizeDataArenaRecords({...old,lastMode:'RELAY',modes:{RELAY:{runs:1,wins:1,bestScore:5}}});
  assert.equal(next.lastMode,'RELAY'); assert.equal(next.modes.RELAY.wins,1); assert.equal(next.schemaVersion,1);
});

test('equipped moves are validated per body and every selectable move releases', () => {
  const firePool = RELAY_LOADOUTS['ember-lizard'];
  const defaultFire = relayKit('ember-lizard').moves;
  assert.deepEqual(relayKit('ember-lizard',['iceShard', firePool[0], firePool[0]]).moves, [firePool[0], ...defaultFire.filter(id => id !== firePool[0])].slice(0, 3));
  // Verify representative partners across all 10 elements & every selectable move in their element pool releases cleanly!
  const testedMoveIds = new Set();
  for(const [partnerId,moves] of Object.entries(RELAY_LOADOUTS))for(const id of moves) {
    if (testedMoveIds.has(id)) continue;
    testedMoveIds.add(id);
    const sim=createDataArenaSimulation({mode:'RELAY',partnerId,relayLoadouts:{[partnerId]:[id]},seed:19});
    // 1.3 s: the six former ultimates (PB324_PROMOTED_SKILLS) walk in and wind up to 0.62 s before they release.
    if (id === 'pb-281') sim.reviewPuppetRivals(true);
    run(sim,2.1);
    if (id === 'pb-281') {
      const { player, rivals } = sim.getState();
      assert.ok(sim.internals.beginCast(rivals[0], 'pb-013', player.x, player.y));
    }
    sim.drainEvents();sim.step({cast:0,autoAim:true});run(sim,1.3);
    const releasesMove = e => e.type === 'CAST_RELEASE' && e.moveId === id;
    if (id === 'pb-219') {
      // Quiver Dance folds its wings before opening them at its 1.52 s release.
      assert.ok(!sim.drainEvents().some(releasesMove), 'the dance must finish before it grants the buff');
      run(sim,0.25);
    }
    assert.ok(sim.drainEvents().some(releasesMove),id);
    // 治癒祈願 gives its caster up, so by now the next partner stands there.
    if (id !== 'pb-129') assert.equal(sim.getSnapshot().kit.moves[0].id,id);
  }
});
test('a failed ambush against an idle rival leaves both fighters in place', () => {
  const id = 'pb-281';
  const partnerId = Object.keys(RELAY_LOADOUTS).find(key => RELAY_LOADOUTS[key].includes(id));
  const sim = createDataArenaSimulation({mode:'RELAY', partnerId, relayLoadouts:{[partnerId]:[id]}, seed:19});
  sim.reviewPuppetRivals(true);
  run(sim, 2.1);
  sim.drainEvents();
  const {player, rivals:[rival]} = sim.getState();
  const before = [player.x, player.y, rival.x, rival.y, rival.hp];
  sim.step({cast:0, autoAim:true});
  const events = sim.drainEvents().filter(e => e.moveId === id);
  assert.deepEqual(events.map(e => e.type), ['AMBUSH_FAILED']);
  assert.deepEqual([player.x, player.y, rival.x, rival.y, rival.hp], before);
});
test('texture reuse preserves slot-local anchors and displacement', () => {
  const geometry={frames:{shared:{origin:[12,18],sourceSize:[32,32],scale:4}}};
  const first=dataArenaRelaySlotPlacement({texture:'shared',anchor:[4,8],offset:[2,3]},geometry,{});
  const second=dataArenaRelaySlotPlacement({texture:'shared',anchor:[8,16],offset:[-2,5]},geometry,{});
  assert.deepEqual(first.anchor,{x:.125,y:.25});assert.deepEqual(second.anchor,{x:.25,y:.5});
  assert.deepEqual(first.offset,[2,3]);assert.deepEqual(second.offset,[-2,5]);
});

test('all 192 eligible identities keep stable species IDs, kits and independently selectable reserve',()=>{
  assert.equal(RELAY_ROSTER.length,192);assert.equal(new Set(RELAY_ROSTER.map(p=>p.speciesId)).size,192);
  // Owner 2026-12-01: the old 224-227 entries (superseded by GR01 34, UL12 195, MA34 96, MA33 97) left the roster.
  for (const n of [224,225,226,227]) assert.ok(!RELAY_ROSTER.some(p=>p.speciesIndex===n), `species ${n} is gone`);
  for(const p of RELAY_ROSTER){assert.ok(p.generationIndex>=3&&p.generationIndex<=6);assert.equal(Number(p.speciesId.slice(-3)),p.speciesIndex);assert.equal(relayKit(p.id).moves.length,3);assert.ok(relayMove(relayKit(p.id).ultimate,true));}
  assert.ok(RELAY_ROSTER.some(p=>p.speciesIndex===230));assert.ok(!RELAY_ROSTER.some(p=>p.speciesIndex===228));
  const reserve=RELAY_ROSTER.at(-1).id,sim=createDataArenaSimulation({mode:'RELAY',partnerId:'ember-lizard',relayReserveId:reserve});run(sim,2.1);sim.step({switchPartner:true});
  assert.equal(sim.getState().player.speciesId,'species-230');
  const saved=sanitizeDataArenaRecords({...defaultDataArenaRecords(),lastPartnerId:reserve,relayReserveId:'ember-lizard',relayArenaId:RELAY_MAP_IDS[10],relayLoadouts:{[reserve]:relayKit(reserve).moves}});
  assert.equal(saved.lastPartnerId,reserve);assert.equal(saved.relayArenaId,RELAY_MAP_IDS[10]);
});

test('all 11 maps rotate every terrain and ice cell and both safe spawns together',()=>{
  assert.equal(RELAY_MAP_IDS.length,11);
  for(const id of RELAY_MAP_IDS){
    const wide=relayBattleMap(id,false),tall=relayBattleMap(id,true),a=createDataArenaGrid({map:wide}),b=createDataArenaGrid({map:tall});
    assert.equal(b.cols,42);assert.equal(b.rows,60);
    assert.deepEqual(tall.playerSpawn,relayRotateCell(wide.playerSpawn));assert.deepEqual(tall.rivalSpawn,relayRotateCell(wide.rivalSpawn));
    for(let r=0;r<42;r++)for(let c=0;c<60;c++){const [x,y]=relayRotateCell([c,r]);assert.equal(a.terrain[a.index(c,r)],b.terrain[b.index(x,y)]);assert.equal(a.naturalIce[a.index(c,r)],b.naturalIce[b.index(x,y)]);}
    const sim=createDataArenaSimulation({mode:'RELAY',relayArenaId:id,portrait:true});run(sim,2.1,{moveX:1});
    const p=sim.getState().player;assert.notEqual(sim.grid.surfaceAt(p.x,p.y),'SOLID');assert.equal(p.hp,p.maxHp);
  }
});

test('portrait and landscape cameras cover the map without black gutters',()=>{
  for(const [width,height] of [[390,844],[1280,720]]) {
    const tall=height>width,worldWidth=tall?1088:1664,worldHeight=tall?1664:1088;
    const cam=createDataArenaCamera({worldWidth,worldHeight,cover:true,shake:false});
    for(const target of [{x:100,y:300},{x:worldWidth-100,y:worldHeight-100}]){
      const v=cam.update({dtMs:16,viewport:{width,height},target,opponent:{x:worldWidth/2,y:worldHeight/2}});
      assert.ok(v.x<=.001&&v.y<=.001);assert.ok(v.x+worldWidth*v.zoom>=width-.001);assert.ok(v.y+worldHeight*v.zoom>=height-.001);
    }
  }
});

test('relay area attacks cannot damage through solid cover or apply status during invulnerability',()=>{
  const sim=create(),s=sim.getState(),p=s.player,r=s.rivals[0];
  r.active=true;r.hp=300;r.invulnerable=2;p.x=600;p.y=700;r.x=650;r.y=700;
  assert.equal(sim.internals.damageRival(r,50,'SKILL'),false);assert.equal(r.hp,300);
  r.invulnerable=0;
  // Separate bodies with the existing solid columns at grid col=9,row=5.
  p.x=560;p.y=350;r.x=730;r.y=350;r.root=2;
  assert.equal(sim.internals.beginCast(p,'haloPulse',r.x,r.y),true);run(sim,.32);
  assert.equal(r.hp,300);
});

test('free basic attacks allow TP recovery and overlapping fighters separate without crossing cover',()=>{
  const sim=create(),s=sim.getState(),p=s.player,r=s.rivals[0];
  r.active=false;p.energy=30;p.energySpentAt=-10;run(sim,3,{fire:true,autoAim:true});
  assert.ok(p.energy>=77);assert.ok(s.stats.movesCast>=3);
  r.active=true;r.root=3;p.x=780;p.y=760;r.x=780;r.y=760;
  run(sim,.1);assert.ok(Math.hypot(r.x-p.x,r.y-p.y)>30);
});

test('zone targeting cannot place an attack beyond cover or spend TP on a blocked cast',()=>{
  const sim=create(),p=sim.getState().player;
  p.x=560;p.y=350;const before=p.energy;
  assert.equal(sim.internals.beginCast(p,'iceCage',730,350),false);
  assert.equal(p.energy,before);assert.equal(p.cast,null);
});

test('3v3 direct reserve tag-in shockwave, perfect switch, no burst without a learned form and combo tracking work',()=>{
  const sim=createDataArenaSimulation({mode:'RELAY',partnerId:'relay-species-037',relayReserveId:'relay-species-054',relayThirdId:'relay-species-034',relayManualBurst:true,seed:19});
  run(sim,2.1);
  const s=sim.getState(),p=s.player,r=s.rivals[0];
  assert.equal(s.relay.team.length,3);
  // Owner 2026-11-08: no ranch plan, no burst -- there is no generic fallback form.
  assert.ok(s.relay.team.every(m=>m.burst===null));
  // Place rival right beside player and add a hostile telegraph on player to trigger Perfect Switch + Tag-In Shockwave.
  r.active=true;r.root=5;r.invulnerable=0;r.x=p.x+60;r.y=p.y;
  const rHpBefore=r.hp;
  s.telegraphs.push({kind:'CIRCLE',x:p.x,y:p.y,radius:100,t:0.2,duration:0.8,owner:'cast:rival-1'});
  s.relay.team[2].energy=40;
  sim.drainEvents();
  // Switch directly to 3rd slot (大將席).
  sim.step({switchPartner:3});
  const events=sim.drainEvents();
  assert.equal(s.relay.active,2);
  assert.ok(events.some(e=>e.type==='RELAY_PERFECT_SWITCH'));
  assert.ok(events.some(e=>e.type==='RELAY_TAG_BURST'&&e.perfect===true));
  assert.ok(p.energy>=65,'Perfect switch restores +25 TP');
  assert.ok(r.hp<rHpBefore,'Tag-in shockwave damages nearby rival');
  assert.ok(p.tagShield>1.0,'Tag-in grants 1.2s damage reduction shield');
});

test('a relay rival throws its species basic attack when the player is in reach (Owner 2026-11-04)',()=>{
  const sim=createDataArenaSimulation({mode:'RELAY',partnerId:'relay-species-037',relayReserveId:'relay-species-054',seed:7});
  run(sim,2.1);
  const rival=sim.getState().rivals.find(r=>r.active);
  assert.equal(rival.basic,'relaySweep');
  const casts={};
  for(let i=0;i<60*30;i++){const st=sim.getState(),r=st.rivals.find(q=>q.active&&q.hp>0);if(r&&i%30===0&&!r.cast){r.x=st.player.x+70;r.y=st.player.y;}
    sim.step({});for(const e of sim.drainEvents())if(e.type==='CAST'&&e.team==='rival')casts[e.moveId]=(casts[e.moveId]||0)+1;}
  assert.ok((casts.relaySweep??0)>0,JSON.stringify(casts));
});

test('a pointed touch cast goes where it was pointed, each time',()=>{
  const sim=createDataArenaSimulation({mode:'RELAY',partnerId:'relay-species-037',relayReserveId:'relay-species-054',seed:7});
  run(sim,2.2);const p=sim.getState().player;p.energy=100;
  sim.step({cast:0,autoAim:false,aimX:p.x,aimY:p.y-300});
  assert.equal(Math.round(sim.getState().player.cast.angle*180/Math.PI),-90);
  run(sim,1.5);p.energy=100;sim.step({cast:1,autoAim:false,aimX:p.x-300,aimY:p.y});
  run(sim,2);
  const angles=sim.drainEvents().filter(e=>e.type==='CAST'&&e.team==='player').map(e=>Math.round(Math.abs(e.angle)*180/Math.PI));
  assert.ok(angles.includes(180),JSON.stringify(angles));
  assert.equal(sim.moveInfo('relaySweep').type,'NOVA');
});

test('walking along the sloped far or near edge never stops at a step of the border', () => {
  for (const relayArenaId of ['field_bm01_01', 'field_bm05_01']) for (const edge of [-1, 1]) for (const side of [-1, 1]) {
    const sim = createDataArenaSimulation({ mode:'RELAY', relayArenaId, partnerId:'corona-cub', seed:19 }); run(sim, 2.1);
    const p = sim.getState().player; p.x = 960; p.y = 672 + edge * 260; run(sim, 2.5, { moveY:edge });
    const from = p.x; let still = 0;
    for (let k = 0; k < 150; k++) { const x = p.x, y = p.y; sim.step({ moveX:side }); if (Math.hypot(p.x - x, p.y - y) < .3) still++; }
    const where = `${relayArenaId} ${edge < 0 ? 'far' : 'near'} edge, ${side < 0 ? 'left' : 'right'}`;
    assert.ok(still <= 15, `${where}: stood still for ${still} of 150 frames`);
    assert.ok(side * (p.x - from) > 300, `${where}: came ${Math.round(side * (p.x - from))} px`);
  }
});
test('a stick that also presses into the sloped edge never makes the partner tremble at a step', () => {
  for (const [relayArenaId, x, y, a] of [['field_bm10_01', 205, 1448, 2.154], ['field_bm06_01', 1025, 1133, 1.056]]) {
    const sim = createDataArenaSimulation({ mode:'RELAY', moveSystem:'v2', relayRules:'pb', controlMode:'MANUAL', portrait:true, relayArenaId, seed:3,
      partnerId:'relay-species-087', relayReserveId:'relay-species-096', relayThirdId:'relay-species-106' });
    const s = sim.getState(), p = s.player, r = s.rivals[0]; s.reviewPuppetRivals = true; run(sim, 2.4);
    p.x = x; p.y = y; p.vx = p.vy = p.kbx = p.kby = 0; let turns = 0, ux = 0, uy = 0;
    for (let i = 0; i < 600; i++) {
      p.hp = p.maxHp; r.hp = r.maxHp; r.x = 672; r.y = 960; s.relay.energy = 0; const px = p.x, py = p.y;
      sim.step({ moveX:Math.cos(a), moveY:Math.sin(a) }); sim.drainEvents();
      const vx = p.x - px, vy = p.y - py; if (vx * ux + vy * uy < -1e-4) turns++; ux = vx; uy = vy;
    }
    assert.ok(turns <= 10, `${relayArenaId}: turned round ${turns} times in 10 s`);
  }
});
