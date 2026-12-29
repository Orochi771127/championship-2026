// RELAY kits fit each partner (Owner 2026-10-28 「配適合的屬性還有招式，就像不可能
// 草系會發飛彈」): a partner's element follows its own coloured moves, its kit
// opens with moves it already owns, and every other choice comes from its own
// element's pool. Generated files stay in sync with the generator.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

import kits from '../src/data/championship/data-arena-relay-kits.v1.json' with { type: 'json' };
import moves from '../src/data/championship/catalogs/battle-moves.r1.json' with { type: 'json' };
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { RELAY_LOADOUTS, RELAY_ACTION_PROFILES, relayKit, relayMove, relayEffectStyle } from '../src/championship/modes/dataArena/dataArenaRelay.js';
import { RELAY_EFFECT_TEXTURES } from '../src/championship/presentation/dataArena/dataArenaRelayEffects.js';
import themes from '../src/data/championship/move-vfx-themes.r1.json' with { type: 'json' };
import { ORIGINAL_FORM_STYLE, RELAY_ELEMENT_KITS, RELAY_POOL_MOVE_ELEMENT, RELAY_STYLE_RULES, relayOwnMoveInfo, relayOwnMoves } from '../src/championship/modes/dataArena/dataArenaRelayKits.js';
import { isPb324MoveId, pb324Move, pb324CanonicalElement } from '../src/championship/modes/dataArena/dataArenaPb324Catalog.js';
import { speciesTaxonomy } from '../src/championship/contracts/speciesTaxonomy.js';
import { relaySecondElement, relaySecondMoves, RELAY_SECOND_MOVES, PB324_POISON_MOVES, relayCoverageMoves, relayCounterElement, RELAY_COVERAGE_MOVES, relaySpeciesKit, relayBodyParts, RELAY_PINCER_SPECIES, relayMayBorrow, SACRED_SWORD, SWORD_BEARERS } from '../src/championship/modes/dataArena/dataArenaRelayKits.js';
import { pb324FitsBody, pb324BodyTraits, pb324BodyLead, PB324_BODY_NEEDS } from '../src/championship/modes/dataArena/dataArenaPb324Catalog.js';
import { FIGHTING_SETS, MOVE_LOOKS, SCYTHES, moveSuitsLook, movesTaughtByLook, moveWornByLook } from '../src/championship/modes/dataArena/dataArenaMoveLooks.js';
import { kitCombo, suggestedKit } from '../src/championship/modes/dataArena/dataArenaChain.js';
import { relayKnownMove } from '../src/championship/modes/dataArena/dataArenaRelayKits.js';
import bodyTraits from '../src/data/championship/data-arena-relay-body-traits.v1.json' with { type: 'json' };
import { DATA_ARENA_PARTNERS } from '../src/championship/modes/dataArena/dataArenaConfig.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';

const run = (sim, seconds, input = {}) => { for (let i = 0; i < Math.ceil(seconds * 60); i++) sim.step(input); };
const tournamentSpecies = new Set(DATA_ARENA_PARTNERS.map(p => p.speciesId));
const rosterPartners = RELAY_ROSTER.filter(p => !tournamentSpecies.has(p.speciesId));
const kitRow = new Map(kits.species.map(row => [row[0], row]));
const owner = new Map(moves.records.map(m => [m.recordIndex, m.speciesId]));

// The moves of another element a partner may hold: its signature and second-part body moves, its second element, its coverage.
function foreignAllowed(partner) {
  const shown = partner.element10 ?? speciesTaxonomy(partner.speciesIndex)?.element;
  const kit = relaySpeciesKit(partner.speciesIndex, shown);
  return [kit.signature, kit.secondPart, ...relaySecondMoves(partner.speciesIndex, shown), ...relayCoverageMoves(partner.speciesIndex, shown), SWORD_BEARERS.includes(partner.speciesIndex) && SACRED_SWORD,
    ...movesTaughtByLook(partner.speciesIndex), moveWornByLook(partner.speciesIndex), ...(kit.swapped ?? [])].filter(Boolean);
}

test('generated roster, move themes and kits are current', () => {
  const result = spawnSync(process.execPath, ['scripts/build-data-arena-relay-kits.mjs', '--check'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test('every pool holds only its own element or element-neutral body moves', () => {
  for (const [element, pool] of Object.entries(RELAY_ELEMENT_KITS)) {
    assert.equal(pool.moves.length, 5, element);
    for (const id of pool.moves) assert.ok([element, 'neutral'].includes(RELAY_POOL_MOVE_ELEMENT[id]), `${element} pool carries ${id}`);
    assert.equal(RELAY_POOL_MOVE_ELEMENT[pool.ultimate], element);
    assert.ok(relayMove(pool.ultimate, true));
  }
});

// Owner 2026-12-01 (「原作的招式能先從3v3移除嗎一般模式有就好」): the 3v3 kits are its
// element's PB-324 pool only; the original moves stay in the auto battle.
test('each roster partner 3v3 kit comes from its own element PB-324 pool, no original moves', () => {
  assert.equal(kits.species.length, RELAY_ROSTER.length);
  let withOwn = 0;
  for (const partner of rosterPartners) {
    const options = RELAY_LOADOUTS[partner.id], own = { skills: [], ultimate: null };
    { const kept = relayOwnMoves(partner.speciesIndex); if (kept.skills.length || kept.ultimate) withOwn++; }
    assert.ok(options.every(id => !relayOwnMoveInfo(id)), `${partner.id} pool carries no original move`);
    const expectedEl = pb324CanonicalElement(partner.element, partner.speciesIndex);
    assert.deepEqual(options.slice(0, own.skills.length), own.skills, `${partner.id} lists its own moves first`);
    // MOVE_BODY_FIT_20261208: moves the body cannot do leave the pool; 10 still fills four slots with choice.
    // The ice pool is the smallest (14 moves); a tail-only ice partner (161) keeps 9, still a choice for every slot.
    assert.ok(options.length >= 9, `${partner.id} has a full skill pool (${options.length})`);
    for (const id of options.slice(own.skills.length)) {
      assert.ok(isPb324MoveId(id), `${partner.id} move ${id} is PB-324`);
      // A move of another element is only ever its signature, its second-part move, a second-element or a coverage move.
      if (foreignAllowed(partner).includes(id)) continue;
      assert.equal(pb324Move(id).element, expectedEl, `${partner.id} (${expectedEl}) never receives off-element move ${id}`);
    }
    const kit = relayKit(partner.id);
    assert.equal(kit.moves.length, 3, `${partner.id} equips 3 skills`);
    assert.deepEqual(kit.moves.slice(0, Math.min(3, own.skills.length)), own.skills.slice(0, 3), `${partner.id} equips its own moves first`);
    // Equipped three: two of its card element at least; the one other may be its signature, second element or coverage.
    const offCard = kit.moves.filter(id => !relayOwnMoveInfo(id) && pb324Move(id).element !== expectedEl);
    // A martial artist fights with fists and feet, whatever their element (Owner 2026-12-29).
    assert.ok((offCard.length <= 1 || FIGHTING_SETS[partner.speciesIndex]) && offCard.every(id => foreignAllowed(partner).includes(id)), `${partner.id} equips one move of another element at most`);
    if (own.ultimate) assert.equal(kit.ultimate, own.ultimate, `${partner.id} keeps its own ultimate`);
    else { assert.ok(isPb324MoveId(kit.ultimate)); assert.equal(pb324Move(kit.ultimate).element, expectedEl); }
    const ult = relayMove(kit.ultimate, true);
    assert.ok(ult?.type && ult.damage !== 0, `${partner.id} ultimate ${kit.ultimate} resolves`);
    if (relayOwnMoveInfo(kit.ultimate)) assert.equal(ult.type, relayMove(kit.ultimate).type, `${partner.id} own ultimate keeps its own shape`);
  }
  assert.ok(withOwn >= rosterPartners.length - 5, `${withOwn}/${rosterPartners.length} partners still own moves for the auto battle`);
});

test('plant partners never fire ordnance and no pool lends a missile to another element', () => {
  for (const partner of rosterPartners.filter(p => p.element === 'nature'))
    for (const id of RELAY_LOADOUTS[partner.id]) assert.ok(!['missile', 'gatling'].includes(relayOwnMoveInfo(id)?.style), `${partner.id} ${id}`);
  for (const [element, pool] of Object.entries(RELAY_ELEMENT_KITS)) if (element !== 'physical') assert.ok(!pool.moves.includes('impactShot'), element);
});

test('a partner fights as the element its card shows (Owner 2026-12-21); Tournament partners keep their kits', () => {
  // 「每一隻角色是依照他們所分配到的招式去選擇，而不是為了地圖去變化他的招式」: 軟泥怪 (108) shows earth and casts earth,
  // though its own spore moves once read it as nature. moveColor keeps that old reading for the auto-battle themes.
  const partner = index => RELAY_ROSTER.find(p => p.speciesIndex === index);
  const group = { METAL: 'physical', WOOD: 'nature', EARTH: 'earth', WATER: 'water', FIRE: 'fire', SUN: 'light', ICE: 'frost', WIND: 'storm', THUNDER: 'storm', MOON: 'shadow' };
  for (const p of RELAY_ROSTER) {
    const shown = speciesTaxonomy(p.speciesIndex)?.element;
    if (!shown) continue;
    assert.equal(p.element10, shown, `${p.id} fights as ${shown}`);
    assert.equal(p.element, group[shown], `${p.id} arena group follows ${shown}`);
    // 「其他的角色依此類推」: besides its card element, a partner may carry up to four moves of the one other element its
    // own original moves show (poison moves are filed under moon); nothing else.
    const extra = foreignAllowed(p);
    const foreign = RELAY_LOADOUTS[p.id].filter(id => pb324Move(id)?.element !== shown);
    const taught = movesTaughtByLook(p.speciesIndex);
    assert.ok(foreign.filter(id => !taught.includes(id)).length <= RELAY_SECOND_MOVES + RELAY_COVERAGE_MOVES + 2 && foreign.every(id => extra.includes(id)),
      `${p.id} pool is ${shown} plus its body moves, second element and coverage`);
    // Coverage (「參考寶可夢」): never its own element, never poison unless poison is its second element.
    const cover = relayCoverageMoves(p.speciesIndex, shown);
    assert.ok(cover.length >= 1 && cover.length <= RELAY_COVERAGE_MOVES, `${p.id} carries coverage`);
    assert.ok(cover.every(id => pb324Move(id).element !== shown && (relaySecondElement(p.speciesIndex, shown) === 'POISON' || !PB324_POISON_MOVES.includes(id))), `${p.id} coverage is another element`);
  }
  assert.equal(partner(108).element10, 'EARTH'); assert.equal(partner(108).moveColor, 'nature');
  // The mud monsters look like they spit poison, and their own original moves are poison: they carry the poison moves.
  // Fire learns earth against water, as fire types learn ground moves: the counter of a card element beats its threat.
  assert.equal(relayCounterElement('FIRE'), 'EARTH'); assert.equal(relayCounterElement('ICE'), 'MOON');
  // 雙夾重擊 goes to the partners with two pincers, and to nobody else (Owner: 「看有那種兩隻夾子的就可以給他用」).
  assert.deepEqual([...RELAY_PINCER_SPECIES].sort((a, b) => a - b), [80, 89, 137, 141, 191]);
  for (const p of RELAY_ROSTER) {
    assert.equal(RELAY_LOADOUTS[p.id].includes('pb-041'), RELAY_PINCER_SPECIES.includes(p.speciesIndex), `${p.id} pincer move`);
    if (RELAY_PINCER_SPECIES.includes(p.speciesIndex)) assert.ok(relayKit(p.id).moves.includes('pb-041'), `${p.id} equips 雙夾重擊`);
  }
  for (const index of [98, 108, 120, 129]) {
    assert.equal(relaySecondElement(index, 'EARTH'), 'POISON', `${index} second element`);
    assert.ok(RELAY_LOADOUTS[partner(index).id].some(id => PB324_POISON_MOVES.includes(id)), `${index} carries a poison move`);
  }
  assert.ok(RELAY_LOADOUTS['frost-drake'].length >= 10 && RELAY_LOADOUTS['frost-drake'].filter(id => pb324Move(id)?.element !== 'ICE').every(id => foreignAllowed({ speciesIndex: 61, element10: 'ICE' }).includes(id)));
});

test('every partner that carries a sword knows 聖劍斬, starts a 3v3 with it and swings its own sword (Owner 2026-12-29)', async () => {
  const { OWN_SWORDS, OWN_SWORD_PACK, OWN_SWORD_TEXEL, ownSwordOf } = await import('../src/championship/presentation/dataArena/dataArenaOwnSwords.js');
  const { readFileSync } = await import('node:fs');
  const sheet = name => JSON.parse(readFileSync(new URL(`../assets/production/data-arena/pb-pixel-parts/${name}.json`, import.meta.url), 'utf8'));
  const own = sheet(OWN_SWORD_PACK), golden = sheet('martial'), [, , width, , pivot] = golden.frames[golden.clips.sunblade[7]];
  // 審判神 and 黃金鷹 hold a sword only in battle: they swing the golden one.
  assert.deepEqual([...Object.keys(OWN_SWORDS).map(Number), 162, 193].sort(), [...SWORD_BEARERS].sort());
  assert.equal(new Set(Object.values(OWN_SWORDS).map(sword => sword.clip)).size, Object.keys(OWN_SWORDS).length, 'no two share a sword');
  for (const index of SWORD_BEARERS) {
    const partner = RELAY_ROSTER.find(p => p.speciesIndex === index);
    assert.ok(RELAY_LOADOUTS[partner.id].includes(SACRED_SWORD) && relayKit(partner.id, null, 4).moves.includes(SACRED_SWORD), `${partner.id} starts with 聖劍斬`);
    if (!OWN_SWORDS[index]) { assert.equal(ownSwordOf(partner.speciesId), null); continue; }
    const [, , w, , x] = own.frames[own.clips[ownSwordOf(partner.speciesId).clip][0]];
    assert.ok(Math.abs(w * OWN_SWORD_TEXEL - width * 2.76) < 2 && Math.abs((w - x) * OWN_SWORD_TEXEL - (width - pivot) * 2.76) < 2, `${partner.id}: the length and reach of the golden sword`);
  }
  assert.equal(ownSwordOf('species-100'), null); assert.equal(ownSwordOf(null), null);
});

test('own moves take their mechanic from the style and side effects from the colour, never from stage', () => {
  const byStyle = new Map();
  for (const row of kits.species) for (const [record, style, palette, , ultimate] of row[2]) {
    if (ultimate === 1) continue; // an own ultimate fights with its pool ultimate's numbers (tested above)
    const rule = relayMove(`own-${record}`), plain = RELAY_STYLE_RULES[ORIGINAL_FORM_STYLE[record] ?? style];
    assert.equal(rule.type, plain.type, `own-${record}`);
    assert.equal(rule.damage, plain.damage, `own-${record} damage must not scale with stage`);
    if (palette === 'fire' && ['BOLT', 'SPREAD'].includes(rule.type)) assert.equal(rule.onTerrain, 'IGNITE');
    if (palette === 'ice' && ['BOLT', 'SPREAD'].includes(rule.type)) assert.equal(rule.onTerrain, 'FREEZE');
    if (!['fire', 'ice'].includes(palette)) assert.equal(rule.onTerrain, undefined, `own-${record}`);
    byStyle.set(style, (byStyle.get(style) ?? 0) + 1);
    assert.ok(relayEffectStyle(`own-${record}`).tint > 0);
  }
  assert.ok(byStyle.size >= 18, `only ${byStyle.size} styles in use`);
});

test('stage two looks: every kit move draws as an approved style with a real texture; basics follow the caster', () => {
  // throw / lob: the original body effect's thrown weapon or bomb (ORIGINAL_MOVES_ARENA_20261126).
  const styles = new Set([...themes.styles, 'throw', 'lob']);
  for (const partner of RELAY_ROSTER) {
    const ids = [RELAY_ACTION_PROFILES[partner.id].basic, ...RELAY_LOADOUTS[partner.id], relayKit(partner.id).ultimate];
    for (const id of ids) {
      const look = relayEffectStyle(id, partner.element);
      assert.ok(styles.has(look.style), `${partner.id} ${id} style ${look.style}`);
      assert.ok(RELAY_EFFECT_TEXTURES.includes(look.texture), `${partner.id} ${id} texture ${look.texture}`);
    }
    // A fire jaw breathes fire and a plant one seeds; only frost partners breathe frost.
    const basic = relayEffectStyle(RELAY_ACTION_PROFILES[partner.id].basic, partner.element);
    if (['relayBreath', 'relayShot', 'relayRay'].includes(RELAY_ACTION_PROFILES[partner.id].basic) && partner.element !== 'frost') assert.notEqual(basic.style, 'ice', partner.id);
  }
  // Name wins where the original bank contradicts it (Owner 2026-10-28).
  const theme = new Map(themes.moves.map(row => [row[0], row]));
  assert.deepEqual(theme.get(128).slice(1, 3), ['ice', 'ice']);
  assert.deepEqual(theme.get(558).slice(1, 3), ['beam', 'ice']);
  assert.deepEqual(theme.get(585).slice(1, 3), ['holy', 'fire']);
});

test('a partner casts each of its own moves in a real relay match', () => {
  for (const index of [106, 138, 175, 211]) {
    const partner = RELAY_ROSTER.find(p => p.speciesIndex === index);
    for (const id of RELAY_LOADOUTS[partner.id].filter(m => relayOwnMoveInfo(m))) {
      const sim = createDataArenaSimulation({ mode: 'RELAY', partnerId: partner.id, relayLoadouts: { [partner.id]: [id] }, seed: 23 });
      run(sim, 2.1); sim.drainEvents(); sim.step({ cast: 0, autoAim: true }); run(sim, 0.8);
      assert.ok(sim.drainEvents().some(e => e.type === 'CAST_RELEASE' && e.moveId === id), `${partner.id} ${id}`);
    }
  }
});

// PB_MOVE_BY_MOVE_20261127: moves staged one at a time keep their own rules and have a script for every body cue.
test('staged moves keep their tuned rules through calibration and every body cue has its script', async () => {
  const { PB_MOVE_TUNING, pb324ToRelayMove } = await import('../src/championship/modes/dataArena/dataArenaPb324Catalog.js');
  const { calibrateV2Move } = await import('../src/championship/modes/dataArena/dataArenaMoveCatalogV2.js');
  const { PB_MOVE_BODY, createPbMoveScripts } = await import('../src/championship/presentation/dataArena/dataArenaPbMoveScripts.js');
  const scripts = createPbMoveScripts({ spawnP() {}, addHero() {}, addDecal() {}, rand: () => 0.5 });
  for (const [id, cue] of Object.entries(PB_MOVE_BODY)) {
    assert.ok(scripts[cue.key], `${id} has a script for ${cue.key}`);
    assert.ok(PB_MOVE_TUNING[id], `${id} has rule tuning`);
  }
  for (const [id, tune] of Object.entries(PB_MOVE_TUNING)) {
    const base = pb324ToRelayMove(id, false);
    assert.equal(base.stagedTuning, tune);
    const calibrated = calibrateV2Move(id, base);
    for (const key of ['windup', 'speed']) if (tune[key] !== undefined) assert.equal(calibrated[key], tune[key], `${id} keeps its ${key}`);
    if (tune.comboHits) {
      assert.ok(Math.abs(tune.comboHits.reduce((sum, hit) => sum + hit.share, 0) - 1) < 1e-9, `${id} strikes share the whole blow`);
      assert.ok(tune.comboHits.slice(1).every((hit) => hit.dt > 0), `${id} later strikes come on a beat`);
    }
  }
});

test('moves follow the body the sprite shows (visual review, Owner 2026-12-21: 「視覺審查每一隻的外型構造，然後再配招」)', () => {
  // Every roster partner was looked at; its parts are on file and nothing it holds needs a part it lacks.
  const onFile = new Set(bodyTraits.entries.map(row => row.speciesIndex));
  const family = m => PB324_BODY_NEEDS[m.id] ?? (!m.ultimate && /砲|全彈/.test(m.nameZh ?? '') ? 'G' : /斬|劍/.test(m.nameZh ?? '') ? 'S' : null);
  const byElement = new Map();
  for (const p of RELAY_ROSTER) {
    assert.ok(onFile.has(p.speciesIndex), `${p.id} has reviewed body traits`);
    for (const id of RELAY_LOADOUTS[p.id]) assert.ok(pb324FitsBody(p.speciesIndex, id), `${p.id} can do ${id}`);
    const kit = relaySpeciesKit(p.speciesIndex, p.element10);
    const parts = relayBodyParts(p.speciesIndex);
    // A partner with a body part has a signature made with one of its parts, and equips it.
    if (parts.length && kit.signature) {
      const f = family(pb324Move(kit.signature));
      assert.ok(parts.includes(f) || (f === 'HK' && /[HK]/.test(pb324BodyTraits(p.speciesIndex))) || (f === 'DC' && /[DC]/.test(pb324BodyTraits(p.speciesIndex))), `${p.id} signature uses its body (${f})`);
      assert.ok(kit.moves.slice(0, 3).includes(kit.signature), `${p.id} equips its signature`);
    }
    // The part the review named first leads, whenever a move for it exists in any element.
    const lead = pb324BodyLead(p.speciesIndex);
    const sigFamily = kit.signature ? family(pb324Move(kit.signature)) : null;
    if (lead && kit.signature) assert.ok(sigFamily === lead || (sigFamily === 'HK' && 'HK'.includes(lead)) || (sigFamily === 'DC' && 'DC'.includes(lead)), `${p.id} signature uses its lead part ${lead}`);
    // A partner with wings, a cannon, a weapon, a horn or a beak shows one of them (its own element's first, so 女武神
    // swings her sword of light before she borrows a wind wing move); fists, tails and the like come after.
    if (kit.signature && ['P', 'W', 'G', 'S', 'H', 'K'].includes(parts[0])) assert.ok(['P', 'W', 'G', 'S', 'H', 'K', 'HK'].includes(sigFamily), `${p.id} shows a telling part`);
    // No two partners of one element start with the same three (「不要每一隻的招式都完全一樣」).
    const key = kit.moves.slice(0, 3).slice().sort().join();
    const seen = byElement.get(p.element10) ?? new Map();
    assert.ok(!seen.has(key), `${p.id} starts like ${seen.get(key)}`);
    byElement.set(p.element10, seen.set(key, p.id));
  }
  // Fangs bite, only bodies with jaws: the bite moves need F; the sword slash needs a weapon; pincers need P.
  for (const id of ['pb-019', 'pb-044', 'pb-094', 'pb-144', 'pb-205', 'pb-213', 'pb-297']) assert.equal(PB324_BODY_NEEDS[id], 'F', id);
  assert.equal(PB324_BODY_NEEDS['pb-239'], 'S'); assert.equal(PB324_BODY_NEEDS['pb-041'], 'P');
  assert.equal(pb324FitsBody(108, 'pb-205'), false, '軟泥怪 has no fangs to bite with');
  // Borrowed moves never clash with the card element: no fire punch for a plant, no water for fire, light and dark apart.
  // Poison moves are moon moves: a moon card gets no poison second element, so no move twice (review of PR 575).
  for (const index of [108, 111]) { const kit = relaySpeciesKit(index, 'MOON'); assert.equal(new Set(kit.moves).size, kit.moves.length, `${index} as moon`); }
  assert.equal(relayMayBorrow('WOOD', 'FIRE'), false); assert.equal(relayMayBorrow('SUN', 'MOON'), false);
  for (const p of RELAY_ROSTER) { const second = relaySecondElement(p.speciesIndex, p.element10); if (second) assert.ok(relayMayBorrow(p.element10, second), `${p.id} second element ${second}`); }
  for (const p of RELAY_ROSTER) {
    const kit = relaySpeciesKit(p.speciesIndex, p.element10);
    for (const id of [kit.signature, kit.secondPart, ...kit.cover].filter(Boolean)) {
      const element = pb324Move(id).element;
      if (element !== p.element10) assert.ok(relayMayBorrow(p.element10, element), `${p.id} may not borrow ${id} (${element})`);
    }
  }
});

test('every move suits the look of the partner that learns it, both ways (Owner 2026-12-29 of 菜蟲仔 with 磁浮領域)', () => {
  for (const id of Object.keys(MOVE_LOOKS)) assert.ok(pb324Move(id), `${id} exists`);
  const known = index => RELAY_LOADOUTS[RELAY_ROSTER.find(p => p.speciesIndex === index).id], starts = index => relayKit(RELAY_ROSTER.find(p => p.speciesIndex === index).id, null, 4).moves;
  for (const p of RELAY_ROSTER) {
    for (const id of RELAY_LOADOUTS[p.id]) assert.ok(moveSuitsLook(p.speciesIndex, id, pb324Move(id).element === p.element10), `${p.id} does not look like ${pb324Move(id).nameZh}`);
    for (const id of movesTaughtByLook(p.speciesIndex)) if (pb324FitsBody(p.speciesIndex, id)) assert.ok(RELAY_LOADOUTS[p.id].includes(id), `${p.id} knows ${pb324Move(id).nameZh}`);
    const worn = moveWornByLook(p.speciesIndex);
    if (worn) assert.ok(starts(p.speciesIndex).includes(worn), `${p.id} starts with ${pb324Move(worn).nameZh}`);
    // The combo it is offered is made of its own moves, plays, and keeps the move it is known by.
    const best = suggestedKit(RELAY_LOADOUTS[p.id], { size: 4, element: p.element10, keep: relayKnownMove(p.speciesIndex) });
    assert.equal(new Set(best).size, 4, `${p.id} is offered four moves`);
    assert.ok(best.every(id => RELAY_LOADOUTS[p.id].includes(id)) && kitCombo(best).length >= 2, `${p.id} has a combo to offer`);
    if (relayKnownMove(p.speciesIndex)) assert.ok(best.includes(relayKnownMove(p.speciesIndex)), `${p.id} keeps the move it is known by`);
  }
  assert.ok(!known(44).includes('pb-172') && known(44).includes('pb-030'), '菜蟲仔 chirps and has no magnet');
  assert.ok(starts(201).includes('pb-321'), '發條皮偶 swings its hammer');
  assert.ok(starts(37).includes('pb-141') && ['pb-284', 'pb-254'].every(id => known(37).includes(id)), 'K歌蚪 sings');
});

test('the martial artists start with three moves of fists and feet and can choose more (Owner 2026-12-29: 功夫狼, 銀狼爵, 功夫熊, 番長獅)', () => {
  for (const [index, set] of Object.entries(FIGHTING_SETS)) {
    const p = RELAY_ROSTER.find(row => row.speciesIndex === Number(index)), limbs = id => ['A', 'L'].includes(PB324_BODY_NEEDS[id]);
    const moves = relayKit(p.id, null, 4).moves;
    assert.deepEqual([...moves], [...set.start], `${p.id} starts as written`);
    assert.ok(kitCombo(moves).length >= 2, `${p.id} starts with a combo`);
    if (SCYTHES.includes(Number(index))) { assert.ok(moves.includes('pb-157') && RELAY_LOADOUTS[p.id].includes('pb-133'), `${p.id} cuts with its scythe and has the coffin`); continue; }
    assert.ok(moves.filter(limbs).length >= 2 && moves.filter(id => pb324Move(id).type === 'LUNGE' || limbs(id)).length >= 3, `${p.id} moves in and strikes`);
    assert.ok(RELAY_LOADOUTS[p.id].filter(limbs).length >= 8, `${p.id} has fists and feet to choose from`);
    assert.ok([...set.start, ...set.learn].every(id => pb324FitsBody(p.speciesIndex, id)), `${p.id} can do all of them`);
  }
});
