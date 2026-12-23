// Partners outside the Database are drawn as their own action animation
// (Owner 2026-11-12: 「圖鑑插畫就請讓他出現在圖鑑就好 ... 其他都可以用成角色的動作動畫」).
import assert from 'node:assert/strict';
import test from 'node:test';

import {ACTION_PORTRAIT_SEQUENCES, PORTRAIT_RETRY_MS, actionPortraitFit, createActionPortrait, setActionPortrait, clearActionPortrait}
  from '../src/championship/presentation/juicy/actionPortrait.js';

function fakeDocument() {
  const make = tag => {
    const node = {tagName: tag, className: '', children: [], dataset: {}, parentNode: null, attributes: {},
      style: {props: {}, setProperty(k, v) { this.props[k] = v; }},
      setAttribute(k, v) { this.attributes[k] = String(v); },
      append(...kids) { for (const kid of kids) { kid.parentNode = this; this.children.push(kid); } },
      replaceChildren(...kids) { for (const kid of this.children) kid.parentNode = null; this.children = []; this.append(...kids); },
      remove() { if (this.parentNode) { this.parentNode.children = this.parentNode.children.filter(c => c !== this); this.parentNode = null; } },
      get ownerDocument() { return doc; }};
    return node;
  };
  const doc = {createElement: make};
  return doc;
}

test('the sequences are the audited showcase ones: idle, walk, attack, cheer', () => {
  assert.deepEqual({...ACTION_PORTRAIT_SEQUENCES}, {idle: 0, walk: 2, attack: 7, cheer: 33});
});

test('a body fits its box standing on the floor, and a close-up keeps the head under the top edge', () => {
  const motion = {density: 4, bounds: {left: -40, right: 40, top: -160, bottom: 0}};
  const whole = actionPortraitFit(motion, {width: 80, height: 80});
  assert.ok(whole.scale > 0);
  assert.ok(-motion.bounds.top * whole.scale <= 80 * 0.94 + 1e-6, 'the whole body fits above the floor');
  assert.equal(whole.footY, 80 * 0.06);
  const close = actionPortraitFit(motion, {width: 80, height: 80, crop: 1.9});
  assert.ok(close.scale > whole.scale, 'a close-up is bigger');
  const headTop = 80 - close.footY - (-motion.bounds.top) * close.scale; // distance from the top edge
  assert.ok(Math.abs(headTop - 80 * 0.04) < 1e-6, `head ${headTop} px under the top edge`);
  assert.ok(close.footY < 0, 'the feet fall below the box');
});

test('a snug fit sizes the body by the sequence it loops, not by the reach of its other moves', () => {
  // Idle stands 40 tall; an attack lunges 60 forward and a leap rises to 160.
  const frames = new Map([[0, [{ox: -20, oy: -40, w: 40, h: 40}]], [3, [{ox: -20, oy: -160, w: 100, h: 160}]]]);
  const motion = {density: 1, bounds: {left: -20, right: 80, top: -160, bottom: 0}, sequences: frames};
  const loose = actionPortraitFit(motion, {width: 84, height: 84});
  const snug = actionPortraitFit(motion, {width: 84, height: 84, snug: 0});
  assert.ok(Math.abs(loose.scale - 84 * 0.94 * 0.9 / 160) < 1e-9, 'the whole reach is fitted by default (reduced below 1x)');
  assert.equal(snug.scale, 1.5, 'idle alone: 84 * 0.94 * 0.9 / 40 = 1.78, down to the half step');
  assert.ok(40 * snug.scale <= 84 * 0.94, 'the idle body still fits above the floor');
  assert.equal(actionPortraitFit(motion, {width: 84, height: 84, snug: 9}).scale, loose.scale, 'an unknown sequence falls back');
});

test('a species with no motion here leaves the box empty, never an illustration', async () => {
  const doc = fakeDocument();
  const portrait = createActionPortrait({doc, species: 'species-054', baseUrl: 'https://example.invalid/'});
  assert.equal(portrait.element.dataset.state, 'none');
  assert.equal(await portrait.ready, false);
  assert.equal(portrait.element.children.length, 0);
  assert.equal(portrait.speciesId, 'species-054');
  assert.equal(createActionPortrait({doc, species: 'championship:creature:species-012', baseUrl: 'https://example.invalid/'}).speciesId, 'species-012');
  assert.equal(createActionPortrait({doc, species: 21, baseUrl: 'https://example.invalid/'}).speciesId, 'species-021');
});

test('one portrait per slot: the same species keeps the running one, another replaces it, none clears it', () => {
  const doc = fakeDocument(), slot = doc.createElement('span');
  const first = setActionPortrait(slot, 'species-054', {baseUrl: 'https://example.invalid/'});
  assert.equal(slot.children[0], first.element);
  assert.equal(setActionPortrait(slot, 'championship:creature:species-054', {baseUrl: 'https://example.invalid/'}), first, 'kept');
  const second = setActionPortrait(slot, 'species-021', {baseUrl: 'https://example.invalid/'});
  assert.notEqual(second, first);
  assert.deepEqual(slot.children, [second.element]);
  assert.equal(setActionPortrait(slot, null), null);
  assert.equal(slot.dataset.portrait, 'none');
  clearActionPortrait(slot);
});

test('the brag card carries the partner species and draws its action frame, never the illustration', async () => {
  const {normalizeBragCardData, loadBragCardPartnerFrame} = await import('../src/championship/presentation/tamerBragCardGenerator.js');
  const data = normalizeBragCardData({tamerName: 'A', partner: {name: '鐵頭角龍', attributeIndex: 1, portraitSpecies: 'species-159', role: 'winner'}}, 'zh-Hant');
  assert.equal(data.partner.portraitSpecies, 'species-159');
  assert.equal(normalizeBragCardData({partner: {name: 'x', portraitSpecies: 'database/hero.webp'}}, 'zh-Hant').partner.portraitSpecies, null);
  // No motion at this location: no frame (the card then draws its crest), and no image is fetched.
  let fetched = 0;
  assert.equal(await loadBragCardPartnerFrame('species-159', {baseUrl: 'https://example.invalid/', loadImage: async () => { fetched++; return null; }}), null);
  assert.equal(fetched, 0);
  const main = (await import('node:fs')).readFileSync(new URL('../src/championship/app/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(main, /juicyPortrait\(/, 'main.js hands no illustration to any screen');
  assert.match(main, /portraitSpecies: speciesOf\(pick\)/);
});

test('on the team page a dropped download is asked for again three times, then the box says it has nothing; leaving stops the waiting', async t => {
  // Owner 2026-12-24: one tile in the 3v3 list stayed blank for good after a single failed request.
  const realFetch = globalThis.fetch;
  let asked = 0;
  globalThis.fetch = async () => { asked++; throw new TypeError('network changed'); };
  t.after(() => { globalThis.fetch = realFetch; });
  t.mock.timers.enable({apis: ['setTimeout']});
  const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
  const doc = fakeDocument(), options = {doc, species: 'species-054', baseUrl: 'http://localhost/', lazy: false, retry: true};
  const portrait = createActionPortrait(options);
  await settle();
  assert.equal(portrait.element.dataset.state, 'waiting');
  for (const wait of PORTRAIT_RETRY_MS) {
    const before = asked;
    t.mock.timers.tick(wait); await settle();
    assert.ok(asked > before, `asked again after ${wait} ms`);
  }
  assert.equal(portrait.element.dataset.state, 'none');
  assert.equal(await portrait.ready, false);
  const left = createActionPortrait(options);
  await settle();
  left.dispose();
  const before = asked;
  t.mock.timers.tick(60000); await settle();
  assert.equal(asked, before, 'a disposed portrait never asks again');
  // A result row has its own substitute picture: there the first miss is the answer.
  const row = createActionPortrait({...options, retry: false});
  await settle();
  assert.equal(row.element.dataset.state, 'none');
  assert.equal(await row.ready, false);
});
