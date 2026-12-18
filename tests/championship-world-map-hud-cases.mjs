// World map survival, batch 1 HUD (2026-12-01): supplies, the card hand, the trip level and the news.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { worldNewsLine, worldSupplyHelps, worldCardAutoTarget, worldCardClamp, WORLD_CARD_KEYS } from '../src/championship/worldMap/worldHud.js';
import { WORLD_ITEM_RULES, WORLD_FOE_CARDS, worldCardRadius } from '../src/championship/worldMap/worldItems.js';
import { WORLD_TEAM_RULES } from '../src/championship/worldMap/worldTeams.js';

const source = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const body = (x, y, extra = {}) => ({ x, y, hp: 10, maxHp: 10, ...extra });
const fieldState = (extra = {}) => ({ tamer: body(1000, 1000), partner: body(1030, 1000), enemies: [], focusId: null, ...extra });

test('the news says which entrant did what in a short line, with the name as it was typed', () => {
  assert.equal(WORLD_TEAM_RULES.count, 15, '16 entrants with the player');
  const lines = [
    worldNewsLine({ type: 'RIVAL_ENTER', name: '小澄' }), worldNewsLine({ type: 'RIVAL_HOSTILE', name: '小澄' }),
    worldNewsLine({ type: 'RIVAL_DEFEATED', name: '小澄', by: 'P' }), worldNewsLine({ type: 'RIVAL_DEFEATED', name: '小澄', by: null, away: true }),
    worldNewsLine({ type: 'RIVAL_EXTRACTED', name: '小澄' }), worldNewsLine({ type: 'PICKUP', kind: 'CHARGE' }),
    worldNewsLine({ type: 'PICKUP', kind: 'ITEM', itemId: 'field:medkit' }), worldNewsLine({ type: 'BOSS_DOWN' }),
    worldNewsLine({ type: 'LEVEL_UP', level: 4 })
  ];
  for (const line of lines) { assert.ok(line?.text, 'a line'); assert.ok(line.text.length <= 14, `short: ${line.text}`); }
  assert.equal(lines[1].tone, 'bad');
  for (const line of lines.slice(0, 5)) assert.ok(line.text.includes('小澄') && !line.text.includes('隊'), line.text);
  // One entrant beating another, somewhere else on the trip: both names, the winner first.
  const duel = worldNewsLine({ type: 'RIVAL_DEFEATED', name: 'Mochi07', by: 'R3', byName: 'ShiroFox', away: true });
  assert.equal(duel.text, 'ShiroFox 擊倒 Mochi07');
  // Nothing a line says tells a played seat from a person's.
  assert.doesNotMatch(source('src/championship/worldMap/worldHud.js') + source('src/championship/worldMap/worldLobby.js') + source('src/championship/worldMap/worldZoneScene.js'), /\.ai\b|isAi|\bAI\b|電腦|機器人/);
  assert.equal(lines[2].tone, 'good');
  assert.match(lines[8].text, /4/);
  assert.equal(worldNewsLine({ type: 'HIT' }), null, 'not every event is news');
});

test('a supply key is lit only when it would do something, as the battle decides', () => {
  const state = fieldState();
  assert.equal(worldSupplyHelps('supply:vigor', state), false, 'partner full');
  state.partner.hp = 4;
  assert.equal(worldSupplyHelps('supply:vigor', state), true);
  assert.equal(worldSupplyHelps('field:medkit', state), false, 'tamer full');
  state.tamer.hp = 3;
  assert.equal(worldSupplyHelps('field:medkit', state), true);
  assert.equal(worldSupplyHelps('field:revive', state), false, 'partner standing');
  state.partner.hp = 0;
  assert.equal(worldSupplyHelps('field:revive', state), true);
  assert.equal(worldSupplyHelps('supply:vigor', state), false, 'a down partner needs the wake-up shot');
  assert.equal(worldSupplyHelps('shop:wound', state), false, 'loot only');
});

test('an unaimed foe card goes to the told target, else the nearest foe in reach; others land by the tamer', () => {
  const near = body(1100, 1000, { id: 7 }), far = body(1000, 1500, { id: 8 }), told = body(1000, 1200, { id: 9 });
  const state = fieldState({ enemies: [far, near, told] });
  const foe = { kind: WORLD_FOE_CARDS[0] }, ally = { kind: 'GUARD' };
  assert.deepEqual(worldCardAutoTarget(foe, state), { x: 1100, y: 1000 }, 'nearest in reach');
  state.focusId = 9;
  assert.deepEqual(worldCardAutoTarget(foe, state), { x: 1000, y: 1200 }, 'the one the partner is told to hit');
  state.enemies = [far];
  const ahead = worldCardAutoTarget(foe, state);
  assert.ok(Math.hypot(ahead.x - 1000, ahead.y - 1000) < WORLD_ITEM_RULES.cards.reach, 'nothing in reach: just ahead');
  assert.deepEqual(worldCardAutoTarget(ally, state), { x: 1015, y: 1000 }, 'between tamer and a near partner');
  state.partner.x = 1600;
  assert.deepEqual(worldCardAutoTarget(ally, state), { x: 1000, y: 1000 }, 'at the tamer when the partner is far');
});

test('a card never lands past the tamer\'s reach, and the aim ring is the ring it lands with', () => {
  const state = fieldState(), reach = WORLD_ITEM_RULES.cards.reach;
  const spot = worldCardClamp({ x: 1000 + reach * 3, y: 1000 }, state);
  assert.ok(Math.abs(spot.x - (1000 + reach)) < 1e-9 && spot.y === 1000);
  assert.deepEqual(worldCardClamp({ x: 1050, y: 1020 }, state), { x: 1050, y: 1020 });
  assert.equal(worldCardRadius('FOES_DELAY'), 104);
  assert.equal(worldCardRadius('GUARD'), WORLD_ITEM_RULES.cards.radius);
  assert.match(source('src/championship/worldMap/worldItems.js'), /radius = worldCardRadius\(card\.kind, rules\)/, 'landing uses the same radius');
});

test('the session hands the HUD its keys, taps and frames; the HUD has no clock of its own', () => {
  const session = source('src/championship/worldMap/worldMapSession.js'), hud = source('src/championship/worldMap/worldHud.js');
  assert.match(session, /fieldHud\.frame\(state, events, dt\)/);
  assert.match(session, /fieldHud\.tapField\(event\)/);
  assert.match(session, /fieldHud\.key\(key\)/);
  assert.match(session, /fieldHud\.reset\(\)/);
  assert.doesNotMatch(hud, /requestAnimationFrame|setTimeout|setInterval/);
  // Owner 2026-12-01: the player controls only the tamer; the partner casts every move itself.
  assert.doesNotMatch(session, /castSkill|wm-moves|wm-btn--move/);
  assert.deepEqual([...WORLD_CARD_KEYS], ['z', 'x', 'c']);
  // The game's own published art: battle glyphs on the supplies, the auto battle's card faces.
  const inputs = source('docs/contracts/championship/WEB_BUILD_INPUTS.v1.json');
  for (const glyph of ['skill_heal', 'skill_courage', 'skill_revive']) assert.ok(inputs.includes(`assets/production/ui/battle-glyphs-r1/${glyph}_64.webp`), glyph);
  for (const id of WORLD_ITEM_RULES.defaultHand) assert.ok(inputs.includes(`assets/production/ui/skill-cards-r1/${id}_128.webp`), id);
});
