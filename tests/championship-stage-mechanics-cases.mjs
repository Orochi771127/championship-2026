// STAGE_MECHANICS_20261215 (Owner: 一關一場＋特殊機制): every Journey main-line stage that has a special rule
// names it, runs it in the real 3v3 simulation, and says it to the player before and during the fight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { CAMPAIGN_MECHANICS, CAMPAIGN_STAGES, CAMPAIGN_ZONES, campaignMechanic, campaignRivals } from '../src/championship/contracts/productCampaign.js';
import { STAGE_MECHANIC_KINDS, STAGE_MECHANIC_HOLD_SECONDS, createStageMechanic, normalizeStageMechanic, stageMechanicArenaRules,
  stageMechanicDamageRamp } from '../src/championship/modes/dataArena/dataArenaStageMechanic.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { RELAY_ARENA_RULES } from '../src/championship/modes/dataArena/dataArenaRelayArena.js';
import { SURFACE_KINDS } from '../src/championship/modes/dataArena/dataArenaCombos.js';
import { TACTICAL_CAPS, WEATHER_RULES } from '../src/championship/modes/dataArena/dataArenaTacticalArts.js';
import { JOURNEY_COPY } from '../src/championship/text/journeyText.js';
import { drawStagePatches, drawStageThorns, isStagePatch, stageGroundKey, STAGE_PATCH_ART } from '../src/championship/presentation/dataArena/dataArenaStagePatchArt.js';

const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const LIVE_ZONES = [1];
const rows = Object.entries(CAMPAIGN_MECHANICS);

/** One zone stage as the game starts it: the 3v3 trial rules, the zone's field, its rivals and its rule. */
function stageSim(zone, stage, { mechanic = campaignMechanic(zone, stage), portrait = false, seed = 11 } = {}) {
  const sim = createDataArenaSimulation({ seed, mode: 'RELAY', controlMode: 'AUTO', relayRules: 'pb', moveSystem: 'v2', portrait,
    relayArenaId: CAMPAIGN_ZONES[zone - 1].field, relayRivals: campaignRivals(zone, stage), relayBuffPicks: true, relayMechanic: mechanic });
  const events = [];
  const run = (seconds) => {
    for (let i = 0; i < Math.ceil(seconds * 60); i++) {
      const state = sim.getState();
      if (state.mode === 'ENDED') break;
      if (state.mode === 'LEVEL_UP') sim.choose(state.offer?.[0]);
      sim.step({});
      for (const event of sim.drainEvents()) events.push({ ...event, at: sim.getState().time });
    }
  };
  return { sim, events, run, of: (type) => events.filter((event) => event.type === type) };
}

test('every stage of a live zone has one rule of its own, of a kind the arena runs', () => {
  for (const zone of LIVE_ZONES) {
    const ids = new Set();
    for (let stage = 1; stage <= CAMPAIGN_STAGES; stage++) {
      const row = campaignMechanic(zone, stage);
      assert.ok(row, `${zone}-${stage} has a rule`);
      assert.equal(normalizeStageMechanic(row), row, `${zone}-${stage} is runnable`);
      assert.ok(STAGE_MECHANIC_KINDS.includes(row.kind));
      assert.ok(!ids.has(row.id), `${zone}-${stage} repeats ${row.id} inside its zone`);
      ids.add(row.id);
    }
  }
  for (const [key, row] of rows) {
    const [zone, stage] = key.split('-').map(Number);
    assert.equal(campaignMechanic(zone, stage), row);
    if (row.kind === 'PATCHES') {
      assert.ok(Object.hasOwn(SURFACE_KINDS, row.patch), `${key} lays a patch the field knows`);
      assert.ok(row.spots.length >= 2 && row.regrow > 0 && row.radius > 0);
      for (const [fx, fy] of row.spots) assert.ok(fx > 0.2 && fx < 0.8 && fy > 0.1 && fy < 0.9, `${key} keeps its patches off the spawns`);
    }
    if (row.kind === 'WEATHER') assert.ok(['SUN', 'RAIN', 'HAIL', 'SAND'].includes(row.weather));
    if (row.kind === 'ENTRY_HAZARD') assert.ok(row.layers >= 1 && row.layers <= TACTICAL_CAPS.maxHazardLayers && row.regrow > 0);
    if (row.kind === 'DAMAGE_RAMP') assert.ok(row.start > 0 && row.full > row.start && row.max > 1);
    if (row.kind === 'ZONE_PACE') assert.ok(row.firstWarning < RELAY_ARENA_RULES.firstWarning && row.intervalSeconds < RELAY_ARENA_RULES.intervalSeconds
      && row.intervalSeconds >= RELAY_ARENA_RULES.warningSeconds + RELAY_ARENA_RULES.activeSeconds, `${key} blooms sooner and more often, never overlapping`);
  }
  // A zone with no rows yet plays the plain fight; nothing is guessed for it.
  assert.equal(campaignMechanic(6, 6), CAMPAIGN_MECHANICS['6-6'] ?? null);
  assert.equal(normalizeStageMechanic({ id: 'X', kind: 'NOPE' }), null);
  assert.equal(createStageMechanic(null, {}), null);
});

test('each rule is named and explained in five languages, short, with the numbers the rules hold', () => {
  const ids = [...new Set(rows.map(([, row]) => row.id))];
  for (const [lang, copy] of Object.entries(JOURNEY_COPY)) {
    assert.ok(copy['mechanic.label'], `${lang} label`);
    for (const id of ids) {
      const name = copy[`mechanic.${id}.name`], rule = copy[`mechanic.${id}.rule`];
      assert.ok(name && rule, `${lang} ${id}`);
      assert.ok([...name].length <= 16, `${lang} ${id} name is a glance: ${name}`);
      assert.ok([...rule].length <= 58, `${lang} ${id} rule is one line: ${rule}`);
    }
    const byId = Object.fromEntries(rows.map(([, row]) => [row.id, row]));
    const pct = (share) => `${Math.round(share * 100)}%`;
    assert.ok(copy['mechanic.BLOOM_RUSH.rule'].includes(pct(RELAY_ARENA_RULES.healShare)), `${lang} bloom share`);
    assert.ok(copy['mechanic.SUN.rule'].includes(pct(WEATHER_RULES.boostScale - 1)) && copy['mechanic.SUN.rule'].includes(pct(1 - WEATHER_RULES.dampenScale)), `${lang} sun`);
    assert.ok(copy['mechanic.THORNS.rule'].includes(pct(TACTICAL_CAPS.hazardDamageShares[byId.THORNS.layers])), `${lang} thorns`);
    assert.ok(copy['mechanic.DUEL.rule'].includes(`×${byId.DUEL.vulnerability}`), `${lang} rest opening`);
    assert.ok(copy['mechanic.MUD.rule'].includes('52%') && copy['mechanic.MUD.rule'].includes(String(byId.MUD.spots.length)), `${lang} mud`);
  }
  // The mud number is the field's own slow.
  assert.match(source('src/championship/modes/dataArena/dataArenaSimulation.js'), /SURFACE_KINDS\.MUD_PATCH\) \{\s*applyStatus\(body, \{ slow: 0\.52,/);
});

test('the runner: patches grow back, a stage weather returns, thorn rows regrow, the ramp climbs to its cap', () => {
  const host = (extra = {}) => {
    const emitted = [], laid = [], sky = { kind: null }, spikes = { player: 0, rival: 0 };
    let nextId = 1;
    return { emitted, sky, spikes, emit: (event) => emitted.push(event), width: 1000, height: 600, portrait: false, walkable: () => true,
      patches: () => laid, spawnPatch: (spec) => { const patch = { id: nextId++, done: false, ...spec }; laid.push(patch); return patch; },
      weather: () => sky, setWeather: (kind) => { sky.kind = kind; }, hazards: () => spikes, ...extra };
  };
  // Patches.
  const mudHost = host(), mud = createStageMechanic(CAMPAIGN_MECHANICS['1-2'], mudHost);
  mud.step(0);
  assert.equal(mudHost.patches().length, 0, 'nothing is laid before the fight starts');
  mud.start(); mud.start();
  assert.equal(mudHost.patches().length, 3);
  assert.ok(mudHost.patches().every((patch) => patch.kind === 'MUD_PATCH' && patch.team === 'field' && patch.ttl === STAGE_MECHANIC_HOLD_SECONDS));
  assert.deepEqual(mudHost.emitted.map((event) => event.phase), ['START', 'LAY', 'LAY', 'LAY']);
  mudHost.patches()[1].kind = 'FIRE_PATCH'; // something reacted with it
  // A spot that grows back into a move's leftover patch of the same kind takes that patch for the field.
  const merged = host(), spawnPlain = merged.spawnPatch;
  merged.spawnPatch = (spec) => { const patch = spawnPlain(spec); patch.team = 'player'; return patch; };
  createStageMechanic(CAMPAIGN_MECHANICS['1-5'], merged).start();
  assert.ok(merged.patches().every((patch) => patch.team === 'field'));
  mud.step(10);
  assert.equal(mudHost.patches().length, 3, 'a lost patch waits before it grows back');
  mud.step(10 + CAMPAIGN_MECHANICS['1-2'].regrow - 0.1);
  assert.equal(mudHost.patches().length, 3);
  mud.step(10 + CAMPAIGN_MECHANICS['1-2'].regrow);
  assert.equal(mudHost.patches().length, 4);
  assert.equal(mudHost.emitted.at(-1).phase, 'REGROW');
  // An upright field is the same field turned; a spot off the walkable ground is left out.
  const turned = host({ portrait: true, width: 600, height: 1000 });
  createStageMechanic(CAMPAIGN_MECHANICS['1-2'], turned).start();
  assert.deepEqual(turned.patches().map((patch) => [Math.round(patch.x), Math.round(patch.y)]), [[264, 380], [264, 500], [264, 620]]);
  const walled = host({ walkable: (x) => x < 450 });
  createStageMechanic(CAMPAIGN_MECHANICS['1-2'], walled).start();
  assert.equal(walled.patches().length, 1);
  // Weather.
  const sunHost = host(), sun = createStageMechanic(CAMPAIGN_MECHANICS['1-3'], sunHost);
  sun.start();
  assert.equal(sunHost.sky.kind, 'SUN');
  sunHost.sky.kind = 'RAIN'; sun.step(5);
  assert.equal(sunHost.sky.kind, 'RAIN', "a weather move keeps the sky for its own time");
  sunHost.sky.kind = null; sun.step(23);
  assert.equal(sunHost.sky.kind, 'SUN');
  // Thorns.
  const thornHost = host(), thorns = createStageMechanic(CAMPAIGN_MECHANICS['1-4'], thornHost);
  thorns.start();
  assert.deepEqual(thornHost.spikes, { player: 1, rival: 1 });
  thornHost.spikes.player = 0; thornHost.spikes.rival = 0;
  thorns.step(20); thorns.step(20 + CAMPAIGN_MECHANICS['1-4'].regrow - 0.1);
  assert.deepEqual(thornHost.spikes, { player: 0, rival: 0 });
  thorns.step(20 + CAMPAIGN_MECHANICS['1-4'].regrow);
  assert.deepEqual(thornHost.spikes, { player: 1, rival: 1 });
  // Ramp and pacing.
  const duel = { id:'TEST', kind:'DAMAGE_RAMP', start:30, full:90, max:2.5 };
  assert.equal(stageMechanicDamageRamp(CAMPAIGN_MECHANICS['1-6'], 120), 1);
  assert.equal(stageMechanicDamageRamp(duel, duel.start - 1), 1);
  assert.equal(stageMechanicDamageRamp(duel, (duel.start + duel.full) / 2), 1 + (duel.max - 1) / 2);
  assert.equal(stageMechanicDamageRamp(duel, duel.full + 60), duel.max);
  assert.equal(stageMechanicDamageRamp(CAMPAIGN_MECHANICS['1-2'], 120), 1);
  assert.deepEqual(stageMechanicArenaRules(CAMPAIGN_MECHANICS['1-1']), { firstWarning: 4, intervalSeconds: 13 });
  assert.equal(stageMechanicArenaRules(CAMPAIGN_MECHANICS['1-2']), null);
});

test('in the real 3v3: each zone 1 stage plays under its rule, and a stage without one plays the plain fight', () => {
  const plain = stageSim(1, 1, { mechanic: null });
  plain.run(40);
  assert.equal(plain.of('STAGE_MECHANIC').length, 0);
  assert.equal(plain.sim.getState().relay.mechanic, null);
  assert.equal(plain.sim.getState().weather.kind === 'SUN' && plain.of('WEATHER_START').some((event) => event.side === 'field'), false);

  const bloom = stageSim(1, 1);
  bloom.run(40);
  const firstPlain = plain.of('ARENA_ACTIVE')[0].at, firstBloom = bloom.of('ARENA_ACTIVE')[0].at;
  assert.ok(firstBloom < firstPlain - 3, `the gardens open sooner (${firstBloom} vs ${firstPlain})`);
  assert.ok(bloom.of('ARENA_ACTIVE').length > plain.of('ARENA_ACTIVE').length);
  assert.equal(bloom.of('STAGE_MECHANIC')[0].phase, 'START');

  for (const portrait of [false, true]) for (const stage of [2, 5]) {
    const row = campaignMechanic(1, stage), field = stageSim(1, stage, { portrait });
    field.run(2.5);
    const laid = field.sim.getState().puddles.filter((patch) => patch.kind === row.patch && patch.team === 'field');
    assert.equal(laid.length, row.spots.length, `1-${stage} ${portrait ? 'upright' : 'wide'}: every spot is on walkable ground`);
    const state = field.sim.getState(), a = state.player, b = state.rivals[0];
    // The patches sit between the two sides, not on either one.
    for (const patch of laid) {
      const along = ((patch.x - a.x) * (b.x - a.x) + (patch.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
      assert.ok(along > 0.2 && along < 0.8, `1-${stage} patch lies ${along.toFixed(2)} of the way across`);
    }
    field.run(30);
    assert.ok(field.sim.getState().puddles.filter((patch) => patch.kind === row.patch).length >= 1 || field.of('STAGE_MECHANIC').some((event) => event.phase === 'REGROW'));
  }

  const sun = stageSim(1, 3);
  sun.run(45);
  assert.equal(sun.sim.getState().weather.kind, 'SUN');
  assert.ok(sun.sim.getState().weather.remaining > 900, 'held for the whole fight');
  assert.equal(sun.of('WEATHER_START').filter((event) => event.side === 'field').length >= 1, true);

  const thorns = stageSim(1, 4);
  thorns.run(2.5);
  assert.deepEqual(thorns.sim.getState().hazards, { player: 1, rival: 1 });
  thorns.run(100);
  const pricked = thorns.of('HAZARD_TRIGGERED');
  assert.ok(pricked.length >= 1, 'someone came in during the fight and paid for it');
  assert.ok(pricked.every((event) => event.layers === 1));

  const duel = stageSim(1, 6);
  duel.run(20);
  assert.equal(duel.sim.getState().suddenDeath.multiplier, 1);
  duel.run(40);
  assert.equal(duel.sim.getState().suddenDeath.multiplier, 1);
  assert.equal(duel.of('SUDDEN_DEATH').length, 0);
  assert.equal(duel.sim.getState().relay.rivals.length, 1);
  assert.ok(duel.of('BOSS_BEAT').some(e => e.beat === 'REST'));
  assert.equal(plain.sim.getState().suddenDeath.multiplier, 1);
});

test('the rule reaches the player: stage card, team screen and the HUD', () => {
  const app = source('src/championship/app/championshipStandaloneApp.js'), main = source('src/championship/app/main.js');
  const screen = source('src/championship/app/dataArenaScreen.js'), journey = source('src/championship/app/journeyScreen.js');
  const scene = source('src/championship/presentation/dataArena/dataArenaPixiScene.js');
  assert.match(app, /rivals:campaignRivals\(zone,stage\),mechanic:campaignMechanic\(zone,stage,tier\)\}/);
  assert.match(app, /mechanic:campaignMechanic\(zone\.zone,stage\)\?\.id\?\?null/);
  assert.match(main, /mechanic: begun\.mechanic \?\? null,/);
  assert.match(main, /journeyText\(`mechanic\.\$\{begun\.mechanic\.id\}\.rule`\)/);
  assert.match(screen, /relayMechanic: campaign\?\.mechanic \?\? null/);
  // The whole rule stands under the clock while the fight opens (it was cut short in the landscape tactical line).
  // 6-6 keeps only the rule's name on the HUD: its lamps and the dark's drain show the rule (lastboss rage, 2026-12-21).
  assert.match(screen, /el\("span", "da-hud__mechanic-rule", lamp \? "" : campaign\.mechanicLabel\.rule\)/);
  assert.match(screen, /put\('mechanicOpen', hudRefs\.mechanic/);
  assert.match(screen, /el\("p", "da-mechanic"\)/);
  assert.match(screen, /da-hud__weather da-hud__mechanic/);
  assert.match(screen, /w\.remaining > 900 \? t\(`weather\.\$\{w\.kind\}`\)/);
  assert.match(journey, /mechanic\.append\(glyph\(st\.mechanic\)/);
  for (const id of new Set(rows.map(([, row]) => row.id))) assert.match(journey, new RegExp(`\\n  ${id}: \\[`), `${id} has its own mark on the stage card`);
  assert.match(scene, /case "STAGE_MECHANIC": \{/);
  assert.match(scene, /drawStageThorns\(gfx, \{ player: gate\(grid\.map\.playerSpawn\)/);
  assert.match(scene, /drawStagePatches\(gfx, state\.puddles, clock, layer\)/);
  // The still part is rebuilt only when it changes; only the moving marks are rebuilt each frame.
  assert.match(scene, /if \(groundKey !== stageGroundDrawn\) \{ stageGroundDrawn = groundKey; stagePatchMarks\.clear\(\); paint\(stagePatchMarks, 'ground'\); \}\s+stagePatchLife\.clear\(\);\s+paint\(stagePatchLife, 'life'\);/);
  assert.match(source('src/championship/app/dataArena.css'), /\.da-mechanic \{/);
  assert.match(source('src/championship/app/ui/journey.css'), /\.cm-journey__mechanic \{/);
});

test('the ground a stage lays is drawn to be seen: full-size, opaque, moving, and only for the field\'s own patches', () => {
  const pen = () => {
    const calls = [];
    const gfx = new Proxy({}, { get: (_, name) => name === 'calls' ? calls : (...args) => { calls.push([name, ...args]); return gfx; } });
    return gfx;
  };
  const fills = (gfx) => gfx.calls.filter(([name]) => name === 'fill').map(([, style]) => style);
  const patch = (kind, extra = {}) => ({ id: 7, kind, x: 500, y: 400, radius: 80, ttl: 9000, maxTtl: 9999, team: 'field', done: false, ...extra });
  assert.equal(isStagePatch(patch('MUD_PATCH')), true);
  assert.equal(isStagePatch(patch('MUD_PATCH', { team: 'player' })), false, "a move's leftover mud keeps its faint look");
  assert.equal(isStagePatch(patch('FIRE_PATCH')), false);
  assert.equal(isStagePatch(patch('VINE_PATCH', { done: true })), false);
  for (const kind of Object.keys(STAGE_PATCH_ART)) {
    assert.ok(rows.some(([, row]) => row.patch === kind) , `${kind} art belongs to a stage`);
    const a = pen(), b = pen();
    assert.equal(drawStagePatches(a, [patch(kind), patch(kind, { team: 'rival', id: 8 })], 1.0), 1);
    drawStagePatches(b, [patch(kind)], 1.6);
    assert.ok(fills(a).some((style) => style.alpha >= 0.78), `${kind} has a solid body`);
    const widest = Math.max(...a.calls.filter(([name]) => name === 'ellipse').map(([, x, , rx]) => Math.abs(x - 500) + rx));
    assert.ok(widest >= 80 * 0.9 && widest <= 80 * 1.25, `${kind} is drawn the size of the area that acts (${widest})`);
    assert.notDeepEqual(a.calls, b.calls, `${kind} moves`);
    // Only the moving marks change with time; the still part is the bulk of the drawing and is keyed, not redrawn.
    const g1 = pen(), g2 = pen(), l1 = pen(), l2 = pen();
    drawStagePatches(g1, [patch(kind)], 1.0, 'ground'); drawStagePatches(g2, [patch(kind)], 1.6, 'ground');
    drawStagePatches(l1, [patch(kind)], 1.0, 'life'); drawStagePatches(l2, [patch(kind)], 1.6, 'life');
    assert.deepEqual(g1.calls, g2.calls, `${kind} ground is still`);
    assert.notDeepEqual(l1.calls, l2.calls, `${kind} life moves`);
    assert.ok(l1.calls.length * 2 < g1.calls.length, `${kind}: the per-frame part is the small part (${l1.calls.length} vs ${g1.calls.length})`);
    assert.equal(g1.calls.length + l1.calls.length, a.calls.length);
    assert.equal(stageGroundKey([patch(kind)]), stageGroundKey([patch(kind, { ttl: 8000 })]), 'a standing patch does not ask for a redraw');
    assert.notEqual(stageGroundKey([patch(kind)]), stageGroundKey([patch(kind, { ttl: 9998.9 })]), 'a patch pushing up does');
    assert.notEqual(stageGroundKey([patch(kind)]), stageGroundKey([patch(kind, { radius: 96 })]));
    assert.equal(stageGroundKey([patch(kind, { team: 'player' })]), '');
    const still = pen(), again = pen();
    drawStagePatches(still, [patch(kind)], 0); drawStagePatches(again, [patch(kind)], 0);
    assert.deepEqual(still.calls, again.calls, `${kind} keeps its shape from frame to frame`);
  }
  for (const row of rows.map(([, r]) => r).filter((r) => r.kind === 'PATCHES')) assert.ok(Object.hasOwn(STAGE_PATCH_ART, row.patch), `${row.id} has ground art`);
  // Thorn rows: one hedge per side that still holds its layer, a step in front of that side's way in.
  const gates = { player: { x: 500, y: 1500 }, rival: { x: 500, y: 200 } }, centre = { x: 500, y: 850 };
  const both = pen(), one = pen(), none = pen();
  assert.equal(drawStageThorns(both, gates, { player: 1, rival: 1 }, centre, 0), 2);
  assert.equal(drawStageThorns(one, gates, { player: 0, rival: 1 }, centre, 0), 1);
  assert.equal(drawStageThorns(none, gates, { player: 0, rival: 0 }, centre, 0), 0);
  const thornYs = both.calls.filter(([name]) => name === 'poly').map(([, points]) => points[5]);
  assert.ok(thornYs.some((y) => y < 1500 && y > 1350) && thornYs.some((y) => y > 200 && y < 350), 'each hedge stands between its gate and the centre');
  assert.ok(Math.max(...both.calls.filter(([name]) => name === 'poly').map(([, points]) => points[5] - points[1])) >= 36, 'thorns are tall enough to read on a phone');
  assert.notEqual(stageGroundKey(null, { player: 1, rival: 1 }), stageGroundKey(null, { player: 0, rival: 1 }));
  assert.equal(stageGroundKey(null, { player: 1, rival: 1 }), stageGroundKey(null, { player: 2, rival: 1 }));
  const still1 = pen(), still2 = pen();
  drawStageThorns(still1, gates, { player: 1, rival: 1 }, centre, 0.2, 'ground'); drawStageThorns(still2, gates, { player: 1, rival: 1 }, centre, 1.9, 'ground');
  assert.deepEqual(still1.calls, still2.calls, 'the hedge is still');
});
