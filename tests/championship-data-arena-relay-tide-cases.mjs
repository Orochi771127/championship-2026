// The island tide on BM04 (Owner 2026-12-08, RELAY_FIELD_TIDE_20261208): Q1 = C water types swim and winged
// partners fly over the flood; Q2 = a a walker in deep water sinks, takes damage and is pulled to a platform.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA_ARENA_RIVALS, DATA_ARENA_TERRAIN as T } from '../src/championship/modes/dataArena/dataArenaConfig.js';
import { relayBattleMap, RELAY_MAP_IDS } from '../src/championship/modes/dataArena/dataArenaRelayMaps.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { RELAY_TIDE_RULES as R, relayTideLayout } from '../src/championship/modes/dataArena/dataArenaRelayTide.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';

const ROLES = RELAY_ROSTER.filter((p) => p.id.startsWith('relay-species'));
const WALKER = ROLES.find((p) => !p.canSwim && !p.canFly);
const FLIER = ROLES.find((p) => p.canFly);
const SWIMMER = ROLES.find((p) => p.canSwim);

function tideMatch(partner = WALKER, rival = WALKER, extra = {}) {
  const sim = createDataArenaSimulation({ mode: 'RELAY', relayRules: 'pb', moveSystem: 'v2', seed: 3, relayFieldControls: true,
    controlMode: 'AUTO', relayArenaId: 'field_bm04_01', partnerId: partner.id, relayRivalDraft: false,
    relayRivals: [{ ...DATA_ARENA_RIVALS[0], speciesId: rival.speciesId, canSwim: rival.canSwim, canFly: rival.canFly }], ...extra });
  const s = sim.getState();
  for (let i = 0; i < 132; i++) sim.step({});
  sim.drainEvents();
  return { sim, s, grid: sim.grid, p: s.player, r: s.rivals[0] };
}
const at = (body, c, r) => Object.assign(body, { x: (c + 0.5) * 32, y: (r + 0.5) * 32, vx: 0, vy: 0, kbx: 0, kby: 0 });
const cellKinds = (grid, cells) => new Set(cells.map((i) => grid.terrain[i]));

test('winged partners fly and water types swim; nobody does both', () => {
  assert.ok(ROLES.filter((p) => p.canFly).length >= 40);
  assert.ok(ROLES.every((p) => !(p.canFly && p.canSwim)));
  assert.ok(WALKER && FLIER && SWIMMER);
});

test('the island lays a cross of platforms over the lagoon, two cells apart, holding both spawns and both pools', () => {
  const map = relayBattleMap('field_bm04_01', false, true, true);
  assert.equal(map.tidePilot, true);
  const { platforms, links, cover } = relayTideLayout(false);
  const kind = (c, r) => map.rects.find(([x, y, w, h]) => c >= x && c < x + w && r >= y && r < y + h)?.[4] ?? T.GROUND;
  for (const p of platforms) {
    assert.ok(p.width >= 6 && p.height >= 6, p.id); // a body (3 x 3 cells) turns round on every platform
    for (let r = p.row; r < p.row + p.height; r++) for (let c = p.col; c < p.col + p.width; c++) assert.equal(kind(c, r), T.SHALLOW, `${p.id} ${c},${r}`);
  }
  for (const link of links) {
    assert.equal(link.to - link.from + 1, 2, `${link.a}-${link.b}`);
    for (let g = link.from; g <= link.to; g++) for (let k = link.lo; k <= link.hi; k++) {
      const [c, r] = link.axis === 'x' ? [g, k] : [k, g];
      assert.equal(kind(c, r), T.SHALLOW);
    }
  }
  // Every platform can be reached from every other by jumping.
  const seen = new Set(['W']);
  for (let grew = true; grew;) {
    grew = false;
    for (const l of links) for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) if (seen.has(x) && !seen.has(y)) { seen.add(y); grew = true; }
  }
  assert.equal(seen.size, platforms.length);
  const inside = ([c, r], p) => c >= p.col && c < p.col + p.width && r >= p.row && r < p.row + p.height;
  for (const side of ['left', 'right']) {
    const s = createDataArenaSimulation({ mode: 'RELAY', relayRules: 'pb', relayArenaId: 'field_bm04_01', relayFieldControls: true,
      relayPlayerSide: side, seed: 4 }).grid.map;
    for (const spawn of [s.playerSpawn, s.rivalSpawn]) assert.ok(platforms.some((p) => inside(spawn, p)), `${side} ${spawn}`);
  }
  for (const zone of map.arenaZones) assert.ok(platforms.some((p) => inside(zone, p)), String(zone));
  const centre = platforms.find((p) => p.id === 'C');
  for (const [c, r, w, h] of cover) assert.ok(inside([c, r], centre) && inside([c + w - 1, r + h - 1], centre));
  // Portrait turns the same layout with the field.
  const tall = relayTideLayout(true);
  assert.deepEqual(tall.platforms.map((p) => [p.col, p.row, p.width, p.height]),
    platforms.map((p) => [34 - p.row - p.height, p.col, p.height, p.width]));
  assert.equal(tall.links.length, links.length);
});

test('the tide warns, floods the lagoon between the platforms with two coral walls, and drains back', () => {
  const { sim, s, grid } = tideMatch();
  s.reviewHoldRivals = true;
  const tide = s.relay.tide;
  const lagoon = [], platform = [];
  const { platforms } = relayTideLayout(false);
  for (let i = 0; i < grid.count; i++) if (grid.terrain[i] === T.SHALLOW) {
    const c = i % grid.cols, r = Math.floor(i / grid.cols);
    (platforms.some((p) => c >= p.col && c < p.col + p.width && r >= p.row && r < p.row + p.height) ? platform : lagoon).push(i);
  }
  const events = [];
  const stepTo = (t) => { for (let i = 0; s.tournament.roundTime < t && i < 4000; i++) { sim.step({}); events.push(...sim.drainEvents()); } };
  stepTo(R.firstWarning + 0.1);
  assert.equal(tide.phase, 'WARNING');
  assert.ok(events.some((e) => e.type === 'TIDE_WARNING'));
  assert.ok(tide.level > 0 && tide.level <= 0.25);
  assert.deepEqual(cellKinds(grid, lagoon), new Set([T.SHALLOW]));
  stepTo(R.firstWarning + R.warningSeconds + 0.05);
  assert.equal(tide.phase, 'FLOOD');
  assert.equal(s.relay.arena.phase, 'ACTIVE'); // the pools on the north and south platforms open with the tide
  assert.deepEqual(cellKinds(grid, lagoon), new Set([T.WATER]));
  assert.ok([...cellKinds(grid, platform)].every((k) => k === T.GROUND || k === T.SOLID));
  const walls = grid.props.filter((p) => p.owner === 'arena-tide' && !p.destroyed);
  assert.equal(walls.length, 2);
  assert.ok(walls.every((w) => w.material === 'CORAL' && w.width === 2 && w.height === 1));
  assert.ok(grid.hop.some((v) => v === 1));
  stepTo(R.firstWarning + R.warningSeconds + R.riseSeconds + 0.05);
  assert.equal(tide.level, 1);
  assert.equal(tide.rise, 1);
  stepTo(R.firstWarning + R.warningSeconds + R.activeSeconds + 0.05);
  assert.equal(tide.phase, 'CALM');
  assert.ok(events.some((e) => e.type === 'TIDE_EBB'));
  assert.equal(events.filter((e) => e.type === 'TEMP_PROP_SINK').length, 2);
  assert.deepEqual(cellKinds(grid, [...lagoon, ...platform]), new Set([T.SHALLOW]));
  assert.ok(grid.hop.every((v) => v === 0));
  assert.ok(tide.level > 0 && tide.level < 1); // the water drains over the ebb
  stepTo(R.firstWarning + R.warningSeconds + R.activeSeconds + R.ebbSeconds + 0.05);
  assert.equal(tide.level, 0);
  assert.equal(tide.rise, 0);
});

test('a walker jumps the channels between platforms and never touches the water', () => {
  const { sim, s, p, r } = tideMatch();
  s.reviewHoldRivals = true;
  s.tournament.roundTime = R.firstWarning + R.warningSeconds - 0.4;
  at(p, 6, 19); at(r, 44, 19);
  const events = [];
  let peak = 0;
  for (let i = 0; i < 60 * 6; i++) {
    sim.step({});
    events.push(...sim.drainEvents());
    if (p.hop) peak = Math.max(peak, p.airZ);
  }
  const hops = events.filter((e) => e.type === 'TIDE_HOP' && e.side === 'player');
  assert.ok(hops.length >= 2, JSON.stringify(hops));
  assert.ok(hops.every((h) => h.toX - h.x > 60 && h.toX - h.x < 120), JSON.stringify(hops));
  assert.equal(events.filter((e) => e.type === 'TIDE_LAND' && e.side === 'player').length, hops.length - (p.hop ? 1 : 0));
  assert.ok(peak > R.hopHeight * 0.8 && peak <= R.hopHeight + 0.01, String(peak));
  assert.ok(!events.some((e) => e.type === 'TIDE_SINK' && e.side === 'player'), JSON.stringify(events.filter((e) => e.type === 'TIDE_SINK')));
  assert.ok(p.x > 600, String(p.x));
});

test('a walker caught in deep water sinks, loses a share of its health, and is pulled onto the nearest platform', () => {
  const { sim, s, p, r, grid } = tideMatch();
  s.reviewHoldRivals = true;
  s.tournament.roundTime = R.firstWarning + R.warningSeconds - 0.02;
  at(r, 44, 19);
  // Out in the lagoon, too late to reach a platform.
  at(p, 14, 11);
  p.hp = p.maxHp;
  const events = [];
  for (let i = 0; i < 4; i++) { sim.step({}); events.push(...sim.drainEvents()); }
  assert.ok(events.some((e) => e.type === 'TIDE_SINK' && e.side === 'player'));
  assert.ok(p.sink);
  const sunk = [p.x, p.y];
  let before = p.hp, pull = null;
  for (let i = 0; i < Math.ceil(R.sinkSeconds * 60) + 2 && !pull; i++) {
    before = p.hp;
    sim.step({});
    pull = sim.drainEvents().find((e) => e.type === 'TIDE_PULL' && e.side === 'player') ?? null;
  }
  assert.ok(pull);
  assert.equal(pull.damage, Math.round(p.maxHp * R.sinkDamageShare));
  assert.equal(p.hp, before - pull.damage);
  assert.deepEqual([pull.fromX, pull.fromY], sunk);
  assert.equal(grid.surfaceAt(p.x, p.y), 'GROUND');
  assert.ok(s.relay.tide.platforms.some((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h));
  assert.ok(p.invulnerable > 0.8);
  // Never a knock-out by water (and no swap out on low health while we look).
  s.relay.switchCooldown = 100;
  at(p, 14, 11); p.hp = 3; p.invulnerable = 0;
  for (let i = 0; i < 60; i++) sim.step({});
  assert.equal(p.hp, 1);
});

test('a walker pushed into the water sinks; one beside a channel jumps it instead', () => {
  const { sim, s, p, r } = tideMatch();
  s.reviewHoldRivals = true;
  s.tournament.roundTime = R.firstWarning + R.warningSeconds + 0.5;
  for (let i = 0; i < 2; i++) sim.step({});
  at(r, 44, 19);
  // On the north platform's top edge, shoved north into open water.
  at(p, 25, 8);
  p.kbx = 0; p.kby = -600;
  const events = [];
  for (let i = 0; i < 20; i++) { sim.step({}); events.push(...sim.drainEvents()); }
  assert.ok(events.some((e) => e.type === 'TIDE_SINK' && e.side === 'player'), JSON.stringify(events.map((e) => e.type)));
});

test('a swimmer moves through the flood faster and a flier crosses it in the air; neither sinks', () => {
  for (const [role, swims] of [[SWIMMER, true], [FLIER, false]]) {
    const { sim, s, p, r } = tideMatch(role);
    s.reviewHoldRivals = true;
    s.tournament.roundTime = R.firstWarning + R.warningSeconds - 0.5;
    at(p, 14, 11); at(r, 44, 19);
    const events = [];
    let lifted = 0, swam = false;
    for (let i = 0; i < 60 * 4; i++) {
      sim.step({});
      events.push(...sim.drainEvents());
      lifted = Math.max(lifted, p.flyLift ?? 0);
      swam ||= p.swimming === true;
    }
    assert.ok(!events.some((e) => e.type === 'TIDE_SINK' || e.type === 'TIDE_HOP'), role.id);
    assert.equal(swam, swims, role.id);
    assert.equal(lifted, swims ? 0 : 1, role.id);
  }
  // The flier lands again once the water has drained.
  const { sim, s, p } = tideMatch(FLIER);
  s.reviewHoldRivals = true;
  s.tournament.roundTime = R.firstWarning + R.warningSeconds + R.activeSeconds - 0.1;
  p.flyLift = 1;
  for (let i = 0; i < 60 * 2; i++) sim.step({});
  assert.equal(p.flyLift, 0);
});

test('no other field, and the island without field controls, has a tide', () => {
  for (const field of RELAY_MAP_IDS) {
    for (const controls of [false, true]) {
      if (field === 'field_bm04_01' && controls) continue;
      const sim = createDataArenaSimulation({ mode: 'RELAY', relayRules: 'pb', relayArenaId: field, relayFieldControls: controls, seed: 2 });
      for (let i = 0; i < 5; i++) sim.step({});
      assert.equal(sim.getState().relay.tide, undefined, `${field} ${controls}`);
      assert.equal(sim.grid.map.tidePilot, false);
    }
  }
});
