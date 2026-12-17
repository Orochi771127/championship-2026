// PL-010 (pre-launch audit 2026-12-08): Vietnamese names the currency one way ("Bit", as the
// top bar does) and never as a crypto coin; the shop/backpack tab is short enough for a phone.
import assert from 'node:assert/strict';
import test from 'node:test';
import {TEXT_VI, UI_COPY_VI, PATTERNS_VI} from '../src/championship/text/uiText.vi.js';
import {TEXT_TH, UI_COPY_TH} from '../src/championship/text/uiText.th.js';
import {SHOP_NAMES_VI, SHOP_DESCRIPTIONS_VI} from '../src/championship/text/catalogs.vi.js';

const values = table => Object.values(table).filter(value => typeof value === 'string');
const crypto = /bit\s*coin|tiền tệ bit|đồng xu bit|xu bit|đồng bit/i;

test('Vietnamese calls the currency Bit, never a coin', () => {
  const rows = [...values(TEXT_VI), ...values(UI_COPY_VI), ...SHOP_NAMES_VI.flat(), ...SHOP_DESCRIPTIONS_VI.flat()].filter(v => typeof v === 'string');
  assert.deepEqual(rows.filter(v => crypto.test(v)), []);
  assert.deepEqual(rows.filter(v => /\bBits\b|\bbit\b/.test(v)), [], 'one spelling: Bit');
  assert.equal(TEXT_VI['位元幣'], 'Bit');
  assert.equal(TEXT_VI['{bits} 位元幣 · 持有 {owned}/{max}'], '{bits} Bit · Đang có {owned}/{max}');
  const amount = PATTERNS_VI.find(([pattern]) => pattern.test('120 Bits'));
  assert.equal(amount[1]('120'), '120 Bit');
});

test('Thai has no crypto coin wording either', () => {
  assert.deepEqual([...values(TEXT_TH), ...values(UI_COPY_TH)].filter(v => /bit\s*coin/i.test(v)), []);
});

test('the Vietnamese supplies tab is two short words', () => {
  assert.equal(TEXT_VI['日常用品'], 'Đồ dùng');
});
