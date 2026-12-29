// MOVE_BODY_FIT_20261208 (Owner 2026-12-08 「依照角色外型來配招，例如說有翅膀的才可以飛天」):
// every 3v3 kit, ultimate and selectable pool only holds moves the partner's sprite can perform.
import { SCYTHES } from '../src/championship/modes/dataArena/dataArenaMoveLooks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import traitsFile from '../src/data/championship/data-arena-relay-body-traits.v1.json' with { type: 'json' };
import rosterFile from '../src/data/championship/data-arena-relay-roster.v1.json' with { type: 'json' };
import { PB324_BODY_NEEDS, isPb324MoveId, pb324BodyTraits, pb324FitsBody, pb324Move, pb324PartnerKit } from '../src/championship/modes/dataArena/dataArenaPb324Catalog.js';
import { RELAY_LOADOUTS, relayKit } from '../src/championship/modes/dataArena/dataArenaRelay.js';
import { PB324_MOVE_ZH } from '../src/championship/text/dataArenaPb324Text.js';
import { speciesTaxonomy } from '../src/championship/contracts/speciesTaxonomy.js';
import {
  DATA_ARENA_LAUNCH_ANCHORS,
  resolveSpeciesLaunchAnchor,
  resolveSpeciesSalvoAnchors,
  projectLaunchAnchorToWorld,
  projectSpeciesLaunchPoint,
  projectSpeciesSalvoMuzzles
} from '../src/championship/presentation/dataArena/dataArenaLaunchAnchors.js';

test('every roster partner has body traits drawn from its sprite', () => {
  for (const row of rosterFile.entries) {
    const traits = pb324BodyTraits(row.speciesIndex);
    assert.equal(typeof traits, 'string', `species ${row.speciesIndex} has traits`);
    assert.match(traits, /^[WHKPGSCATLFND]*$/, `species ${row.speciesIndex} traits use the legend`);
  }
  // Visual review 2026-12-23 promoted visible claws (C) and drills/burrowers (D) into explicit body traits.
  assert.deepEqual(Object.keys(traitsFile.legend).sort(), ['A', 'C', 'D', 'F', 'G', 'H', 'K', 'L', 'N', 'P', 'S', 'T', 'W']);
  assert.equal(traitsFile.entries.length, rosterFile.entries.length);
});

test('only winged partners can fly; kits, ultimates and pools fit the body', () => {
  for (const id of ['pb-105', 'pb-256', 'pb-319', 'pb-028', 'pb-075']) assert.equal(PB324_BODY_NEEDS[id], 'W', `${id} needs wings`);
  for (const row of rosterFile.entries) {
    const kit = pb324PartnerKit(row.speciesIndex, row.element), traits = pb324BodyTraits(row.speciesIndex);
    for (const id of [...kit.moves, kit.ultimate, ...kit.pool]) assert.ok(pb324FitsBody(row.speciesIndex, id), `species ${row.speciesIndex} [${traits}] cannot do ${id} ${pb324Move(id).nameZh}`);
    assert.equal(new Set(kit.moves).size, kit.moves.length, `species ${row.speciesIndex} kit has no repeats`);
    if (!traits.includes('W')) assert.ok(!kit.pool.includes('pb-105'), `wingless species ${row.speciesIndex} cannot pick Fly`);
  }
  assert.ok(!pb324FitsBody(61, 'pb-105'), 'the wingless frost pup cannot fly');
  assert.ok(pb324FitsBody(999, 'pb-105'), 'a species without traits keeps every move');
});

test('a winged wind partner carries a flying move; a saved unfit move is dropped on load', () => {
  const winged = rosterFile.entries.filter(r => pb324BodyTraits(r.speciesIndex).includes('W') && pb324PartnerKit(r.speciesIndex, r.element).element === 'WIND');
  assert.ok(winged.length > 0);
  for (const r of winged) assert.ok(pb324PartnerKit(r.speciesIndex, r.element).moves.some(id => PB324_BODY_NEEDS[id] === 'W'), `winged wind species ${r.speciesIndex} flies`);
  const legless = rosterFile.entries.find(r => !pb324BodyTraits(r.speciesIndex).includes('A') && pb324PartnerKit(r.speciesIndex, r.element).element === 'THUNDER');
  const pid = `relay-species-${String(legless.speciesIndex).padStart(3, '0')}`;
  const kit = relayKit(pid, ['pb-298', 'pb-203']);
  assert.ok(!kit.moves.includes('pb-298') && !kit.moves.includes('pb-203'), 'punches saved before the rule are dropped');
  assert.ok(RELAY_LOADOUTS[pid].length >= 10);
});

// RELAY_PB_ONLY_20261208 (Owner 「3v3招式應該只留那326招，其餘的先下架」 + 「名稱…改成比較容易懂得」).
test('3v3 offers only PB moves, each with its own plain name', () => {
  for (const [pid, pool] of Object.entries(RELAY_LOADOUTS)) {
    const kit = relayKit(pid, ['emberBolt', 'fangRush', 'coreNova']);
    for (const id of [...pool, ...kit.moves, kit.ultimate]) assert.ok(isPb324MoveId(id), `${pid} offers non-PB move ${id}`);
  }
  const names = Object.values(PB324_MOVE_ZH);
  assert.equal(names.length, 326);
  assert.equal(new Set(names).size, names.length, 'every move name is unique');
  for (const name of names) assert.ok(name.length >= 2 && name.length <= 5 && !/[・·]/.test(name), `${name} is short and unnumbered`);
});


// A salvo is a missile barrage (Owner 2026-10-28: 「就像不可能草系會發飛彈」): since the 2026-12-21 visual review only
// a body with a built-in cannon (G) fires one, by its element, and it never replaces a default.
test('ice and fire salvos need a cannon on the body and are carried by element without replacing defaults', () => {
  for (const [id, element] of [['pb-325', 'ICE'], ['pb-326', 'FIRE']]) {
    assert.equal(pb324Move(id).element, element);
    assert.equal(PB324_BODY_NEEDS[id], 'G');
    for (const row of rosterFile.entries) {
      const kit = pb324PartnerKit(row.speciesIndex, row.element), cannon = pb324BodyTraits(row.speciesIndex).includes('G');
      assert.equal(kit.pool.includes(id), kit.element === element && cannon, `species ${row.speciesIndex} and ${id}`);
      assert.ok(!kit.moves.includes(id) && kit.ultimate !== id);
      const pid = `relay-species-${String(row.speciesIndex).padStart(3, '0')}`;
      if (!cannon) assert.ok(!(RELAY_LOADOUTS[pid] ?? []).includes(id), `${pid} has no cannon for ${id}`);
    }
  }
  // 冰砲狼 wears cannons on its back: it can equip the ice salvo.
  assert.ok(RELAY_LOADOUTS['relay-species-212'].includes('pb-325'));
  assert.equal(relayKit('relay-species-212', ['pb-325']).moves[0], 'pb-325');
});


test('Flame Charge takes the phoenix presentation only for casters with wings and a beak', async () => {
  const { usesFirebird } = await import('../src/championship/presentation/dataArena/dataArenaFirebird.js');
  for (const bird of [56, 110, 192]) {
    assert.equal(usesFirebird('pb-098', 'species-'+String(bird).padStart(3,'0')), true);
    assert.equal(usesFirebird('pb-099', bird), false);
  }
  for (const other of [40, 34, null]) assert.equal(usesFirebird('pb-098', other), false);
});

// Owner 2026-12-23 visual-intuition elements, strict body-fit rules & per-species launch/muzzle anchors.
test('intuitive elements: 大耳仔 is WIND, 月亮兔/月宮兔/血嚎狼/老千皇 are MOON, 海島鯨 is WATER, 土豪豆/抱抱熊 are SUN', () => {
  const expected = {
    48: 'WIND', 65: 'MOON', 126: 'MOON', 161: 'WATER', 171: 'SUN',
    179: 'MOON', 180: 'WIND', 186: 'FIRE', 199: 'THUNDER', 200: 'MOON',
    205: 'SUN', 211: 'MOON', 72: 'EARTH', 63: 'WOOD', 40: 'ICE', 131: 'FIRE'
  };
  for (const [idx, el] of Object.entries(expected)) {
    assert.equal(speciesTaxonomy(Number(idx))?.element, el, `species #${idx} should be ${el}`);
  }
});

test('strict body-fit: unarmed/cute/leg-only partners NEVER learn bone club, drill, wood hammer, or claws', () => {
  const d48Pool = RELAY_LOADOUTS['relay-species-048'];
  for (const forbidden of ['pb-025', 'pb-054', 'pb-073', 'pb-045', 'pb-176', 'pb-246', 'pb-260', 'pb-321', 'pb-239']) {
    assert.ok(!d48Pool.includes(forbidden), `大耳仔 pool must not contain ${forbidden}`);
    assert.equal(pb324FitsBody(48, forbidden), false, `大耳仔 cannot physically perform ${forbidden}`);
  }
  const weaponMoves = ['pb-025', 'pb-157', 'pb-159', 'pb-239', 'pb-287', 'pb-321'];
  const drillMoves = ['pb-073'];
  const digMoves = ['pb-054'];
  const clawMoves = Object.entries(PB324_BODY_NEEDS).filter(([, need]) => need === 'C').map(([id]) => id);
  for (const row of rosterFile.entries) {
    const pid = `relay-species-${String(row.speciesIndex).padStart(3, '0')}`;
    const traits = pb324BodyTraits(row.speciesIndex) ?? '';
    const pool = RELAY_LOADOUTS[pid] ?? [];
    if (!traits.includes('S')) for (const id of weaponMoves) assert.ok(!pool.includes(id), `${pid} [${traits}] must not carry weapon move ${id}`);
    if (!traits.includes('D')) for (const id of drillMoves) assert.ok(!pool.includes(id), `${pid} [${traits}] must not carry drill move ${id}`);
    if (!/[DC]/.test(traits)) for (const id of digMoves) assert.ok(!pool.includes(id), `${pid} [${traits}] must not carry dig move ${id}`);
    if (!traits.includes('C')) for (const id of clawMoves) if (!(SCYTHES.includes(row.speciesIndex) && ['pb-192', 'pb-322'].includes(id))) assert.ok(!pool.includes(id), `${pid} [${traits}] must not carry claw move ${id}`);
  }
});

test('all 192 RELAY partners have valid normalized launch anchors & 冰砲狼 alternates twin back cannons', () => {
  assert.equal(Object.keys(DATA_ARENA_LAUNCH_ANCHORS).length, rosterFile.entries.length);
  for (const row of rosterFile.entries) {
    const sid = `species-${String(row.speciesIndex).padStart(3, '0')}`;
    assert.ok(DATA_ARENA_LAUNCH_ANCHORS[sid], `missing launch anchor entry for ${sid}`);
    const resolved = resolveSpeciesLaunchAnchor(sid, { moveId: 'pb-146', moveType: 'BOLT' });
    assert.ok(resolved.fx >= -0.5 && resolved.fx <= 0.5 && resolved.fy >= 0 && resolved.fy <= 1, sid);
  }
  const b0 = resolveSpeciesLaunchAnchor('species-212', { moveId: 'pb-146', moveType: 'BOLT', burstIndex: 0 });
  const b1 = resolveSpeciesLaunchAnchor('species-212', { moveId: 'pb-146', moveType: 'BOLT', burstIndex: 1 });
  assert.equal(b0.channel, 'cannon');
  assert.equal(b0.barrelCount, 2);
  assert.equal(b0.barrelIndex, 0);
  assert.equal(b1.barrelIndex, 1);
  assert.ok(b0.fy > 0.72 && b1.fy > 0.72 && b0.fy !== b1.fy);
  assert.equal(resolveSpeciesLaunchAnchor('species-212', { moveId: 'pb-144', moveType: 'LUNGE' }).channel, 'mouth');
  assert.equal(resolveSpeciesSalvoAnchors('species-212', 'pb-325').length, 2);

  const makeSprite = (scaleX) => ({
    x: 0, y: 0, rotation: 0, anchor: { x: 0.5, y: 1.0 }, scale: { x: scaleX, y: 1 },
    texture: { orig: { x: 0, y: 0, width: 100, height: 100 }, trim: { x: 0, y: 0, width: 100, height: 100 } }
  });
  const container = { x: 500, y: 400 };
  const facingLeft = projectSpeciesLaunchPoint('species-212', { sprite: makeSprite(1), container, event: { moveId: 'pb-143', burstIndex: 0 } });
  const facingRight = projectSpeciesLaunchPoint('species-212', { sprite: makeSprite(-1), container, event: { moveId: 'pb-143', burstIndex: 0 } });
  const chibiRight = projectSpeciesLaunchPoint('species-212', { sprite: makeSprite(1), container, direction: 'R', event: { moveId: 'pb-143', burstIndex: 0 } });
  assert.ok(facingLeft.x < 500 && facingRight.x > 500);
  assert.equal(Math.round(facingLeft.x + facingRight.x), 1000);
  assert.equal(Math.round(chibiRight.x), Math.round(facingRight.x));
  assert.equal(projectSpeciesSalvoMuzzles('species-212', { sprite: makeSprite(-1), container, moveId: 'pb-325' }).length, 2);
  assert.equal(projectLaunchAnchorToWorld({ sprite: null, container: { x: 0, y: 0 }, fx: 0, fy: 0.5 }), null);
  for (const idx of [81, 84, 173, 185, 197, 210, 212]) assert.equal(resolveSpeciesSalvoAnchors(idx, 'pb-293').length, 2);
  for (const idx of [74, 100, 155, 159, 183, 201, 202, 220, 223]) assert.equal(resolveSpeciesLaunchAnchor(idx, { moveId: 'pb-239', moveType: 'BOLT' }).channel, 'weapon');
});
