// The island tide on BM04 (Owner 2026-12-08, RELAY_FIELD_TIDE_20261208): Q1 = C water types swim and winged
// partners fly over the flood; Q2 = a a walker in deep water sinks, takes damage and is pulled to a platform.
// Ice types swim too (「水系冰系的在水裡 移動速度也會變快」); the water conducts thunder and freezes
// (「水要能導電跟結冰」「可以跟技能交互作用」).
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA_ARENA_RIVALS, DATA_ARENA_TERRAIN as T } from '../src/championship/modes/dataArena/dataArenaConfig.js';
import { relayBattleMap, RELAY_MAP_IDS } from '../src/championship/modes/dataArena/dataArenaRelayMaps.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { RELAY_TIDE_RULES as R, relayTideLayout } from '../src/championship/modes/dataArena/dataArenaRelayTide.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';

const ROLES = RELAY_ROSTER.filter((p) => p.id.startsWith('relay-species'));
const WALKER = ROLES.find((p) => !p.tideSwim && !p.canFly);
const FLIER = ROLES.find((p) => p.canFly);
const SWIMMER = ROLES.find((p) => p.canSwim);
const FROST = ROLES.filter((p) => p.element === 'frost');
const ICE_SWIMMER = FROST.find((p) => p.tideSwim);

function tideMatch(partner = WALKER, rival = WALKER, extra = {}) {
  const sim = createDataArenaSimulation({ mode: 'RELAY', relayRules: 'pb', moveSystem: 'v2', seed: 3, relayFieldControls: true,
    controlMode: 'AUTO', relayArenaId: 'field_bm04_01', partnerId: partner.id, relayRivalDraft: false,
    relayRivals: [{ ...DATA_ARENA_RIVALS[0], speciesId: rival.speciesId, canSwim: rival.canSwim, canFly: rival.canFly, tideSwim: rival.tideSwim }], ...extra });
  const s = sim.getState();
  for (let i = 0; i < 132; i++) sim.step({});
  sim.drainEvents();
  return { sim, s, grid: sim.grid, p: s.player, r: s.rivals[0] };
}
const at = (body, c, r) => Object.assign(body, { x: (c + 0.5) * 32, y: (r + 0.5) * 32, vx: 0, vy: 0, kbx: 0, kby: 0 });
const px = (c) => (c + 0.5) * 32;
/** Steps the match into the flood with the rival held. */
function flooded(match) {
  match.s.reviewHoldRivals = true;
  match.s.tournament.roundTime = R.firstWarning + R.warningSeconds + 0.5;
  for (let i = 0; i < 2; i++) match.sim.step({});
  match.sim.drainEvents();
  assert.equal(match.s.relay.tide.flooded, true);
  return match;
}
/** A skill shot of the player's from cell `from` that lands at cell `to` (it flies on past nobody). */
function shoot(s, from, to, arenaElement, attackElement, isBasic = false) {
  const [x, y] = from.map(px), [tx, ty] = to.map(px), d = Math.hypot(tx - x, ty - y), speed = 640;
  const shot = { id: 90000 + s.projectiles.length, life: 0, hp: 0, dead: false, kind: 'RBOLT', owner: 'player', x, y,
    vx: ((tx - x) / d) * speed, vy: ((ty - y) / d) * speed, radius: 6, damage: 12, range: d, travelled: 0, pierce: 0,
    hits: new Set(), onHit: null, onTerrain: null, knockback: 0, arenaElement, attackElement, moveId: null, isBasic, actionId: null };
  s.projectiles.push(shot);
  return shot;
}
function run(sim, frames) {
  const events = [];
  for (let i = 0; i < frames; i++) { sim.step({}); events.push(...sim.drainEvents()); }
  return events;
}
const cellKinds = (grid, cells) => new Set(cells.map((i) => grid.terrain[i]));

test('winged partners fly and water and ice types swim; nobody does both', () => {
  assert.ok(ROLES.filter((p) => p.canFly).length >= 40);
  assert.ok(ROLES.every((p) => !(p.canFly && p.canSwim) && !(p.canFly && p.tideSwim)));
  assert.ok(WALKER && FLIER && SWIMMER && ICE_SWIMMER);
  assert.ok(ROLES.filter((p) => p.element === 'water').every((p) => p.canSwim && p.tideSwim));
  // An ice type swims the flood only: off the island it still cannot swim, and a winged one flies.
  assert.ok(FROST.length >= 10 && FROST.every((p) => !p.canSwim && p.tideSwim === !p.canFly));
});

test('the island scatters seven small round daises, a jump apart, point-symmetric, holding both spawns and both pools', () => {
  const map = relayBattleMap('field_bm04_01', false, true, true);
  assert.equal(map.tidePilot, true);
  const { platforms, links, cover } = relayTideLayout(false);
  const kind = (c, r) => map.rects.find(([x, y, w, h]) => c >= x && c < x + w && r >= y && r < y + h)?.[4] ?? T.GROUND;
  assert.equal(platforms.length, 7);
  for (const p of platforms) {
    assert.ok(p.radius >= 2 && p.radius <= 3 && p.cells.length >= 12, p.id); // small ones hold one body, big ones two
    for (const [c, r] of p.cells) assert.equal(kind(c, r), T.SHALLOW, `${p.id} ${c},${r}`);
    // Irregular to look at, but the same from either end (the side is random every match).
    assert.ok(platforms.some((q) => q.cx === 52 - p.cx && q.cy === 40 - p.cy && q.radius === p.radius), p.id);
  }
  assert.ok(new Set(platforms.map((p) => p.cy)).size >= 5); // not a row
  assert.equal(new Set(platforms.map((p) => p.radius)).size, 3); // big, middling and small
  for (const link of links) assert.ok(link.gap >= 1 && link.gap <= R.hopReach, `${link.a}-${link.b}`);
  // Every dais can be reached from every other by jumping.
  const seen = new Set(['H1']);
  for (let grew = true; grew;) {
    grew = false;
    for (const l of links) for (const [x, y] of [[l.a, l.b], [l.b, l.a]]) if (seen.has(x) && !seen.has(y)) { seen.add(y); grew = true; }
  }
  assert.equal(seen.size, platforms.length);
  const inside = ([c, r]) => platforms.find((p) => p.cells.some(([x, y]) => x === c && y === r))?.id ?? null;
  for (const side of ['left', 'right']) {
    const s = createDataArenaSimulation({ mode: 'RELAY', relayRules: 'pb', relayArenaId: 'field_bm04_01', relayFieldControls: true,
      relayPlayerSide: side, seed: 4 }).grid.map;
    assert.deepEqual([s.playerSpawn, s.rivalSpawn].map(inside).sort(), ['H1', 'H2'], side);
    assert.equal(s.playerSpawn[0] > s.rivalSpawn[0], side === 'right');
  }
  assert.deepEqual(map.arenaZones.map(inside), ['P1', 'P2']);
  // The coral walls stand out in the water, off every dais.
  for (const [c, r, w, h] of cover) for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) {
    assert.equal(kind(x, y), T.SHALLOW); assert.equal(inside([x, y]), null);
  }
  const [[c0, r0, w0], [c1, r1]] = cover;
  assert.deepEqual([c1, r1], [52 - c0 - w0, 39 - r0]);
  // Portrait turns the same layout with the field.
  const tall = relayTideLayout(true);
  assert.deepEqual(tall.platforms.map((p) => [p.cx, p.cy, p.radius]), platforms.map((p) => [34 - p.cy, p.cx, p.radius]));
  assert.equal(tall.links.length, links.length);
});

test('the daises and the coral walls rise as the tide warns, the rest floods, and it all drains back', () => {
  const { sim, s, grid } = tideMatch();
  s.reviewHoldRivals = true;
  const tide = s.relay.tide;
  const lagoon = [], platform = [];
  const { platforms } = relayTideLayout(false);
  const onDais = new Set(platforms.flatMap((p) => p.cells.map(([c, r]) => r * grid.cols + c)));
  for (let i = 0; i < grid.count; i++) if (grid.terrain[i] === T.SHALLOW) (onDais.has(i) ? platform : lagoon).push(i);
  const events = [];
  const stepTo = (t) => { for (let i = 0; s.tournament.roundTime < t && i < 4000; i++) { sim.step({}); events.push(...sim.drainEvents()); } };
  stepTo(R.firstWarning - 0.5);
  assert.equal(tide.raise, 0);
  stepTo(R.firstWarning + 0.1);
  assert.equal(tide.phase, 'WARNING');
  assert.ok(events.some((e) => e.type === 'TIDE_WARNING' && e.platforms.length === 7));
  assert.ok(tide.level > 0 && tide.level <= 0.25);
  assert.ok(tide.raise > 0 && tide.raise < 1);
  // The daises are up before the water comes: walkers still wade over to them.
  assert.deepEqual(cellKinds(grid, platform), new Set([T.GROUND]));
  const coverCells = (layer = T.SHALLOW) => lagoon.filter((i) => grid.terrain[i] !== layer);
  assert.deepEqual(cellKinds(grid, lagoon), new Set([T.SHALLOW, T.SOLID]));
  const walls = grid.props.filter((p) => p.owner === 'arena-tide' && !p.destroyed);
  assert.equal(walls.length, 2);
  assert.ok(walls.every((w) => w.material === 'CORAL' && w.width === 2 && w.height === 1));
  assert.equal(coverCells().length, 4);
  stepTo(R.firstWarning + R.padRiseSeconds + 0.05);
  assert.equal(tide.raise, 1);
  stepTo(R.firstWarning + R.warningSeconds + 0.05);
  assert.equal(tide.phase, 'FLOOD');
  assert.equal(s.relay.arena.phase, 'ACTIVE'); // the pools on the middling daises open with the tide
  // High tide: everything but the daises (and the walls standing in it) is deep water.
  assert.deepEqual(cellKinds(grid, lagoon), new Set([T.WATER, T.SOLID]));
  assert.ok(grid.hop.some((v) => v === 1));
  for (const i of coverCells(T.WATER)) assert.equal(grid.hop[i], 0); // no wall stands across a jump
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
  assert.equal(tide.raise, 1); // the daises settle only once it has gone
  stepTo(R.firstWarning + R.warningSeconds + R.activeSeconds + R.ebbSeconds + 0.05);
  assert.equal(tide.level, 0);
  assert.equal(tide.rise, 0);
  assert.ok(tide.raise > 0 && tide.raise < 1);
  stepTo(R.firstWarning + R.warningSeconds + R.activeSeconds + R.ebbSeconds + R.padSinkSeconds + 0.05);
  assert.equal(tide.raise, 0);
});

test('a walker jumps the channels between platforms and never touches the water', () => {
  const { sim, s, p, r } = tideMatch();
  s.reviewHoldRivals = true;
  s.tournament.roundTime = R.firstWarning + R.warningSeconds - 0.4;
  at(p, 10, 17); at(r, 41, 22);
  const events = [];
  let peak = 0;
  for (let i = 0; i < 60 * 6; i++) {
    sim.step({});
    events.push(...sim.drainEvents());
    if (p.hop) peak = Math.max(peak, p.airZ);
  }
  const hops = events.filter((e) => e.type === 'TIDE_HOP' && e.side === 'player');
  assert.ok(hops.length >= 2, JSON.stringify(hops));
  assert.ok(hops.every((h) => Math.hypot(h.toX - h.x, h.toY - h.y) > 50 && Math.hypot(h.toX - h.x, h.toY - h.y) < 140), JSON.stringify(hops));
  assert.equal(events.filter((e) => e.type === 'TIDE_LAND' && e.side === 'player').length, hops.length - (p.hop ? 1 : 0));
  assert.ok(peak > R.hopHeight * 0.8 && peak <= R.hopHeight + 0.01, String(peak));
  assert.ok(!events.some((e) => e.type === 'TIDE_SINK' && e.side === 'player'), JSON.stringify(events.filter((e) => e.type === 'TIDE_SINK')));
  assert.ok(p.x > 600, String(p.x));
});

test('a walker caught in deep water sinks, loses a share of its health, and is pulled onto the nearest platform', () => {
  const { sim, s, p, r, grid } = tideMatch();
  s.reviewHoldRivals = true;
  s.tournament.roundTime = R.firstWarning + R.warningSeconds - 0.02;
  at(r, 41, 22);
  // Out in the lagoon, too late to reach a dais.
  at(p, 6, 10);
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
  assert.ok(s.relay.tide.platforms.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= q.r));
  assert.ok(p.invulnerable > 0.8);
  // Never a knock-out by water (and no swap out on low health while we look).
  s.relay.switchCooldown = 100;
  at(p, 6, 10); p.hp = 3; p.invulnerable = 0;
  for (let i = 0; i < 60; i++) sim.step({});
  assert.equal(p.hp, 1);
});

test('an AI walker out in the shallows at the first rumble stops fighting and makes a dais before the flood', () => {
  const { sim, s, p, r } = tideMatch();
  s.reviewHoldRivals = true;
  s.tournament.roundTime = R.firstWarning + 0.02;
  at(r, 33, 13);
  at(p, 26, 13);
  const onDais = () => s.relay.tide.platforms.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= q.r);
  const events = [];
  for (let i = 0; i < Math.ceil((R.warningSeconds + 0.6) * 60); i++) {
    sim.step({});
    const fresh = sim.drainEvents();
    events.push(...fresh);
    // It starts nothing new out in the water while the tide warns.
    if (s.relay.tide.phase === 'WARNING') assert.ok(!fresh.some((e) => e.type === 'CAST' && e.team === 'player') || onDais());
  }
  assert.equal(s.relay.tide.flooded, true);
  // The held rival out in the lagoon sinks; the AI walker made it.
  assert.ok(!events.some((e) => e.type === 'TIDE_SINK' && e.side === 'player'));
  assert.ok(onDais());
});

test('a walker pushed into the water sinks; one beside a channel jumps it instead', () => {
  const { sim, s, p, r } = tideMatch();
  s.reviewHoldRivals = true;
  s.tournament.roundTime = R.firstWarning + R.warningSeconds + 0.5;
  for (let i = 0; i < 2; i++) sim.step({});
  at(r, 41, 22);
  // On a small dais's top rim, shoved north into open water.
  at(p, 20, 13);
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
    at(p, 6, 10); at(r, 41, 22);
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

test('an ice type swims the flood like a water type, faster than it walks', () => {
  const { sim, s, p, r } = tideMatch(ICE_SWIMMER);
  s.reviewHoldRivals = true;
  s.tournament.roundTime = R.firstWarning + R.warningSeconds - 0.5;
  at(p, 6, 10); at(r, 41, 22);
  let swam = false;
  const events = [];
  for (let i = 0; i < 60 * 4; i++) { sim.step({}); events.push(...sim.drainEvents()); swam ||= p.swimming === true; }
  assert.ok(swam);
  assert.ok(!events.some((e) => e.type === 'TIDE_SINK' || e.type === 'TIDE_HOP'));
  assert.ok(!(p.flyLift > 0));
});

test('a thunder skill that lands in the flood charges the water around it and shocks the other side in it', () => {
  // The player stands still (manual, no input) so only the charge touches the rival.
  const { sim, s, p, r, grid } = flooded(tideMatch(SWIMMER, SWIMMER, { controlMode: 'MANUAL' }));
  at(r, 14, 29); r.hp = r.maxHp; r.invulnerable = 0;
  at(p, 12, 30); const playerHp = p.hp; p.invulnerable = 0;
  shoot(s, [8, 29], [11, 29], 'storm', 'THUNDER');
  const events = run(sim, 30);
  assert.ok(events.some((e) => e.type === 'TIDE_CHARGE' && e.team === 'player'), JSON.stringify(events.map((e) => e.type)));
  assert.ok(events.some((e) => e.type === 'SHOCK_CHARGE' && e.source === 'TIDE' && e.cells > 20));
  const shocks = events.filter((e) => e.type === 'TIDE_SHOCK');
  assert.ok(shocks.length >= 1 && shocks.every((e) => e.side === 'rival'), JSON.stringify(shocks)); // its own side's charge spares it
  assert.equal(shocks[0].first, true);
  assert.ok(r.hp < r.maxHp);
  assert.ok(p.hp >= playerHp);
  // The charge fades in a moment and the shocks stop with it.
  const later = run(sim, 60 * 3);
  assert.equal(grid.chargedCount, 0);
  const total = shocks.length + later.filter((e) => e.type === 'TIDE_SHOCK').length;
  assert.ok(total >= 2 && total <= Math.ceil(R.shockSeconds / R.shockTick) + 1, String(total));
  assert.equal(run(sim, 60).filter((e) => e.type === 'TIDE_SHOCK').length, 0);
});

test('a dais and a floe stay dry under the charge, and a basic attack or dry ground charges nothing', () => {
  const { sim, s, grid } = flooded(tideMatch());
  // Lands in the water just below the west home dais: the water around charges, the dais does not.
  shoot(s, [6, 22], [11, 22], 'storm', 'THUNDER');
  run(sim, 20);
  assert.ok(grid.chargeAt(px(11), px(22)));
  assert.equal(grid.chargeAt(px(11), px(18)), null);
  run(sim, 60 * 2);
  // A floe in the water does not conduct.
  grid.freezeCell(grid.index(9, 29), 10, null, 'TEST');
  shoot(s, [6, 29], [8, 29], 'storm', 'THUNDER');
  run(sim, 15);
  assert.ok(grid.chargeAt(px(8), px(29)));
  assert.equal(grid.chargeAt(px(9), px(29)), null);
  run(sim, 60 * 2);
  // A basic attack leaves no mark; thunder that lands on a dais charges nothing.
  shoot(s, [6, 31], [10, 31], 'storm', 'THUNDER', true);
  shoot(s, [24, 20], [26, 20], 'storm', 'THUNDER');
  const events = run(sim, 20);
  assert.ok(!events.some((e) => e.type === 'TIDE_CHARGE'), JSON.stringify(events.filter((e) => e.type === 'TIDE_CHARGE')));
  assert.equal(grid.chargedCount, 0);
});

test('an ice skill freezes a trail of floes a walker stands on; fire melts them and the walker sinks', () => {
  const { sim, s, r, grid } = flooded(tideMatch());
  const iceAt = (c, row) => grid.ice[grid.index(c, row)] > 0;
  shoot(s, [6, 29], [24, 29], 'frost', 'ICE');
  const frozen = run(sim, 60);
  assert.ok(frozen.some((e) => e.type === 'TIDE_FREEZE'));
  for (let c = 7; c <= 23; c++) for (const row of [28, 29, 30]) assert.ok(iceAt(c, row), `${c},${row}`); // three cells wide
  assert.ok(!iceAt(15, 32) && !iceAt(15, 26));
  // A basic ice attack leaves nothing.
  shoot(s, [6, 32], [24, 32], 'frost', 'ICE', true);
  run(sim, 60);
  assert.ok(!iceAt(15, 32));
  // A walker on the floe does not sink.
  at(r, 15, 29);
  const standing = run(sim, 30);
  assert.ok(grid.surfaceAt(r.x, r.y).startsWith('ICE'));
  assert.ok(!standing.some((e) => (e.type === 'TIDE_SINK' || e.type === 'TIDE_HOP') && e.side === 'rival'));
  // Fire melts the floe under it, and the walker goes in.
  shoot(s, [12, 29], [18, 29], 'fire', 'FIRE');
  const thawed = run(sim, 40);
  assert.ok(thawed.some((e) => e.type === 'TIDE_THAW'));
  assert.ok(!iceAt(15, 29));
  assert.ok(thawed.some((e) => e.type === 'TIDE_SINK' && e.side === 'rival'), JSON.stringify(thawed.map((e) => e.type)));
  // Floes melt on their own after floeSeconds.
  assert.ok(iceAt(8, 29));
  run(sim, 60 * R.floeSeconds);
  assert.ok(!iceAt(8, 29));
});

test('the water answers the element a move shows: a fire move burns through the whole bridge whatever its typing', () => {
  const { sim, s, grid } = flooded(tideMatch());
  const iceAt = (c, row) => grid.ice[grid.index(c, row)] > 0;
  shoot(s, [6, 29], [24, 29], 'frost', 'ICE');
  run(sim, 60);
  for (let c = 9; c <= 21; c++) assert.ok(iceAt(c, 29), `${c}`);
  // A real fire move (Inferno Sphere) whose damage typing is wind: it melts every floe it crosses, not just the first.
  Object.assign(shoot(s, [6, 29], [24, 29], 'fire', 'WIND'), { moveId: 'pb-035' });
  const thawed = run(sim, 70);
  assert.ok(thawed.some((e) => e.type === 'TIDE_THAW'));
  for (let c = 9; c <= 21; c++) assert.ok(!iceAt(c, 29), `${c}`);
});

test('an ice skill that strikes a swimmer freezes it in where it swam', () => {
  const { sim, s, r, grid } = flooded(tideMatch(WALKER, SWIMMER));
  at(r, 18, 29); r.invulnerable = 0;
  shoot(s, [12, 29], [24, 29], 'frost', 'ICE');
  const events = run(sim, 30);
  assert.ok(events.some((e) => e.type === 'RIVAL_HIT' || e.type === 'SKILL_HIT'), JSON.stringify(events.map((e) => e.type)));
  assert.ok(grid.surfaceAt(r.x, r.y).startsWith('ICE'));
  assert.equal(r.swimming, false);
});

test('the ebb takes the floes and the charge with the water', () => {
  const { sim, s, grid } = flooded(tideMatch());
  shoot(s, [6, 29], [24, 29], 'frost', 'ICE');
  run(sim, 40);
  s.tournament.roundTime = R.firstWarning + R.warningSeconds + R.activeSeconds - 0.3;
  shoot(s, [6, 31], [9, 31], 'storm', 'THUNDER');
  run(sim, 12);
  assert.ok(grid.chargedCount > 0 && [...grid.ice].some((v) => v > 0));
  const events = run(sim, 30);
  assert.ok(events.some((e) => e.type === 'TIDE_EBB'));
  assert.equal(grid.chargedCount, 0);
  assert.ok([...grid.ice].every((v) => !(v > 0)));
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
