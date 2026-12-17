// Every partner has this build's own name in English, Japanese, Thai and Vietnamese, and the screens use it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {setLocale} from '../src/championship/text/locale.js';
import {STARTER_NAMES_ZH, fixedNameText, raisingDisplayName, speciesName, starterName} from '../src/championship/text/zhHant.js';
import {SPECIES_NAMES_BY_LOCALE, speciesNameZh, translatedSpeciesName} from '../src/championship/text/speciesNames.js';
import {OPENING_EGG_CHOICES} from '../src/championship/app/openingEggChoices.js';
import {uiText} from '../src/championship/text/uiText.js';
import {HELP_EN, TITLE_EVENTS_EN} from '../src/championship/text/catalogs.en.js';
import {HELP_JA, TITLE_EVENTS_JA} from '../src/championship/text/catalogs.ja.js';
import {HELP_TH, TITLE_EVENTS_TH} from '../src/championship/text/catalogs.th.js';
import {HELP_VI, TITLE_EVENTS_VI} from '../src/championship/text/catalogs.vi.js';

const LOCALES = ['en', 'ja', 'th', 'vi'];
const HAN = /\p{Script=Han}/u, SCRIPT = {en: /^[\x20-\x7e·]+$/, th: /^[\p{Script=Thai}\x20·0-9]+$/u, vi: /^[\p{Script=Latin}\p{M}\x20:·-]+$/u};
const PARTNERS = Array.from({length: 237}, (_, i) => i + 8).filter(index => index !== 228);
const inLocale = (locale, run) => { setLocale(locale); try { return run(); } finally { setLocale('zh-Hant'); } };

test('every partner has a name of its own in all four languages', () => {
  for (const locale of LOCALES) {
    const seen = new Map();
    for (const index of PARTNERS) {
      const name = translatedSpeciesName(index, locale);
      assert.ok(name, `${locale}/${index}`);
      if (SCRIPT[locale]) assert.match(name, SCRIPT[locale], `${locale}/${index} ${name}`);
      assert.doesNotMatch(name, /digi|デジ|モン$|ดิจิ|มอน$|mon$/iu, `${locale}/${index} ${name}`);
      if (!seen.has(name)) seen.set(name, index);
      else assert.equal(speciesNameZh(seen.get(name)), speciesNameZh(index), `${locale} ${name} names two partners`);
      inLocale(locale, () => { assert.equal(speciesName(index), name); assert.equal(fixedNameText(speciesNameZh(index)), name); });
    }
    assert.equal(Object.keys(SPECIES_NAMES_BY_LOCALE[locale]).length, 230);
  }
  assert.equal(translatedSpeciesName(34, 'zh-Hans'), null);
});

test('first eggs and automatic starter names are translated, typed names are not', () => {
  for (const locale of LOCALES) inLocale(locale, () => {
    for (const egg of OPENING_EGG_CHOICES) {
      assert.notEqual(fixedNameText(egg.formalName), egg.formalName);
      assert.equal(uiText(egg.formalName), fixedNameText(egg.formalName));
    }
    for (const [stored, zh] of Object.entries(STARTER_NAMES_ZH)) {
      assert.notEqual(starterName(stored), zh); assert.notEqual(starterName(stored), stored);
    }
    const shown = Object.keys(STARTER_NAMES_ZH).map(starterName);
    assert.equal(new Set(shown).size, 24);
    for (const name of shown) {
      assert.doesNotMatch(name, /di[gj]i|ディジ|デジ|ดิจิ/i, name);
      assert.ok(!Object.values(SPECIES_NAMES_BY_LOCALE[locale]).includes(name), `${locale} ${name} is also a partner's name`);
    }
    const partner = displayName => raisingDisplayName({displayName, speciesId: 'species-034', source: {kind: 'HUNT'}});
    assert.equal(partner('火甲龍'), speciesName(34)); assert.equal(partner(null), speciesName(34));
    for (const typed of ['龍寶貝', 'Lava Dragon', '小火']) assert.equal(partner(typed), typed);
  });
});

test('help pages and title events are written in the language of the reader', () => {
  const tables = {en: [HELP_EN, TITLE_EVENTS_EN], ja: [HELP_JA, TITLE_EVENTS_JA], th: [HELP_TH, TITLE_EVENTS_TH], vi: [HELP_VI, TITLE_EVENTS_VI]};
  const texts = value => typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : [];
  for (const [locale, [help, events]] of Object.entries(tables)) {
    for (const text of [...texts(help), ...texts(events)]) {
      if (locale !== 'ja') assert.doesNotMatch(text, HAN, `${locale}: ${text}`);
      if (locale === 'th' && text.length > 20) assert.ok((text.match(/\p{Script=Thai}/gu) ?? []).length > text.length / 2, `th: ${text}`);
      if (locale === 'vi') assert.doesNotMatch(text, /\b(the|and|your|with|partner)\b/i, `vi: ${text}`);
    }
  }
});
