// World map survival: elite and boss attacks as strings of announced beats (Owner 2026-11-30:
// bigger areas, more variety, wind-ups like a hunting-action or souls-like boss).
import test from 'node:test';
import assert from 'node:assert/strict';

import { createZoneBattle } from '../src/championship/worldMap/worldBattle.js';
import { WORLD_BATTLE_RULES } from '../src/championship/worldMap/worldBattleRules.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';

const R = WORLD_BATTLE_RULES;
const openField = () => createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
const HOME = { x: 1400, y: 1400 };
// One boss, no guards, never chaining, no luck in the numbers: each case reads one attack.
const QUIET = { ...R, boss: { ...R.boss, escort: [0, 0], comboChance: [0, 0, 0], phases: [] }, damage: { ...R.damage, variance: 0, critChance: 0 } };
function bossFight(attack, { away = 150, rules = QUIET } = {}) {
  const battle = createZoneBattle({ terrain: openField(), entry: HOME, partner: { speciesId: 'species-035' }, seed: 3, rules,
    zone: { mapId: 'hm02', fieldId: 'field_hm02_01', tier: 0, exits: [], warps: [], spawns: { packs: [], chests: [], boss: { x: HOME.x + away, y: HOME.y }, extraction: null } } });
  const s = battle.state, boss = s.enemies.find(body => body.kind === 'BOSS');
  boss.attacks = [attack]; boss.alert = true; boss.thinkAt = 0;
  s.partner.hp = 0;                       // the tamer is the only one it can aim at
  s.tamer.maxHp = s.tamer.hp = 1e6;
  return { battle, s, boss };
}
function run(battle, seconds, each = null) {
  const events = [];
  for (let t = 0; t < seconds && battle.state.status === 'RUNNING'; t += 1 / 60) {
    battle.step(1 / 60, { x: 0, y: 0 });
    for (const event of battle.takeEvents()) events.push(event);
    if (each?.(battle.state, events) === false) break;
  }
  return events;
}
const of = (events, type) => events.filter(event => event.type === type);

test('the attack library: every attack is a string of beats with a long wind-up, and a boss reaches further than an elite', () => {
  const widest = id => Math.max(...R.attacks[id].beats.map(beat => beat.radius ?? beat.length ?? 0));
  for (const id of [...R.eliteAttacks, ...R.bossAttacks]) {
    const spec = R.attacks[id];
    assert.ok(spec, id);
    assert.ok(typeof spec.tell === 'string' && spec.spent >= 0.7 && spec.range[0] < spec.range[1], `${id} has a pose, a rest and a distance band`);
    assert.ok(spec.beats.length >= 1 && spec.beats[0].at >= 0.9, `${id} gives at least 0.9 s before its first hit`);
    for (let i = 1; i < spec.beats.length; i++) assert.ok(spec.beats[i].at >= spec.beats[i - 1].at, `${id} beats are in order`);
    for (const beat of spec.beats) {
      assert.ok(['CIRCLE', 'CONE', 'LINE', 'RING', 'VOLLEY'].includes(beat.shape), `${id} ${beat.shape}`);
      assert.ok(beat.damage > 0);
      if (beat.lock !== undefined) assert.ok(beat.lock >= 0.25 && beat.lock < beat.at, `${id} commits at least a quarter second before it lands`);
    }
  }
  assert.equal(new Set(R.eliteAttacks).size, 8);
  assert.equal(new Set(R.bossAttacks).size, 15);
  assert.ok(R.bossAttacks.filter(id => R.attacks[id].beats.length >= 2).length >= 8, 'more than half of a boss\'s attacks are combos');
  const elite = Math.max(...R.eliteAttacks.map(widest)), boss = Math.max(...R.bossAttacks.map(widest));
  assert.ok(elite >= 300 && boss >= 440, 'lines reach 300 px for an elite and 440 px for a boss');
  assert.ok(Math.max(...R.bossAttacks.flatMap(id => R.attacks[id].beats.filter(beat => beat.shape === 'CIRCLE').map(beat => beat.radius))) >= 175);
  assert.deepEqual([R.attackKit.ELITE, R.attackKit.BOSS], [3, 5]);
});

test('a tracked mark creeps after its foe, then commits: standing or stopping is hit, walking on gets out', () => {
  const walk = plan => {
    const { battle, s } = bossFight('QUAKE');
    let mark = null, start = null, hurt = false, crept = 0;
    for (let t = 0; t < 6 && s.status === 'RUNNING'; t += 1 / 60) {
      mark ??= s.telegraphs.find(entry => entry.attackId === 'QUAKE') ?? null;
      if (mark && !start) start = { x: mark.x, y: mark.y, at: s.time };
      const since = start ? s.time - start.at : 0;
      // Away from the boss (it stands to the right), at the tamer's own walking speed.
      const input = !mark || plan === 'STAND' ? { x: 0, y: 0 } : plan === 'STEP' ? (since < 0.3 ? { x: -1, y: 0 } : { x: 0, y: 0 }) : { x: -1, y: 0 };
      battle.step(1 / 60, input);
      for (const event of battle.takeEvents()) if (event.type === 'HIT' && event.kind === 'TAMER') hurt = true;
      if (mark && s.time < mark.lockAt) crept = Math.hypot(mark.x - start.x, mark.y - start.y);
      if (mark?.resolved) break;
    }
    return { mark, hurt, crept, gap: Math.hypot(mark.x - s.tamer.x, mark.y - s.tamer.y) };
  };
  const stand = walk('STAND'), step = walk('STEP'), away = walk('WALK');
  assert.equal(stand.hurt, true);
  assert.equal(step.hurt, true, 'a step aside and a stop is caught up');
  assert.ok(step.crept > 5 && step.crept <= R.tracking.chase * 1.5, `the circle crept after the tamer (${step.crept.toFixed(0)} px)`);
  assert.equal(away.hurt, false, 'walking on gets out of it');
  assert.ok(away.gap > away.mark.radius);
  assert.ok(Math.abs((away.mark.hitsAt - away.mark.lockAt) - R.attacks.QUAKE.beats[0].lock) < 1e-6);
  assert.ok(away.mark.hitsAt - away.mark.startedAt >= 1.3, 'well over a second of warning');
  assert.equal(away.mark.radius, 110);
});

test('every area aimed at the tamer can be walked out of from its very middle', () => {
  const speed = R.tamer.speed, body = R.tamer.radius;
  for (const id of [...R.eliteAttacks, ...R.bossAttacks]) {
    for (const [index, beat] of R.attacks[id].beats.entries()) {
      const aim = beat.aim ?? (beat.shape === 'CIRCLE' ? 'TARGET' : 'OTHER');
      if (beat.shape !== 'CIRCLE' || (aim !== 'TARGET' && aim !== 'MARCH')) continue;
      const lead = Math.min(beat.at, beat.lead ?? beat.at), lock = beat.lock ?? lead;
      // While the mark creeps the tamer gains the difference; once it has committed, the whole stride.
      const reach = (speed - R.tracking.chase) * (lead - lock) + speed * lock;
      assert.ok(reach >= beat.radius + body, `${id} beat ${index}: ${reach.toFixed(0)} px of walking for a ${beat.radius} px circle`);
    }
  }
  assert.ok(R.tracking.chase < speed * 0.5, 'a mark creeps at well under walking speed');
});

test('CX-F1: every boss circle aimed at the foe gives a straight walk one spare frame after phase haste', t => {
  const failures = [];
  const tested = new Set();
  for (const id of R.bossAttacks) {
    for (const [index, beat] of R.attacks[id].beats.entries()) {
      if (beat.shape !== 'CIRCLE' || (beat.aim ?? 'TARGET') !== 'TARGET') continue; // a circle round the boss is not aimed at the foe
      tested.add(id);
      for (const hz of [60, 30, 20]) for (const phase of [0, 1, 2]) {
        for (const walk of [false, true]) {
          const { battle, s, boss } = bossFight(id);
          boss.phase = phase;
          // Wait out earlier beats, then start this one at its actual centre.
          let mark;
          for (let i = 0; !mark && i < 300; i++) {
            battle.step(1 / hz);
            mark = s.telegraphs.find(m => m.attackId === id && m.beat === index);
          }
          assert.ok(mark && !mark.resolved);
          assert.equal(mark.radius, beat.radius);
          const player = s.tamer, hp = player.hp, limit = mark.radius + player.radius;
          player.x = mark.x; player.y = mark.y;
          let prior;
          for (let i = 0; !mark.resolved && i < 180; i++) {
            prior = Math.hypot(player.x - mark.x, player.y - mark.y);
            battle.step(1 / hz, { x: walk ? -1 : 0, y: 0 });
          }
          assert.ok(mark.resolved);
          if (!walk) { assert.ok(player.hp < hp, 'standing still takes the hit'); continue; }
          const result = [id, index + 1, hz, phase, +prior.toFixed(2), limit, hp - player.hp];
          t.diagnostic(JSON.stringify(result));
          if (prior <= limit || player.hp < hp) failures.push(result);
        }
      }
    }
  }
  for (const id of ['QUAKE', 'LEAP', 'TRIPLE_SLAM']) assert.ok(tested.has(id), `${id} is walked`);
  assert.deepEqual(failures, []);
});

test('CX-F2: the boss breaks pursuit at the home leash and reacquires on re-entry', t => {
  const { battle, s, boss } = bossFight('QUAKE');
  boss.nextAttackAt = Infinity;
  battle.step(1 / 60);
  assert.equal(boss.targetId, s.tamer.id);
  for (let i = 0; i < 600; i++) battle.step(1 / 60, { x: i < 270 ? -1 : 0, y: 0 });
  assert.ok(boss.homeX - s.tamer.x > R.boss.leash + R.boss.aggro);
  t.diagnostic(JSON.stringify([boss.targetId, boss.alert, boss.x, boss.homeX]));
  assert.deepEqual([boss.targetId, boss.alert], [0, false]);
  assert.ok(Math.abs(boss.x - boss.homeX) <= 30);
  s.tamer.x = HOME.x;
  run(battle, 0.3);
  assert.equal(boss.targetId, s.tamer.id);
});

test('CX-F2: a boss finishes returning home even when its quarry leaves the active area', t => {
  const { battle, s, boss } = bossFight('QUAKE');
  boss.nextAttackAt = Infinity;
  for (let i = 0; i < 180; i++) battle.step(1 / 60, { x: -1, y: 0 });
  assert.ok(boss.homeX - boss.x > 30);
  s.tamer.x = 100;
  run(battle, 5);
  t.diagnostic(JSON.stringify({ homeGap: boss.homeX - boss.x }));
  assert.ok(boss.homeX - boss.x <= 30);
  assert.equal(boss.targetId, 0);
});

test('a combo: two slams that follow the foe, a long hold, then the big one round the boss', () => {
  const { battle, boss } = bossFight('TRIPLE_SLAM');
  const marks = [];
  const events = run(battle, 5, state => { for (const mark of state.telegraphs) if (mark.attackId === 'TRIPLE_SLAM' && !marks.includes(mark)) marks.push(mark); return marks.length < 3 || !marks[2].resolved; });
  const windup = of(events, 'WINDUP')[0];
  assert.equal(windup.beats, 3);
  assert.equal(windup.tell, 'RAISE');
  assert.ok(windup.total > 3, 'the whole attack runs over three seconds');
  assert.equal(marks.length, 3);
  assert.ok(marks[0].hitsAt < marks[1].hitsAt && marks[1].hitsAt < marks[2].hitsAt);
  assert.ok(marks[2].hitsAt - marks[1].hitsAt >= 1, 'a full second of holding before the last blow');
  assert.ok(marks[1].startedAt > marks[0].startedAt, 'the second mark appears later, not all at once');
  assert.equal(marks[2].radius, 190);
  assert.ok(Math.hypot(marks[2].x - boss.x, marks[2].y - boss.y) < 1, 'the last one is round the boss itself');
  assert.equal(of(events, 'IMPACT').length, 3);
  assert.equal(of(events, 'IMPACT')[2].last, true);
});

test('a leap lands the boss on its own circle; a double charge carries it down two lines', () => {
  const leap = bossFight('LEAP', { away: 300 });
  const from = { x: leap.boss.x, y: leap.boss.y };
  let landing = null;
  run(leap.battle, 4, state => { const mark = state.telegraphs.find(entry => entry.attackId === 'LEAP' && entry.beat === 0); if (mark) landing = mark; return !(landing && landing.resolved); });
  assert.ok(Math.hypot(leap.boss.x - landing.x, leap.boss.y - landing.y) < 6, 'it came down where the circle was');
  assert.ok(Math.hypot(leap.boss.x - from.x, leap.boss.y - from.y) > 150, 'and that is far from where it stood');
  const after = run(leap.battle, 1.2);
  const ring = [...leap.s.telegraphs, ...after.filter(event => event.type === 'TELEGRAPH_HIT').map(event => event.mark)].find(mark => mark.shape === 'RING');
  assert.ok(ring && Math.hypot(ring.x - landing.x, ring.y - landing.y) < 8, 'the shock ring spreads from the landing');

  const charge = bossFight('DOUBLE_CHARGE', { away: 260 });
  const spots = [{ x: charge.boss.x, y: charge.boss.y }];
  const events = run(charge.battle, 5, (state, all) => { const hits = all.filter(event => event.type === 'IMPACT').length; if (hits > spots.length - 1 && !charge.boss.dash) spots.push({ x: charge.boss.x, y: charge.boss.y }); return spots.length < 3; });
  assert.equal(of(events, 'IMPACT').length, 2);
  assert.ok(Math.hypot(spots[1].x - spots[0].x, spots[1].y - spots[0].y) > 300, 'the first charge');
  assert.ok(Math.hypot(spots[2].x - spots[1].x, spots[2].y - spots[1].y) > 300, 'the second, re-aimed at where the tamer is now');
});

test('after an attack the boss stands open and takes more damage; a chained attack skips the rest', () => {
  const struck = when => {
    const { battle, s, boss } = bossFight('CRATER');
    let dealt = null, spentAt = null;
    run(battle, 6, (state, events) => {
      const spent = events.find(event => event.type === 'SPENT');
      if (spent && spentAt === null) spentAt = state.time;
      const go = when === 'OPEN' ? spentAt !== null : state.time > 0.2;
      if (go && dealt === null) {
        const before = boss.hp;
        state.telegraphs.push({ id: 9100, shape: 'CIRCLE', x: boss.x, y: boss.y, radius: 20, inner: 0, angle: 0, spread: 0, length: 0, halfWidth: 0, startedAt: state.time, hitsAt: state.time, resolved: false,
          team: 'P', sourceId: s.partner.id, damage: 130, weight: 1, element: null, status: null, moveId: null, friendly: true });
        battle.step(1 / 60, { x: 0, y: 0 });
        dealt = before - boss.hp;
        return false;
      }
      return true;
    });
    return { dealt, boss };
  };
  const guarded = struck('BUSY'), open = struck('OPEN');
  assert.equal(guarded.dealt, Math.round(130 / R.boss.guard));
  assert.equal(open.dealt, Math.round(130 / R.boss.guard * R.spentBonus), 'a quarter more while it stands open');
  assert.ok(open.boss.cast && open.boss.cast.endAt - open.boss.cast.spentFrom >= R.attacks.CRATER.spent - 1e-6, 'it stands there for the attack\'s rest');
  // A boss that always chains goes straight on: no rest between the two.
  const chain = bossFight('QUAKE', { rules: { ...QUIET, boss: { ...QUIET.boss, comboChance: [1, 1, 1] } } });
  const events = run(chain.battle, 6);
  assert.ok(of(events, 'WINDUP').length >= 2);
  assert.ok(of(events, 'SPENT').length < of(events, 'WINDUP').length, 'chained attacks have no rest between them');
});

test('a swept breath lands as five cones one after another, and a roar sends out three rings of shots', () => {
  const breath = bossFight('BREATH');
  const cones = [];
  run(breath.battle, 4, state => { for (const mark of state.telegraphs) if (mark.attackId === 'BREATH' && !cones.includes(mark)) cones.push(mark); return cones.length < 5 || !cones[4].resolved; });
  assert.equal(cones.length, 5);
  const angles = cones.map(mark => mark.angle), steps = angles.slice(1).map((angle, i) => angle - angles[i]);
  assert.ok(steps.every(step => Math.abs(Math.abs(step) - 0.4) < 1e-6) && new Set(steps.map(Math.sign)).size === 1, 'it sweeps one way, 0.4 rad a step');
  assert.ok(cones.every((mark, i) => i === 0 || mark.hitsAt > cones[i - 1].hitsAt));
  assert.equal(cones[0].radius, 320);

  const stars = bossFight('STARFALL', { away: 320 });
  let most = 0;
  const events = run(stars.battle, 3.2, state => { most = Math.max(most, state.bullets.length); return true; });
  assert.equal(events.filter(event => event.type === 'BULLET_FIRE' && event.pattern === 'VOLLEY').length, 3);
  assert.ok(most >= 30 && most <= R.bullets.cap, `${most} shots in the air, under the cap`);
  assert.equal(stars.s.telegraphs.filter(mark => mark.attackId === 'STARFALL').length, 0, 'nothing on the ground: read the gaps');
});

test('a boss picks by distance: a gap closer for a foe far off, a close attack for one beside it', () => {
  const pick = away => {
    const { battle, boss } = bossFight('QUAKE', { away });
    boss.attacks = ['CRATER', 'RAIL'];
    return of(run(battle, 3), 'WINDUP')[0]?.attackId;
  };
  assert.equal(pick(60), 'CRATER');
  assert.equal(pick(330), 'RAIL');
});

test('with nobody tapping moves, the partner saves its energy and casts its ultimate by itself', () => {
  const casts = (spawns, seconds) => {
    const battle = createZoneBattle({ terrain: openField(), entry: HOME, partner: { speciesId: 'species-034' }, seed: 5, rules: QUIET,
      zone: { mapId: 'hm02', fieldId: 'field_hm02_01', tier: 0, exits: [], warps: [], spawns: { packs: [], chests: [], boss: null, extraction: null, ...spawns } } });
    battle.state.tamer.maxHp = battle.state.tamer.hp = 1e6; battle.state.partner.maxHp = battle.state.partner.hp = 1e6;
    const count = { BASIC: 0, MOVE: 0, ULTIMATE: 0 };
    for (const event of run(battle, seconds)) if (event.type === 'CAST' && event.kind === 'PARTNER') count[event.slot]++;
    return count;
  };
  const boss = casts({ boss: { x: HOME.x + 160, y: HOME.y } }, 60);
  assert.ok(boss.ULTIMATE >= 3, `${boss.ULTIMATE} ultimates in a minute against a boss`);
  assert.ok(boss.MOVE >= 10 && boss.BASIC >= 10, 'and it still uses its ordinary moves between them');
  // Two minions are not worth one: it keeps the ultimate for something bigger.
  assert.equal(casts({ packs: [{ x: HOME.x + 120, y: HOME.y, size: 2, elite: false }] }, 15).ULTIMATE, 0);
});
