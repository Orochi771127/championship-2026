// BATTLE_STYLE_V1 (2026-11-16): partner styles, move classes, special-skill and status glyphs.
import test from 'node:test';
import {choosePartnerRoleAction, choosePartnerRoleTarget, preserveRecoveryBudget} from '../src/championship/battle/battleAiAdaptation.js';
import {appendArenaMoveLearning} from '../src/championship/app/partnerListScreen.js';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {battleStyleOf, battleStyleOfProfile, isSpecialSkillId, moveClassOf, SPECIAL_SKILL_GLYPHS, speciesSkillCount} from '../src/championship/contracts/productBattleStyle.js';
import {BATTLE_STYLE_COPY, battleStyleText, specialSkillEffect} from '../src/championship/text/battleStyleText.js';
import {STATUS_GLYPHS, STYLE_GLYPHS, battleGlyphSrc} from '../src/championship/app/battleGlyphs.js';
import {createBattleRecordTap, summariseBattleRecord} from '../src/championship/app/battleTacticRecord.js';
import {tacticRecordLines} from '../src/championship/text/tacticRecordText.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {STATUS_AILMENT_BY_RUNTIME_CODE} from '../src/championship/presentation/battleFx/battleStatusAilmentFx.js';
import {LOCALES, setLocale} from '../src/championship/text/locale.js';
import {createBattleFieldView} from '../src/championship/app/vs5Screens.js';

const root = new URL('../', import.meta.url);
const source = p => readFileSync(new URL(p, root), 'utf8');

test('styles over every species x personality pair: all five styles cover every fighting individual', () => {
  const tally = {ATTACK: 0, SKILL: 0, SUPPORT: 0, SPEED: 0, DEFENSE: 0};
  for (let s = 0; s < 260; s++) {
    let species; try { species = nativeHuntSpeciesByIndex(s); } catch { continue; }
    for (const pair of species.aiPairs ?? []) {
      const style = battleStyleOf({speciesId: s, specialSkills: pair.filter(isSpecialSkillId)});
      // The two alternate forms now have attacks, just like the bases that supply their tables.
      if (s === 229 || s === 230) assert.equal(style, 'SKILL');
      if (style) tally[style]++;
    }
  }
  assert.equal(Object.values(tally).reduce((a,b) => a+b), 639 + 2 * 3);
  assert.equal(tally.SUPPORT, 179);
  assert.ok(Object.values(tally).every(n => n > 0));
});

test('the rule: heal or revival makes a supporter; otherwise two SP moves make a skill user', () => {
  assert.equal(speciesSkillCount(61), 1);
  assert.equal(battleStyleOf({speciesId: 0, specialSkills: []}), null, 'an egg has no style');
  assert.equal(battleStyleOf({speciesId: 61, specialSkills: []}), 'ATTACK');
  assert.equal(battleStyleOf({speciesId: 61, specialSkills: [2]}), 'SUPPORT', '治癒 α');
  assert.equal(battleStyleOf({speciesId: 61, specialSkills: [29]}), 'SUPPORT', '復活 β');
  assert.equal(battleStyleOf({speciesId: 61, specialSkills: [12, 14]}), 'DEFENSE', 'the first defensive or speed skill decides the style');
  assert.equal(battleStyleOf({speciesId: 61, specialSkills: [15]}), 'SPEED');
  assert.ok(speciesSkillCount(41) >= 2);
  assert.equal(battleStyleOf({speciesId: 'species-041', specialSkills: []}), 'SKILL');
  // A caught individual: the style follows its own special skills.
  const profile = nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(37), rng: {next: () => 11}, traitOverride: 6}));
  assert.equal(profile.fields['12c'], 2);
  assert.equal(battleStyleOfProfile(profile), 'SUPPORT');
});

test('move classes come from the record kind', () => {
  assert.equal(moveClassOf(78), 'ATTACK');
  assert.equal(moveClassOf(79), 'SKILL');
  assert.equal(moveClassOf(2), 'SUPPORT');
  assert.equal(moveClassOf(28), 'SUPPORT');
  assert.equal(moveClassOf(-1), null);
});

test('every special skill and every status code has a glyph and copy in five locales', () => {
  for (let id = 1; id <= 30; id++) assert.ok(SPECIAL_SKILL_GLYPHS[id]?.glyph, `skill ${id}`);
  for (const code of Object.keys(STATUS_AILMENT_BY_RUNTIME_CODE)) assert.ok(STATUS_GLYPHS[code], `status ${code}`);
  const keys = Object.keys(BATTLE_STYLE_COPY['zh-Hant']);
  for (const locale of LOCALES) for (const key of keys) assert.ok(key in BATTLE_STYLE_COPY[locale], `${locale}:${key}`);
  assert.equal(specialSkillEffect('skill_heal', 'ALL', 'zh-Hant'), '我方全體回復 HP');
  assert.equal(battleStyleText('status.status_poisoned', {}, 'zh-Hant'), '中毒');
  for (const locale of LOCALES) for (const key of keys.filter(k => k.startsWith('status.') || k.startsWith('short.')))
    assert.ok(BATTLE_STYLE_COPY[locale][key].length <= 14, `${locale}:${key} is short`);
});

test('every glyph the code names is a shipped 64 px file listed in the manifest', () => {
  const manifest = JSON.parse(source('assets/production/ui/battle-glyphs-r1/manifest.json'));
  assert.equal(manifest.rightsStatus, 'ORIGINAL_GENERATED');
  const listed = new Set(manifest.files.map(f => f.path));
  const keys = new Set([...Object.values(STYLE_GLYPHS), ...Object.values(STATUS_GLYPHS), ...Object.values(SPECIAL_SKILL_GLYPHS).map(g => g.glyph)]);
  for (const key of keys) {
    const path = battleGlyphSrc(key);
    assert.ok(existsSync(new URL(path, root)), path);
    assert.ok(listed.has(path), `${path} in manifest`);
  }
  const index = JSON.parse(source('assets/production/ART_PRODUCTION_INDEX.json'));
  assert.ok(index.entries.some(e => e.assetId === 'art:ui:battle-glyphs:r1' && e.rightsStatus === 'ORIGINAL_GENERATED'));
});

test('the record counts each status that lands on the other team once per landing', () => {
  const tap = createBattleRecordTap({localTeamIndex: 0});
  const fighter = (slot, code, hp = 100) => ({slot, team: slot < 3 ? 0 : 1, present: true, speciesId: 'species-061', displayName: 'X',
    hp: {current: hp, maximum: 100}, resource: {current: 10, maximum: 10}, status: {code, remaining: code ? 10 : 0}});
  const view = (frame, codes) => ({clock: {frames: frame}, combatants: [fighter(0, 0), fighter(3, codes[0]), fighter(4, codes[1])],
    nativeLifecycle: {normalFlow: {history: []}}, outcome: {ended: false}});
  for (const [frame, codes] of [[1, [0, 0]], [2, [7, 0]], [3, [7, 0]], [4, [0, 10]], [5, [7, 10]], [6, [7, 10]]]) tap.observe(view(frame, codes));
  const record = summariseBattleRecord({tap, view: {outcome: {ended: true, winningTeam: 0}}, diagnostics: {slots: [{tactic: 0, decisions: 1, action: 1, move: 0, targeted: 0}]}});
  assert.deepEqual(record.foeStatuses, [{key: 'status_poisoned', count: 2}, {key: 'status_electrified', count: 1}]);
  const lines = tacticRecordLines(record, {nameOf: () => 'X', moveName: String, locale: 'zh-Hant'});
  assert.equal(lines.at(-1), '對手：中毒 ×2　麻痺 ×1');
});

test('wiring: roster, battle select, Journey, battle plates and the Dex show the glyphs', () => {
  assert.match(source('src/championship/app/partnerListScreen.js'), /group\.dataset\.row = "style"/);
  assert.match(source('src/championship/app/main.js'), /styleChip:battleStyleChip\(entry\?\.battleStyle\)/);
  assert.match(source('src/championship/app/vs5Screens.js'), /if\(look\?\.styleChip\)meta\.append\(look\.styleChip\);/);
  assert.match(source('src/championship/app/vs5Screens.js'), /cm-vs5-fighter__status/);
  assert.match(source('src/championship/app/journeyScreen.js'), /look\.styleChip \? \[look\.styleChip\]/);
  assert.match(source('src/championship/app/vs4Screens.js'), /typeSpan\.dataset\.class = m\.kind === 1 \? 'SKILL' : 'ATTACK';/);
  assert.match(source('src/championship/app/vs2Styles.css'), /cm-dex-move-card__type\[data-class="SKILL"\]::before \{ background-image: url\("\.\.\/\.\.\/\.\.\/assets\/production\/ui\/battle-glyphs-r1\/style_skill_64\.webp"\)/);
  assert.match(source('src/championship/app/championshipStandaloneApp.js'), /battleStyle:battleStyleOfProfile\(nativeProfile\)/);
});

// A minimal DOM, as championship-battle-floating-hud-cases.mjs uses for the battle plates.
class FakeNode {
  constructor(tag) { Object.assign(this, {tagName: tag, children: [], dataset: {}, attributes: {}, listeners: {}, style: {}, className: '', _text: ''});
    this.classList = {add: n => { this.className += ' ' + n; }, remove: () => {}}; }
  get textContent() { return this._text + this.children.map(n => n.textContent).join(''); }
  set textContent(value) { this._text = String(value); this.children = []; }
  append(...nodes) { this.children.push(...nodes.map(n => typeof n === 'string' ? Object.assign(new FakeNode('#text'), {_text: n}) : n)); }
  prepend(...nodes) { this.children.unshift(...nodes); }
  replaceChildren(...nodes) { this._text = ''; this.children = nodes; }
  setAttribute(k, v) { this.attributes[k] = v; }
  getAttribute(k) { return this.attributes[k] ?? null; }
  addEventListener(k, v) { this.listeners[k] = v; }
  remove() {}
}
const tree = n => [n, ...n.children.flatMap(tree)];
const byClass = (n, c) => tree(n).filter(x => String(x.className).split(' ').includes(c));

test('a battle plate shows the fighter status as a glyph and a short name, and hides it when it clears', () => {
  const before = globalThis.document;
  globalThis.document = {createElement: t => new FakeNode(t), createTextNode: t => Object.assign(new FakeNode('#text'), {_text: t})};
  setLocale('zh-Hant');
  try {
    const fighter = (slot, code) => ({slot, team: slot < 3 ? 0 : 1, present: true, displayName: 'X', hp: {current: 50, maximum: 100, ratio: .5},
      resource: {current: 5, maximum: 10, ratio: .5}, down: false, status: {code, remaining: code ? 100 : 0}});
    const frame = codes => ({arena: {identifier: 'BATTLE_VOLCANO'}, clock: {ratio: .8, tier: 1}, outcome: {ended: false},
      combatants: codes.map((code, slot) => fighter(slot, code))});
    const root = new FakeNode('root');
    const view = createBattleFieldView({root, frame: frame([0, 0, 0, 7, 0, 0]), mountField: () => ({}), dynamicFx: true, responsiveLayout: true});
    view.render(frame([0, 0, 0, 7, 0, 0]));
    const plate = slot => byClass(root, 'cm-vs5-fighter').find(c => c.dataset.slot === String(slot));
    const chip = slot => byClass(plate(slot), 'cm-vs5-fighter__status')[0];
    assert.equal(chip(3).hidden, false);
    assert.equal(chip(3).dataset.status, 'status_poisoned');
    assert.equal(chip(3).textContent, '中毒');
    assert.equal(byClass(chip(3), 'cm-glyph')[0].src, 'assets/production/ui/battle-glyphs-r1/status_poisoned_64.webp');
    assert.equal(chip(0).hidden, true);
    view.render(frame([10, 0, 0, 0, 0, 0]));
    assert.equal(chip(3).hidden, true, 'cleared');
    assert.equal(chip(0).dataset.status, 'status_electrified');
    view.dispose();
  } finally { globalThis.document = before; }
});

test('egg catalogue rows never appear as species moves in partner details', () => {
  for (const speciesIndex of [0, 1]) {
    appendArenaMoveLearning({append(){assert.fail('no move list for an egg');}}, {stats:{speciesIndex}}, null);
  }
});

test('normal battle roles read actual TP, living allies, enemy pressure and legal moves', () => {
  const basic = {actionId:78,costField48:0,power:100};
  const buckets = {4:[basic],5:[{actionId:79,costField48:8,power:150}],6:[{actionId:80,costField48:15,power:350}]};
  const actor = {currentHp:90,maxHp:100,metricBase:100,metricLimit:50,source12C:2,source130:5};
  const allies = [actor,{currentHp:45,maxHp:100},{currentHp:25,maxHp:100}];
  const input = {actor,allies,buckets,threats:[0,2,0],styles:['SUPPORT','ATTACK','SKILL'],clock:700,
    costs:{2:5,5:10,12:10,14:10,29:20}};
  const choose = (style,changes={}) => choosePartnerRoleAction({...input,style,...changes});
  assert.equal(choose('SUPPORT').actionId,5);
  allies[1].currentHp=95;
  assert.deepEqual(choose('SUPPORT').target,{index:2});
  assert.equal(choose('SUPPORT').actionId,2);
  actor.source12C=12; actor.source130=0;
  assert.deepEqual(choose('DEFENSE').target,{index:1});
  allies[1].field160=2;
  assert.deepEqual(choose('DEFENSE').target,{index:2});
  delete allies[1].field160;
  actor.source12C=14;
  assert.deepEqual(choose('SPEED').target,{index:1});
  assert.equal(choose('ATTACK').action,basic);
  assert.equal(choose('SKILL').action.actionId,80);
  actor.metricLimit=10;
  assert.equal(choose('SKILL').action.actionId,79);
  actor.metricLimit=0;
  assert.equal(choose('SKILL'),null);
  assert.equal(choose('DEFENSE',{clock:0}),null);
  assert.equal(choose('SPEED',{actor:{...actor,statusCode:3}}),null);
  const cast = {decision:'ACTION',state:6,action:buckets[6][0]};
  assert.equal(preserveRecoveryBudget(cast,{...actor,source12C:29,metricLimit:25},buckets,input.costs).action,basic);
  assert.equal(preserveRecoveryBudget(cast,{...actor,source12C:29,metricLimit:40},buckets,input.costs),cast);
});

test('attacker follows team focus and speed role pursues low HP among targetable enemies only', () => {
  const foes={3:{currentHp:95,maxHp:100},4:{currentHp:20,maxHp:100},5:{currentHp:0,maxHp:100}};
  const focus=i=>i===3?2:0;
  assert.equal(choosePartnerRoleTarget('ATTACK',4,[3,4],foes,focus),3);
  assert.equal(choosePartnerRoleTarget('SPEED',3,[3,4],foes,focus),4);
  assert.equal(choosePartnerRoleTarget('SKILL',3,[3,4],foes,focus),3);
  assert.equal(choosePartnerRoleTarget('ATTACK',4,[3,4],foes,()=>0),4);
});
