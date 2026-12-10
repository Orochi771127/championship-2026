// MOVE_BODY_FIT_20261208 (Owner 2026-12-08 「依照角色外型來配招，例如說有翅膀的才可以飛天」):
// every 3v3 kit, ultimate and selectable pool only holds moves the partner's sprite can perform.
import test from 'node:test';
import assert from 'node:assert/strict';
import traitsFile from '../src/data/championship/data-arena-relay-body-traits.v1.json' with { type: 'json' };
import rosterFile from '../src/data/championship/data-arena-relay-roster.v1.json' with { type: 'json' };
import { PB324_BODY_NEEDS, isPb324MoveId, pb324BodyTraits, pb324FitsBody, pb324Move, pb324PartnerKit } from '../src/championship/modes/dataArena/dataArenaPb324Catalog.js';
import { RELAY_LOADOUTS, relayKit } from '../src/championship/modes/dataArena/dataArenaRelay.js';
import { PB324_MOVE_ZH } from '../src/championship/text/dataArenaPb324Text.js';

test('every roster partner has body traits drawn from its sprite', () => {
  for (const row of rosterFile.entries) {
    const traits = pb324BodyTraits(row.speciesIndex);
    assert.equal(typeof traits, 'string', `species ${row.speciesIndex} has traits`);
    assert.match(traits, /^[WALTHK]*$/, `species ${row.speciesIndex} traits use the legend`);
  }
  assert.deepEqual(Object.keys(traitsFile.legend).sort(), ['A', 'H', 'K', 'L', 'T', 'W']);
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


test('ice and fire salvos can be equipped by their element without replacing existing defaults', () => {
  for (const [id, pilot, element] of [['pb-325','frost-drake','ICE'], ['pb-326','ember-lizard','FIRE']]) {
    assert.equal(pb324Move(id).element, element);
    assert.ok(RELAY_LOADOUTS[pilot].includes(id));
    assert.equal(relayKit(pilot, [id]).moves[0], id);
    for (const row of rosterFile.entries) {
      const kit = pb324PartnerKit(row.speciesIndex, row.element);
      assert.equal(kit.pool.includes(id), kit.element === element);
      assert.ok(!kit.moves.includes(id) && kit.ultimate !== id);
    }
  }
});


test('Flame Charge takes the phoenix presentation only for casters with wings and a beak', async () => {
  const { usesFirebird } = await import('../src/championship/presentation/dataArena/dataArenaFirebird.js');
  for (const bird of [56, 110, 192]) {
    assert.equal(usesFirebird('pb-098', 'species-'+String(bird).padStart(3,'0')), true);
    assert.equal(usesFirebird('pb-099', bird), false);
  }
  for (const other of [40, 34, null]) assert.equal(usesFirebird('pb-098', other), false);
});
