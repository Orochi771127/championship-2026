// Three review findings that were merged past in the week of 2026-12-18 (PR 531, 534, 537), each with the case that
// would have stopped it: a truce ends the fight for good, a card that stops the trip stops the keys behind it too, and
// the privacy page's Simplified part is made from the Traditional one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createZoneCore, WORLD_SEAT_FEUD } from '../src/championship/worldMap/worldBattle.js';
import { createWorldZoneTerrain } from '../src/championship/worldMap/worldZoneTerrain.js';
import { toHans } from '../src/championship/text/zhHans.js';
import { withDerivedHans } from '../scripts/build-privacy-hans.mjs';

const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const openField = () => createWorldZoneTerrain({ width: 180, height: 180, terrainRuns: [[180 * 180, 0]] });
const ZONE = { mapId: 'hm02', fieldId: 'field_hm02_01', tier: 1, exits: [], warps: [], spawns: { packs: [], chests: [], boss: null, extraction: null } };
const ENTRANT = { id: 'R1', seat: 1, name: '小澄', look: 2, ai: true, speciesId: 'species-036', level: 2, mapId: 'hm02', status: 'ACTIVE', goal: 'FARM', coins: 120, heals: 0,
  tamerShare: 1, partnerShare: 1, bold: 0, nextTravelAt: 9999, arrivedAt: 0 };
const of = (events, type) => events.filter(event => event.type === type);
const tough = (...bodies) => { for (const body of bodies) body.maxHp = body.hp = 1e6; };
function run(core, seconds, until = () => false) {
  const events = [];
  for (let t = 0; t < seconds && !until(events); t += 1 / 30) { core.step(1 / 30, () => ({ x: 0, y: 0 })); events.push(...core.takeEvents()); }
  return events;
}
function twoPeople(seed, spawns = {}) {
  const core = createZoneCore({ terrain: openField(), zone: { ...ZONE, spawns: { ...ZONE.spawns, ...spawns } }, seed, rivals: [], time: 0 });
  core.populate();
  const a = core.join({ id: 'S1', name: '阿明', look: 1, partner: { speciesId: 'species-035' }, entry: { x: 1400, y: 1400 } });
  const b = core.join({ id: 'S2', name: '小晴', look: 4, partner: { speciesId: 'species-061' }, entry: { x: 1500, y: 1400 } });
  tough(a.state.tamer, a.state.partner, b.state.tamer, b.state.partner);
  return { core, a, b };
}

test('two people whose fight has calmed down stay at peace when they meet again', () => {
  for (const seed of [1, 7, 23]) {
    const { core, a, b } = twoPeople(seed);
    a.focus(b.state.partner.id);
    run(core, 3);
    a.place(300, 300); b.place(2600, 2600);          // the order to attack still stands: nobody takes it back
    assert.equal(of(run(core, WORLD_SEAT_FEUD.calmSeconds + 2), 'RIVAL_CALM').length, 2, `seed ${seed}: both hear it is over`);
    assert.equal(a.state.focusId, null, `seed ${seed}: the order ended with the fight`);
    a.place(1400, 1400); b.place(1460, 1400);
    const again = run(core, 6);
    assert.equal(of(again, 'RIVAL_HOSTILE').length, 0, `seed ${seed}: nobody starts it again`);
    assert.equal(of(again, 'HIT').length, 0, `seed ${seed}: and nobody is hit`);
  }
});

test('a burn left over from the fight does not start it again', () => {
  const { core, a, b } = twoPeople(7);
  a.focus(b.state.partner.id);
  run(core, 1);
  a.place(300, 300); b.place(2600, 2600);
  // Nobody is told to attack any more; only the burn is left, and it outlasts the calm time.
  a.focus(null); b.focus(null);
  b.state.partner.burnUntil = core.state.time + 60; b.state.partner.burnBy = a.state.partner.id;
  assert.equal(of(run(core, 40, events => of(events, 'RIVAL_CALM').length > 0), 'RIVAL_CALM').length, 2);
  const after = run(core, 5);
  assert.equal(of(after, 'RIVAL_HOSTILE').length, 0);
  assert.equal(of(after, 'HIT').length, 0);
});

test('one person\'s own trip: an entrant that calmed down is not chased by the order that started the fight', () => {
  const core = createZoneCore({ terrain: openField(), zone: ZONE, seed: 7, rivals: [{ ...ENTRANT }], time: 0 });
  core.populate();
  const me = core.join({ id: 'P', name: '我', look: 1, partner: { speciesId: 'species-035' }, entry: { x: 1400, y: 1450 } });
  tough(me.state.tamer, me.state.partner, ...me.state.enemies);
  me.focus(me.state.enemies.find(body => body.kind === 'RIVAL_PARTNER').id);
  run(core, 2);
  const lead = me.state.enemies.find(body => body.kind === 'RIVAL_TAMER'), far = lead.x > 1500 ? 200 : 2700;
  me.place(far, far);
  const events = run(core, 25);
  assert.equal(of(events, 'RIVAL_CALM').length, 1);
  assert.equal(of(events, 'RIVAL_HOSTILE').length, 0, 'it stays calm');
  assert.equal(me.state.focusId, null);
  assert.equal(me.rivals()[0].hostile, false);
});

test('a truce in the middle of the blows holds: what was about to land does not start it again', () => {
  const toeToToe = () => {
    const pair = twoPeople(7), { core, a, b } = pair;
    a.focus(b.state.partner.id);
    a.place(300, 300); b.place(2600, 2600);
    // The tamers are far apart, the partners side by side.
    Object.assign(a.state.partner, { x: b.state.partner.x - 60, y: b.state.partner.y });
    return pair;
  };
  // The same seed calms down at the same moment, so a blow can be set to straddle it.
  const trial = toeToToe();
  assert.ok(of(run(trial.core, 12, events => of(events, 'RIVAL_CALM').length > 0), 'HIT').length > 0, 'they were fighting');
  const calmAt = trial.core.state.time;
  const shot = trial.a.kit.moves.find(move => move.shape === 'SHOT');
  assert.ok(shot, 'the partner has a shot');
  for (const [name, releaseAt] of [['a shot still being drawn', calmAt + 0.1], ['a shot in the air', calmAt - 0.05]]) {
    const { core, a, b } = toeToToe(), mine = a.state.partner, theirs = b.state.partner;
    run(core, 20, () => core.state.time >= calmAt - 0.12);
    // Slow enough to be on its way for half a second.
    mine.cast = { move: { ...shot, speed: 60, count: 1 }, startedAt: core.state.time, releaseAt, endAt: calmAt + 0.4, tx: theirs.x, ty: theirs.y, angle: 0, targetId: theirs.id, released: false };
    Object.assign(mine, { x: theirs.x - 60, y: theirs.y });
    assert.equal(of(run(core, 1, events => of(events, 'RIVAL_CALM').length > 0), 'RIVAL_CALM').length, 2, name);
    const after = run(core, 10);
    assert.equal(of(after, 'HIT').length, 0, `${name}: no blow after the truce`);
    assert.equal(of(after, 'RIVAL_HOSTILE').length, 0, name);
  }
});

test('an order at a wild body outlives a truce it has nothing to do with', () => {
  const { core, a, b } = twoPeople(7, { packs: [{ x: 2500, y: 2500, size: 3, elite: false }] });
  a.focus(b.state.partner.id);
  run(core, 1);
  a.place(300, 300); b.place(2600, 2600);
  const wild = core.state.enemies.find(body => body.team === 'W');
  for (const body of core.state.enemies) tough(body);
  assert.equal(b.focus(wild.id), wild.id);
  assert.equal(of(run(core, WORLD_SEAT_FEUD.calmSeconds + 2), 'RIVAL_CALM').length, 2);
  assert.equal(b.state.focusId, wild.id);
});

test('while the leave question or the overview is up, no key or tap reaches the trip behind it, and a key let go still counts', () => {
  const session = source('src/championship/worldMap/worldMapSession.js');
  assert.match(session, /const asking = \(\) => !pick\('\.wm-overview'\)\.hidden \|\| !pick\('\.wm-leave'\)\.hidden;/);
  const onKey = session.slice(session.indexOf('const onKey = event => {'), session.indexOf('const onPointerDown = event => {'));
  const release = onKey.indexOf("if (event.type === 'keyup') { keys.delete(key); return; }"), guard = onKey.indexOf('asking()) return;');
  assert.ok(release > 0 && guard > release, 'the release is taken before the guard, or the tamer walks on by itself');
  for (const use of ['fieldHud.key(', 'boonPick.key(', 'eventHud.key(', 'dodge()', 'recall()', 'burst?.()']) assert.ok(onKey.indexOf(use) > guard, use);
  const down = session.slice(session.indexOf('const onPointerDown = event => {'), session.indexOf('const onPointerMove = event => {'));
  assert.ok(down.indexOf('asking()') > 0 && down.indexOf('asking()') < down.indexOf('fieldHud.tapField('));
  // The HUD's own buttons: out of Tab's reach while a card is up, back when it closes (the handler that does both).
  const clicks = session.slice(session.indexOf("root.addEventListener('click'"), session.indexOf('function askLeave()'));
  assert.ok(clicks.indexOf('hud.inert = asking();') > clicks.indexOf("action === 'close-overview'"));
  // A shared trip goes on at the server, which must hear that the stick let go before the screen stops.
  const tick = session.slice(session.indexOf('function tick(ticker)'));
  const stand = tick.indexOf('if (link && asking()) battle.step(dt, { x: 0, y: 0 });');
  assert.ok(stand > 0 && stand < tick.indexOf("if (!pick('.wm-overview').hidden"), 'the tamer is told to stand before the screen stops');
});

test('the privacy page\'s Simplified part is the Traditional part, converted', () => {
  const html = source('privacy.html');
  assert.equal(withDerivedHans(html), html, 'run node scripts/build-privacy-hans.mjs');
  // The page sends the reader to a settings row: it must be called what the game calls it.
  const hans = html.match(/<section id="zh-Hans"[^]*?<\/section>/)[0];
  for (const label of ['資料與帳號', '資料分析', '匿名遊玩分析']) assert.ok(hans.includes(toHans(label)), label);
  assert.equal(toHans('連線對戰'), '联机对战');
});
