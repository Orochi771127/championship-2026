import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bindOverLimitPress } from '../src/championship/app/ui/overLimitPress.js';
import { DATA_ARENA_RIVALS } from '../src/championship/modes/dataArena/dataArenaConfig.js';
import { relayBattleMap, relayRotateCell, RELAY_MAP_IDS, RELAY_RANGE, relayMapForSide } from '../src/championship/modes/dataArena/dataArenaRelayMaps.js';
import { RELAY_FIELD_PAD } from '../src/championship/modes/dataArena/dataArenaRelayArena.js';
import { createDataArenaGrid } from '../src/championship/modes/dataArena/dataArenaGrid.js';
import { RELAY_SWAP_SECONDS } from '../src/championship/modes/dataArena/dataArenaRelay.js';
import { createDataArenaCamera, relayPerformanceShot } from '../src/championship/presentation/dataArena/dataArenaCamera.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { createReviewedArenaPlayback, reviewedArenaClip } from '../src/championship/presentation/reviewedCharacterAnimation.js';

// Owner 2026-12-23 「只是放大3v3」: 1.25x the old range each way. A fight still opens at the old distance, so the new
// ground lies behind both sides; the automatic battle keeps its own clamp (battleHitState.js).
const OLD_FIRST_COL = 4 + RELAY_FIELD_PAD, OLD_LAST_COL = 47 + RELAY_FIELD_PAD;
test('the 3v3 range is a quarter larger each way about the same middle, on every field and in both orientations', () => {
  const old = { halfWidth: (1536 - 128) / 2, halfHeight: (1088 - 224) / 2 };
  assert.equal(RELAY_RANGE.halfWidth, old.halfWidth * 1.25);
  assert.equal(RELAY_RANGE.halfHeight, old.halfHeight * 1.25);
  assert.deepEqual([RELAY_RANGE.centreX, RELAY_RANGE.centreY], [(128 + 1536) / 2, (224 + 1088) / 2]);
  for (const field of RELAY_MAP_IDS) for (const portrait of [false, true]) {
    const map = relayBattleMap(field, portrait, true), grid = createDataArenaGrid({ map });
    assert.deepEqual([map.cols, map.rows], portrait ? [42, 60] : [60, 42]);
    assert.deepEqual([map.viewCols, map.viewRows], portrait ? [34, 52] : [52, 34], 'the camera keeps its distance');
    assert.equal(map.artPad, RELAY_FIELD_PAD * 32, 'the picture stays under the same ground');
    let area = 0;
    for (let i = 0; i < grid.count; i++) if (grid.surfaceAt((i % map.cols + .5) * 32, (Math.floor(i / map.cols) + .5) * 32) !== 'SOLID') area++;
    assert.ok(area > 1700, `${field}: ${area} open cells (about 1100 before)`);
    // A closed border on every side, so nobody leaves the field.
    for (let c = 0; c < map.cols; c++) for (const r of [0, map.rows - 1]) assert.equal(grid.surfaceAt((c + .5) * 32, (r + .5) * 32), 'SOLID');
    for (let r = 0; r < map.rows; r++) for (const c of [0, map.cols - 1]) assert.equal(grid.surfaceAt((c + .5) * 32, (r + .5) * 32), 'SOLID');
  }
});

test('on the larger field a phone shows partners at the old size, and widens only for two that stand far apart', () => {
  const viewport = { width: 844, height: 390 }, world = { worldWidth: 1920, worldHeight: 1344, relayWide: true, landscapeRelay: true, shake: false };
  const stage = { width: 1664, height: 1088 };
  const zoomOf = (camera, a, b) => { let v; for (let i = 0; i < 120; i++) v = camera.update({ dtMs: 1000 / 60, viewport, target: a, opponent: b }); return v; };
  const start = zoomOf(createDataArenaCamera({ ...world, stage }), { x: 1616, y: 752 }, { x: 304, y: 752 });
  assert.ok(Math.abs(start.zoom - 844 / 1664) < 1e-9, 'the opening shot has the old size');
  const far = zoomOf(createDataArenaCamera({ ...world, stage }), { x: 1810, y: 752 }, { x: 110, y: 752 });
  assert.ok(far.zoom < start.zoom && far.zoom > start.zoom * .9, `corner to corner: ${far.zoom / start.zoom}`);
  for (const x of [1810 + 44, 110 - 44]) assert.ok(far.x + x * far.zoom >= 0 && far.x + x * far.zoom <= viewport.width, 'both stay in the shot');
});

test('both fighters start simultaneously at the old ends, on body-clear ground, on all eleven fields', () => {
  for (const field of RELAY_MAP_IDS) {
    const wide = relayBattleMap(field, false, true);
    for (const portrait of [false, true]) {
      const sim = createDataArenaSimulation({ mode: 'RELAY', relayRules: 'pb', relayArenaId: field, portrait, seed: 5 });
      const grid = sim.grid, { map } = grid;
      const legal = [], along = portrait ? map.rows : map.cols;
      assert.equal(along, 60);
      for (let row = 1; row < map.rows - 1; row++) for (let col = 1; col < map.cols - 1; col++) {
        let clear = true;
        for (let y = row - 1; y <= row + 1; y++) for (let x = col - 1; x <= col + 1; x++) {
          const surface = grid.surfaceAt((x + 0.5) * map.cell, (y + 0.5) * map.cell);
          if (!['GROUND', 'SHALLOW', 'ICE'].includes(surface)) clear = false;
        }
        const place = portrait ? row : col;
        if (clear && place > OLD_FIRST_COL && place < OLD_LAST_COL) legal.push(place);
      }
      const axis = portrait ? 1 : 0;
      assert.equal(map.playerSpawn[axis], Math.max(...legal), field);
      assert.equal(map.rivalSpawn[axis], Math.min(...legal), field);
      const s = sim.getState();
      assert.equal(s.time, 0);
      for (const [body, cell] of [[s.player,map.playerSpawn], [s.rivals[0],map.rivalSpawn]]) {
        assert.deepEqual([body.x, body.y], cell.map(value => (value + 0.5) * map.cell));
      }
      if (portrait) {
        assert.deepEqual(map.playerSpawn, relayRotateCell(wide.playerSpawn));
        assert.deepEqual(map.rivalSpawn, relayRotateCell(wide.rivalSpawn));
      }
    }
  }
});

test('PB camera keeps both fighters in the HUD-safe frame through repeated focus requests and changing distance', () => {
  const camera = createDataArenaCamera({ worldWidth: 1664, worldHeight: 1088, relayWide: true });
  const viewport = { width: 812, height: 375 }, insets = { top: 68, right: 220 };
  let previousZoom;
  for (const gap of [1312, 96, 240, 1312]) {
    camera.addTrauma(0.8);
    camera.focusBoost(1.32);
    const target = { x: 832 + gap / 2, y: 624 }, opponent = { x: 832 - gap / 2, y: 624 };
    const v = camera.update({ dtMs: 16.7, target, opponent, viewport, insets });
    if (previousZoom != null) assert.equal(v.zoom, previousZoom);
    previousZoom = v.zoom;
    for (const b of [target, opponent]) {
      assert.ok(v.x + (b.x - 44) * v.zoom >= 0 && v.x + (b.x + 44) * v.zoom <= viewport.width - insets.right);
      assert.ok(v.y + (b.y - 76) * v.zoom >= insets.top && v.y + (b.y + 24) * v.zoom <= viewport.height);
    }
  }
});

test('standalone landscape fills the viewport and keeps both bodies through a retreat or an airborne hit', () => {
  const camera = createDataArenaCamera({ worldWidth: 1664, worldHeight: 1088, relayWide: true, landscapeRelay: true });
  const viewport = { width: 812, height: 375 };
  function frame(target, opponent, lift = 0) {
    const v = camera.update({ dtMs: 16.7, viewport, target, opponent, lift, insets: { right: 312, top: 68 } });
    for (const [body, height] of [[target, 78], [opponent, 132]]) {
      assert.ok(v.x + (body.x - 44) * v.zoom >= 0 && v.x + (body.x + 44) * v.zoom <= viewport.width);
      assert.ok(v.y + (body.y - (body.airZ ?? 0) - height - lift) * v.zoom >= 0);
      assert.ok(v.y + (body.y + 24) * v.zoom <= viewport.height);
    }
    return v;
  }
  const west = { x: 176, y: 624 }, east = { x: 1488, y: 624 };
  const opening = frame(east, west);
  assert.ok(opening.x <= 0 && opening.x + 1664 * opening.zoom >= viewport.width);
  assert.ok(opening.y <= 0 && opening.y + 1088 * opening.zoom >= viewport.height);
  camera.focusBoost(1.32);
  assert.equal(frame(west, west).zoom, opening.zoom);
  const far = frame({ x: 1488, y: 940 }, { x: 176, y: 240, airZ: 120 }, 32);
  assert.ok(far.zoom < opening.zoom);
  assert.equal(frame(east, west).zoom, far.zoom);
});

function match() {
  const sim = createDataArenaSimulation({ mode: 'RELAY', relayRules: 'pb', moveSystem: 'v2', seed: 5,
    controlMode: 'MANUAL', relayRivalDraft: false, relayArenaId: RELAY_MAP_IDS[0] });
  const s = sim.getState();
  s.reviewPuppetRivals = true;
  for (let i = 0; i < 132; i++) sim.step({});
  s.relay.rivalSwitchCooldown = 100;
  sim.drainEvents();
  return { sim, s };
}

test('voluntary withdrawal is targetable, commits once, preserves cooldown and leaves ground damage live', () => {
  const { sim, s } = match(), p = s.player;
  const zone = { id: 9001, team: 'rival', x: p.x, y: p.y, radius: 110, t: 0, delay: 2,
    moveId: 'pb-016', move: { type: 'ZONE' }, damage: 16 };
  s.zones.push(zone);
  p.cooldowns['pb-016'] = 6;
  sim.step({ switchPartner: 2 });
  assert.ok(p.recall);
  const hp = p.hp;
  sim.internals.hurtPlayer(8, 'TEST', p.x - 40, p.y);
  assert.ok(p.hp < hp);
  for (let i = 0; i < 17; i++) sim.step({ switchPartner: 3 });
  assert.equal(s.relay.active, 1);
  assert.equal(sim.drainEvents().filter(e => e.type === 'RELAY_SWITCH').length, 1);
  assert.ok(s.relay.team[0].cooldowns['pb-016'] > 0);
  assert.ok(s.zones.includes(zone));
  const fresh = p.hp;
  for (let i = 0; i < 110; i++) sim.step({});
  assert.ok(p.hp < fresh);
  assert.ok(sim.drainEvents().some(e => e.type === 'ZONE_BURST' && e.instanceId === zone.id));
});

test('a KO before withdrawal finishes follows the existing KO path', () => {
  const { sim, s } = match();
  sim.step({ switchPartner: 2 });
  sim.internals.hurtPlayer(s.player.maxHp * 10, 'TEST', s.player.x, s.player.y);
  for (let i = 0; i < 22; i++) sim.step({});
  assert.equal(s.relay.active, 0);
  assert.ok(!s.player.recall);
  assert.ok(!sim.drainEvents().some(e => e.type === 'RELAY_SWITCH'));
});

test('a lock acquired on the withdrawing fighter cannot transfer to the substitute', () => {
  const { sim, s } = match(), p = s.player, r = s.rivals[0];
  sim.step({ switchPartner: 2 });
  assert.ok(sim.internals.beginCast(r, 'shadeStep', p.x, p.y));
  r.cast.windup = 0.5;
  const id = r.cast.actionId;
  for (let i = 0; i < 58; i++) sim.step({});
  assert.equal(s.relay.active, 1);
  const events = sim.drainEvents().filter(e => e.actionId === id);
  assert.equal(events.filter(e => e.type === 'CAST_RELEASE').length, 1);
  assert.equal(events.filter(e => e.type === 'MOVE_WHIFF').length, 1);
  assert.equal(s.player.hp, s.player.maxHp);
});

test('an actual grab during withdrawal holds the outgoing fighter for the existing slam', () => {
  const { sim, s } = match(), p = s.player, r = s.rivals[0];
  r.x = p.x - 60; r.y = p.y;
  assert.ok(sim.internals.beginCast(r, 'thornRush', p.x, p.y));
  r.cast.windup = 0.05;
  sim.step({ switchPartner: 2 });
  assert.ok(p.recall);
  for (let i = 0; i < 70; i++) sim.step({});
  assert.equal(s.relay.active, 0);
  assert.ok(!p.recall);
  assert.ok(sim.drainEvents().some(e => e.type === 'GRAB_SLAM_HIT'));
  assert.ok(p.hp < p.maxHp);
});

test('a guard pressed during a windup waits: the move plays out and releases once (Owner 2026-12-12)', () => {
  // 「應該是要放完才能有動作」: a move plays to its end before its caster guards, walks or dashes.
  const { sim, s } = match(), p = s.player;
  assert.ok(sim.internals.beginCast(p, 'pb-026', p.x - 200, p.y));
  const id = p.cast.actionId;
  sim.step({ guard: true });
  assert.ok(!(p.guardTimer > 0), 'no guard while the move winds up');
  for (let i = 0; i < 100; i++) sim.step({});
  const events = sim.drainEvents().filter(e => e.actionId === id);
  assert.ok(!events.some(e => e.type === 'CAST_INTERRUPTED'));
  assert.equal(events.filter(e => e.type === 'CAST_RELEASE').length, 1);
});

test('committed attack recovers after a real hit and visits its terminal key before returning to neutral', () => {
  const doc = JSON.parse(readFileSync(new URL('../assets/production/characters/chibi-pixel-20261123/MA42/animation.public-v1.json', import.meta.url)));
  const actor = createReviewedArenaPlayback(doc), clip = reviewedArenaClip(doc, 'ranged', 'R');
  const cast = { actionId: 1, angle: 0, moveType: 'BOLT' };
  actor.observe({ ...cast, type: 'CAST', t: 0 });
  actor.observe({ ...cast, type: 'CAST_RELEASE', t: 0.1 });
  const pose = (time, options = {}) => actor.sample({ time, hp: 30, completeMove: true, ...options });
  assert.equal(pose(0.1).frameIndex, clip.release.frameIndex);
  assert.equal(pose(0.12, { hit: true, hitTime: 0.12 }).phase, 'HURT');
  const frames = [];
  for (let tick = 8; tick < 180; tick++) frames.push(pose(tick / 60, { hitTime: 0.12 }));
  assert.ok(frames.some(f => f.action === 'ranged' && f.actionId === 1 && f.frameIndex === clip.frames.length - 1));
  assert.ok(['idle', 'move'].includes(frames.at(-1).action));
});

function fieldMatch(seed = 19, extra = {}) {
  const sim = createDataArenaSimulation({ ...extra, mode: 'RELAY', relayRules: 'pb', moveSystem: 'v2', seed,
    relayFieldControls: true, relayManualBurst: true, relayRivalDraft: false,
    relayRivals: [{...DATA_ARENA_RIVALS[0], speciesId:'species-087'}], relayArenaId: 'field_bm03_01',
    partnerId: 'relay-species-087', relayBurstPlans: { 'relay-species-087': { via:169, form:189, tier:2 } } });
  const s = sim.getState();
  s.reviewPuppetRivals = true;
  for (let i = 0; i < 132; i++) sim.step({});
  const p = s.player, r = s.rivals[0];
  Object.assign(p,{x: 528,y:752, energy:100, cooldowns:{}}); Object.assign(r,{x:622,y:752,energy:100, cooldowns:{}});
  s.relay.rivalSwitchCooldown = 100;
  sim.drainEvents();
  return {sim,s,p,r};
}

function checkFilm(sim, input, expectedTicks) {
  const s = sim.getState(), clock = s.time, round = s.tournament.roundTime;
  const frozen = () => JSON.stringify([s.projectiles, s.player.cooldowns, s.rivals[0].cooldowns,
    s.relay.arena.remaining, s.rivals[0].attackDelay, s.player.energy, s.rivals[0].hp, s.player.hp]);
  const before = frozen();
  let ticks = 0;
  assert.ok(s.relay.performance);
  do {
    sim.step(input); ticks++;
    assert.equal(s.time, clock);
    assert.equal(s.tournament.roundTime, round);
    assert.equal(frozen(), before);
    assert.ok(ticks <= expectedTicks, "the film must release combat on schedule");
  } while (s.relay.performance);
  return ticks;
}

test('two simultaneous R casts spend once, freeze live projectiles and leave a playable guard window before release', () => {
  const {sim,s,p,r} = fieldMatch();
  const cast = (a,b) => sim.internals.beginCast(a, a.kit.ultimate, b.x,b.y,{ultimate:true});
  assert.ok(cast(p,r)); assert.ok(cast(r,p));
  const paid = p.energy;
  assert.equal(cast(p,r),false);
  assert.equal(s.relay.performance.cues.length,2);
  const events = sim.drainEvents();
  assert.equal(events.filter(e=>e.type==='ULT_CAST').length,2);
  sim.internals.spawnProjectile({kind:'RBOLT', team:'player', x:468,y:752,vx:120,vy:0,radius:5,damage:1,life:4});
  const shot = s.projectiles.at(-1), origin = shot.x;
  assert.equal(checkFilm(sim,{ult:true},33),33);
  assert.equal(shot.x,origin);
  assert.equal(paid,p.energy);
  assert.equal(sim.drainEvents().length,0);
  sim.step({moveX:1});
  assert.ok(shot.x > origin);
  assert.ok(p.cast && r.cast);
  const releases = [];
  for (let i=0;i<150;i++) { sim.step({}); releases.push(...sim.drainEvents()); }
  for (const e of events.filter(e=>e.type==='ULT_CAST'))
    assert.equal(releases.filter(r=>r.type==='CAST_RELEASE' && !r.burstIndex && r.actionId===e.actionId).length,1);
  assert.ok(!releases.some(e=>e.type==='EVOLUTION_WAVE'));
});

test('ordinary casts use battle time and threshold reads unrounded TP', () => {
  const {sim,s,p,r} = fieldMatch();
  p.cooldowns = {};
  p.energy = 79.99;
  assert.equal(sim.getSnapshot().kit.powerReady,false);
  p.energy=80;
  assert.equal(sim.getSnapshot().kit.powerReady,true);
  const before=s.time;
  assert.ok(sim.internals.beginCast(p,p.kit.moves[0],r.x,r.y));
  assert.ok(!s.relay.performance);
  sim.step({});
  assert.ok(s.time>before);
});

test('one final evolution wave per entrant, with wall, column, distance and simultaneous cases', () => {
  for (const kind of ['near','outside','column','wall','simultaneous']) {
    const {sim,s,p,r} = fieldMatch();
    const b=s.relay.team[s.relay.active].burst;
    b.phase='READY';
    if (kind==='outside') r.x=p.x+158;
    if (kind==='column') {
      const prop=sim.grid.spawnTemporaryProp({col:18,row:23,material:'BASALT'});
      assert.ok(prop);
    }
    if (kind==='wall') {
      assert.ok(sim.grid.spawnTemporaryProp({col:20,row:23}));
      r.x=20*32-r.radius-1;
    }
    if (kind==='simultaneous') {
      assert.ok(r.burst);
      r.burst.phase='READY'; r.burst.requested=true;
    }
    sim.step({burst:true});
    const x=r.x;
    // The whole 72-frame shell wrap (Owner 2026-12-08: 「爆裂進化I跟II的特效都要完整呈現」), 78 halo frames, then 30
    // frames of scatter before the wave.
    const ticks=checkFilm(sim,{burst:true},180);
    assert.equal(ticks,180,kind);
    const events=sim.drainEvents(), waves=events.filter(e=>e.type==='EVOLUTION_WAVE');
    assert.equal(waves.length,kind==='simultaneous'?2:1,kind);
    const ownWave=waves.find(e=>e.side==='player');
    if (kind==='outside'||kind==='column') assert.equal(r.x,x,kind);
    else if (kind==='wall') assert.ok(r.x+r.radius <= 20*32 && ownWave.pushed<36);
    else assert.equal(ownWave.pushed,36);
    assert.equal(b.performanceAge,3);
    const clock=s.time;
    sim.step({burst:true});
    assert.ok(s.time>clock && !s.relay.performance);
    assert.ok(!sim.drainEvents().some(e=>e.type==='EVOLUTION_WAVE'));
  }
});

// Owner 2026-12-08: 「每一場我方應該要隨機在左邊或右邊」.
test('our end is picked per match: either end, the two open facing each other, and the screen draws it from the seed', () => {
  const map = relayBattleMap('field_bm03_01', false, true);
  const right = map.playerSpawn[0] > map.rivalSpawn[0] ? 'right' : 'left', left = right === 'right' ? 'left' : 'right';
  assert.equal(relayMapForSide(map, right), map, 'the side it already has changes nothing');
  assert.equal(relayMapForSide(map, null), map);
  const flipped = relayMapForSide(map, left);
  assert.deepEqual([flipped.playerSpawn, flipped.rivalSpawn], [map.rivalSpawn, map.playerSpawn]);
  assert.deepEqual(flipped.cells ?? null, map.cells ?? null, 'only the spawns trade places');
  for (const side of ['left', 'right']) {
    const home = sideOf => sideOf === 'left' ? 304 : 1616;
    const sim = createDataArenaSimulation({ mode: 'RELAY', relayRules: 'pb', moveSystem: 'v2', seed: 19, relayFieldControls: true,
      relayRivalDraft: false, relayRivals: [{...DATA_ARENA_RIVALS[0], speciesId:'species-087'}], relayArenaId: 'field_bm03_01',
      partnerId: 'relay-species-087', relayPlayerSide: side });
    const st = sim.getState();
    assert.equal(st.player.x, home(side), side);
    assert.equal(st.rivals[0].x, home(side === 'left' ? 'right' : 'left'), side);
    assert.equal(st.player.facing, side === 'left' ? 1 : -1, 'the player faces the rival');
    assert.equal(st.rivals[0].facing, -st.player.facing, 'the rival faces the player');
  }
  const screen = readFileSync(new URL('../src/championship/app/dataArenaScreen.js', import.meta.url), 'utf8');
  assert.match(screen, /relayPlayerSide: \(typeof relaySidePin !== "undefined" && relaySidePin\) \|\| \(\(\(matchSeed >>> 5\) & 1\) \? "left" : "right"\)/);
});

// Owner 2026-12-08: 「換隻…的特效都要完整呈現，並且要特寫然後暫停整場的打鬥…換隻的時候，新換的那一支要從一開始的位置出現」.
test('a swap is its own held film: the newcomer is set down on its own end and the fight waits for it', () => {
  const {sim,s,p,r} = fieldMatch(19, { relayPlayerSide: 'left' });
  sim.step({ switchPartner: true });
  for (let i = 0; i < 40 && !s.relay.performance; i++) sim.step({});
  const film = s.relay.performance;
  assert.ok(film, 'the switch starts a film once the recall ends');
  assert.deepEqual(film.cues.map(c => [c.kind, c.side, c.duration]), [['SWAP', 'player', RELAY_SWAP_SECONDS]]);
  assert.ok(Math.abs(p.x - 304) <= 30 && p.y === 752, `the newcomer stands on the player's own end (${p.x})`);
  assert.equal(r.x, 622, 'the rival is not moved');
  assert.equal(p.facing, 1, 'the newcomer faces the rival');
  const events = sim.drainEvents().map(e => e.type);
  assert.ok(['RELAY_SWITCH', 'DEPLOY_SHIELD', 'RELAY_TAG_BURST'].every(type => events.includes(type)));
  const ticks = checkFilm(sim, {}, Math.round(RELAY_SWAP_SECONDS * 60) + 1);
  assert.ok(Math.abs(ticks - RELAY_SWAP_SECONDS * 60) <= 1, `the film lasts ${RELAY_SWAP_SECONDS} s (${ticks} ticks)`);
  assert.equal(p.deployedAt, null, 'whole once the film ends');
  const clock = s.time; sim.step({});
  assert.ok(s.time > clock, 'the fight resumes');
});

// Owner 2026-12-08 「征途關卡不是跟3v3一樣的嗎」: a Journey zone fights the same 3v3, so it holds and films too.
test('a Journey zone holds and films swaps and bursts like the public 3v3; without films neither is held', () => {
  const zone = (films) => {
    const sim = createDataArenaSimulation({ mode: 'RELAY', relayRules: 'pb', moveSystem: 'v2', seed: 19,
      relayFieldControls: false, relayFilms: films, relayManualBurst: true, relayRivalDraft: false, relayPlayerSide: 'left',
      relayRivals: [{...DATA_ARENA_RIVALS[0], speciesId:'species-087'}], relayArenaId: 'field_bm03_01',
      partnerId: 'relay-species-087', relayBurstPlans: { 'relay-species-087': { via:169, form:189, tier:2 } } });
    const s = sim.getState();
    s.reviewPuppetRivals = true;
    for (let i = 0; i < 132; i++) sim.step({});
    Object.assign(s.player, { x: 528, y: 752, energy: 100, cooldowns: {} }); Object.assign(s.rivals[0], { x: 622, y: 752 });
    s.relay.rivalSwitchCooldown = 100;
    sim.drainEvents();
    return { sim, s };
  };
  {
    const { sim, s } = zone(true);
    s.relay.team[s.relay.active].burst.phase = 'READY';
    sim.step({ burst: true });
    assert.deepEqual(s.relay.performance?.cues.map(c => c.kind), ['EVOLVE'], 'the burst is held');
    assert.equal(checkFilm(sim, { burst: true }, 180), 180, 'for the whole 3 s');
    sim.step({ switchPartner: true });
    for (let i = 0; i < 40 && !s.relay.performance; i++) sim.step({});
    assert.deepEqual(s.relay.performance?.cues.map(c => [c.kind, c.side]), [['SWAP', 'player']], 'the swap is held');
    assert.ok(Math.abs(s.player.x - 304) <= 30, `on the player's own end (${s.player.x})`);
  }
  {
    const { sim, s } = zone(false);
    s.relay.team[s.relay.active].burst.phase = 'READY';
    sim.step({ burst: true });
    assert.ok(!s.relay.performance, 'no burst film');
    sim.step({ switchPartner: true });
    for (let i = 0; i < 40; i++) { sim.step({}); assert.ok(!s.relay.performance, 'no swap film'); }
  }
});

test('after a knock-out the next one comes in on a swap film at its own end while the one still standing holds where it is', () => {
  const {sim,s,r} = fieldMatch(19, { relayPlayerSide: 'right' });
  s.player.hp = 0;
  const events = [];
  for (let i = 0; i < 600 && s.relay.performance?.cues[0]?.kind !== 'SWAP'; i++) { sim.step({}); events.push(...sim.drainEvents()); }
  const cue = s.relay.performance?.cues[0];
  assert.ok(cue && cue.kind === 'SWAP' && cue.side === 'player', 'the newcomer is filmed in');
  assert.equal(s.player.x, 1616, "on the player's own end");
  assert.equal(s.rivals[0], r);
  assert.equal(r.x, 622, 'the rival holds where it stood');
  assert.ok(events.some(e => e.type === 'RELAY_STANDBY' && e.side === 'rival'), 'the rival stands by, it does not run home');
  assert.ok(!events.some(e => e.type === 'RELAY_HOME_RUN'));
  checkFilm(sim, {}, Math.round(RELAY_SWAP_SECONDS * 60) + 1);
});

test('the public lava field raises no shelf (Owner 2026-12-08: fields start open)', () => {
  const {sim,s}=fieldMatch(), grid=sim.grid;
  assert.equal(grid.map.basaltPilot,true);
  assert.equal(grid.map.basaltShelves,false);
  for(let i=0;s.tournament.roundTime<21 && i<1800;i++) { sim.step({}); assert.deepEqual(s.relay.arena.fissures,[]); }
  assert.equal(s.relay.arena.kind,'VENT');
  assert.deepEqual(grid.props.filter(it=>it.basaltShelf),[]);
});

// Shelf cases below switch field cover back on to keep the dormant rules checked.
test('lava publishes both footprints, skips occupied ground and restores collision and ballistic sight', () => {
  const {sim,s,p}=fieldMatch(19,{relayFieldCover:true}), grid=sim.grid;
  assert.deepEqual(grid.props,[]);
  const stepTo = t => { for(let i=0;s.tournament.roundTime<t && i<1800;i++) sim.step({}); };
  stepTo(8.1);
  const [west,east]=s.relay.arena.fissures;
  assert.ok(west && east);
  Object.assign(p,{x:west.x,y:west.y});
  stepTo(10.6);
  const [prop]=grid.props.filter(it=>!it.destroyed);
  assert.equal(prop.col,east.col);
  assert.equal(grid.props.length,1);
  const ray = col => grid.raycast((col+.5)*32,prop.row*32-18,0,1,82);
  assert.ok(ray(prop.col)<82 && ray(prop.col+1)<82);
  const rev=grid.navRevision, events=[];
  grid.damageProp(prop,prop.maxHp*.5,events,'PROJECTILE');
  assert.ok(events.some(e=>e.type==='BASALT_CHIP') && grid.navRevision>rev);
  assert.ok(ray(prop.col)<82 && ray(prop.col+1)===82);
  assert.equal(grid.surfaceAt((prop.col+1.5)*32,east.y),'GROUND');
  stepTo(21);
  assert.ok(prop.destroyed && ray(prop.col)===82);
  assert.equal(grid.surfaceAt(east.x-16,east.y),'GROUND');
  for (const field of RELAY_MAP_IDS.filter(f=>f!=='field_bm03_01')) {
    assert.deepEqual(relayBattleMap(field,false,true,true),relayBattleMap(field,false,true,false));
  }
});

test('lava AI leaves the public warning, goes around a blocking shelf and shoots only with sight', () => {
  const {sim,s,p,r}=fieldMatch(33,{relayFieldCover:true});
  const grid=sim.grid;
  s.tournament.roundTime=8;
  sim.step({});
  const site=s.relay.arena.fissures[0];
  Object.assign(r,{x:site.x,y:site.y+4});
  s.reviewPuppetRivals=false;
  for(let i=0;i<185;i++) sim.step({});
  assert.ok(Math.hypot(r.x-site.x,r.y-site.y)>45);
  const shelf=grid.props.find(a=>a.basaltShelf && a.col===site.col);
  assert.ok(shelf, JSON.stringify({time:s.tournament.roundTime, phase:s.relay.arena.phase, rival:[r.x,r.y],props:grid.props.map(a=>a.col)}));
  Object.assign(r,{x:site.x-76,y:site.y,vx:0,vy:0,cast:null,recovery:0,attackDelay:0});
  Object.assign(p,{x:site.x+88,y:site.y});
  const sight=()=>{ const dx=p.x-r.x,dy=p.y-r.y,d=Math.hypot(dx,dy);
    return grid.raycast(r.x,r.y,dx/d,dy/d,d)>=d-1; };
  assert.equal(sight(),false);
  sim.drainEvents();
  let cleared=false, cast=false;
  for(let i=0;i<300;i++) {
    sim.step({});
    if(sight()) cleared=true;
    for(const e of sim.drainEvents()) if(e.team==='rival' && ['CAST','ULT_CAST'].includes(e.type)) {
      assert.ok(sight()); cast=true;
    }
  }
  assert.ok(cleared && cast);
});

test('R framing follows its equipped move footprint and travel independently of the freeze', () => {
  for (const [id, expected] of [['pb-060','AREA'], ['pb-143','SINGLE'], ['pb-101','TRAVEL']]) {
    const {sim,s,p,r}=fieldMatch();
    assert.ok(sim.internals.beginCast(p,id,r.x,r.y,{ultimate:true}));
    const cast=sim.drainEvents().find(e=>e.type==='ULT_CAST');
    assert.equal(s.relay.performance.cues[0].framing,expected);
    assert.equal(Boolean(cast.framing),expected==='AREA');
    if (cast.framing) {
      const g=s.telegraphs.find(t=>t.actionId===cast.actionId);
      assert.deepEqual([cast.framing.x,cast.framing.y,cast.framing.radius],[g.x,g.y,g.radius]);
    }
  }
});

test('wide shot includes the entire danger footprint plus a two-tile escape before settling back to base', () => {
  const camera=createDataArenaCamera({worldWidth:1664,worldHeight:1088,relayWide:true,landscapeRelay:true,shake:false});
  const vp={width:812,height:375}, target={x:1488,y:747}, opponent={x:176,y:399};
  const draw=(areaFrame=null,performanceFocus=null)=>camera.update({dtMs:1000/60,viewport:vp,target,opponent,areaFrame,performanceFocus});
  const base=draw().zoom;
  const area={left:850,right:1310,top:318,bottom:778};
  let last;
  for(let i=0;i<70;i++) {
    last=draw(area);
    for(const [x,y] of [[area.left-64,area.top-64],[area.right+64,area.bottom+64],[1488,747],[176,399]]) {
      assert.ok(last.x+x*last.zoom>=0 && last.x+x*last.zoom<=vp.width);
      assert.ok(last.y+y*last.zoom>=0 && last.y+y*last.zoom<=vp.height);
    }
  }
  assert.ok(last.zoom<base*.93);
  let held=last.zoom;
  for(let i=0;i<140;i++){
    last=draw();
    assert.ok(last.zoom>=held && last.zoom<=base);
    held=last.zoom;
  }
  assert.equal(last.zoom,base);
  assert.ok(draw(area,relayPerformanceShot({ cues:[{ framing:'AREA' }], elapsed:.2 })).zoom < base);
});

test('paused single casts frame either caster at opposite touchlines and hand back the exact live camera before release', () => {
  const target = { x: 44, y: 700 }, opponent = { x: 1620, y: 400 };
  const viewport = { width: 812, height: 375 }, dtMs = 1000 / 60;
  const input = { viewport, target, opponent, dtMs };
  function create(reducedMotion = false) {
    return createDataArenaCamera({ worldWidth: 1664, worldHeight: 1088, relayWide: true,
      landscapeRelay: true, reducedMotion, shake: false });
  }
  for (const caster of [target, opponent]) {
    const camera = create(), wide = create(), calm = create(true);
    const cue = { ...caster, framing: 'SINGLE', kind: 'POWER', duration: .55 };
    let previous = null;
    for (let i = 0; i <= 36; i++) {
      const elapsed = i / 60;
      const shot = relayPerformanceShot(elapsed < cue.duration ? { cues: [cue], elapsed } : null);
      const base = wide.update(input);
      const view = camera.update({ ...input, performanceFocus: shot });
      assert.deepEqual(calm.update({ ...input, performanceFocus: shot }), base);
      if (i === 14) {
        assert.ok(view.zoom >= 1.40 * base.zoom);
        const foot = view.x + caster.x * view.zoom;
        assert.ok(foot > viewport.width * .20 && foot < viewport.width * .80);
        assert.ok(Math.abs(view.centerX - caster.x) < Math.abs(base.centerX - caster.x));
      }
      if (previous) assert.ok(Math.abs(view.zoom - previous.zoom) < base.zoom * .075);
      if (i >= 31) assert.deepEqual(view, base);
      previous = view;
    }
    for (const framing of ['AREA', 'TRAVEL']) {
      assert.equal(relayPerformanceShot({ cues: [{ ...cue, framing }], elapsed: .2 }), null);
    }
    assert.equal(relayPerformanceShot({ cues: [cue, { ...cue, ...opponent }], elapsed: .2 }), null);
  }
});

test('clean field evolution reveals stay focused and both bodies fit on the very first playable frame', () => {
  const viewport = { width: 812, height: 375 };
  const target = { x: 1600, y: 680 }, opponent = { x: 64, y: 480 };
  const options = { worldWidth: 1664, worldHeight: 1088, relayWide: true, landscapeRelay: true, shake: false };
  for (const duration of [1.1, 1.4]) for (const caster of [target, opponent]) {
    const camera = createDataArenaCamera(options), wide = createDataArenaCamera(options);
    const input = { viewport, target, opponent, dtMs: 1000 / 60 };
    const cue = { ...caster, kind: 'EVOLVE', duration };
    const waveFrame = Math.round(60 * duration);
    const revealFrame = Math.round(60 * (duration - .5));
    let previous;
    for (let frame = 0; frame <= waveFrame + 24; frame++) {
      const film = frame < waveFrame ? { cues: [cue], elapsed: frame / 60 } : null;
      const view = camera.update({ ...input, performanceFocus: relayPerformanceShot(film) });
      const base = wide.update(input);
      if (frame >= 18 && frame <= revealFrame + 3) assert.ok(view.zoom > base.zoom * 1.4);
      if (frame >= waveFrame - 1) {
        // Include the last paused frame, the first null-cue update (input is live), and the tail.
        for (const [body,height] of [[target,78],[opponent,132]]) {
          assert.ok(view.x + (body.x - 44) * view.zoom >= 0);
          assert.ok(view.x + (body.x + 44) * view.zoom <= viewport.width);
          assert.ok(view.y + (body.y - height) * view.zoom >= 0);
          assert.ok(view.y + (body.y + 24) * view.zoom <= viewport.height);
        }
        assert.deepEqual(view, base);
      }
      if (frame > revealFrame) assert.ok(view.zoom <= previous && previous - view.zoom < base.zoom * .04);
      previous = view.zoom;
    }
  }
});

test('a Journey zone film closes in as far as the standalone field, landscape or portrait, and hands back to its whole-field view', () => {
  for (const [vp, world, insets] of [[{ width: 844, height: 390 }, [1664, 1088], { top: 68, right: 220 }],
                                     [{ width: 390, height: 844 }, [1088, 1664], { top: 60, bottom: 230 }]]) {
    const [worldWidth, worldHeight] = world;
    const input = { viewport: vp, insets, target: { x: worldWidth * 0.3, y: worldHeight * 0.6 }, opponent: { x: worldWidth * 0.7, y: worldHeight * 0.6 }, dtMs: 1000 / 60 };
    const solo = createDataArenaCamera({ worldWidth, worldHeight, relayWide: true, landscapeRelay: true, shake: false });
    const zone = createDataArenaCamera({ worldWidth, worldHeight, relayWide: true, shake: false });
    const cue = { ...input.target, kind: 'SWAP', duration: 1.5 };
    const shot = { performanceFocus: relayPerformanceShot({ cues: [cue], elapsed: 0.6 }) };
    const zoneBase = zone.update(input).zoom;
    const soloClose = solo.update({ ...input, ...shot }).zoom, close = zone.update({ ...input, ...shot }), zoneClose = close.zoom;
    assert.ok(zoneClose > zoneBase * 1.45, `closer than 1.45x of the whole field (${zoneBase} -> ${zoneClose})`);
    // The filmed body stands clear of the HUD, and the field still covers the HUD-free area.
    const bx = close.x + cue.x * zoneClose, by = close.y + cue.y * zoneClose;
    const free = { left: insets.left ?? 0, right: vp.width - (insets.right ?? 0), top: insets.top ?? 0, bottom: vp.height - (insets.bottom ?? 0) };
    assert.ok(bx - 44 * zoneClose >= free.left && bx + 44 * zoneClose <= free.right, `body clear of the side HUD (${bx})`);
    assert.ok(by - 78 * zoneClose >= free.top && by + 24 * zoneClose <= free.bottom, `body clear of the top and bottom HUD (${by})`);
    assert.ok(close.x <= free.left + 0.5 && close.x + worldWidth * zoneClose >= free.right - 0.5, 'the field fills the free width');
    assert.ok(close.y <= free.top + 0.5 && close.y + worldHeight * zoneClose >= free.bottom - 0.5, 'the field fills the free height');
    assert.ok(Math.abs(zoneClose - soloClose) / soloClose < 0.12, `as close as the standalone field (${zoneClose} vs ${soloClose})`);
    for (let i = 0; i < 40; i++) zone.update(input);
    assert.equal(zone.update(input).zoom, zoneBase, 'back to the whole field');
  }
});

test('a tall revealed cel and its overhead tracks clear the top edge on the first playable frame', () => {
  const viewport = { width:812, height:375 }, target = {x:144,y:336}, opponent = {x:1514,y:978};
  const camera = createDataArenaCamera({ worldWidth:1664, worldHeight:1088, relayWide:true, landscapeRelay:true, shake:false });
  const cue = { ...target, kind:'EVOLVE', duration:1.1 };
  // Trimmed head of the actual revealed art, above the nominal player envelope.
  const visibleHeadY = target.y - 110;
  for (let frame=0; frame<=72; frame++) {
    const film = frame<66 ? {cues:[cue], elapsed:frame/60} : null;
    const view = camera.update({viewport,target,opponent,dtMs:1000/60,visibleHeadY,performanceFocus:relayPerformanceShot(film)});
    if (frame>=65) {
      assert.ok(view.y + visibleHeadY * view.zoom >= 12);
      assert.ok(view.y + (opponent.y + 24) * view.zoom <= viewport.height);
    }
  }
});

test('a close pair can keep the reveal shot through the wave and settle after it', () => {
  const camera = createDataArenaCamera({ worldWidth:1664, worldHeight:1088, relayWide:true, landscapeRelay:true, shake:false });
  const input = { viewport:{width:812,height:375}, target:{x:780,y:620}, opponent:{x:860,y:620}, dtMs:1000/60 };
  const base = camera.update(input).zoom;
  const cue = { ...input.target, kind:'EVOLVE', duration:1.4 };
  for (let i=0; i<84; i++) camera.update({ ...input, performanceFocus:relayPerformanceShot({ cues:[cue], elapsed:i/60 }) });
  const firstLive = camera.update(input);
  assert.ok(firstLive.zoom > base * 1.4);
  for (const body of [input.target,input.opponent]) {
    assert.ok(firstLive.x + (body.x-44)*firstLive.zoom >= 0);
    assert.ok(firstLive.x + (body.x+44)*firstLive.zoom <= 812);
  }
  for (let i=0; i<24; i++) camera.update(input);
  assert.equal(camera.update(input).zoom,base);
});

test('a frozen lingering hazard permits a new caster shot, then regains the two fighters and escape space at handback', () => {
  const world = { worldWidth:1664, worldHeight:1088, relayWide:true, landscapeRelay:true, shake:false };
  const viewport = { width:812, height:375 }, target = {x:1488,y:747}, opponent = {x:176,y:399};
  const areaFrame = { left:850, right:1310, top:318, bottom:778 };
  const input = { viewport, target, opponent, areaFrame, dtMs:1000/60 };
  for (const cue of [{ ...target, kind:'POWER', framing:'SINGLE', duration:.55 },
    { ...opponent, kind:'EVOLVE', duration:1.4 }]) {
    const camera = createDataArenaCamera(world);
    let wide;
    for (let i=0; i<120; i++) wide = camera.update(input);
    const count = Math.round(cue.duration * 60);
    for (let i=0; i<=count+25; i++) {
      const film = i < count ? { cues:[cue], elapsed:i/60 } : null;
      const v = camera.update({ ...input, performanceFocus:relayPerformanceShot(film) });
      if (i === (cue.kind === 'POWER' ? 14 : 54)) assert.ok(v.zoom >= wide.zoom * 1.4);
      if (i >= count) {
        for (const [x,y] of [[target.x+44,target.y+24], [opponent.x-44,opponent.y-132],
          [areaFrame.left-64,areaFrame.top-64], [areaFrame.right+64,areaFrame.bottom+64]]) {
          assert.ok(v.x+x*v.zoom >= -1e-8 && v.x+x*v.zoom <= viewport.width+1e-8);
          assert.ok(v.y+y*v.zoom >= -1e-8 && v.y+y*v.zoom <= viewport.height+1e-8);
        }
      }
      if (i >= count+22 || cue.kind === 'POWER' && i >= count-2) assert.ok(Math.abs(v.zoom-wide.zoom) < 1e-8);
    }
  }
});

test('a second reveal on the opposite edge inherits the outgoing shot without a cut', () => {
  const camera = createDataArenaCamera({ worldWidth: 1664, worldHeight: 1088, relayWide: true,
    landscapeRelay: true, shake: false });
  const input = { viewport: { width: 812, height: 375 }, target: { x: 44, y: 600 },
    opponent: { x: 1620, y: 600 }, dtMs: 1000 / 60 };
  const first = { ...input.target, kind: 'EVOLVE', duration: 1.1 };
  const next = { ...input.opponent, kind: 'EVOLVE', duration: 1.4 };
  const frame = (cue, elapsed) => camera.update({ ...input, performanceFocus: relayPerformanceShot({ cues: [cue], elapsed }) });
  const peak = frame(first, 1.08);
  const handover = frame(next, 0);
  assert.ok(Math.abs(peak.centerX - handover.centerX) < 8);
  assert.ok(Math.abs(peak.zoom - handover.zoom) < .005);
  for (let i = 1; i <= 24; i++) frame(next, i / 60);
  assert.ok(frame(next, .5).centerX > 1100);
});

test('moving across the burst key or dragging off it cannot consume a prepared tap', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const button = Object.assign(new EventTarget(), { style: { setProperty() {} }, classList: { add() {}, remove() {} } });
  const calls = [];
  const dispose = bindOverLimitPress(button, { holdMs: 600, doubleTapMs: 320, tapSlop: () => 12,
    onStandard: () => calls.push('burst'), onOverLimit: () => calls.push('over') });
  const touch = (type, x, id = 1) => button.dispatchEvent(Object.assign(new Event(type), { pointerId: id, clientX: x, clientY: 200, button: 0 }));
  touch('pointermove', 160);
  touch('pointerup', 160);
  touch('pointerdown', 160);
  touch('pointermove', 190);
  touch('pointermove', 160);
  touch('pointerup', 160);
  t.mock.timers.tick(1000);
  assert.deepEqual(calls, []);
  touch('pointerdown', 160);
  touch('pointerup', 160, 2);
  touch('pointerup', 162);
  t.mock.timers.tick(321);
  assert.deepEqual(calls, ['burst']);
  dispose();
});
